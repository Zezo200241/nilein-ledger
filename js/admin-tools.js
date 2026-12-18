/* WAVE2 OPS: export backup JSON of the core tables (admin session, RLS applies) */
(() => {
  "use strict";
  const btn = document.getElementById("exportBackupBtn");
  const db = window.supabaseClient || window._supabase || null;
  if (!btn || !db) return;
  const message = (s) => { const el = document.getElementById("adminMessage"); if (el) el.textContent = s; };

  async function exportBackupJson() {
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      const tables = ["semesters", "subjects", "resources", "announcements", "faqs", "submissions"];
      const out = {};
      for (const t of tables) {
        const { data, error } = await db.from(t).select("*");
        out[t] = error ? { error: error.message } : (Array.isArray(data) ? data : []);
      }
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "nilein-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      message("تم تصدير نسخة احتياطية JSON.");
    } catch (err) {
      message("تعذر تصدير النسخة الاحتياطية: " + (err?.message || "خطأ غير متوقع"));
    } finally {
      btn.disabled = false;
    }
  }

  btn.addEventListener("click", exportBackupJson);
})();
