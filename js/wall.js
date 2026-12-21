/* ============================================================
   NILEIN — جدار الدفعة (v2)
   صور ومواقف الطلاب: تُرفع الصورة إلى bucket "wall" ثم يُسجَّل
   المنشور بحالة pending، ولا يظهر للزوار حتى يوافق المشرف.
   الإعجابات: RPC wall_toggle_like + عدّاد من العرض wall_like_counts.
   ============================================================ */
(() => {
  "use strict";

  const section = document.getElementById("wall");
  if (!section) return;

  const gridEl = document.getElementById("wallGrid");
  const emptyEl = document.getElementById("wallEmpty");
  const openBtn = document.getElementById("wallOpenBtn");
  const dialog = document.getElementById("wallDialog");
  const closeBtn = document.getElementById("wallCloseBtn");
  const form = document.getElementById("wallForm");
  const nameEl = document.getElementById("wallName");
  const captionEl = document.getElementById("wallCaption");
  const fileEl = document.getElementById("wallFile");
  const statusEl = document.getElementById("wallStatus");
  const submitBtn = document.getElementById("wallSubmitBtn");

  const MAX_BYTES = 3 * 1024 * 1024;
  const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const LIKED_KEY = "nilein_wall_liked_v1";
  const DEVICE_KEY = "nilein_device_v1";

  let db = null;
  try {
    if (window.supabase && window.NILEIN_SUPABASE_URL && window.NILEIN_SUPABASE_KEY) {
      db = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
    }
  } catch (_) { db = null; }

  /* ------------------------- أدوات صغيرة */
  function deviceId() {
    try {
      let id = localStorage.getItem(DEVICE_KEY);
      if (!id || id.length < 8) {
        id = (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : "dev-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(DEVICE_KEY, id);
      }
      return id.slice(0, 64);
    } catch (_) { return "dev-fallback-0001"; }
  }

  function likedSet() {
    try {
      const raw = JSON.parse(localStorage.getItem(LIKED_KEY) || "[]");
      return new Set(Array.isArray(raw) ? raw : []);
    } catch (_) { return new Set(); }
  }
  function saveLiked(set) {
    try { localStorage.setItem(LIKED_KEY, JSON.stringify(Array.from(set).slice(-300))); } catch (_) {}
  }

  function showStatus(msg, bad) {
    if (!statusEl) return;
    statusEl.hidden = !msg;
    statusEl.textContent = msg || "";
    statusEl.classList.toggle("is-bad", !!bad);
    statusEl.style.color = bad ? "#b91c1c" : "";
  }

  function arDate(value) {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    try { return d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" }); } catch (_) { return ""; }
  }

  function arCount(n) {
    const v = Number(n) || 0;
    try { return v.toLocaleString("en-US"); } catch (_) { return String(v); }
  }

  function publicUrl(path) {
    if (!db || !path) return "";
    const res = db.storage.from("wall").getPublicUrl(path);
    return (res && res.data && res.data.publicUrl) || "";
  }

  /* ------------------------- الإعجاب */
  async function toggleLike(postId, btn, countEl) {
    if (!db || btn.disabled) return;
    const liked = likedSet();
    const wasLiked = liked.has(postId);
    btn.disabled = true;
    btn.classList.add("is-busy");
    const { data, error } = await db.rpc("wall_toggle_like", { p_post: postId, p_device: deviceId() });
    btn.classList.remove("is-busy");
    btn.disabled = false;
    if (error) {
      btn.classList.toggle("is-liked", wasLiked);
      return;
    }
    const nowLiked = !wasLiked;
    if (nowLiked) liked.add(postId); else liked.delete(postId);
    saveLiked(liked);
    btn.classList.toggle("is-liked", nowLiked);
    btn.setAttribute("aria-pressed", String(nowLiked));
    btn.setAttribute("aria-label", nowLiked ? "إلغاء الإعجاب" : "أعجبني");
    if (countEl) countEl.textContent = arCount(data);
  }

  /* ------------------------- العرض */
  function renderCards(rows, counts) {
    if (!gridEl) return;
    gridEl.innerHTML = "";
    const list = (rows || []).filter((r) => r && r.image_path);
    if (!list.length) {
      if (emptyEl) emptyEl.hidden = false;
      gridEl.hidden = true;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;
    gridEl.hidden = false;
    const liked = likedSet();

    list.forEach((row) => {
      const fig = document.createElement("figure");
      fig.className = "nx-wall-card";

      const media = document.createElement("div");
      media.className = "nx-wall-media";

      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = row.caption ? String(row.caption).slice(0, 80) : "صورة من جدار الدفعة";
      const src = publicUrl(row.image_path);
      const bg = 'url("' + String(src).replace(/"/g, "%22") + '")';
      media.style.backgroundImage = bg;
      img.src = src;
      img.addEventListener("error", () => { fig.remove(); });
      const blur = document.createElement("span");
      blur.className = "nx-wall-blur";
      blur.setAttribute("aria-hidden", "true");
      blur.style.backgroundImage = bg;
      media.appendChild(blur);
      media.appendChild(img);

      const isLiked = liked.has(row.id);
      const likeBtn = document.createElement("button");
      likeBtn.type = "button";
      likeBtn.className = "nx-like-btn" + (isLiked ? " is-liked" : "");
      likeBtn.setAttribute("aria-pressed", String(isLiked));
      likeBtn.setAttribute("aria-label", isLiked ? "إلغاء الإعجاب" : "أعجبني");
      likeBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z"/></svg><span>0</span>';
      const countEl = likeBtn.querySelector("span");
      countEl.textContent = arCount((counts && counts[row.id]) || 0);
      likeBtn.addEventListener("click", () => toggleLike(row.id, likeBtn, countEl));
      media.appendChild(likeBtn);

      const cap = document.createElement("figcaption");
      const meta = document.createElement("div");
      meta.className = "nx-wall-meta";
      const who = document.createElement("strong");
      who.textContent = row.name || "طالب من الدفعة";
      const when = document.createElement("time");
      when.dateTime = row.created_at || "";
      when.textContent = arDate(row.created_at);
      meta.append(who, when);
      cap.appendChild(meta);
      if (row.caption) {
        const p = document.createElement("p");
        p.textContent = row.caption;
        cap.appendChild(p);
      }

      fig.append(media, cap);
      gridEl.appendChild(fig);
    });
  }

  async function loadWall() {
    if (!gridEl) return;
    if (!db) {
      gridEl.innerHTML = '<p class="nx-loading">الجدار يظهر عند الاتصال بالخادم.</p>';
      return;
    }
    gridEl.innerHTML = '<p class="nx-loading">جارٍ تحميل الجدار...</p>';
    const posts = db.from("wall_posts")
      .select("id,name,caption,image_path,created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(30);
    const counts = db.from("wall_like_counts").select("post_id,likes").limit(500);
    const [postRes, countRes] = await Promise.all([posts, counts]);

    if (postRes.error) {
      gridEl.innerHTML = '<p class="nx-loading">تعذّر تحميل الجدار الآن.</p>';
      return;
    }
    const map = {};
    if (!countRes.error) {
      (countRes.data || []).forEach((r) => { map[r.post_id] = Number(r.likes) || 0; });
    }
    renderCards(postRes.data, map);
  }

  /* ------------------------- نافذة المشاركة */
  function openDialog() {
    if (!dialog) return;
    showStatus("");
    dialog.showModal();
  }
  function closeDialog() {
    if (!dialog) return;
    dialog.close();
  }

  openBtn?.addEventListener("click", openDialog);
  closeBtn?.addEventListener("click", closeDialog);
  dialog?.addEventListener("click", (e) => {
    if (e.target === dialog) closeDialog();
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!db) { showStatus("تعذّر الاتصال بالخادم، حاول لاحقاً.", true); return; }

    const name = String(nameEl?.value || "").trim();
    const caption = String(captionEl?.value || "").trim();
    const file = fileEl?.files && fileEl.files[0];

    if (name.length < 2) { showStatus("اكتب اسمك (حرفان على الأقل).", true); return; }
    if (!file && caption.length < 3) { showStatus("أضف صورة أو اكتب تعليقاً قصيراً على الأقل.", true); return; }
    if (file && !OK_TYPES.includes(file.type)) { showStatus("الصيغة غير مدعومة: استخدم JPG أو PNG أو WebP.", true); return; }
    if (file && file.size > MAX_BYTES) { showStatus("حجم الصورة أكبر من 3 ميجابايت. اختر صورة أصغر.", true); return; }

    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "جارٍ الإرسال…"; }
    showStatus("جارٍ رفع الصورة…");

    let path = null;
    try {
      if (file) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        path = "wall/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
        const up = await db.storage.from("wall").upload(path, file, { contentType: file.type, upsert: false });
        if (up.error) throw up.error;
      }
      const ins = await db.from("wall_posts").insert({
        name: name.slice(0, 40),
        caption: caption ? caption.slice(0, 280) : null,
        image_path: path,
        status: "pending"
      });
      if (ins.error) throw ins.error;
      if (window.NXTrack) window.NXTrack("wall-post");

      showStatus("تم الإرسال ✔ سيظهر منشورك بعد مراجعة المشرفين.");
      form.reset();
      setTimeout(() => {
        closeDialog();
        showStatus("");
      }, 2600);
    } catch (err) {
      if (path) { try { await db.storage.from("wall").remove([path]); } catch (_) {} }
      showStatus("تعذّر الإرسال: " + ((err && err.message) || "حاول لاحقاً"), true);
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "أرسل للمراجعة"; }
    }
  });

  loadWall();
})();
