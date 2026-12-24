// Moved from ui/legacy/15-calendar-review.js (the old public/app.js).
// Old builds wrote machine drafts into the monthly review (a facts + habit list, later the week notes copied in).
// The user never wrote those; show a review only when the text is the user's own (user 11/15).
const GENERATED_REVIEW_TAILS = [
  "## My perspective\n- What deserves to continue?\n- What is draining energy?\n- What is the most important next step?",
  "## 我的理解\n这个月哪些做法值得保留？哪些目标需要调整？\n\n## 下个月的一个关键改变",
  "## My Understanding\nWhat should I keep? Which goals need to evolve?\n\n## One key change for next month",
  "## Meine Einordnung\nWas sollte bleiben? Welche Ziele dürfen wachsen?\n\n## Eine zentrale Veränderung für den nächsten Monat",
];

export function writtenReview(text) {
  const value = String(text || "");
  const trimmed = value.trim();
  return GENERATED_REVIEW_TAILS.some(tail => trimmed.endsWith(tail)) && /^# .+\n\n## /.test(trimmed) ? "" : value;
}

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
  localStorage.setItem(CALENDAR_VIEW_KEY, calendarViewMode);
  notePrefChange();
  renderCalendar();
  if ($("#timelineView")?.classList.contains("active")) window.LifeLedgerViews.render("journalCalendar");
}

export function renderCalendar() {
  syncDemoCalendarPhotos(cursor);
  window.LifeLedgerViews.render("calendar");
}

export function renderReviewHealth() {
  const today = effectiveDemoTodayIso();
  const end = monthKey(cursor) === today.slice(0, 7) ? today : isoDate(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 12));
  globalThis.LifeLedgerHealthReview?.render(state.health, end, analyticsWindow);
}

export function renderReview() {
  return window.LifeLedgerLedger.withReadCache(renderReviewBody);
}

export function renderReviewBody() {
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

export function init() {}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { writtenReview, moodCalendarIcon, moodCalendarClass, calendarHeatLevel, setCalendarViewMode, renderCalendar, renderReviewHealth, renderReview, renderReviewBody, GENERATED_REVIEW_TAILS };
export const variables = {
  
};
