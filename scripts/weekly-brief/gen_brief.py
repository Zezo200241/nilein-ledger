#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
بريف الأسبوع — محاسبة النيلين (الدفعة 33)
يجلب أخباراً من مصادر RSS مجانية + أرقام المكتبة من Supabase،
يكتب مسودة عربية بالذكاء الاصطناعي (Gemini)، ويحفظها في جدول briefs كمسودة.

التشغيل:
  python3 gen_brief.py            # توليد + حفظ مسودة
  python3 gen_brief.py --dry-run  # توليد وعرض النص فقط (بدون حفظ)
"""
import json
import os
import re
import sys
import html
import urllib.request
import urllib.error
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(HERE, ".env")
LOG_DIR = os.path.join(HERE, "logs")

UA = "Mozilla/5.0 (compatible; NileinBrief/1.0)"

SOURCES = [
    {
        "name": "AccountingWEB",
        "url": "https://www.accountingweb.co.uk/rss.xml",
        "categories": None,
        "weight": 4,
    },
    {
        "name": "الجزيرة نت",
        "url": "https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9",
        "categories": ["اقتصاد", "اقتصاد وأعمال"],
        "weight": 3,
    },
    {
        "name": "BBC Business",
        "url": "https://feeds.bbci.co.uk/news/business/rss.xml",
        "categories": None,
        "weight": 2,
    },
    {
        "name": "CNBC",
        "url": "https://www.cnbc.com/id/100003114/device/rss/rss.html",
        "categories": None,
        "weight": 2,
    },
    {
        "name": "WSJ Markets",
        "url": "https://feeds.a.dj.com/rss/RSSMarketsMain.xml",
        "categories": None,
        "weight": 1,
    },
]

KEYWORDS = [
    "account", "accounting", "audit", "tax", "finance", "financial", "bank",
    "inflation", "budget", "economy", "economic", "market", "invest", "trade",
    "IFRS", "IAS", "CPA", "ACCA", "firm", "company", "earnings", "currency",
    "محاسب", "محاسبة", "مراجعة", "ضرائب", "ضريبة", "مالية", "بنك", "بنوك",
    "تضخم", "ميزانية", "اقتصاد", "استثمار", "أسواق", "تجارة", "شركات",
    "دولار", "عملة", "صادرات", "واردات", "تمويل", "مصارف",
]

MAX_AGE_DAYS = 9
MAX_CANDIDATES = 10


# ---------------------------------------------------------------- helpers
def load_env(path=ENV_PATH):
    env = {}
    if not os.path.exists(path):
        return env
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def http_get(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def http_json(url, method="GET", payload=None, headers=None, timeout=30):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        # مهم: التمرير المباشر يحافظ على شكل اسم الترويسة (x-brief-key) كما هو
        req.headers[k] = v
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8", "ignore")
            return resp.status, (json.loads(body) if body.strip() else None), dict(resp.headers)
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", "ignore")
        try:
            parsed = json.loads(body) if body.strip() else None
        except Exception:
            parsed = body
        return exc.code, parsed, dict(exc.headers or {})


def clean_text(raw, limit=320):
    if not raw:
        return ""
    text = re.sub(r"<[^>]+>", " ", raw)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:limit].strip()


def parse_feed(source, blob):
    out = []
    try:
        root = ET.fromstring(blob)
    except Exception:
        return out
    items = root.iter("item")
    for node in items:
        title = clean_text(node.findtext("title") or "", 220)
        link = (node.findtext("link") or "").strip()
        desc = clean_text(node.findtext("description") or "", 300)
        pub = node.findtext("pubDate") or ""
        cats = [clean_text(c.text or "", 40) for c in node.findall("category")]
        if not title or not link:
            continue
        published = None
        if pub:
            try:
                published = parsedate_to_datetime(pub)
                if published.tzinfo is None:
                    published = published.replace(tzinfo=timezone.utc)
            except Exception:
                published = None
        if source["categories"] is not None:
            if not any(c in source["categories"] for c in cats):
                continue
        out.append({
            "title": title,
            "url": link,
            "summary": desc,
            "source": source["name"],
            "published": published.isoformat() if published else "",
            "weight": source["weight"],
        })
    return out


def fetch_all():
    def one(src):
        try:
            return parse_feed(src, http_get(src["url"]))
        except Exception as exc:
            print("  ! تعذر جلب", src["name"], ":", exc, file=sys.stderr)
            return []

    with ThreadPoolExecutor(max_workers=len(SOURCES)) as pool:
        chunks = list(pool.map(one, SOURCES))

    now = datetime.now(timezone.utc)
    fresh = []
    seen = set()
    for items in chunks:
        for it in items:
            key = it["title"].lower()
            if key in seen:
                continue
            seen.add(key)
            if it["published"]:
                try:
                    when = datetime.fromisoformat(it["published"])
                    if (now - when).days > MAX_AGE_DAYS:
                        continue
                except Exception:
                    pass
            fresh.append(it)

    def score(it):
        text = (it["title"] + " " + it["summary"]).lower()
        hits = sum(1 for k in KEYWORDS if k.lower() in text)
        recency = 0
        if it["published"]:
            try:
                age = (now - datetime.fromisoformat(it["published"])).total_seconds() / 3600
                recency = max(0, 72 - age) / 24
            except Exception:
                pass
        return hits * 2 + it["weight"] + recency

    scored = []
    for it in fresh:
        text = (it["title"] + " " + it["summary"]).lower()
        hits = sum(1 for k in KEYWORDS if k.lower() in text)
        if hits == 0 and it["weight"] < 4:
            continue
        scored.append((score(it), it))
    scored.sort(key=lambda x: x[0], reverse=True)

    picked, per_source = [], {}
    for _sc, it in scored:
        if per_source.get(it["source"], 0) >= 2:
            continue
        picked.append(it)
        per_source[it["source"]] = per_source.get(it["source"], 0) + 1
        if len(picked) >= MAX_CANDIDATES:
            break
    return picked


# ---------------------------------------------------------------- library stats
def library_stats(env):
    url = env["SUPABASE_URL"].rstrip("/")
    key = env["SUPABASE_KEY"]
    headers = {"apikey": key, "Authorization": "Bearer " + key}

    status, rows, _ = http_json(
        url + "/rest/v1/resources?select=id,title,created_at,subject_id,subjects(name)&status=eq.published&limit=2000",
        headers=headers,
    )
    if status != 200 or not isinstance(rows, list):
        print("  ! تعذر قراءة الموارد:", status, rows, file=sys.stderr)
        rows = []

    counts = {}
    st2, data2, _ = http_json(url + "/rest/v1/rpc/get_resource_download_counts", method="POST",
                              payload={}, headers=headers)
    if st2 == 200 and isinstance(data2, list):
        for row in data2:
            if isinstance(row, dict):
                rid = row.get("resource_id") or row.get("id")
                cnt = row.get("download_count") or row.get("downloads") or row.get("count") or 0
                if rid:
                    counts[str(rid)] = int(cnt or 0)

    subject_names = {}
    st3, data3, _ = http_json(url + "/rest/v1/subjects?select=id,name&limit=500", headers=headers)
    if st3 == 200 and isinstance(data3, list):
        for row in data3:
            if isinstance(row, dict) and row.get("id"):
                subject_names[str(row["id"])] = row.get("name") or ""

    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    added = 0
    total_dl = 0
    top_title, top_dl = "", 0
    by_subject = {}
    subjects = set()
    for row in rows:
        created = row.get("created_at") or ""
        try:
            if datetime.fromisoformat(created.replace("Z", "+00:00")) >= week_ago:
                added += 1
        except Exception:
            pass
        dl = counts.get(str(row.get("id")), 0)
        total_dl += dl
        if dl > top_dl:
            top_dl, top_title = dl, row.get("title") or ""
        subj = ((row.get("subjects") or {}) or {}).get("name") or subject_names.get(str(row.get("subject_id")), "")
        if subj:
            subjects.add(subj)
            by_subject[subj] = by_subject.get(subj, 0) + dl

    top_subject, top_subject_dl = "", 0
    for name, val in by_subject.items():
        if val > top_subject_dl:
            top_subject, top_subject_dl = name, val

    return {
        "total": len(rows),
        "added_this_week": added,
        "total_downloads": total_dl,
        "top_file": top_title,
        "top_file_downloads": top_dl,
        "top_subject": top_subject,
        "subjects_count": len(subjects),
    }


# ---------------------------------------------------------------- AI
PROMPT_TEMPLATE = """أنت محرر محتوى أكاديمي لمنصة طلابية سودانية: كلية التجارة، قسم المحاسبة، جامعة النيلين — الدفعة 33.

اكتب «بريف الأسبوع» بالعربية الفصحى المبسطة للطلاب، في أربعة أقسام بهذا الترتيب وبالعناوين كما هي حرفياً:

أرقام المكتبة
(جملتان أو ثلاث عن أرقام الأسبوع المعطاة فقط)

أخبار ومستجدات
(3 نقاط تبدأ كل واحدة بـ«• » وتلخّص خبراً واحداً من القائمة المعطاة، وفي نهاية كل نقطة بين قوسين اسم المصدر فقط)

زاوية مهنية
(فقرة قصيرة 60–90 كلمة عن مهارة أو شهادة مهنية في المحاسبة مثل CPA/ACCA/IFRS أو التدريب العملي)

نصيحة الأسبوع
(سطران أو ثلاثة نصيحة مذاكرة عملية وقابلة للتنفيذ هذا الأسبوع)

قواعد صارمة:
- استخدم فقط الأخبار الموجودة في القائمة أدناه. لا تخترع خبراً أو تاريخاً أو رقماً أو اسماً غير موجود.
- لا تنسخ العنوان الإنجليزي كما هو؛ لخّصه بالعربية.
- لا تذكر تواريخ الأخبار، ولا روابط، ولا تعداداً مرقماً، ولا إيموجي، ولا عناوين فرعية غير العناوين الأربعة.
- إجمالي النص بين 220 و340 كلمة.
- لا تخاطب القارئ بصيغة «عزيزي» ولا تكتب توقيعاً ولا تحية ختامية.

أرقام الأسبوع:
- إجمالي الملفات في المكتبة: {total}
- ملفات مضافة هذا الأسبوع: {added}
- إجمالي التنزيلات: {downloads}
- الملف الأكثر تنزيلاً: {top_file} ({top_dl} تنزيلاً)
- أكثر المواد نشاطاً: {top_subject}
- عدد المواد الدراسية: {subjects}

قائمة الأخبار المتاحة (اختر منها فقط):
{news}
"""


def build_prompt(stats, news):
    lines = []
    for i, it in enumerate(news, 1):
        when = it["published"][:10] if it["published"] else "غير محدد"
        lines.append("%d) [%s | %s] %s — %s" % (i, it["source"], when, it["title"], it["summary"][:200]))
    return PROMPT_TEMPLATE.format(
        total=stats["total"],
        added=stats["added_this_week"],
        downloads=stats["total_downloads"],
        top_file=stats["top_file"] or "—",
        top_dl=stats["top_file_downloads"],
        top_subject=stats["top_subject"] or "—",
        subjects=stats["subjects_count"],
        news="\n".join(lines) if lines else "لا توجد أخبار متاحة هذا الأسبوع — اكتب في قسم الأخبار سطراً واحداً: «لا مستجدات بارزة هذا الأسبوع».",
    )


def call_gemini(env, prompt, temperature=0.55):
    url = "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s" % (
        env.get("GEMINI_MODEL", "gemini-3.5-flash-lite"), env["GEMINI_API_KEY"])
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "maxOutputTokens": 1400,
            "temperature": temperature,
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {
                    "title": {"type": "STRING"},
                    "body": {"type": "STRING"},
                },
                "required": ["title", "body"],
            },
        },
    }
    status, data, _ = http_json(url, method="POST", payload=payload, timeout=90)
    if status != 200:
        raise RuntimeError("Gemini HTTP %s: %s" % (status, str(data)[:400]))
    text = data["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(text)
    return parsed, data.get("usageMetadata", {})


SECTION_TITLES = ["أرقام المكتبة", "أخبار ومستجدات", "زاوية مهنية", "نصيحة الأسبوع"]


def validate(parsed):
    problems = []
    body = (parsed.get("body") or "").strip()
    title = (parsed.get("title") or "").strip()
    if not title:
        problems.append("لا عنوان")
    if len(body) < 380:
        problems.append("النص قصير جداً (%d حرفاً)" % len(body))
    if len(body) > 3200:
        problems.append("النص طويل جداً (%d حرفاً)" % len(body))
    for sec in SECTION_TITLES:
        if sec not in body:
            problems.append("قسم ناقص: " + sec)
    if "http" in body:
        problems.append("يحتوي روابط")
    return problems, title, body


# ---------------------------------------------------------------- save
def save_draft(env, title, body, stats, news, meta):
    url = env["SUPABASE_URL"].rstrip("/") + "/rest/v1/briefs"
    key = env["SUPABASE_KEY"]
    today = datetime.now(timezone.utc)
    week_start = (today - timedelta(days=today.weekday())).date().isoformat()
    payload = {
        "title": title,
        "body": body,
        "week_start": week_start,
        "status": "draft",
        "stats": {
            "generated_by": "gemini",
            "generated_at": today.isoformat(),
            "model": env.get("GEMINI_MODEL", ""),
            "numbers": stats,
            "sources": [{"title": it["title"][:120], "url": it["url"], "name": it["source"]} for it in news],
            "usage": meta,
        },
    }
    headers = {
        "apikey": key,
        "Authorization": "Bearer " + key,
        "x-brief-key": env.get("BRIEF_TOKEN", ""),
        "Prefer": "return=minimal",
    }
    status, data, _ = http_json(url, method="POST", payload=payload, headers=headers)
    return status, data, week_start


# ---------------------------------------------------------------- main
def main():
    dry = "--dry-run" in sys.argv
    env = load_env()
    missing = [k for k in ("GEMINI_API_KEY", "SUPABASE_URL", "SUPABASE_KEY") if not env.get(k)]
    if missing:
        print("ناقص في .env:", ", ".join(missing))
        return 2

    print("→ جلب الأخبار…")
    news = fetch_all()
    print("  أخبار مرشحة:", len(news))
    for it in news[:6]:
        print("   -", it["source"], "|", it["title"][:70])

    print("→ قراءة أرقام المكتبة…")
    stats = library_stats(env)
    print("  ", stats)

    prompt = build_prompt(stats, news)
    parsed, meta = None, {}
    problems = ["لم يُنفَّذ"]
    for attempt in range(1, 3):
        print("→ توليد النص (محاولة %d)…" % attempt)
        parsed, meta = call_gemini(env, prompt, temperature=0.55 if attempt == 1 else 0.35)
        problems, title, body = validate(parsed)
        if not problems:
            break
        print("  ! مشاكل:", problems)
        prompt = prompt + "\n\nملاحظة المحرر: التزم بالقيود الناقصة: " + "; ".join(problems)

    if problems:
        print("فشل التوليد:", problems)
        return 3

    body = body.strip()
    AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو",
                 "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
    now_ar = datetime.now(timezone.utc)
    title = "بريف الأسبوع — %d %s %d" % (now_ar.day, AR_MONTHS[now_ar.month - 1], now_ar.year)
    print("\n=== العنوان ===\n" + title + "\n\n=== النص ===\n" + body + "\n")
    print("tokens:", meta)

    if dry:
        print("(dry-run: لم يُحفظ شيء)")
        return 0

    status, data, week_start = save_draft(env, title, body, stats, news, meta)
    os.makedirs(LOG_DIR, exist_ok=True)
    with open(os.path.join(LOG_DIR, week_start + ".json"), "w", encoding="utf-8") as fh:
        json.dump({"status": status, "response": data, "title": title, "body": body,
                   "stats": stats, "news": news}, fh, ensure_ascii=False, indent=2)

    if status in (200, 201):
        print("✅ حُفظت مسودة للأسبوع", week_start)
        return 0
    if status == 409 or (isinstance(data, dict) and data.get("code") == "23505"):
        print("ℹ️ توجد مسودة لهذا الأسبوع بالفعل — لم يُضف جديد.")
        return 0
    print("❌ فشل الحفظ:", status, str(data)[:400])
    return 4


if __name__ == "__main__":
    sys.exit(main())
