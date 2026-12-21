/* === FOOTER + FAQ UI (extracted from app.js; DOM-only, no app.js scope deps) === */
// === ALL_IN_ONE_FAQS_SPACING_AND_COMPACT_FOOTER ===
(() => {
  const DEFAULT_FAQS = Array.isArray(window.NILEIN_DEFAULT_FAQS) && window.NILEIN_DEFAULT_FAQS.length
    ? window.NILEIN_DEFAULT_FAQS
    : [];

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const escFaqs = (items) => items.map((f) => `
        <details class="faq-item">
          <summary>${esc(f.q)}</summary>
          <p style="margin:0;padding:0 20px 14px;line-height:1.7;opacity:0.9;">${esc(f.a)}</p>
        </details>
      `).join("");

  const syncFaqs = () => {
    const faqList = document.getElementById("faqList");
    const chip = document.getElementById("faqsCountChip");
    if (!faqList) return;

    const existing = [...faqList.querySelectorAll("details")];
    const seen = new Set(existing.map((d) => (d.querySelector("summary")?.textContent || "").trim()));

    const items = [
      ...existing.map((d) => ({
        q: (d.querySelector("summary")?.textContent || "").trim(),
        a: (d.querySelector("p")?.textContent || "").trim()
      })).filter((x) => x.q),
      ...DEFAULT_FAQS.filter((item) => !seen.has(item.q))
    ];

    if (items.length >= 7 && (existing.length < 7 || faqList.children.length !== items.length)) {
      faqList.innerHTML = escFaqs(items);
    }
    if (chip) chip.textContent = `${items.length} أسئلة`;
  };

  const syncSpacing = () => {
    const annGrid = document.getElementById("announcementsGrid");
    const annSec = document.getElementById("announcementsSection");
    if (annGrid && annSec) {
      const hasCards = annGrid.children.length > 0;
      annGrid.style.display = hasCards ? "" : "none";
      annSec.style.paddingBottom = hasCards ? "" : "12px";
      annSec.style.marginBottom = hasCards ? "" : "4px";
    }

    const faqSec = document.getElementById("faqsSection");
    if (faqSec) {
      faqSec.style.paddingTop = "12px";
      faqSec.style.marginTop = "0px";
    }
  };

  const syncCompactFooter = () => {
    const styleId = "nilein-compact-footer-override";
    let st = document.getElementById(styleId);
    if (!st) {
      st = document.createElement("style");
      st.id = styleId;
      document.head.appendChild(st);
    }
    st.textContent = `
      footer.site-footer,
      #footer {
        padding: 10px 0 8px !important;
        margin-top: 14px !important;
        font-size: 11.5px !important;
        line-height: 1.3 !important;
      }
      footer.site-footer .footer-inner,
      #footer .footer-inner {
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 6px 12px !important;
      }
      footer.site-footer .footer-center-stack,
      #footer .footer-center-stack {
        gap: 3px !important;
        margin: 0 !important;
      }
      footer.site-footer .visit-badge,
      #footer .visit-badge {
        padding: 3px 9px !important;
        font-size: 10.5px !important;
        border-radius: 999px !important;
      }
      footer.site-footer .footer-tagline,
      #footer .footer-tagline {
        margin: 0 !important;
        font-size: 10.5px !important;
        opacity: 0.85;
      }
      footer.site-footer .footer-bottom,
      #footer .footer-bottom {
        padding-top: 6px !important;
        margin-top: 6px !important;
        font-size: 10px !important;
      }
    `;
  };

  const runAll = () => {
    if (window.__NILEIN_LAYOUT__) return;
    syncFaqs();
    syncSpacing();
    syncCompactFooter();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      runAll();
      setTimeout(runAll, 500);
      setTimeout(runAll, 1500);
    });
  } else {
    runAll();
    setTimeout(runAll, 500);
    setTimeout(runAll, 1500);
  }
  window.addEventListener("load", () => setTimeout(runAll, 600));
})();


// === STRUCTURED_THREE_TIER_FOOTER ===
(() => {
  const STYLE_ID = "nilein-three-tier-footer-style";

  const ensureStyles = () => {
    if (window.__NILEIN_LAYOUT__) return;
    let st = document.getElementById(STYLE_ID);
    if (!st) {
      st = document.createElement("style");
      st.id = STYLE_ID;
      document.head.appendChild(st);
    }
    st.textContent = `
      footer.site-footer,
      #footer,
      .site-footer {
        min-height: 0 !important;
        height: auto !important;
        padding: 14px 0 12px !important;
        margin-top: 14px !important;
      }
      #nileinFooter3Tier {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        text-align: center;
      }
      .nilein-ft-top {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
      }
      .nilein-ft-brand-row {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }
      .nilein-ft-brand-title {
        font-weight: 700;
        font-size: 13.5px;
        line-height: 1.3;
      }
      .nilein-ft-brand-row svg,
      .nilein-ft-brand-row img {
        width: 24px !important;
        height: 24px !important;
        max-width: 24px !important;
        max-height: 24px !important;
        flex: 0 0 24px;
      }
      .nilein-ft-subtitle {
        margin: 0 !important;
        font-size: 11.5px !important;
        line-height: 1.3 !important;
        opacity: 0.78;
      }
      .nilein-ft-mid {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 10px;
      }
      .nilein-ft-mid .visit-badge,
      .nilein-ft-mid [class*="visit"] {
        margin: 0 !important;
        padding: 4px 10px !important;
        font-size: 11px !important;
        line-height: 1.2 !important;
      }
      .nilein-ft-mid a,
      .nilein-ft-mid button {
        margin: 0 !important;
        padding: 4px 12px !important;
        font-size: 11px !important;
        line-height: 1.25 !important;
      }
      .nilein-ft-bottom {
        width: 100%;
        border-top: 1px solid rgba(148, 163, 184, 0.22);
        padding-top: 8px;
        margin-top: 2px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 6px 14px;
        text-align: center !important;
        font-size: 11px !important;
        line-height: 1.35 !important;
        opacity: 0.85;
      }
      .nilein-ft-bottom p,
      .nilein-ft-bottom span,
      .nilein-ft-bottom div {
        margin: 0 !important;
        text-align: center !important;
      }
    `;
  };

  const extractHeaderLogoClone = () => {
    const header = document.querySelector("header");
    if (!header) return null;
    const svg = header.querySelector("svg");
    if (svg) {
      const clone = svg.cloneNode(true);
      clone.removeAttribute("id");
      return clone;
    }
    const img = header.querySelector("img");
    if (img && img.src) {
      const clone = img.cloneNode(true);
      clone.removeAttribute("id");
      return clone;
    }
    return null;
  };

  const buildThreeTierFooter = () => {
    ensureStyles();
    const footer = document.querySelector("footer.site-footer, #footer, footer");
    if (!footer) return;
    if (footer.dataset.threeTierBuilt === "1") return;

    const visitEl =
      footer.querySelector(".visit-badge") ||
      [...footer.querySelectorAll("span, div, a, button")].find((el) =>
        (el.textContent || "").includes("رصيد الزيارات")
      );

    const adminEl =
      footer.querySelector('a[href*="admin"]') ||
      [...footer.querySelectorAll("a, button")].find((el) =>
        (el.textContent || "").trim() === "الإدارة"
      );

    const updatesEl =
      footer.querySelector('a[href="updates.html"]') ||
      footer.querySelector('a[href*="updates.html"]');

    const copyrightEl = [...footer.querySelectorAll("p, span, div")].find((el) => {
      const t = (el.textContent || "").trim();
      return (t.includes("2026") || t.includes("حقوق") || t.includes("©")) && t.length < 120;
    });

    const container = footer.querySelector(".container") || footer;

    const wrapper = document.createElement("div");
    wrapper.id = "nileinFooter3Tier";

    // 1. المستوى العلوي: الهوية
    const topTier = document.createElement("div");
    topTier.className = "nilein-ft-top";

    const brandRow = document.createElement("div");
    brandRow.className = "nilein-ft-brand-row";

    const logoClone = extractHeaderLogoClone();
    if (logoClone) brandRow.appendChild(logoClone);

    const brandTitle = document.createElement("span");
    brandTitle.className = "nilein-ft-brand-title";
    brandTitle.textContent = "محاسبة النيلين – الدفعة 33";
    brandRow.appendChild(brandTitle);

    const subtitle = document.createElement("p");
    subtitle.className = "nilein-ft-subtitle";
    subtitle.textContent = "دليلك الأكاديمي المنظم";

    topTier.appendChild(brandRow);
    topTier.appendChild(subtitle);

    // 2. المستوى الأوسط: الإحصائيات والإدارة
    const midTier = document.createElement("div");
    midTier.className = "nilein-ft-mid";
    if (visitEl) midTier.appendChild(visitEl);
    if (updatesEl) midTier.appendChild(updatesEl);
    if (adminEl) midTier.appendChild(adminEl);

    // 3. المستوى السفلي: الحقوق
    const bottomTier = document.createElement("div");
    bottomTier.className = "nilein-ft-bottom";



    if (copyrightEl) {
      copyrightEl.style.textAlign = "center";
      bottomTier.appendChild(copyrightEl);
    } else {
      const cp = document.createElement("span");
      cp.textContent = "© 2026 محاسبة النيلين";
      bottomTier.appendChild(cp);
    }

    wrapper.appendChild(topTier);
    wrapper.appendChild(midTier);
    wrapper.appendChild(bottomTier);

    container.innerHTML = "";
    container.appendChild(wrapper);
    footer.dataset.threeTierBuilt = "1";
  };

  const run = () => {
    if (window.__NILEIN_LAYOUT__) return;
    buildThreeTierFooter();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      run();
      setTimeout(run, 400);
      setTimeout(run, 1300);
    });
  } else {
    run();
    setTimeout(run, 400);
    setTimeout(run, 1300);
  }
  window.addEventListener("load", () => setTimeout(run, 500));
})();

