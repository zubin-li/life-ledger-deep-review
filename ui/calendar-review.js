// Month calendar and review page glue: the calendar's mood/heat view choice, the review page repaint order and
// the small mood/heat helpers the React calendar, journal and day views share.
/* global calendarViewMode:writable, cursor, moodCalendarIcons, CALENDAR_VIEW_KEY, analyticsWindow, monthKey, isoDate,
   effectiveDemoTodayIso, syncDemoCalendarPhotos, pulseReviewInsightMotion, fitReviewText, wirePolishedEmptyCtas,
   pendingReviewScatterFocus, tryFocusPendingReviewScatter, $ */
import { writtenReview } from "../core/reviews.js";
import { readData } from "./data-store.js";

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
  calendarViewMode = mode === "heatmap" ? "heatmap" : "mood";
  globalThis.LifeLedgerCore.devicePrefs.setPref(CALENDAR_VIEW_KEY, calendarViewMode);
  renderCalendar();
  if ($("#timelineView")?.classList.contains("active")) window.LifeLedgerViews.render("journalCalendar");
}

export function renderCalendar() {
  syncDemoCalendarPhotos(cursor);
  window.LifeLedgerViews.render("calendar");
}

function renderReviewHealth() {
  const today = effectiveDemoTodayIso();
  const end = monthKey(cursor) === today.slice(0, 7) ? today : isoDate(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 12));
  globalThis.LifeLedgerHealthReview?.render(readData().health, end, analyticsWindow);
}

function renderReviewBody() {
  window.LifeLedgerViews?.render("reviewLedger");
  renderReviewHealth();
  window.LifeLedgerViews.render("reviewDashboard");
  pulseReviewInsightMotion();
  window.LifeLedgerViews.render("reviewDetails");
  globalThis.LifeLedgerUI?.notify();
  fitReviewText();
  window.LifeLedgerInteraction?.syncSegments($("#reviewView"));
  wirePolishedEmptyCtas();
  if (pendingReviewScatterFocus) {
    requestAnimationFrame(() => tryFocusPendingReviewScatter());
    requestAnimationFrame(() => requestAnimationFrame(() => tryFocusPendingReviewScatter()));
  }
}

export function renderReview() {
  return window.LifeLedgerLedger.withReadCache(renderReviewBody);
}

Object.assign(globalThis, { writtenReview, moodCalendarIcon, moodCalendarClass, calendarHeatLevel, setCalendarViewMode, renderCalendar, renderReview });
