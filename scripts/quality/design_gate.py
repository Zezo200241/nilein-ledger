#!/usr/bin/env python3
"""Neelain design-system gate. Usage: design_gate.py [--root DIR] [--strict]"""
import argparse
import collections
import os
import re
import subprocess
import sys

SCOPE_PAGES = ["index.html", "library.html", "years.html", "contribute.html", "updates.html", "about.html", "guide.html"]
REF_PAGES = ["college.html", "challenge.html", "students.html", "wall.html"]
ALL_PAGES = SCOPE_PAGES + REF_PAGES
CSS_ORDER = ["css/styles.css", "css/polish.css", "css/modern.css", "css/design-v2.css"]

BASE_IMPORTANT = {
    "css/styles.css": 159, "css/modern.css": 12, "css/design-v2.css": 4,
    "index.html": 21, "library.html": 1, "contribute.html": 1, "admin.html": 1,
}
BASE_IMPORTANT_TOTAL = 199
BASE_INLINE_STYLE = {"index.html": 4, "library.html": 2, "contribute.html": 2, "admin.html": 2, "reset-password.html": 1}
BASE_COLORS = {"css/styles.css": 281, "css/modern.css": 288, "css/design-v2.css": 236, "css/polish.css": 7}
BASE_RADII = {"css/styles.css": 86, "css/modern.css": 90, "css/design-v2.css": 27, "css/polish.css": 3}
BASE_JS_IMPORTANT = {"js/nilein-contrib.js": 8}
BASE_DOCK_PAGES = {"index.html", "years.html", "contribute.html", "updates.html", "about.html", "college.html"}
CORE_NAV = ["years.html", "library.html", "contribute.html", "updates.html", "about.html"]


def read(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def strip_comment_blocks(text):
    return re.sub(r"/\*.*?\*/", "", text, flags=re.S)


def count_raw_colors(text):
    n = 0
    for line in text.splitlines():
        line = re.sub(r"/\*.*?\*/", "", line)
        if re.match(r"^\s*--[\w-]+\s*:", line) or line.strip().startswith(("*", "//")):
            continue
        n += len(re.findall(r"#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(", line))
    return n


def count_raw_radii(text):
    n = 0
    for line in text.splitlines():
        line = re.sub(r"/\*.*?\*/", "", line)
        if re.match(r"^\s*--[\w-]+\s*:", line) or line.strip().startswith(("*", "//")):
            continue
        for m in re.finditer(r"border-radius\s*:\s*([^;}]+)", line):
            for part in m.group(1).split("/"):
                v = part.strip().strip("!").lower()
                if not v or v in ("0", "50%", "inherit", "initial", "unset") or "var(" in v or "calc(" in v:
                    continue
                n += 1
    return n


def git_added_lines(root):
    """Return {relpath: [added line, ...]} for tracked diffs and untracked HTML/CSS/JS."""
    added = collections.defaultdict(list)
    try:
        status = subprocess.run(["git", "-C", root, "status", "--porcelain"], capture_output=True, text=True, check=True).stdout
    except Exception:
        return added
    for line in status.splitlines():
        if not line.strip():
            continue
        code, name = line[:2], line[3:].strip().strip('"')
        if " -> " in name:
            name = name.split(" -> ", 1)[1]
        low = name.lower()
        if not low.endswith((".css", ".html", ".js")):
            continue
        if code == "??":
            path = os.path.join(root, name)
            if os.path.isfile(path):
                added[name] = read(path).splitlines()
            continue
        diff = subprocess.run(
            ["git", "-C", root, "diff", "--unified=0", "HEAD", "--", name],
            capture_output=True, text=True,
        ).stdout
        for dline in diff.splitlines():
            if dline.startswith("+") and not dline.startswith("+++"):
                added[name].append(dline[1:])
    return added


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default="/tmp/nilein")
    ap.add_argument("--strict", action="store_true", help="fail on baseline nav/dock debt too")
    args = ap.parse_args()
    root = os.path.abspath(args.root)

    fails, warns, passes = [], [], []

    def fail(msg):
        fails.append(msg)

    def warn(msg):
        warns.append(msg)

    def ok(msg):
        passes.append(msg)

    if not os.path.isdir(root):
        print("FAIL root not found:", root)
        return 1

    # 1. !important budget
    total_imp = 0
    imp_counts = {}
    for dirpath, _, files in os.walk(root):
        norm_dir = dirpath.replace(os.sep, "/")
        if any(part in dirpath for part in (".git", ".backup_stage1", "node_modules", "docs")) or "/vendor" in norm_dir:
            continue
        for fn in files:
            if not fn.endswith((".css", ".html", ".js")):
                continue
            full = os.path.join(dirpath, fn)
            rel = os.path.relpath(full, root).replace(os.sep, "/")
            text = read(full)
            if fn.endswith(".js"):
                c = len(re.findall(r"setProperty\([^)]*['\"]important['\"]", text))
                if c:
                    imp_counts[rel] = c
                continue
            c = len(re.findall(r"!important", text))
            if c or rel.endswith(".css"):
                imp_counts[rel] = c
    for rel, c in sorted(imp_counts.items()):
        base = BASE_IMPORTANT.get(rel)
        if rel.endswith(".js"):
            base = BASE_JS_IMPORTANT.get(rel)
        if c > (base or 0):
            fail(f"important: {rel} = {c} > baseline {base or 0}")
        elif rel.endswith(".css") or rel in BASE_IMPORTANT:
            total_imp += c
    if total_imp > BASE_IMPORTANT_TOTAL:
        fail(f"important total = {total_imp} > baseline {BASE_IMPORTANT_TOTAL}")
    if not any(x.startswith("important") for x in fails):
        ok(f"important budget: {total_imp}/{BASE_IMPORTANT_TOTAL} (no file over baseline)")

    # 2. inline <style> blocks
    for page in SCOPE_PAGES + REF_PAGES + ["admin.html", "reset-password.html"]:
        p = os.path.join(root, page)
        if not os.path.isfile(p):
            continue
        n = len(re.findall(r"<style\b", read(p), flags=re.I))
        if n > BASE_INLINE_STYLE.get(page, 0):
            fail(f"inline style blocks: {page} = {n} > baseline {BASE_INLINE_STYLE.get(page, 0)}")
    if not any("inline style blocks" in x for x in fails):
        ok("inline style blocks within baseline")

    # 3. raw colors & radii budgets in css
    for rel in CSS_ORDER:
        p = os.path.join(root, rel)
        if not os.path.isfile(p):
            fail(f"missing stylesheet {rel}")
            continue
        text = read(p)
        c = count_raw_colors(text)
        r = count_raw_radii(text)
        if c > BASE_COLORS.get(rel, 0):
            fail(f"raw colors: {rel} = {c} > baseline {BASE_COLORS.get(rel, 0)} (use var(--...))")
        if r > BASE_RADII.get(rel, 0):
            fail(f"raw radii: {rel} = {r} > baseline {BASE_RADII.get(rel, 0)} (use var(--v2-...))")
    if not any("raw colors" in x or "raw radii" in x for x in fails):
        ok("raw color/radius debt within baseline")

    # 4. external fonts/imports
    ext = []
    for p in [os.path.join(root, x) for x in CSS_ORDER + SCOPE_PAGES]:
        if not os.path.isfile(p):
            continue
        text = read(p)
        seen = set()
        for m in re.finditer(r"fonts\.googleapis\.com|fonts\.gstatic\.com|@import\s+(?:url\()?['\"]?https?://", text):
            line = text[:m.start()].count("\n") + 1
            if line not in seen:
                seen.add(line)
                ext.append(f"{os.path.relpath(p, root)}:{line}")
    if ext:
        fail("external font/CSS dependency: " + ", ".join(ext))
    else:
        ok("no external font imports")

    # 5. tokens exist
    d2 = read(os.path.join(root, "css/design-v2.css")) if os.path.isfile(os.path.join(root, "css/design-v2.css")) else ""
    st = read(os.path.join(root, "css/styles.css")) if os.path.isfile(os.path.join(root, "css/styles.css")) else ""
    miss_tok = [t for t in ("--v2-radius", "--v2-radius-sm", "--v2-pill", "--v2-measure") if t not in d2]
    miss_tok += [t for t in ("--bg", "--surface", "--text", "--muted", "--line", "--emerald", "--cyan", "--blue") if t not in st]
    if miss_tok:
        fail("missing design tokens: " + ", ".join(miss_tok))
    else:
        ok("canonical tokens present")

    # 6. pages: CSS order, RTL, header, nav, dock
    nav_sets = {}
    for page in SCOPE_PAGES:
        p = os.path.join(root, page)
        if not os.path.isfile(p):
            fail(f"missing page {page}")
            continue
        s = read(p)
        # stylesheet order
        links = re.findall(r'<link[^>]+rel=["\']stylesheet["\'][^>]*href=["\']([^"\']+)', s, re.I)
        links += re.findall(r'<link[^>]+href=["\']([^"\']+)["\'][^>]*rel=["\']stylesheet["\']', s, re.I)
        links = [re.sub(r"\?.*$", "", h).lstrip("./") for h in links]
        if links[:4] != CSS_ORDER:
            fail(f"{page}: CSS layer order {links[:4]} != {CSS_ORDER}")
        if not re.search(r'<html[^>]+lang=["\']ar["\'][^>]*dir=["\']rtl["\']', s, re.I):
            fail(f"{page}: missing html lang=ar dir=rtl")
        for need in ('name="viewport"', 'id="navLinks"', 'id="menuToggle"', 'id="themeToggle"'):
            if need not in s:
                fail(f"{page}: missing header requirement {need}")
        # nav links
        m = re.search(r'<div[^>]+id="navLinks"[^>]*>(.*?)</div>', s, re.S)
        links_nav = re.findall(r'<a\b[^>]*href="([^"]+)"', m.group(1)) if m else []
        norm = []
        for h in links_nav:
            base = h.split("#")[0].split("?")[0].lstrip("./")
            if h.startswith("#"):
                base = page
            norm.append(base or page)
        nav_sets[page] = tuple(sorted(set(norm)))
        for req in CORE_NAV:
            if req not in norm:
                fail(f"{page}: nav missing required link {req}")
        if page not in norm:
            fail(f"{page}: nav has no self/home link resolving to {page}")
        for h in links_nav:
            if h.startswith(("#", "http://", "https://", "mailto:", "tel:")):
                continue
            target = h.split("#")[0].split("?")[0]
            if target and not os.path.isfile(os.path.join(root, target)):
                fail(f"{page}: nav link target missing: {h}")
        # bottom dock module
        has_modern = "js/modern.js" in s
        if page in BASE_DOCK_PAGES and not has_modern:
            fail(f"{page}: lost js/modern.js bottom navigation")
        if page == "library.html" and not has_modern:
            msg = "library.html: no js/modern.js bottom navigation (baseline debt)"
            (fail if args.strict else warn)(msg)
    for page in REF_PAGES:
        p = os.path.join(root, page)
        if not os.path.isfile(p):
            continue
        s = read(p)
        m = re.search(r'<div[^>]+id="navLinks"[^>]*>(.*?)</div>', s, re.S)
        links_nav = re.findall(r'<a\b[^>]*href="([^"]+)"', m.group(1)) if m else []
        nav_sets[page] = tuple(sorted({re.sub(r"[?#].*$", "", h).lstrip("./") or page for h in links_nav}))
    if not any(x.startswith(tuple(SCOPE_PAGES)) for x in fails):
        ok("six scope pages: CSS layers, RTL, header and core nav valid")
    if len(set(nav_sets.values())) > 1:
        counts = collections.Counter(nav_sets.values())
        common, _ = counts.most_common(1)[0]
        drift = [p for p, v in sorted(nav_sets.items()) if v != common]
        msg = "nav drift across pages: " + ", ".join(drift) + " (canonical " + str(len(common)) + " links)"
        (fail if args.strict else warn)(msg)
    else:
        ok("header nav identical across pages")

    # 7. added-lines regression checks
    added = git_added_lines(root)
    for rel, lines in added.items():
        if rel.endswith(".css"):
            for i, l in enumerate(lines, 1):
                code = re.sub(r"/\*.*?\*/", "", l)
                if not code.strip() or re.match(r"^\s*--[\w-]+\s*:", code):
                    continue
                if "!important" in code:
                    fail(f"added !important in {rel}: {l.strip()[:90]}")
                if re.search(r"#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(", code):
                    fail(f"added raw color in {rel}: {l.strip()[:90]} (use tokens)")
                for m in re.finditer(r"border-radius\s*:\s*([^;}]+)", code):
                    for part in m.group(1).split("/"):
                        v = part.strip().lower()
                        if v and v not in ("0", "50%", "inherit", "initial", "unset") and "var(" not in v and "calc(" not in v:
                            fail(f"added raw radius in {rel}: {l.strip()[:90]} (use var(--v2-...))")
        elif rel.endswith(".html"):
            for l in lines:
                if re.search(r"<style\b", l, re.I):
                    fail(f"added inline <style> in {rel}")
                if re.search(r'style\s*=\s*["\'][^"\']+["\']', l, re.I):
                    fail(f"added inline style attribute in {rel}: {l.strip()[:90]}")
    if added:
        ok(f"diff regression check ran on {len(added)} changed file(s)")
    else:
        ok("no working-tree HTML/CSS/JS changes to diff-scan")

    # result
    for line in passes:
        print("PASS", line)
    for line in warns:
        print("WARN", line)
    for line in fails:
        print("FAIL", line)
    print(f"RESULT {'FAIL' if fails else 'PASS'} — fails={len(fails)} warnings={len(warns)}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
