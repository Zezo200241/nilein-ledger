// === ADMIN_SMART_PLACEMENT_MATCH ===
(() => {
  function extractPlacementMeta(text) {
    const raw = String(text || "");
    const yearMatch = raw.match(/السنة\s*(\d+)/);
    const semMatch = raw.match(/السمستر\s*(\d+)/);
    return {
      year: yearMatch ? String(Number(yearMatch[1])) : "",
      semester: semMatch ? String(Number(semMatch[1])) : ""
    };
  }

  function decoratePendingCards() {
    const cards = document.querySelectorAll('[data-publish-sub]');
    cards.forEach((btn) => {
      const card = btn.closest('article, .card, .item, .submission-card, li, tr, div') || btn.parentElement;
      if (!card || card.querySelector('.admin-placement-badge')) return;

      const meta = extractPlacementMeta(btn.dataset.desc || card.textContent || "");
      if (!meta.year && !meta.semester) return;

      const labelParts = [
        meta.year ? `السنة ${meta.year}` : "",
        meta.semester ? `السمستر ${meta.semester}` : ""
      ].filter(Boolean);

      const badge = document.createElement('div');
      badge.className = 'admin-placement-badge';
      badge.style.cssText = [
        'display:inline-flex',
        'align-items:center',
        'gap:6px',
        'margin:6px 0',
        'padding:3px 9px',
        'border-radius:999px',
        'font-size:11.5px',
        'font-weight:700',
        'background:rgba(16,185,129,.12)',
        'color:#065f46',
        'border:1px solid rgba(16,185,129,.28)'
      ].join(';');
      badge.textContent = `التصنيف المقترح: ${labelParts.join(' • ')}`;

      btn.parentElement?.insertBefore(badge, btn);
    });
  }

  const origPrompt = window.prompt.bind(window);
  window.prompt = function(message, defaultValue) {
    const msg = String(message || "");
    if (msg.includes("رقم المادة") || msg.includes("المادة") || msg.includes("اختر")) {
      const activeBtn = document.activeElement?.closest?.('[data-publish-sub]') || document.querySelector('[data-publish-sub]:hover');
      const meta = extractPlacementMeta(activeBtn?.dataset?.desc || document.body.innerText || "");
      if (meta.year || meta.semester) {
        const hint = [
          meta.year ? `السنة ${meta.year}` : "",
          meta.semester ? `السمستر ${meta.semester}` : ""
        ].filter(Boolean).join(" • ");
        msg = `${msg}\n[التصنيف المحدد من الطالب: ${hint}]`;
      }
    }
    return origPrompt(msg, defaultValue);
  };

  function bindAdminPlacementAssist() {
    decoratePendingCards();
    const obs = new MutationObserver(() => {
      clearTimeout(window.__adminPlacementTimer);
      window.__adminPlacementTimer = setTimeout(decoratePendingCards, 120);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindAdminPlacementAssist, { once: true });
  } else {
    bindAdminPlacementAssist();
  }
})();
