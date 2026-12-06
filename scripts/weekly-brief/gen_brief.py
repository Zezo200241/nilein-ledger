#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
بريف الأسبوع — محاسبة النيلين (الدفعة 33)
أخبار مهنة المحاسبة + مهارات وسوق العمل + اقتصاد السودان، من مصادر RSS مجانية،
يكتبها Gemini بالعربية ويحفظها في جدول briefs كمسودة يراجعها المشرف.

التشغيل:
  python3 gen_brief.py            # توليد + حفظ مسودة
  python3 gen_brief.py --dry-run  # معاينة بدون حفظ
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

# topic: أين يُعرض الخبر في البريف
SOURCES = [
    {
        "name": "AccountingWEB",
        "url": "https://www.accountingweb.co.uk/rss.xml",
        "topic": "profession",
        "categories": None,
        "weight": 4,
    },
    {
        "name": "بنك السودان المركزي",
        "url": "https://cbos.gov.sd/ar/rss.xml",
        "topic": "sudan",
        "categories": None,
        "weight": 4,
    },
    {
        "name": "وزارة المالية",
        "url": "https://mof.gov.sd/feed/",
        "topic": "sudan",
        "categories": None,
        "weight": 4,
    },
    {
        "name": "الجزيرة نت",
        "url": "https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9",
        "topic": "sudan",
        "categories": ["اقتصاد", "اقتصاد وأعمال"],
        "weight": 3,
    },
    {
        "name": "BBC Business",
        "url": "https://feeds.bbci.co.uk/news/business/rss.xml",
        "topic": "skills",
        "categories": None,
        "weight": 1,
    },
    {
        "name": "CNBC",
        "url": "https://www.cnbc.com/id/100003114/device/rss/rss.html",
        "topic": "skills",
        "categories": None,
        "weight": 1,
    },
]

# كلمات تدل على صلة الخبر بالمحاسبة/المال/الاقتصاد
KEYWORDS = [
    "account", "accounting", "audit", "tax", "finance", "financial", "bank",
    "inflation", "budget", "economy", "market", "invest", "IFRS", "IAS",
    "CPA", "ACCA", "payroll", "bookkeeping", "ERP", "AI", "software",
    "محاسب", "محاسبة", "مراجعة", "ضرائب", "ضريبة", "مالية", "بنك", "بنوك",
    "تضخم", "ميزانية", "اقتصاد", "استثمار", "أسواق", "تجارة", "شركات",
    "دولار", "عملة", "صادرات", "واردات", "تمويل", "مصارف", "الجنيه",
]

# أخبار الاقتصاد العام لا تدخل إلا إذا كانت تخص السودان
SUDAN_HINTS = ["السودان", "سوداني", "الخرطوم", "بنك السودان", "الجنيه السوداني", "بورتسودان"]

# أخبار الأسواق العالمية لا تدخل قسم المهارات إلا بهذه الكلمات
SKILLS_HINTS = ["skill", "job", "jobs", "career", "hiring", "workforce", "labor",
                "labour", "training", "exam", "qualification", "certification",
                "students", "payroll", "bookkeeping", "automation", "employment"]

# أخبار لا تناسب بريفاً أكاديمياً
BLOCK_WORDS = ["died", "dies", "death", "obituary", "funeral", "tributes", "killed",
               "توفي", "وفاة", "جنازة"]

MAX_AGE_DAYS = 9
MAX_CANDIDATES = 9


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
    for node in root.iter("item"):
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
        if source["categories"] is not None and not any(c in source["categories"] for c in cats):
            continue
        out.append({
            "title": title,
            "url": link,
            "summary": desc,
            "source": source["name"],
            "topic": source["topic"],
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
    fresh, seen = [], set()
    for items in chunks:
        for it in items:
            key = it["title"].lower()
            if key in seen:
                continue
            seen.add(key)
            if it["published"]:
                try:
                    if (now - datetime.fromisoformat(it["published"])).days > MAX_AGE_DAYS:
                        continue
                except Exception:
                    pass
            blob = (it["title"] + " " + it["summary"]).lower()

            # الجزيرة: أخبار الاقتصاد العام تُقبل فقط إن كانت تخص السودان
            if it["source"] == "الجزيرة نت" and not any(h in blob for h in SUDAN_HINTS):
                continue
            # أخبار الوفيات والأشخاص لا تدخل البريف
            if any(w in blob for w in BLOCK_WORDS):
                continue
            # الأسواق العالمية: فقط ما يخص المهارات/الوظائف في العنوان نفسه
            if it["topic"] == "skills":
                head = it["title"].lower()
                if not any(h.lower() in head for h in SKILLS_HINTS):
                    continue
            if not any(k.lower() in blob for k in KEYWORDS):
                continue
            fresh.append(it)

    def score(it):
        blob = (it["title"] + " " + it["summary"]).lower()
        hits = sum(1 for k in KEYWORDS if k.lower() in blob)
        recency = 0
        if it["published"]:
            try:
                age = (now - datetime.fromisoformat(it["published"])).total_seconds() / 3600
                recency = max(0, 96 - age) / 24
            except Exception:
                pass
        return hits * 2 + it["weight"] + recency

    fresh.sort(key=score, reverse=True)

    picked, per_source = [], {}
    for it in fresh:
        if per_source.get(it["source"], 0) >= 2:
            continue
        picked.append(it)
        per_source[it["source"]] = per_source.get(it["source"], 0) + 1
        if len(picked) >= MAX_CANDIDATES:
            break
    return picked


# ---------------------------------------------------------------- AI
PROMPT_TEMPLATE = """أنت محرر محتوى أكاديمي لمنصة طلابية سودانية: كلية التجارة، قسم المحاسبة، جامعة النيلين — الدفعة 33.

اكتب «بريف الأسبوع»: موجز أخبار قصير بالعربية الفصحى المبسطة للطلاب، في هذه الأقسام الثلاثة بهذه العناوين حرفياً:

مهنة ومعايير
مهارات وسوق العمل
اقتصاد السودان

لكل قسم: من نقطة إلى نقطتين تبدأ كل واحدة بـ«• »، وفي نهاية كل نقطة اسم المصدر بين قوسين.

قواعد صارمة:
- استخدم فقط الأخبار الموجودة في القائمة أدناه، وضع كل خبر في القسم الأنسب له.
- اذكر فقط الأقسام التي لديها أخبار فعلاً؛ احذف القسم الذي لا يوجد له خبر (لا تكتب «لا يوجد»).
- 3 نقاط إلى 5 نقاط إجمالاً، وكل نقطة جملة أو جملتان قصيرتان (20–35 كلمة).
- لخّص العنوان بالعربية ولا تنسخه كما هو، ولا تذكر تواريخ أو روابط أو أرقاماً غير موجودة في الخبر.
- لا تذكر إحصائيات المكتبة ولا أعداد الملفات أو التنزيلات.
- لا تذكر وفيات أو أخبار أشخاص إلا إذا كانت متعلقة مباشرة بالمهنة أو الدراسة.
- بلا تحية ولا خاتمة ولا إيموجي ولا تعداد مرقّم.
- إجمالي النص بين 150 و260 كلمة.

الأخبار المتاحة (اختر منها فقط):
{news}
"""


def build_prompt(news):
    lines = []
    for i, it in enumerate(news, 1):
        when = it["published"][:10] if it["published"] else "غير محدد"
        lines.append("%d) [%s | %s | قسم مقترح: %s] %s — %s" % (
            i, it["source"], when, it["topic"], it["title"], it["summary"][:200]))
    if not lines:
        lines.append("لا توجد أخبار متاحة هذا الأسبوع.")
    return PROMPT_TEMPLATE.format(news="\n".join(lines))


def call_gemini(env, prompt, temperature=0.5):
    url = "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s" % (
        env.get("GEMINI_MODEL", "gemini-3.5-flash-lite"), env["GEMINI_API_KEY"])
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "maxOutputTokens": 1200,
            "temperature": temperature,
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {"body": {"type": "STRING"}},
                "required": ["body"],
            },
        },
    }
    status, data, _ = http_json(url, method="POST", payload=payload, timeout=90)
    if status != 200:
        raise RuntimeError("Gemini HTTP %s: %s" % (status, str(data)[:400]))
    text = data["candidates"][0]["content"]["parts"][0]["text"]
    return json.loads(text), data.get("usageMetadata", {})


SECTION_TITLES = ["مهنة ومعايير", "مهارات وسوق العمل", "اقتصاد السودان"]


def validate(parsed):
    problems = []
    body = (parsed.get("body") or "").strip()
    if len(body) < 300:
        problems.append("النص قصير جداً (%d حرفاً)" % len(body))
    if len(body) > 2600:
        problems.append("النص طويل جداً (%d حرفاً)" % len(body))
    if not any(sec in body for sec in SECTION_TITLES):
        problems.append("لا يوجد أي عنوان قسم")
    bullets = body.count("•")
    if bullets < 3:
        problems.append("نقاط قليلة (%d)" % bullets)
    if bullets > 6:
        problems.append("نقاط كثيرة (%d)" % bullets)
    if "http" in body:
        problems.append("يحتوي روابط")
    if re.search(r"تنزيل|ملفاً جديد|المكتبة", body):
        problems.append("يذكر إحصائيات المكتبة")
    return problems, body


# ---------------------------------------------------------------- save
def save_draft(env, body, news, meta):
    url = env["SUPABASE_URL"].rstrip("/") + "/rest/v1/briefs"
    key = env["SUPABASE_KEY"]
    now = datetime.now(timezone.utc)
    week_start = (now - timedelta(days=now.weekday())).date().isoformat()
    AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو",
                 "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
    title = "بريف الأسبوع — %d %s %d" % (now.day, AR_MONTHS[now.month - 1], now.year)
    payload = {
        "title": title,
        "body": body,
        "week_start": week_start,
        "status": "draft",
        "stats": {
            "generated_by": "gemini",
            "generated_at": now.isoformat(),
            "model": env.get("GEMINI_MODEL", ""),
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
    return status, data, week_start, title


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
    for it in news:
        print("   -", it["topic"], "|", it["source"], "|", it["title"][:65])

    if not news:
        print("لا أخبار مناسبة هذا الأسبوع — لم يُنشأ بريف.")
        return 0

    prompt = build_prompt(news)
    parsed, meta = None, {}
    problems = ["لم يُنفَّذ"]
    for attempt in (1, 2):
        print("→ توليد النص (محاولة %d)…" % attempt)
        parsed, meta = call_gemini(env, prompt, temperature=0.5 if attempt == 1 else 0.3)
        problems, body = validate(parsed)
        if not problems:
            break
        print("  ! مشاكل:", problems)
        prompt += "\n\nملاحظة المحرر: التزم بالقيود الناقصة: " + "; ".join(problems)

    if problems:
        print("فشل التوليد:", problems)
        return 3

    print("\n=== النص ===\n" + body + "\n")
    print("tokens:", meta)

    if dry:
        print("(dry-run: لم يُحفظ شيء)")
        return 0

    status, data, week_start, title = save_draft(env, body, news, meta)
    os.makedirs(LOG_DIR, exist_ok=True)
    with open(os.path.join(LOG_DIR, week_start + ".json"), "w", encoding="utf-8") as fh:
        json.dump({"status": status, "response": data, "title": title, "body": body,
                   "news": news}, fh, ensure_ascii=False, indent=2)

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
