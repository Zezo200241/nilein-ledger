/* ============================================================
   NILEIN — جدار الدفعة (v1)
   صور ومواقف الطلاب: تُرفع الصورة إلى bucket "wall" ثم يُسجَّل
   المنشور بحالة pending، ولا يظهر للزوار حتى يوافق المشرف.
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

  let db = null;
  try {
    if (window.supabase && window.NILEIN_SUPABASE_URL && window.NILEIN_SUPABASE_KEY) {
      db = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
    }
  } catch (_) { db = null; }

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
    try { return d.toLocaleDateString("ar-EG", { day: "numeric", month: "long" }); } catch (_) { return ""; }
  }

  function publicUrl(path) {
    if (!db || !path) return "";
    const res = db.storage.from("wall").getPublicUrl(path);
    return (res && res.data && res.data.publicUrl) || "";
  }

  function renderCards(rows) {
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
    list.forEach((row) => {
      const fig = document.createElement("figure");
      fig.className = "nx-wall-card";

      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = row.caption ? String(row.caption).slice(0, 80) : "صورة من جدار الدفعة";
      img.src = publicUrl(row.image_path);
      img.addEventListener("error", () => { fig.remove(); });

      const cap = document.createElement("figcaption");
      const who = document.createElement("strong");
      who.textContent = row.name || "طالب من الدفعة";
      cap.appendChild(who);
      if (row.caption) {
        const p = document.createElement("p");
        p.textContent = row.caption;
        cap.appendChild(p);
      }
      const when = document.createElement("time");
      when.dateTime = row.created_at || "";
      when.textContent = arDate(row.created_at);
      cap.appendChild(when);

      fig.append(img, cap);
      gridEl.appendChild(fig);
    });
  }

  async function loadWall() {
    if (!gridEl) return;
    if (!db) {
      gridEl.innerHTML = '<p class="nx-loading">الجدار يظهر عند الاتصال بالخادم.</p>';
      return;
    }
    const { data, error } = await db.from("wall_posts")
      .select("id,name,caption,image_path,created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) {
      gridEl.innerHTML = '<p class="nx-loading">تعذّر تحميل الجدار الآن.</p>';
      return;
    }
    renderCards(data);
  }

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
