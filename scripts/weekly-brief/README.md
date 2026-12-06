# بريف الأسبوع — مولّد المسودات

سكربت يعمل مرة أسبوعياً **خارج الموقع** (لا يضيف أي حمل على الزوار):

1. يجلب أخباراً من مصادر RSS مجانية (AccountingWEB، الجزيرة نت/اقتصاد، BBC Business، CNBC، WSJ).
2. يقرأ أرقام المكتبة من Supabase (ملفات/تنزيلات/المواد).
3. يكتب بريفاً عربياً عبر Gemini.
4. يحفظه في جدول `briefs` بحالة `draft` فقط — المشرف يراجعه ثم ينشره من لوحة الإدارة.

## التشغيل
```bash
cp .env.example .env   # ثم املأ المفاتيح
python3 gen_brief.py --dry-run   # معاينة بدون حفظ
python3 gen_brief.py             # توليد + حفظ مسودة
```

`.env` المطلوب: `GEMINI_API_KEY`, `GEMINI_MODEL`, `SUPABASE_URL`, `SUPABASE_KEY`, `BRIEF_TOKEN`.

`BRIEF_TOKEN` يجب أن يطابق المفتاح في سياسة الإدراج (`sql/2026-briefs-bot.sql`).
السكربت لا يملك صلاحية النشر أو التعديل أو الحذف — إدراج مسودات فقط.
