// Review-page helpers moved to ui/review-helpers.js; the insights and long-range pages are still bridges.
import { readData } from "./data-store.js";
import { $$, $ } from "./runtime.js";
import { renderTimeline, escapeHtml, renderWeeklyWorkspace } from "./page-render.js";
import { pageState } from "./page.js";
import { hydrateHairlineMounts, hairlineEmptyMarkup, syncJournalMonthOptions, formatLocalizedDate, dateLocale } from "./week-journal.js";
import { switchToView } from "./boot.js";
import { bindReviewScatterDotTips, openReviewScatterForMonth, buildLedgerMonthDailyRows } from "./review-helpers.js";
import { showToast } from "./toast-store.js";
import { isoDate, parseDate, isoWeekKey } from "../core/model.js";
import { languageText, tr } from "./i18n.js";
import { renderIcon } from "./page-language.js";
export function analyticsApi() {
  return globalThis.LifeLedgerAnalytics;
}

export function renderInsights() {
  window.LifeLedgerInsights?.render({
    state: readData, save: () => window.LifeLedgerCore.store.save(), text: languageText, escape: escapeHtml,
    toast: showToast, changed: () => window.LifeLedgerViews.render("weekInsights"), lang: dateLocale, currentWeek: () => isoWeekKey(new Date()),
    // same rule as the photo wall: cloud edition → R2, everything else → this device
    cloud: () => !window.LifeLedgerStorageSuffix && pageState.cloudMode && pageState.cloudProvider === "cloudflare", ns: () => window.LifeLedgerStorageSuffix || "",
  });
}
export function renderLongRange() {
  window.LifeLedgerLongRange?.render({
    state:readData,save:()=>window.LifeLedgerCore.store.save(),text:languageText,escape:escapeHtml,iso:isoDate,
    date:value=>formatLocalizedDate(parseDate(value),{year:'numeric',month:'short',day:'numeric'}),
    icon:renderIcon,status:value=>tr(`longTerm.${value}`),changed:()=>renderWeeklyWorkspace(),
    openMonth:key=>{syncJournalMonthOptions();$('#journalMonthFilter').value=key;setJournalMode('months');switchToView('timeline');},
    hairlineEmpty: hairlineEmptyMarkup,
    hydrateHairline: scope => hydrateHairlineMounts(scope || document),
  });
}

export function renderLedger() {
  window.LifeLedgerLedgerUI?.render({
    state: readData,
    save: () => window.LifeLedgerCore.store.save(),
    text: languageText,
    escape: escapeHtml,
    iso: isoDate,
    lang: () => pageState.currentLang,
    locale: () => pageState.i18n[pageState.currentLang]?.locale || "de-DE",
    monthName: date => new Intl.DateTimeFormat(pageState.i18n[pageState.currentLang].locale, { month: "long", year: "numeric" }).format(date),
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
  const previousMode = pageState.journalMode;
  const previousRects = pageState.journalMode === "photos" || mode === "photos"
    ? captureSiblingRects(".journal-photo-library img, .timeline-entry-list img", node => node.src)
    : null;
  pageState.journalMode = ['weeks','months','photos','calendar'].includes(mode) ? mode : 'timeline';
  pageState.journalVisibleCount = 24;
  const layout = $(".timeline-layout");
  if (layout) layout.dataset.journalLayout = pageState.journalMode;
  const journal = $("#timelineView");
  if (journal) journal.dataset.journalLayout = pageState.journalMode;

  if (pageState.journalMode === "photos") pageState.timelineFilter = "photos";
  else if (pageState.timelineFilter === "photos") pageState.timelineFilter = "all";
  window.LifeLedgerViews.render("journalMode");
  const feedModes = ["weeks", "months", "timeline"];
  const feedModeChanged = feedModes.includes(previousMode) && feedModes.includes(pageState.journalMode) && previousMode !== pageState.journalMode;
  const feedPane = $("#journalFeedPane");
  if (feedModeChanged && feedPane) feedPane.classList.add("is-mode-entering");
  const timelineView = $("#timelineView");
  const calendarEntering = pageState.journalMode === "calendar" && previousMode !== "calendar";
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

