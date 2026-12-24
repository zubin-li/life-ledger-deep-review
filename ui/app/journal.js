// Moved from ui/legacy/23-review-insights.js, ui/legacy/24-inspector-journal.js (the old public/app.js).
// Review-page helpers moved to ui/review-helpers.js; the insights and long-range pages are still bridges.
export function analyticsApi() {
  return globalThis.LifeLedgerAnalytics;
}

export function renderInsights() {
  window.LifeLedgerInsights?.render({
    state: () => state, save: () => saveState(), text: languageText, escape: escapeHtml,
    toast: showToast, changed: () => window.LifeLedgerViews.render("weekInsights"), lang: dateLocale, currentWeek: () => isoWeekKey(new Date()),
    // same rule as the photo wall: cloud edition → R2, everything else → this device
    cloud: () => !window.LifeLedgerStorageSuffix && cloudMode && cloudProvider === "cloudflare", ns: () => window.LifeLedgerStorageSuffix || "",
  });
}
export function renderLongRange() {
  window.LifeLedgerLongRange?.render({
    state:()=>state,save:()=>saveState(),text:languageText,escape:escapeHtml,iso:isoDate,
    date:value=>formatLocalizedDate(parseDate(value),{year:'numeric',month:'short',day:'numeric'}),
    icon:renderIcon,status:value=>tr(`longTerm.${value}`),changed:()=>renderWeeklyWorkspace(),
    openMonth:key=>{syncJournalMonthOptions();$('#journalMonthFilter').value=key;setJournalMode('months');switchToView('timeline');},
    hairlineEmpty: hairlineEmptyMarkup,
    hydrateHairline: scope => hydrateHairlineMounts(scope || document),
  });
}

export function renderLedger() {
  window.LifeLedgerLedgerUI?.render({
    state: () => state,
    save: () => saveState(),
    text: languageText,
    escape: escapeHtml,
    iso: isoDate,
    lang: () => currentLang,
    locale: () => i18n[currentLang]?.locale || "de-DE",
    monthName: date => new Intl.DateTimeFormat(i18n[currentLang].locale, { month: "long", year: "numeric" }).format(date),
    toast: (message, options) => showToast(message, options),
    monthDailyRows: buildLedgerMonthDailyRows,
    openReviewScatter: openReviewScatterForMonth,
    bindScatterDotTips: bindReviewScatterDotTips,
    switchView: switchToView,
    hairlineEmpty: hairlineEmptyMarkup,
    hydrateHairline: scope => hydrateHairlineMounts(scope || document),
    changed: () => {
      window.LifeLedgerTodayWidgets?.render?.();
    },
  });
}

export function setJournalMode(mode) {
  const previousMode = journalMode;
  const previousRects = journalMode === "photos" || mode === "photos"
    ? captureSiblingRects(".journal-photo-library img, .timeline-entry-list img", node => node.src)
    : null;
  journalMode = ['weeks','months','photos','calendar'].includes(mode) ? mode : 'timeline';
  journalVisibleCount = 24;
  const layout = $(".timeline-layout");
  if (layout) layout.dataset.journalLayout = journalMode;
  const journal = $("#timelineView");
  if (journal) journal.dataset.journalLayout = journalMode;

  if (journalMode === "photos") timelineFilter = "photos";
  else if (timelineFilter === "photos") timelineFilter = "all";
  window.LifeLedgerViews.render("journalMode");
  const feedModes = ["weeks", "months", "timeline"];
  const feedModeChanged = feedModes.includes(previousMode) && feedModes.includes(journalMode) && previousMode !== journalMode;
  const feedPane = $("#journalFeedPane");
  if (feedModeChanged && feedPane) feedPane.classList.add("is-mode-entering");
  const timelineView = $("#timelineView");
  const calendarEntering = journalMode === "calendar" && previousMode !== "calendar";
  if (calendarEntering && timelineView) timelineView.classList.add("is-calendar-entering");
  if ($("#timelineView")?.classList.contains("active")) {
    void renderTimeline().then(() => {
      if (feedModeChanged && feedPane) {
        requestAnimationFrame(() => feedPane.classList.remove("is-mode-entering"));
      }
      if (calendarEntering && timelineView) {
        requestAnimationFrame(() => timelineView.classList.remove("is-calendar-entering"));
      }
    });
    requestAnimationFrame(() => {
      if (previousRects?.size) playFlipFromMap(previousRects, ".journal-photo-library img, .timeline-entry-list img", node => node.src);
    });
  } else if (feedModeChanged && feedPane) {
    feedPane.classList.remove("is-mode-entering");
  }
  if (!($("#timelineView")?.classList.contains("active")) && calendarEntering && timelineView) {
    timelineView.classList.remove("is-calendar-entering");
  }
}

export function captureSiblingRects(selector, key = node => node.dataset.id || node.dataset.date) {
  const map = new Map();
  $$(selector).forEach(node => {
    const id = key(node);
    if (!id) return;
    const rect = node.getBoundingClientRect();
    map.set(id, { x: rect.left, y: rect.top, width: rect.width, height: rect.height });
  });
  return map;
}

export function playFlipFromMap(previous, selector, key = node => node.dataset.id || node.dataset.date) {
  if (!previous?.size || window.LifeLedgerInteraction?.motionTravelDisabled()) return;
  // ponytail: first 24 nodes travel, the rest snap; enough for any on-screen list.
  window.LifeLedgerInteraction.afterRender(() => {
    const moves = $$(selector).slice(0, 24).map(node => {
      const before = previous.get(key(node));
      if (!before) return;
      const rect = node.getBoundingClientRect();
      const dx = before.x - rect.left;
      const dy = before.y - rect.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      return { node, dx, dy };
    }).filter(Boolean);
    return () => moves.forEach(({ node, dx, dy }) => {
      node.classList.add("is-moving");
      node.style.transition = "none";
      node.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      requestAnimationFrame(() => {
        node.style.transition = "transform 220ms var(--ease-spring)";
        node.style.transform = "translate3d(0, 0, 0)";
      });
      const clear = () => {
        node.style.transition = "";
        node.style.transform = "";
        node.classList.remove("is-moving");
        node.removeEventListener("transitionend", clear);
        node.removeEventListener("transitioncancel", clear);
      };
      node.addEventListener("transitionend", clear);
      node.addEventListener("transitioncancel", clear);
    });
  });
}

export function renderJournalCalendar() {
  window.LifeLedgerViews.render("journalCalendar");
}

export function init() {}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { analyticsApi, renderInsights, renderLongRange, renderLedger, setJournalMode, captureSiblingRects, playFlipFromMap, renderJournalCalendar };
export const variables = {
  
};
