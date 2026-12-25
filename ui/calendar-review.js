// Month calendar and review page glue: the calendar's mood/heat view choice, the review page repaint order and
// the small mood/heat helpers the React calendar, journal and day views share.
import { pageState } from "./page.js";
import { writtenReview } from "../core/reviews.js";
import { readData } from "./data-store.js";
import { isoDate, monthKey } from "../core/model.js";
import { tryFocusPendingReviewScatter, pulseReviewInsightMotion } from "./review-helpers.js";
import { fitReviewText } from "./boot.js";
import { moodCalendarIcons, $ } from "./runtime.js";
import { wirePolishedEmptyCtas } from "./week-journal.js";
import { effectiveDemoTodayIso, syncDemoCalendarPhotos } from "./demo.js";
import { syncSegments } from "./motion.js";

export function moodCalendarIcon(mood) {
  const paths = moodCalendarIcons[mood];
  return paths ? `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>` : "";
}

export function moodCalendarClass(mood) {
  return mood === "低落" ? "mood-low" : mood === "平静" ? "mood-calm" : mood === "很好" ? "mood-good" : "mood-none";
}

export function calendarHeatLevel(progress) {
  if (!progress) return 0;
  if (progress < 34) return 1;
  if (progress < 67) return 2;
  if (progress < 100) return 3;
  return 4;
}

export function setCalendarViewMode(mode) {
  pageState.calendarViewMode = mode === "heatmap" ? "heatmap" : "mood";
  globalThis.LifeLedgerCore.devicePrefs.setPref(pageState.CALENDAR_VIEW_KEY, pageState.calendarViewMode);
  renderCalendar();
  if ($("#timelineView")?.classList.contains("active")) window.LifeLedgerViews.render("journalCalendar");
}

export function renderCalendar() {
  syncDemoCalendarPhotos(pageState.cursor);
  window.LifeLedgerViews.render("calendar");
}

// Health history ends today in the current month, else on the month's last day.
export function reviewHealthEnd() {
  const today = effectiveDemoTodayIso();
  return monthKey(pageState.cursor) === today.slice(0, 7) ? today : isoDate(new Date(pageState.cursor.getFullYear(), pageState.cursor.getMonth() + 1, 0, 12));
}

export function setAnalyticsWindow(days) {
  pageState.analyticsWindow = days;
  renderReview();
}

function renderReviewHealth() {
  window.LifeLedgerViews?.render("reviewHealth");
}

function renderReviewBody() {
  window.LifeLedgerViews?.render("reviewLedger");
  renderReviewHealth();
  window.LifeLedgerViews.render("reviewDashboard");
  pulseReviewInsightMotion();
  window.LifeLedgerViews.render("reviewDetails");
  globalThis.LifeLedgerUI?.notify();
  fitReviewText();
  syncSegments($("#reviewView"));
  wirePolishedEmptyCtas();
  if (pageState.pendingReviewScatterFocus) {
    requestAnimationFrame(() => tryFocusPendingReviewScatter());
    requestAnimationFrame(() => requestAnimationFrame(() => tryFocusPendingReviewScatter()));
  }
}

export function renderReview() {
  return window.LifeLedgerLedger.withReadCache(renderReviewBody);
}

