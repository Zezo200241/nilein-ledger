#!/usr/bin/env python3
"""Neelain pre-push reliability gate. Usage: reliability_gate.py [--root DIR] [--skip-offline]"""
import argparse
import html
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

SITE_HOST = "https://acc-batch33.onrender.com"
PUBLIC_PAGES = ["index.html", "college.html", "students.html", "challenge.html", "wall.html",
                "updates.html", "library.html", "years.html", "contribute.html", "about.html"]
SITEMAP_PATHS = {"/"} | {"/" + p for p in PUBLIC_PAGES if p != "index.html"}
ALL_PAGES = PUBLIC_PAGES + ["admin.html", "reset-password.html"]
SHELL_REQUIRED_HTML = {"/", "/index.html"} | {"/" + p for p in PUBLIC_PAGES if p != "index.html"}
ESC_BASELINE = {("js/app.js", "downloadCounts[r.id]"), ("js/app.js", "countVal")}

PROBE_HTML = r"""<!doctype html><html><head><meta charset="utf-8"><title>probe</title></head><body>
<pre id="out">PENDING</pre>
<script>
(async function(){
  try{
    if(!("serviceWorker" in navigator)) throw new Error("serviceWorker unsupported");
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const deadline=Date.now()+12000;
    let name="", keys=[];
    while(Date.now()<deadline){
      const names=await caches.keys();
      name=names.find(n=>n.indexOf("nilein-shell-")===0)||"";
      if(name){
        const c=await caches.open(name);
        keys=(await c.keys()).map(r=>new URL(r.url).pathname);
        if(keys.length) break;
      }
      await new Promise(r=>setTimeout(r,150));
    }
    document.getElementById("out").textContent=JSON.stringify({ok:true,cacheName:name,count:keys.length,keys:keys});
  }catch(e){
    document.getElementById("out").textContent=JSON.stringify({ok:false,error:String(e&&e.stack||e)});
  }
})();
</script></body></html>"""


def read(path, encoding="utf-8"):
    with open(path, encoding=encoding) as fh:
        return fh.read()


def local_path(ref, base_dir):
    ref = html.unescape(ref.strip())
    if not ref or ref.startswith(("#", "mailto:", "tel:", "javascript:", "data:", "//")):
        return None
    if re.match(r"^[a-z][a-z0-9+.-]*:", ref, re.I):
        return None
    ref = ref.split("#", 1)[0].split("?", 1)[0]
    if not ref:
        return None
    if ref.startswith("/"):
        return os.path.normpath(ref).replace(os.sep, "/")
    joined = os.path.normpath(os.path.join(base_dir, ref)).replace(os.sep, "/")
    if joined.startswith("../"):
        return None
    return "/" + joined.lstrip("./")


def html_refs(path):
    s = read(path)
    refs = set()
    for m in re.finditer(r"""(?:src|href)\s*=\s*["']([^"']+)["']""", s, re.I):
        ref = m.group(1)
        # include src always; href only for link tags / html pages / manifest
        start = s.rfind("<", 0, m.start())
        tag = s[start:m.start() + 1].lower() if start != -1 else ""
        if " href=" in m.group(0).lower() or "href =" in m.group(0).lower() or m.group(0).lower().startswith("href"):
            if "<a " in tag or "<link" in tag:
                refs.add(ref)
        else:
            refs.add(ref)
    return refs


def css_refs(path):
    s = read(path)
    refs = set()
    for m in re.finditer(r"""url\(\s*["']?([^"')]+)["']?\s*\)""", s, re.I):
        refs.add(m.group(1))
    return refs


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/_reliability_probe.html":
            body = PROBE_HTML.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()


class QuietServer(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        exc = sys.exc_info()[1]
        if isinstance(exc, (BrokenPipeError, ConnectionResetError)):
            return
        super().handle_error(request, client_address)


def http_get(url, timeout=10):
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""
    except Exception as e:
        return 0, str(e).encode()


def git(root, *args):
    return subprocess.run(["git", "-C", root, *args], capture_output=True, text=True)


def extract_templates(s):
    """Yield (line, expr) for ${...} inside backtick templates assigned to innerHTML/insertAdjacentHTML/outerHTML."""
    out = []
    pat = re.compile(r"""(?:innerHTML\s*\+?=\s*|insertAdjacentHTML\([^,]+,\s*|outerHTML\s*=\s*)`""")
    for m in pat.finditer(s):
        i = m.end(); depth = 0
        while i < len(s):
            c = s[i]
            if c == "\\":
                i += 2; continue
            if c == "`":
                break
            if s.startswith("${", i):
                depth += 1; i += 2; continue
            if c == "}" and depth > 0:
                depth -= 1
            i += 1
        tmpl = s[m.end():i]
        for e in re.finditer(r"\$\{([^{}]{1,160})\}", tmpl):
            expr = e.group(1).strip()
            line = s[:m.start() + e.start()].count("\n") + 1
            if not re.search(r"esc\w*\(|safeEsc\(|Number\(|encodeURI", expr):
                if re.fullmatch(r"[A-Za-z_$][\w$]*", expr) and expr in ("SHARE_ICON_SVG",):
                    continue
                if re.search(r"\?|===|!==|\+|\b(class|type|icon|label|active)\b", expr) and not re.search(
                    r"\.(title|name|content|message|question|answer|text|body|submitter_name|admin_title|admin_badge|quote|display_name)", expr):
                    continue
                out.append((line, expr.replace("\n", " ")[:120]))
    return out


def check_esc(root, fails, passes):
    st = git(root, "status", "--porcelain").stdout.splitlines()
    changed = []
    untracked = []
    for line in st:
        if not line.strip():
            continue
        code, name = line[:2], line[3:].strip().strip('"')
        if " -> " in name:
            name = name.split(" -> ", 1)[1]
        if not name.endswith(".js"):
            continue
        (untracked if code == "??" else changed).append(name)
    if not changed and not untracked:
        passes.append("esc scan: no JS changes")
        return
    bad = 0
    for rel in sorted(set(changed + untracked)):
        full = os.path.join(root, rel)
        if not os.path.isfile(full):
            continue
        src = read(full)
        if rel in untracked:
            added_idx = set(range(1, src.count("\n") + 2))
        else:
            diff = git(root, "diff", "--unified=0", "HEAD", "--", rel).stdout
            added_idx = set()
            cur = 0
            for dl in diff.splitlines():
                m = re.match(r"@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@", dl)
                if m:
                    cur = int(m.group(1)); continue
                if dl.startswith("+") and not dl.startswith("+++"):
                    added_idx.add(cur); cur += 1
        for line_no, expr in extract_templates(src):
            if (rel, expr) in ESC_BASELINE:
                continue
            if line_no in added_idx or rel in untracked:
                fails.append(f"esc: {rel}:{line_no} unescaped ${{{expr}}}")
                bad += 1
        added_text = src.splitlines() if rel in untracked else [
            l[1:] for l in git(root, "diff", "--unified=0", "HEAD", "--", rel).stdout.splitlines()
            if l.startswith("+") and not l.startswith("+++")
        ]
        for l in added_text:
            if re.search(r"(?:innerHTML|outerHTML)\s*=\s*[A-Za-z_$]", l) and not re.search(r"esc\w*\(|textContent", l):
                if not re.search(r"(?:innerHTML|outerHTML)\s*=\s*(?:esc\w*\()", l):
                    fails.append(f"esc: dynamic variable injected in {rel}: {l.strip()[:100]}")
                    bad += 1
    if not bad:
        passes.append(f"esc scan clean for {len(set(changed + untracked))} changed/new JS file(s)")


def run_chromium(bin_path, url, profile, budget, timeout=75):
    cmd = [bin_path, "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
           "--no-first-run", "--no-default-browser-check", "--disable-background-networking",
           "--disable-component-update", f"--user-data-dir={profile}",
           f"--virtual-time-budget={budget}", "--dump-dom", url]
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return p.stdout, p.stderr
    except subprocess.TimeoutExpired as e:
        return (e.stdout or "") if isinstance(e.stdout, str) else "", "TIMEOUT"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default="/tmp/nilein")
    ap.add_argument("--skip-offline", action="store_true")
    args = ap.parse_args()
    root = os.path.abspath(args.root)
    fails, warns, passes = [], [], []

    def fail(m): fails.append(m)
    def warn(m): warns.append(m)
    def ok(m): passes.append(m)

    if not os.path.isdir(root):
        print("FAIL root not found:", root)
        return 1

    # 1. JS syntax + JSON validity
    js_files = []
    for dirpath, _, files in os.walk(os.path.join(root, "js")):
        for f in sorted(files):
            if f.endswith(".js"):
                js_files.append(os.path.join(dirpath, f))
    syntax_bad = 0
    for jp in sorted(js_files):
        p = subprocess.run(["node", "--check", jp], capture_output=True, text=True)
        if p.returncode != 0:
            fail(f"node --check failed: {os.path.relpath(jp, root)}: {(p.stderr or '').strip().splitlines()[:1]}")
            syntax_bad += 1
    if not syntax_bad:
        ok(f"node --check passed for {len(js_files)} JS file(s)")
    for rel in ("manifest.json", "faq-data.json"):
        p = os.path.join(root, rel)
        if os.path.isfile(p):
            try:
                json.loads(read(p))
                ok(f"valid JSON: {rel}")
            except Exception as e:
                fail(f"invalid JSON {rel}: {e}")
        elif rel == "manifest.json":
            fail("missing manifest.json")

    # 2. parse sw.js
    sw_path = os.path.join(root, "sw.js")
    if not os.path.isfile(sw_path):
        fail("missing sw.js")
        print("FAIL missing sw.js"); return 1
    sw = read(sw_path)
    vm = re.search(r'const\s+VERSION\s*=\s*["\']([^"\']+)["\']', sw)
    version = vm.group(1) if vm else ""
    if not re.match(r"^nilein-shell-v\d+$", version):
        fail(f"sw.js VERSION invalid/absent: {version!r} (expected nilein-shell-vN)")
    if not re.search(r'const\s+CACHE\s*=\s*(?:VERSION\b|["\'][^"\']*["\']\s*\+\s*VERSION)', sw):
        fail("sw.js CACHE is not derived from VERSION")
    sm = re.search(r"const\s+SHELL\s*=\s*\[(.*?)\];", sw, re.S)
    shell = re.findall(r'"([^"]+)"', sm.group(1)) if sm else []
    if not shell:
        fail("sw.js SHELL list missing/empty")
    shell_set = set(shell)
    for item in shell:
        if not item.startswith("/"):
            fail(f"SHELL entry must start with /: {item}")
        disk = os.path.join(root, "index.html" if item == "/" else item.lstrip("/"))
        if not os.path.isfile(disk):
            fail(f"SHELL entry missing on disk: {item}")
    if version and not any(x.startswith("SHELL") for x in fails):
        ok(f"sw.js VERSION={version}, SHELL entries={len(shell)} exist on disk")

    # 3. sitemap
    sm_path = os.path.join(root, "sitemap.xml")
    if not os.path.isfile(sm_path):
        fail("missing sitemap.xml")
    else:
        try:
            tree = ET.parse(sm_path)
            locs = [el.text.strip() for el in tree.iter() if el.tag.endswith("loc") and el.text]
            paths = []
            for loc in locs:
                u = urllib.parse.urlparse(loc)
                if f"{u.scheme}://{u.netloc}" != SITE_HOST:
                    fail(f"sitemap host mismatch: {loc}")
                paths.append(u.path or "/")
            if len(paths) != len(set(paths)):
                fail("sitemap has duplicate URLs")
            missing = SITEMAP_PATHS - set(paths)
            extra = set(paths) - SITEMAP_PATHS
            if missing:
                fail("sitemap missing pages: " + ", ".join(sorted(missing)))
            if extra:
                fail("sitemap unexpected pages: " + ", ".join(sorted(extra)))
            for p in paths:
                if not os.path.isfile(os.path.join(root, "index.html" if p == "/" else p.lstrip("/"))):
                    fail(f"sitemap URL has no file: {p}")
            if not missing and not extra:
                ok(f"sitemap matches {len(paths)} public URLs on {SITE_HOST}")
        except Exception as e:
            fail(f"invalid sitemap.xml: {e}")

    # 4. local server + 404/500 crawl
    handler = lambda *a, **kw: QuietHandler(*a, directory=root, **kw)
    server = QuietServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    base = f"http://127.0.0.1:{port}"
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    def stop_server():
        try:
            server.shutdown(); server.server_close()
        except Exception:
            pass

    local_assets = set()
    try:
        # page status
        for page in ALL_PAGES:
            if not os.path.isfile(os.path.join(root, page)):
                fail(f"missing page {page}")
                continue
            code, body = http_get(f"{base}/{page}")
            if code != 200 or not body:
                fail(f"GET /{page} -> {code}")
        public_asset_refs = set()
        all_asset_refs = set()
        for page in PUBLIC_PAGES + ["admin.html", "reset-password.html"]:
            p = os.path.join(root, page)
            if not os.path.isfile(p):
                continue
            for ref in html_refs(p):
                lp = local_path(ref, "")
                if not lp:
                    continue
                if lp.endswith((".html", "/")):
                    continue
                all_asset_refs.add(lp)
                if page in PUBLIC_PAGES:
                    public_asset_refs.add(lp)
        for css_rel in [r for r in all_asset_refs if r.endswith(".css")]:
            p = os.path.join(root, css_rel.lstrip("/"))
            if os.path.isfile(p):
                for ref in css_refs(p):
                    lp = local_path(ref, os.path.dirname(css_rel.strip("/")))
                    if lp:
                        all_asset_refs.add(lp)
                        if css_rel in public_asset_refs:
                            public_asset_refs.add(lp)
        # manifest icons
        manp = os.path.join(root, "manifest.json")
        if os.path.isfile(manp):
            try:
                man = json.loads(read(manp))
                for icon in man.get("icons", []):
                    src = icon.get("src", "")
                    lp = local_path(src, "")
                    if lp:
                        all_asset_refs.add(lp); public_asset_refs.add(lp)
            except Exception:
                pass
        local_assets = all_asset_refs
        bad_assets = 0
        for rel in sorted(all_asset_refs):
            code, body = http_get(base + urllib.parse.quote(rel))
            if code != 200 or not body:
                fail(f"local asset {rel} -> HTTP {code}")
                bad_assets += 1
        if not bad_assets:
            ok(f"local HTTP crawl: {len(ALL_PAGES)} pages + {len(all_asset_refs)} assets all 200")
        # in-SHELL check (serve shell entries via HTTP while server up)
        for item in shell:
            q = "/" if item == "/" else urllib.parse.quote(item)
            code, body = http_get(base + q)
            if code != 200 or not body:
                fail(f"SHELL entry not served: {item} -> {code}")
        # external fonts dependency
        ext_hits = []
        for rel in [r for r in local_assets if r.endswith(".css")] + ["/" + p for p in PUBLIC_PAGES]:
            p = os.path.join(root, rel.lstrip("/"))
            if os.path.isfile(p):
                txt = read(p)
                if re.search(r"fonts\.googleapis\.com|fonts\.gstatic\.com|@import\s+(?:url\()?['\"]?https?://", txt):
                    ext_hits.append(rel)
        if ext_hits:
            fail("external font/CSS import breaks offline: " + ", ".join(sorted(set(ext_hits))))
        else:
            ok("no external font/CSS imports")
        # SHELL completeness for public pages
        required_shell = set(SHELL_REQUIRED_HTML) | {"/manifest.json"} | set(public_asset_refs)
        missing_shell = sorted(r for r in required_shell if r not in shell_set and
                               (r == "/" or os.path.isfile(os.path.join(root, r.lstrip("/")))))
        if missing_shell:
            fail(f"sw.js SHELL missing {len(missing_shell)} required public asset(s): " + ", ".join(missing_shell[:12]) +
                 (" ..." if len(missing_shell) > 12 else ""))
        else:
            ok(f"sw.js SHELL covers all {len(required_shell)} required public assets")
        # VERSION bump when shell assets changed in git
        st = git(root, "status", "--porcelain").stdout.splitlines()
        changed_shell = []
        for line in st:
            if not line.strip():
                continue
            name = line[3:].strip().strip('"').split(" -> ")[-1]
            if "/" + name in shell_set or name == "index.html" and "/index.html" in shell_set:
                changed_shell.append(name)
        if changed_shell:
            diff_sw = git(root, "diff", "HEAD", "--", "sw.js").stdout
            if "const VERSION" not in diff_sw:
                fail("SHELL assets changed (" + ", ".join(changed_shell[:5]) + ") but sw.js VERSION not bumped")
            else:
                ok("SHELL assets changed and sw.js VERSION bumped")

        # 5. esc scan
        check_esc(root, fails, passes)

        # 6. offline/service worker test
        if args.skip_offline:
            warn("offline Chromium test skipped by --skip-offline (NOT valid for release)")
        else:
            chromium = shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome")
            node_bin = shutil.which("node")
            script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "offline_check.mjs")
            if not chromium:
                fail("chromium not found: cannot run offline cache test")
            elif not node_bin:
                fail("node not found: cannot run offline cache test")
            else:
                stop_server()  # Node helper starts its own server and stops it mid-test
                try:
                    proc = subprocess.run([node_bin, script, "--root", root, "--chromium", chromium],
                                          capture_output=True, text=True, timeout=95)
                    line = next((l for l in proc.stdout.splitlines() if l.startswith("RESULT_JSON:")), None)
                    result = json.loads(line[len("RESULT_JSON:"):]) if line else None
                    if not result:
                        fail("offline helper returned no result: " + (proc.stderr or proc.stdout or "")[-300:])
                    elif not result.get("ok"):
                        fail("offline helper error: " + str(result.get("error", ""))[:240])
                    else:
                        probe = result.get("probe") or {}
                        if not probe.get("ok"):
                            fail("SW probe failed: " + str(probe.get("error", ""))[:200])
                        else:
                            cached = set(probe.get("keys", []))
                            missing_cache = sorted(i for i in shell if i not in cached)
                            if missing_cache:
                                fail("cache missing SHELL entries: " + ", ".join(missing_cache[:10]))
                            else:
                                ok(f"SW active ({probe.get('cacheName')}), precache keys={len(cached)} cover SHELL")
                        direct = result.get("directEntry") or {}
                        if not direct.get("registrations"):
                            fail("direct entry to library.html registers no service worker (offline unavailable on first visit)")
                        else:
                            ok("direct entry to library.html registers a service worker")
                        markers = {"index.html": "محاسبة النيلين", "library.html": "المكتبة الدراسية"}
                        seen = {o.get("page"): o for o in result.get("offline", [])}
                        for page, marker in markers.items():
                            info = seen.get(page) or {}
                            title = str(info.get("title") or "")
                            h1 = str(info.get("h1") or "")
                            if marker in title:
                                ok(f"offline navigation works: {page}")
                            else:
                                fail(f"offline navigation failed for {page}: title={title[:70]!r} h1={h1[:70]!r} navError={info.get('navError')}")
                except subprocess.TimeoutExpired:
                    fail("offline Chromium test timed out")
                except Exception as e:
                    fail("offline Chromium test error: " + str(e)[:200])
    finally:
        stop_server()

    for m in passes:
        print("PASS", m)
    for m in warns:
        print("WARN", m)
    for m in fails:
        print("FAIL", m)
    print(f"RESULT {'FAIL' if fails else 'PASS'} — fails={len(fails)} warnings={len(warns)}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
