#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the compact local knowledge index for the Batch 33 assistant MVP.

Sources (single source of truth):
  - js/challenge-bank.js   -> 216 questions (+ answer_value)
  - js/challenge.js        -> 28 short rules
  - js/faqs-defaults.js    -> 7 default FAQs

Arabic search normalization is applied to each record in addition to the
original text, so the browser can match normalized queries without an API.
Run from anywhere: python3 scripts/data/build_knowledge_index.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT_PATH = ROOT / "data" / "knowledge-index.json"

STRING_RE = re.compile(r'"(?:[^"\\]|\\.)*"')
TASHKEEL_RE = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]")
BIDI_RE = re.compile(r"[\u200B-\u200F\u202A-\u202E\u2066-\u2069]")
PUNCT_RE = re.compile(r"[^\w\s]|_", re.UNICODE)
SPACE_RE = re.compile(r"\s+")
DIGIT_MAP = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
LETTER_MAP = str.maketrans({
    "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا",
    "ى": "ي", "ئ": "ي", "ؤ": "و", "ة": "ه",
})

NORMALIZATION = {
    "id": "ar-search-v1",
    "steps": [
        "normalize_arabic_indic_and_persian_digits",
        "strip_tatweel",
        "strip_tashkeel_and_quranic_marks",
        "strip_bidi_controls",
        "unify_hamza_and_alef_forms",
        "normalize_alef_maqsura_and_taa_marbuta",
        "lowercase_latin",
        "replace_punctuation_with_space",
        "collapse_whitespace",
    ],
}

QUESTION_RE = re.compile(
    r'\{\s*q:\s*(?P<q>"(?:[^"\\]|\\.)*")\s*,\s*o:\s*\[(?P<o>.*?)\]\s*,'
    r'\s*a:\s*(?P<a>\d+)\s*,\s*d:\s*(?P<d>"(?:[^"\\]|\\.)*")\s*\}',
    re.S,
)
RULE_RE = re.compile(
    r'\{\s*k:\s*\[(?P<k>.*?)\]\s*,\s*t:\s*(?P<t>"(?:[^"\\]|\\.)*")\s*\}',
    re.S,
)
FAQ_RE = re.compile(
    r'\{\s*q:\s*(?P<q>"(?:[^"\\]|\\.)*")\s*,\s*a:\s*(?P<a>"(?:[^"\\]|\\.)*")\s*\}',
    re.S,
)


def normalize_ar(text):
    """Return a deterministic Arabic search-normalized string."""
    s = str(text or "")
    s = s.translate(DIGIT_MAP)
    s = s.replace("\u0640", "")
    s = TASHKEEL_RE.sub("", s)
    s = BIDI_RE.sub(" ", s)
    s = s.translate(LETTER_MAP)
    s = s.lower()
    s = PUNCT_RE.sub(" ", s)
    return SPACE_RE.sub(" ", s).strip()


def decode_strings(block):
    return [json.loads(token) for token in STRING_RE.findall(block)]


def read_text(rel):
    path = ROOT / rel
    if not path.is_file():
        raise FileNotFoundError(f"missing source file: {rel}")
    return path.read_text(encoding="utf-8")


def extract_bank(source):
    match = re.search(r"window\.NILEIN_CHALLENGE_BANK\s*=\s*\[(.*?)\n\s*\];", source, re.S)
    if not match:
        raise ValueError("could not find window.NILEIN_CHALLENGE_BANK array")
    block = match.group(1)
    expected = len(re.findall(r"^\s*\{ q:", block, re.M))
    items = []
    for m in QUESTION_RE.finditer(block):
        q = json.loads(m.group("q"))
        options = decode_strings(m.group("o"))
        answer = int(m.group("a"))
        difficulty = json.loads(m.group("d"))
        if len(options) != 4:
            raise ValueError(f"question must have 4 options: {q[:40]!r}")
        if not 0 <= answer < len(options):
            raise ValueError(f"answer index out of range for: {q[:40]!r}")
        if difficulty not in ("easy", "mid", "hard"):
            raise ValueError(f"unexpected difficulty {difficulty!r} for: {q[:40]!r}")
        items.append((q, options, answer, difficulty))
    if len(items) != expected or not items:
        raise ValueError(f"question parse mismatch: parsed {len(items)} of {expected}")
    return items


def extract_rules(source):
    match = re.search(r"const RULES\s*=\s*\[(.*?)\n\s*\];", source, re.S)
    if not match:
        raise ValueError("could not find const RULES array")
    block = match.group(1)
    expected = len(re.findall(r"^\s*\{ k:", block, re.M))
    items = []
    for m in RULE_RE.finditer(block):
        keywords = decode_strings(m.group("k"))
        text = json.loads(m.group("t"))
        if not keywords or not text.strip():
            raise ValueError("rule with empty keywords/text")
        items.append((keywords, text))
    if len(items) != expected or not items:
        raise ValueError(f"rules parse mismatch: parsed {len(items)} of {expected}")
    return items


def extract_faqs(source):
    match = re.search(r"window\.NILEIN_DEFAULT_FAQS\s*=\s*\[(.*?)\n\s*\];", source, re.S)
    if not match:
        raise ValueError("could not find window.NILEIN_DEFAULT_FAQS array")
    block = match.group(1)
    expected = len(re.findall(r"^\s*\{\s*$", block, re.M))
    items = []
    for m in FAQ_RE.finditer(block):
        q = json.loads(m.group("q"))
        a = json.loads(m.group("a"))
        if not q.strip() or not a.strip():
            raise ValueError("empty FAQ question/answer")
        items.append((q, a))
    if len(items) != expected or not items:
        raise ValueError(f"FAQ parse mismatch: parsed {len(items)} of {expected}")
    return items


def build_index():
    bank = extract_bank(read_text("js/challenge-bank.js"))
    rules = extract_rules(read_text("js/challenge.js"))
    faqs = extract_faqs(read_text("js/faqs-defaults.js"))

    questions = []
    for n, (q, options, answer, difficulty) in enumerate(bank, 1):
        answer_value = options[answer]
        questions.append({
            "id": f"q{n:03d}",
            "difficulty": difficulty,
            "question": q,
            "options": options,
            "answer_index": answer,
            "answer_value": answer_value,
            "question_norm": normalize_ar(q),
            "options_norm": [normalize_ar(option) for option in options],
            "answer_value_norm": normalize_ar(answer_value),
            "search_norm": normalize_ar(q + " " + " ".join(options)),
        })

    rule_records = []
    for n, (keywords, text) in enumerate(rules, 1):
        rule_records.append({
            "id": f"r{n:02d}",
            "keywords": keywords,
            "keywords_norm": [normalize_ar(keyword) for keyword in keywords],
            "text": text,
            "text_norm": normalize_ar(text),
            "search_norm": normalize_ar(" ".join(keywords) + " " + text),
        })

    faq_records = []
    for n, (q, a) in enumerate(faqs, 1):
        faq_records.append({
            "id": f"faq{n:02d}",
            "question": q,
            "answer": a,
            "question_norm": normalize_ar(q),
            "answer_norm": normalize_ar(a),
            "search_norm": normalize_ar(q + " " + a),
        })

    return {
        "schema": "nilein-knowledge-index",
        "schema_version": 1,
        "language": "ar",
        "sources": {
            "questions": "js/challenge-bank.js",
            "rules": "js/challenge.js",
            "faqs": "js/faqs-defaults.js",
        },
        "normalization": NORMALIZATION,
        "counts": {
            "questions": len(questions),
            "rules": len(rule_records),
            "faqs": len(faq_records),
            "total": len(questions) + len(rule_records) + len(faq_records),
        },
        "questions": questions,
        "rules": rule_records,
        "faqs": faq_records,
    }


def main():
    index = build_index()
    payload = json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n"
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(payload, encoding="utf-8")
    c = index["counts"]
    print(
        f"Wrote {OUT_PATH.relative_to(ROOT)}: {len(payload.encode('utf-8'))} bytes | "
        f"{c['total']} records ({c['questions']} questions, {c['rules']} rules, {c['faqs']} faqs)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
