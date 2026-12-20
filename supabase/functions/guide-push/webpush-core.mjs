/* Web Push (RFC 8030 + RFC 8291 aes128gcm + RFC 8292 VAPID) — pure Web Crypto.
   Works in Deno / Supabase Edge Functions and Node 20+. No external dependencies. */

const enc = new TextEncoder();

function b64urlToBytes(value) {
  const s = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64url(bytes) {
  let bin = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function concatBytes(...parts) {
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

async function hkdf(baseKeyBytes, saltBytes, infoBytes, lengthBits) {
  const key = await crypto.subtle.importKey("raw", baseKeyBytes, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: saltBytes, info: infoBytes },
    key,
    lengthBits
  );
  return new Uint8Array(bits);
}

async function encryptPayload(plaintextBytes, p256dhB64, authB64, ephemeralSalt) {
  const uaPublicBytes = b64urlToBytes(p256dhB64);
  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 4) throw new Error("invalid_p256dh");
  const authSecret = b64urlToBytes(authB64);
  if (authSecret.length < 16) throw new Error("invalid_auth");

  const ephemeral = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublicBytes = new Uint8Array(await crypto.subtle.exportKey("raw", ephemeral.publicKey));
  const uaPublic = await crypto.subtle.importKey("raw", uaPublicBytes, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaPublic }, ephemeral.privateKey, 256));
  if (ecdhSecret.length !== 32) throw new Error("ecdh_failed");

  const keyInfo = concatBytes(enc.encode("WebPush: info\0"), uaPublicBytes, asPublicBytes);
  const ikm = await hkdf(ecdhSecret, authSecret, keyInfo, 256);
  const cek = await hkdf(ikm, ephemeralSalt, enc.encode("Content-Encoding: aes128gcm\0"), 128);
  const nonce = await hkdf(ikm, ephemeralSalt, enc.encode("Content-Encoding: nonce\0"), 96);

  // Single final record: payload + 0x02 delimiter
  const record = concatBytes(plaintextBytes, new Uint8Array([0x02]));
  const recordSize = 4096;
  if (record.length + 16 > recordSize) throw new Error("payload_too_large");
  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, tagLength: 128 }, aesKey, record));

  const header = new Uint8Array(16 + 4 + 1 + 65);
  header.set(ephemeralSalt, 0);
  new DataView(header.buffer).setUint32(16, recordSize, false);
  header[20] = 65;
  header.set(asPublicBytes, 21);
  return concatBytes(header, ciphertext);
}

async function vapidAuthHeader(endpoint, vapid) {
  const pub = b64urlToBytes(vapid.publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("invalid_vapid_public");
  const jwtHeader = bytesToB64url(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const aud = new URL(endpoint).origin;
  const claims = {
    aud,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: vapid.subject || "https://acc-batch33.onrender.com"
  };
  const jwtClaims = bytesToB64url(enc.encode(JSON.stringify(claims)));
  const signingInput = `${jwtHeader}.${jwtClaims}`;
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: bytesToB64url(pub.slice(1, 33)),
    y: bytesToB64url(pub.slice(33, 65)),
    d: bytesToB64url(b64urlToBytes(vapid.privateKey)),
    ext: false
  };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(signingInput)));
  // WebCrypto ECDSA returns raw r||s (64 bytes) as required by JOSE ES256
  const jwt = `${signingInput}.${bytesToB64url(sig)}`;
  return `vapid t=${jwt}, k=${bytesToB64url(pub)}`;
}

/**
 * Send a Web Push message.
 * @param {{endpoint:string,p256dh:string,auth:string}} subscription
 * @param {object} payload JSON-serializable payload
 * @param {{publicKey:string,privateKey:string,subject?:string}} vapid
 * @param {{ttl?:number,urgency?:string,topic?:string}} [options]
 * @returns {Promise<{ok:boolean,status:number,gone:boolean,error?:string}>}
 */
export async function sendWebPush(subscription, payload, vapid, options = {}) {
  const endpoint = String(subscription && subscription.endpoint || "");
  let url;
  try { url = new URL(endpoint); } catch (_) { return { ok: false, status: 0, gone: true, error: "invalid_endpoint" }; }
  if (url.protocol !== "https:") return { ok: false, status: 0, gone: true, error: "invalid_endpoint" };

  const ttl = Math.max(0, Math.min(Number(options.ttl) || 86400, 2419200));
  const urgency = ["very-low", "low", "normal", "high"].includes(options.urgency) ? options.urgency : "normal";
  try {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const plaintext = enc.encode(JSON.stringify(payload || {}));
    const body = await encryptPayload(plaintext, subscription.p256dh, subscription.auth, salt);
    const authorization = await vapidAuthHeader(endpoint, vapid);
    const headers = {
      "Authorization": authorization,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      "TTL": String(ttl),
      "Urgency": urgency
    };
    if (options.topic) headers["Topic"] = String(options.topic).slice(0, 32);

    let last = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      let response;
      try {
        response = await fetch(endpoint, { method: "POST", headers, body });
      } catch (error) {
        last = { ok: false, status: 0, gone: false, error: "network_error" };
        if (attempt === 0) { await new Promise((r) => setTimeout(r, 400)); continue; }
        return last;
      }
      const status = response.status;
      if (status >= 200 && status < 300) return { ok: true, status, gone: false };
      const gone = status === 404 || status === 410;
      if (!gone && (status === 429 || status >= 500) && attempt === 0) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      return { ok: false, status, gone, error: `http_${status}` };
    }
    return last || { ok: false, status: 0, gone: false, error: "unknown" };
  } catch (error) {
    return { ok: false, status: 0, gone: false, error: String(error && error.message || error).slice(0, 120) };
  }
}

export const _internals = { b64urlToBytes, bytesToB64url, encryptPayload, vapidAuthHeader };
