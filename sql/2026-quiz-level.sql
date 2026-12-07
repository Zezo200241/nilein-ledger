/* ============================================================
   NILEIN — مستوى الجولة في لوحة المتصدرين
   يضيف عمود level إلى quiz_scores لتصبح لوحة الصدارة قابلة
   للفلترة (سهل / متوسط / صعب / تحدي اليوم / مختلط).
   نفّذه مرة واحدة في Supabase → SQL Editor.
   ============================================================ */

alter table public.quiz_scores
  add column if not exists level text;

create index if not exists quiz_scores_level_score_idx
  on public.quiz_scores (level, score desc);

-- الصفوف القديمة تبقى بدون مستوى (null) ولا تظهر إلا في تبويب «الكل».
