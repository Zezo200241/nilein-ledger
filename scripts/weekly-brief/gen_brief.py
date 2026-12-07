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
import time
import html
import urllib.request
import urllib.error
import urllib.parse
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(HERE, ".env")
LOG_DIR = os.path.join(HERE, "logs")

UA = "Mozilla/5.0 (compatible; NileinBrief/1.0)"

# topic: أين يُعرض الخبر في البريف
GOOGLE_NEWS = "https://news.google.com/rss/search?q=%s&hl=ar&gl=SD&ceid=SD:ar"

SOURCES = [
    {
        "name": "أكونتينغ ويب",
        "name_original": "AccountingWEB",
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
        "name": "سودانايل",
        "url": "https://sudanile.com/feed",
        "topic": "sudan",
        "categories": None,
        "weight": 5,
        "max_age": 10,
    },
    {
        "name": "سودافاكس",
        "url": "https://www.sudafax.com/feed",
        "topic": "sudan",
        "categories": None,
        "weight": 5,
        "max_age": 10,
    },
    {
        "name": "تاق برس",
        "url": "https://tagpress.net/feed",
        "topic": "sudan",
        "categories": None,
        "weight": 4,
        "max_age": 10,
    },
    {
        "name": "كوش نيوز",
        "url": "https://kushnews.net/feed",
        "topic": "sudan",
        "categories": None,
        "weight": 4,
        "max_age": 10,
    },
    {
        "name": "النيلين",
        "url": "https://alnilin.com/feed",
        "topic": "sudan",
        "categories": None,
        "weight": 4,
        "max_age": 10,
    },
    {
        "name": "دبنقا",
        "url": "https://www.dabangasudan.org/ar/feed",
        "topic": "sudan",
        "categories": None,
        "weight": 4,
        "max_age": 10,
    },
    {
        "name": "وزارة التعليم العالي",
        "url": "https://mohe.gov.sd/feed",
        "topic": "unis",
        "categories": None,
        "weight": 4,
        "max_age": 45,
    },
    {
        "name": "الجزيرة نت",
        "url": "https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9",
        "topic": "sudan",
        "categories": ["اقتصاد", "اقتصاد وأعمال"],
        "weight": 3,
    },
    {
        "name": "اقتصاد السودان",
        "url": GOOGLE_NEWS % urllib.parse.quote("اقتصاد السودان when:7d"),
        "topic": "sudan",
        "categories": None,
        "weight": 5,
        "google": True,
        "max_age": 8,
    },
    {
        "name": "بنك السودان",
        "url": GOOGLE_NEWS % urllib.parse.quote("بنك السودان when:7d"),
        "topic": "sudan",
        "categories": None,
        "weight": 5,
        "google": True,
        "max_age": 8,
    },
    {
        "name": "أسعار العملات في السودان",
        "url": GOOGLE_NEWS % urllib.parse.quote("الدولار السوداني when:4d"),
        "topic": "sudan",
        "categories": None,
        "weight": 4,
        "google": True,
        "max_age": 5,
    },
    {
        "name": "المحاسبة والمراجعة",
        "url": GOOGLE_NEWS % urllib.parse.quote("المحاسب القانوني when:14d"),
        "topic": "profession",
        "categories": None,
        "weight": 4,
        "google": True,
    },
    {
        "name": "الجامعات السودانية",
        "url": GOOGLE_NEWS % urllib.parse.quote("الجامعات السودانية when:14d"),
        "topic": "unis",
        "categories": None,
        "weight": 5,
        "google": True,
        "max_age": 14,
    },
    {
        "name": "تصنيف الجامعات",
        "url": GOOGLE_NEWS % urllib.parse.quote("تصنيف الجامعات when:21d"),
        "topic": "unis",
        "categories": None,
        "weight": 4,
        "google": True,
        "max_age": 21,
    },
    {
        "name": "جامعة الخرطوم",
        "url": GOOGLE_NEWS % urllib.parse.quote("جامعة الخرطوم when:30d"),
        "topic": "unis",
        "categories": None,
        "weight": 5,
        "google": True,
        "max_age": 30,
    },
    {
        "name": "جامعات السودان",
        "url": GOOGLE_NEWS % urllib.parse.quote("جامعات السودان when:30d"),
        "topic": "unis",
        "categories": None,
        "weight": 4,
        "google": True,
        "max_age": 30,
    },
    {
        "name": "التعليم العالي في السودان",
        "url": GOOGLE_NEWS % urllib.parse.quote("التعليم العالي السودان when:14d"),
        "topic": "unis",
        "categories": None,
        "weight": 4,
        "google": True,
        "max_age": 14,
    },
    {
        "name": "تصنيف QS",
        "url": GOOGLE_NEWS % urllib.parse.quote("تصنيف QS when:30d"),
        "topic": "unis",
        "categories": None,
        "weight": 3,
        "google": True,
        "max_age": 30,
    },
    {
        "name": "تصنيف التايمز",
        "url": GOOGLE_NEWS % urllib.parse.quote("تصنيف التايمز للجامعات when:40d"),
        "topic": "unis",
        "categories": None,
        "weight": 3,
        "google": True,
        "max_age": 40,
    },
    {
        "name": "تصنيف الجامعات السودانية",
        "url": GOOGLE_NEWS % urllib.parse.quote("تصنيف الجامعات السودانية when:60d"),
        "topic": "unis",
        "categories": None,
        "weight": 4,
        "google": True,
        "max_age": 60,
    },
    {
        "name": "المعايير المحاسبية",
        "url": GOOGLE_NEWS % urllib.parse.quote("المعايير الدولية للتقرير المالي when:30d"),
        "topic": "profession",
        "categories": None,
        "weight": 4,
        "google": True,
        "max_age": 21,
    },
]

# كلمات تدل على صلة الخبر بالمحاسبة/المال/الاقتصاد
# كلمات تدل على صلة الخبر بالمحاسبة/المال/الاقتصاد
KEYWORDS = [
    "account", "accounting", "audit", "tax", "finance", "financial", "bank",
    "inflation", "budget", "economy", "market", "invest", "IFRS", "IAS",
    "CPA", "ACCA", "payroll", "bookkeeping", "ERP",
    "محاسب", "محاسبة", "مراجعة", "مراجع", "تدقيق", "ضرائب", "ضريبة", "مالية",
    "بنك", "بنوك", "مصرف", "مصارف", "تضخم", "ميزانية", "اقتصاد", "اقتصادي",
    "استثمار", "أسواق", "تجارة", "شركات", "دولار", "عملة", "عملات", "صادرات",
    "واردات", "تمويل", "الجنيه", "معايير", "شهادة", "زمالة", "تقرير مالي",
    "المراجعة", "المحاسبة القانونية",
]

# الاقتصاد السوداني: لازم كلمة اقتصادية صريحة
ECON_HINTS = ["دولار", "جنيه", "تضخم", "بنك", "مصرف", "ميزانية", "ضريب", "اقتصاد",
              "اقتصادي", "أسعار", "سعر", "تمويل", "استثمار", "صادرات", "واردات",
              "تجاري", "العجز", "احتياطي", "تحويلات", "عمالة", "سوق", "أسواق"]

# مهنة المحاسبة: لازم إشارة صريحة للمهنة
PROF_HINTS = ["محاسب", "محاسبة قانونية", "مراجع", "مراجعة", "تدقيق", "ضريب",
              "معيار", "معايير", "IFRS", "CPA", "ACCA", "زمالة", "شهادة مهنية",
              "تقرير مالي", "دفتر", "قوائم مالية", "مكتب محاسبة", "account",
              "audit", "tax", "bookkeep", "erp", "payroll", "software",
              "ai ", "artificial intelligence", "automation"]

# الجامعات والتصنيفات
SUDAN_UNI_SOURCES = {"وزارة التعليم العالي"}
UNI_SUDAN = ["السودان", "سوداني", "الخرطوم", "النيلين", "كرري", "الفاشر", "أم درمان",
             "الجزيرة", "شندي", "بخت الرضا", "الأحفاد", "الدلنج", "القضارف", "كسلا"]
UNI_RANK = ["qs", "التايمز", "the", "شنغهاي", "تصنيف عالمي", "تصنيف عربي",
            "ويبومتريكس", "webometrics", "افضل الجامعات", "أفضل الجامعات"]
UNI_HINTS = ["جامعة", "جامعات", "التعليم العالي", "قبول", "تسجيل", "منح دراسية",
             "منحة", "اعتماد أكاديمي", "كلية", "تصنيف الجامعات", "ترتيب الجامعات",
             "qs", "شنغهاي", "التايمز", "ranking", "ويبومتريكس"]

# أخبار سياسية/أمنية لا تناسب بريفاً أكاديمياً
POLITICS_BLOCK = ["حرب", "البرهان", "حميدتي", "الدعم السريع", "الجيش", "معارك",
                  "قتال", "غزة", "إسرائيل", "الاحتلال", "انتخابات", "متظاهر",
                  "اعتقال", "محكمة جنايات", "جنائي", "اغتيال", "تفجير", "هجوم",
                  "ضحايا", "مجاعة", "لاجئ", "نازح", "السلام", "وساطة"]
BLOCK_WORDS = ["died", "dies", "death", "obituary", "funeral", "tributes", "killed",
               "توفي", "وفاة", "جنازة", "عزاء",
               # أخبار ضبط ومخالفات لا تناسب بريفاً مهنياً
               "مباحث", "تموين", "فاسد", "منتهي الصلاحية", "مهرب", "تهريب",
               "جريمة", "سرقة", "ضبط كميات", "مخالفات"]
BLOCK_SOURCES = ["facebook", "youtube", "x", "twitter", "instagram", "tiktok"]

MAX_AGE_DAYS = 9
MAX_CANDIDATES = 12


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
        name = source["name"]
        if source.get("google"):
            outlet = clean_text(node.findtext("source") or "", 60) or "مصدر"
            name = outlet
            # جوجل نيوز يضيف « - اسم الموقع» في نهاية العنوان
            title = re.sub(r"\s+-\s+" + re.escape(outlet) + r"\s*$", "", title).strip()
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
            "source": name,
            "topic": source["topic"],
            "published": published.isoformat() if published else "",
            "weight": source["weight"],
            "max_age": source.get("max_age", MAX_AGE_DAYS),
        })
    return out


def fetch_all():
    def one(src):
        for wait in (0, 6, 15):
            if wait:
                time.sleep(wait)
            try:
                return parse_feed(src, http_get(src["url"], timeout=25))
            except urllib.error.HTTPError as exc:
                if exc.code == 429 and wait != 15:
                    print("  … تجاوز حد الطلبات على", src["name"], "— إعادة المحاولة", file=sys.stderr)
                    continue
                print("  ! تعذر جلب", src["name"], ":", exc, file=sys.stderr)
                return []
            except Exception as exc:
                print("  ! تعذر جلب", src["name"], ":", exc, file=sys.stderr)
                return []
        return []

    # المصادر العادية بالتوازي، وجوجل نيوز بالتقسيط لتفادي 429
    normal = [s for s in SOURCES if not s.get("google")]
    google = [s for s in SOURCES if s.get("google")]
    with ThreadPoolExecutor(max_workers=max(1, len(normal))) as pool:
        chunks = list(pool.map(one, normal))
    for src in google:
        chunks.append(one(src))
        time.sleep(1.5)

    now = datetime.now(timezone.utc)
    fresh, seen = [], set()
    for items in chunks:
        for it in items:
            key = re.sub(r"[^\w\u0600-\u06FF ]", "", it["title"].lower())[:60]
            if key in seen:
                continue
            seen.add(key)
            if it["published"]:
                try:
                    if (now - datetime.fromisoformat(it["published"])).days > it["max_age"]:
                        continue
                except Exception:
                    pass
            if it["source"].lower() in BLOCK_SOURCES:
                continue

            blob = (it["title"] + " " + it["summary"]).lower()
            if any(w in blob for w in BLOCK_WORDS) or any(w in blob for w in POLITICS_BLOCK):
                continue
            if it["topic"] != "unis" and not any(k.lower() in blob for k in KEYWORDS):
                continue

            if it["topic"] == "unis":
                if re.search(r"إعفاء|تعيين وزير|رئيس الوزراء|مجلس الوزراء|وزير الصحة|وزراء|حكومة|سياسي", blob):
                    continue
                if not any(h.lower() in blob for h in UNI_HINTS):
                    continue
                # التصنيفات تخص الطالب السوداني فقط: لا بد من ذكر السودان/جامعاته
                if it["source"] not in SUDAN_UNI_SOURCES and not any(h in blob for h in UNI_SUDAN):
                    continue
            elif it["topic"] == "sudan":
                if not any(h in blob for h in ECON_HINTS):
                    continue
                # الجزيرة نت (اقتصاد عام): نقبل فقط ما يخص السودان
                if it["source"] == "الجزيرة نت" and not any(h in blob for h in SUDAN_HINTS):
                    continue
            else:
                if not any(h.lower() in blob for h in PROF_HINTS):
                    continue
            fresh.append(it)

    def score(it):
        blob = (it["title"] + " " + it["summary"]).lower()
        hits = sum(1 for k in KEYWORDS if k.lower() in blob)
        econ = sum(1 for h in ECON_HINTS if h in blob) if it["topic"] == "sudan" else 0
        prof = sum(1 for h in PROF_HINTS if h.lower() in blob) if it["topic"] == "profession" else 0
        uni = sum(1 for h in UNI_HINTS if h.lower() in blob) if it["topic"] == "unis" else 0
        if it["topic"] == "unis" and any(h in blob for h in UNI_SUDAN):
            uni += 4
        recency = 0
        if it["published"]:
            try:
                age = (now - datetime.fromisoformat(it["published"])).total_seconds() / 3600
                recency = max(0, 96 - age) / 24
            except Exception:
                pass
        return hits + econ * 2 + prof * 2 + uni * 2 + it["weight"] + recency

    fresh.sort(key=score, reverse=True)

    def tokens(it):
        return set(re.findall(r"[\w\u0600-\u06FF]{3,}", (it["title"] + " " + it["summary"]).lower()))

    def similar(a, b):
        ta, tb = tokens(a), tokens(b)
        if not ta or not tb:
            return False
        return len(ta & tb) / min(len(ta), len(tb)) >= 0.55

    picked, per_source, per_topic = [], {}, {}
    for it in fresh:
        if per_source.get(it["source"], 0) >= 2:
            continue
        if per_topic.get(it["topic"], 0) >= 4:
            continue
        if any(similar(it, p) for p in picked):
            continue
        picked.append(it)
        per_source[it["source"]] = per_source.get(it["source"], 0) + 1
        per_topic[it["topic"]] = per_topic.get(it["topic"], 0) + 1
        if len(picked) >= MAX_CANDIDATES:
            break
    return picked


# ---------------------------------------------------------------- AI
PROMPT_TEMPLATE = """أنت محرر محتوى أكاديمي لمنصة طلابية سودانية: كلية التجارة، قسم المحاسبة، جامعة النيلين — الدفعة 33.

اكتب «بريف الأسبوع»: موجز أخبار قصير بالعربية الفصحى المبسطة للطلاب، في هذه الأقسام الثلاثة بهذه العناوين حرفياً:

مهنة ومعايير
مهارات وسوق العمل
اقتصاد السودان
الجامعات والتصنيفات

لكل قسم: من نقطة إلى نقطتين تبدأ كل واحدة بـ«• »، وفي نهاية كل نقطة اسم المصدر بالعربية بين قوسين كما هو مكتوب في القائمة (مثلاً: الجزيرة نت، سودان اندبندنت، أكونتينغ ويب).

قواعد صارمة:
- استخدم فقط الأخبار الموجودة في القائمة أدناه، وضع كل خبر في القسم الأنسب له.
- اذكر فقط الأقسام التي لديها أخبار فعلاً؛ احذف القسم الذي لا يوجد له خبر (لا تكتب «لا يوجد»).
- 5 نقاط إلى 7 نقاط إجمالاً، ونقطتان لكل قسم إن توفرت له أخبار كافية (ولا تختلق أخباراً)، وكل نقطة جملة أو جملتان قصيرتان (20–35 كلمة). اجعل لكل قسم نقطتين إن توفرت مادة كافية.
- كل نقطة لها مصدر واحد فقط بين قوسين؛ إن ورد الخبر من أكثر من جهة فاختر واحدة.
- اكتب كل النص بالعربية. لا تكتب أي جملة إنجليزية، ولا تنسخ العنوان الأصلي كما هو، ولا تكتب اسم المصدر بحروف إنجليزية.
- ركّز على الجانب الاقتصادي والمالي والعملي: أسعار العملات، البنوك، التضخم، الميزانية، الضرائب، الزمالات، الشهادات، سوق العمل.
- في قسم «اقتصاد السودان» لا تدخل أخباراً سياسية أو أمنية: اقتصادية فقط (سعر الدولار/الجنيه، البنوك، التضخم، الميزانية، الصادرات، الضرائب).
- في قسم «الجامعات والتصنيفات»: أخبار الجامعات السودانية (قبول، تسجيل، امتحانات، قرارات تعليم عالي) وتصنيفات الجامعات العالمية والإقليمية، بلا أخبار سياسية.
- اكتب أسماء التصنيفات بالعربية دائماً: «تصنيف كيو إس» بدل QS، و«تصنيف التايمز» بدل THE، و«تصنيف شنغهاي». لا تكتب أي كلمة إنجليزية في النص.
- لا تذكر تواريخ أو روابط أو أرقاماً غير موجودة في الخبر، ولا تخترع تفاصيل.
- اكتب الأرقام بالأرقام كما وردت (مثال: 3.14 مليار دولار، معيار IFRS 18)، ولا تحوّلها إلى كلمات.
- إن كان اسم المصدر إنجليزياً فاكتبه بالعربية المختصرة (Dabanga ← دبنقا، Reuters ← رويترز).
- لا تذكر إحصائيات المكتبة ولا أعداد الملفات أو التنزيلات.
- لا تذكر وفيات ولا أخبار أشخاص إلا إذا كانت متعلقة مباشرة بالمهنة أو الدراسة.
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
    last = None
    for wait in (0, 8, 20):
        if wait:
            time.sleep(wait)
        status, data, _ = http_json(url, method="POST", payload=payload, timeout=90)
        if status == 200:
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(text), data.get("usageMetadata", {})
        last = (status, data)
        if status not in (429, 500, 502, 503, 504):
            break
        print("  … ردّ الخادم %s، إعادة المحاولة" % status)
    raise RuntimeError("Gemini HTTP %s: %s" % (last[0], str(last[1])[:400]))


AR_SOURCES = {
    "accountingweb": "أكونتينغ ويب",
    "economy news": "الاقتصادي نيوز",
    "dabanga": "دبنقا",
    "sudan tribune": "سودان تريبيون",
    "al jazeera": "الجزيرة",
    "reuters": "رويترز",
    "bloomberg": "بلومبرغ",
    "cnbc": "سي إن بي سي",
}


def ar_clean(text):
    text = re.sub(r"\bQS\b", "كيو إس", text)
    text = re.sub(r"\bTHE\b", "التايمز", text)
    for en, ar in AR_SOURCES.items():
        text = re.sub(r"\(\s*" + re.escape(en) + r"\s*\)", "(" + ar + ")", text, flags=re.I)
    # أي قوس لا يزال فيه حروف لاتينية يُحذف
    text = re.sub(r"\([^()]*[A-Za-z][^()]*\)", "", text)
    return re.sub(r"[ \t]{2,}", " ", text)


def fmt_numbers(text):
    # 12400 → 12.400 (خمس خانات فقط، حتى لا تتحول السنوات)
    return re.sub(r"(?<!\d)(\d{2})(\d{3})(?!\d)", r"\1.\2", text)


SECTION_TITLES = ["مهنة ومعايير", "مهارات وسوق العمل", "اقتصاد السودان", "الجامعات والتصنيفات"]


def validate(parsed):
    problems = []
    body = fmt_numbers(ar_clean((parsed.get("body") or "").strip()))
    if len(body) < 300:
        problems.append("النص قصير جداً (%d حرفاً)" % len(body))
    if len(body) > 2600:
        problems.append("النص طويل جداً (%d حرفاً)" % len(body))
    if not any(sec in body for sec in SECTION_TITLES):
        problems.append("لا يوجد أي عنوان قسم")
    bullets = body.count("•")
    if bullets < 5:
        problems.append("نقاط قليلة (%d) — المطلوب 5 على الأقل" % bullets)
    if bullets > 7:
        problems.append("نقاط كثيرة (%d)" % bullets)
    if "http" in body:
        problems.append("يحتوي روابط")
    if re.search(r"تنزيل|ملفاً جديد|المكتبة", body):
        problems.append("يذكر إحصائيات المكتبة")
    if re.search(r"\((?:[A-Za-z][A-Za-z .&]*)\)", body):
        problems.append("اسم مصدر بحروف إنجليزية بين قوسين")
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
    # 1) دالة الاستبدال (تحذف مسودة الأسبوع الآلية ثم تكتب الجديدة)
    rpc = env["SUPABASE_URL"].rstrip("/") + "/rest/v1/rpc/ai_brief_repl"
    st, dt, _ = http_json(rpc, method="POST", payload={
        "p_secret": env.get("BRIEF_TOKEN", ""),
        "p_title": title,
        "p_body": body,
        "p_week": week_start,
        "p_stats": payload["stats"],
    }, headers={"apikey": key, "Authorization": "Bearer " + key})
    if st in (200, 204):
        return 200, dt, week_start, title
    if st not in (404, 405):
        print("  ! دالة الاستبدال ردّت:", st, str(dt)[:200], file=sys.stderr)

    # 2) الإدراج المباشر (بدون حذف)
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

    body = re.sub(r"(?<=[\u0600-\u06FF])\d+(?=[\u0600-\u06FF])", "", body)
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
