/* === NILEIN LEADERBOARD (extracted from app.js; also bootstraps the Supabase client on contribute.html) === */
(function () {
  "use strict";
  if (!window.supabaseClient && !window._supabase && window.supabase && window.NILEIN_SUPABASE_URL && window.NILEIN_SUPABASE_KEY) {
    try {
      var client = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
      window.supabaseClient = window._supabase = client;
    } catch (_) {}
  }
})();

// === STAGE5_2_CONTRIBUTOR_LEADERBOARD ===
(() => {
  const POINTS_PER_FILE = 10;
  const POINTS_PER_DOWNLOAD = 1;
  const DEFAULT_NAME = "طالب من الدفعة 33";
  let period = "all";
  let lastRows = [];
  let loading = false;

  function looksLikeUuidOrId(val) {
    const s = String(val || "").trim();
    if (!s) return true;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return true;
    return false;
  }
  function cleanName(raw) {
    const cleaned = String(raw || "").replace(/\s+/g, " ").trim();
    if (!cleaned || looksLikeUuidOrId(cleaned)) return "";
    if (cleaned === DEFAULT_NAME) return "";
    return cleaned;
  }
  function monthStart() {
    const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  }
  function inPeriod(dateStr) {
    if (period !== "month") return true;
    const t = Date.parse(dateStr || "");
    if (Number.isNaN(t)) return false;
    return t >= monthStart();
  }
  function getResourceList() {
    try { if (typeof resources !== "undefined" && Array.isArray(resources)) return resources; } catch (_) {}
    if (Array.isArray(window.resources)) return window.resources;
    if (window.nileinData && Array.isArray(window.nileinData.resources)) return window.nileinData.resources;
    return [];
  }
  function getDownloadsMap() {
    try { if (typeof downloadCounts !== "undefined" && downloadCounts && typeof downloadCounts === "object") return downloadCounts; } catch (_) {}
    if (window.nileinData && window.nileinData.downloadCounts && typeof window.nileinData.downloadCounts === "object") return window.nileinData.downloadCounts;
    return {};
  }
  function medalFor(idx) { return idx===0?"🥇":idx===1?"🥈":idx===2?"🥉":`#${idx+1}`; }
  function rankClass(idx){ return idx===0?"gold":idx===1?"silver":idx===2?"bronze":""; }

  function aggregate(items) {
    const map = new Map();
    let anonymous = { filesCount: 0, downloadsCount: 0, points: 0 };
    (items||[]).forEach((item) => {
      const name = cleanName(item.name || item.submitter_name || item.author_name || item.contributor_name);
      const files = Number(item.filesCount || item.files_count || item.count || 1) || 1;
      const dl = Number(item.downloadsCount || item.downloads_count || item.download_count || item.downloads || 0) || 0;
      const points = Number(item.points != null ? item.points : (files * POINTS_PER_FILE + dl * POINTS_PER_DOWNLOAD)) || 0;
      const when = item.created_at || item.last_at || item.published_at || item.date || null;
      if (period === "month" && !inPeriod(when)) return;
      if (!name) { anonymous.filesCount += files; anonymous.downloadsCount += dl; anonymous.points += points; return; }
      if (!map.has(name)) map.set(name, { name, filesCount: 0, downloadsCount: 0, points: 0 });
      const e = map.get(name);
      e.filesCount += files; e.downloadsCount += dl; e.points += points;
    });
    const rows = [...map.values()].sort((a,b)=>(b.points-a.points)||(b.downloadsCount-a.downloadsCount)||(b.filesCount-a.filesCount)||a.name.localeCompare(b.name,"ar"));
    return { rows, anonymous };
  }

  async function fetchLeaderboardData() {
    const sb = window.supabaseClient || window._supabase;
    // 1) RPC aggregated (best)
    if (sb && typeof sb.rpc === "function") {
      try {
        const { data, error } = await sb.rpc("get_contributor_leaderboard");
        if (!error && Array.isArray(data)) return { items: data, source: "rpc" };
      } catch (_) {}
    }
    // 2) Approved submissions (if readable)
    if (sb && typeof sb.from === "function") {
      try {
        const { data, error } = await sb.from("submissions")
          .select("submitter_name,created_at,status,submission_type")
          .eq("submission_type", "resource")
          .in("status", ["approved","published"])
          .limit(500);
        if (!error && Array.isArray(data) && data.length) {
          return { items: data.map(x => ({ name: x.submitter_name, created_at: x.created_at, filesCount: 1, downloadsCount: 0 })), source: "submissions" };
        }
      } catch (_) {}
    }
    // 3) Fallback: resources (may lack names)
    const list = getResourceList();
    const dlMap = getDownloadsMap();
    const items = list.map((item) => {
      const name = cleanName(item.author_name || item.submitter_name || item.contributor_name || item.uploader_name || item.student_name || item.uploaded_by);
      const id = item?.id != null ? String(item.id) : "";
      const dl = id && dlMap[id] != null ? Number(dlMap[id]) || 0 : Number(item?.download_count || item?.downloads || 0) || 0;
      return { name, filesCount: 1, downloadsCount: dl, created_at: item.created_at || item.published_at || null };
    });
    return { items, source: "resources" };
  }

  function escLeaderboardHtml(html){ return String(html ?? ""); }

  function render() {
    const listEl = document.getElementById("leaderboardList");
    const statusEl = document.getElementById("leaderboardStatus");
    const countEl = document.getElementById("leaderboardCount");
    const noteEl = document.getElementById("leaderboardNote");
    if (!listEl || !statusEl) return;
    if (loading) { statusEl.hidden = false; statusEl.textContent = "جارٍ تحميل لوحة الصدارة..."; listEl.innerHTML = ""; return; }
    const { rows, anonymous } = aggregate(lastRows);
    if (countEl) countEl.textContent = `${rows.length} مساهم`;
    if (!rows.length && !(anonymous.points || anonymous.filesCount)) {
      statusEl.hidden = false;
      statusEl.textContent = "لا توجد مساهمات معتمدة بالأسماء بعد. كن أول من يرفع ملفاً ويظهر اسمه هنا.";
      listEl.innerHTML = "";
      if (noteEl) noteEl.textContent = "تظهر الصدارة عندما تحتوي المساهمات المعتمدة على اسم المساهم.";
      return;
    }
    statusEl.hidden = true;
    const top = rows.slice(0, 10);
    const anonRow = (anonymous.filesCount || anonymous.downloadsCount) ? `
      <div class="lb-row">
        <div class="lb-main">
          <span class="lb-rank">•</span>
          <div style="min-width:0">
            <div class="lb-name">مساهمون بدون اسم ظاهر</div>
            <div class="lb-meta">${Number(anonymous.filesCount) || 0} ملف • ${Number(anonymous.downloadsCount) || 0} تنزيل</div>
          </div>
        </div>
        <div class="lb-points">${Number(anonymous.points) || 0} نقطة</div>
      </div>` : "";
    const rowsHtml = top.map((r, idx) => `
      <div class="lb-row ${idx===0?"is-top1":""}">
        <div class="lb-main">
          <span class="lb-rank ${escapeHtml(rankClass(idx))}">${escapeHtml(medalFor(idx))}</span>
          <div style="min-width:0">
            <div class="lb-name">${escapeHtml(r.name)}</div>
            <div class="lb-meta">${Number(r.filesCount) || 0} ملف • ${Number(r.downloadsCount) || 0} تنزيل</div>
          </div>
        </div>
        <div class="lb-points">${Number(r.points) || 0} نقطة</div>
      </div>`).join("");
    listEl.innerHTML = escLeaderboardHtml(rowsHtml + anonRow);
    if (noteEl) noteEl.textContent = period === "month" ? "عرض مساهمات هذا الشهر (حسب تاريخ الإضافة المتاح)." : "أسماء المساهمين تُؤخذ من المساهمات المعتمدة. ثبّت اسمك عند كل رفع.";
  }

  function escapeHtml(v){ return String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }

  async function loadAndRender() {
    loading = true; render();
    try {
      const res = await fetchLeaderboardData();
      lastRows = Array.isArray(res.items) ? res.items : [];
      loading = false;
      render();
      if ((!lastRows.length || aggregate(lastRows).rows.length === 0) && res.source === "resources") {
        const noteEl = document.getElementById("leaderboardNote");
        if (noteEl) noteEl.textContent = "ملاحظة: لعرض الأسماء بدقة يلزم مصدر أسماء المساهمين (RPC/حقل contributor). حالياً لا توجد أسماء مساهمين في بيانات الموارد العامة.";
      }
    } catch (_) {
      loading = false;
      const statusEl = document.getElementById("leaderboardStatus");
      if (statusEl) { statusEl.hidden = false; statusEl.textContent = "تعذر تحميل لوحة الصدارة حالياً."; }
    }
  }

  function bind() {
    const tabs = document.getElementById("leaderboardTabs");
    if (tabs && !tabs.dataset.bound) {
      tabs.dataset.bound = "1";
      tabs.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-lb-period]");
        if (!btn) return;
        period = btn.dataset.lbPeriod === "month" ? "month" : "all";
        tabs.querySelectorAll("[data-lb-period]").forEach(b => b.classList.toggle("active", b === btn));
        render();
      });
    }
    // name consistency hint (kept)
    const inputs = document.querySelectorAll('input[name="submitter_name"], input[name="author"], input[name="name"], #contribName, #subName');
    inputs.forEach((inp) => {
      const container = inp.closest(".field, .form-group, .input-group, label") || inp.parentElement;
      if (!container || container.querySelector(".stage52-name-hint")) return;
      const hint = document.createElement("div");
      hint.className = "stage52-name-hint";
      hint.style.cssText = "margin-top:5px;font-size:11.5px;line-height:1.45;color:var(--muted,#475569);font-family:inherit";
      hint.textContent = "تنبيه: يُستخدم اسمك في لوحة الصدارة؛ ثبّت نفس الاسم في كل رفع حتى لا تتوزع نقاطك.";
      container.appendChild(hint);
    });
  }

  function init() {
    window.__nileinRenderLB = loadAndRender;
    bind();
    loadAndRender();
    document.addEventListener("nilein:sections-updated", () => { bind(); loadAndRender(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
