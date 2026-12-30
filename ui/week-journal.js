import { pageState } from "./page.js";
import { chooseWeek, cardWeek, weekDictating } from "./week-follow.js";
import { readData } from "./data-store.js";
import { isoDate, weekDatesFromKey, parseDate } from "../core/model.js";
import { calendarPhotosByDate, $, googleCalendarLoadingMonths } from "./runtime.js";
import { getLog } from "./habit-model.js";
import { timelineRange, escapeHtml } from "./page-render.js";
import { switchToView } from "./boot.js";
import { languageText, tr } from "./i18n.js";
import { setDailyToolPage } from "./views/DailyToolCard.jsx";
import { isFutureDate } from "./today-actions.js";
import { calendarEventsForDate, calendarMonthRange } from "./google-calendar.js";
import { demoWorkspaceApi } from "./demo.js";
import { mountHairline } from "./motion.js";

pageState.journalLibraryPhotos = null;

export function pulseJournalFeedFilter() {
  pageState.journalFeedRevealFrom = 0;
  pageState.journalFeedFilterEntering = true;
  $("#journalFeedPane")?.classList.add("is-filter-entering");
}

export function finishJournalFeedFilterMotion() {
  if (!pageState.journalFeedFilterEntering) return;
  const feedPane = $("#journalFeedPane");
  requestAnimationFrame(() => {
    feedPane?.classList.remove("is-filter-entering");
    pageState.journalFeedFilterEntering = false;
  });
}

pageState.journalSaveTimer = 0;

// The week page's read-only calendar (views/Week.jsx WeekCalendar draws it; repainted by renderView("weekCalendar")).
export function weekCalendarModel() {
  const {monday} = weekDatesFromKey(pageState.selectedWorkspaceWeek);
  const range = calendarMonthRange(monday), loading = googleCalendarLoadingMonths.has(range.key);
  const connected = pageState.googleCalendar.connected;
  const available = pageState.cloudProvider === 'cloudflare' && pageState.googleCalendar.configured;
  const demo = !connected && demoWorkspaceApi()?.isDemoActive(readData());
  const today = isoDate(new Date());
  let count = 0;
  const days = Array.from({length:7},(_,index)=>{
    const day = new Date(monday);day.setDate(monday.getDate()+index);const key = isoDate(day);
    const events = (connected || demo ? calendarEventsForDate(key) : []).map(event => ({
      id: event.id,
      time: event.allDay ? languageText('全天','All day','Ganztägig') : [event.start,event.end].filter(Boolean).join('–'),
      title: event.title || languageText('未命名日程','Untitled event','Unbenannter Termin'),
      calendarName: event.calendarName || '',
    }));
    count += events.length;
    return { key, today: key === today, weekday: formatLocalizedDate(day,{weekday:'short'}), date: formatLocalizedDate(day,{month:'short',day:'numeric'}), events };
  });
  const empty = connected ? loading ? languageText('读取中…','Loading…','Wird geladen…') : languageText('留一点空白','Room to breathe','Raum für dich') : '—';
  const status = demo ? languageText('示例日程','Sample schedule','Beispieltermine') : !connected ? available ? languageText('连接后，这一周的日程会显示在这里。','Connect to see this week’s schedule here.','Verbinde deinen Kalender für die Termine dieser Woche.') : languageText('在线连接版可读取 Google 日历；纯本地模式尚未连接。','Google Calendar is available in the connected edition; local mode is not connected.','Google Kalender ist in der verbundenen Ausgabe verfügbar; lokal nicht verbunden.') : loading ? languageText('正在读取本周日程…','Reading this week’s events…','Wochentermine werden geladen…') : pageState.weekCalendarReadError || pageState.googleCalendar.stale ? languageText('暂时无法更新，保留已缓存日程。','Cannot refresh. Showing any cached events.','Aktualisierung nicht möglich. Vorhandene Termine bleiben sichtbar.') : languageText(`${count} 项日程 · 只读`,`${count} events · Read only`,`${count} Termine · Nur lesen`);
  const connectLabel = connected ? languageText('选择日历','Calendars','Kalender wählen') : tr('calendarSync.trigger');
  return { connected, available, status, connectLabel, empty, days };
}

export function formatLocalizedDate(date, options = {}) {
  return new Intl.DateTimeFormat(dateLocale(), options).format(date);
}

export function dateLocale() {
  return pageState.currentLang === "zh" ? "zh-CN" : pageState.currentLang === "de" ? "de-DE" : "en-GB";
}

/** Shared caption for Today / Week / Review temporal spend compare rows. */
export function temporalSpendCompareHint(cmp, keys) {
  const L = globalThis.LifeLedgerLedger;
  if (!cmp || !keys) return "";
  if (cmp.direction === "same") return tr(keys.same);
  if (cmp.direction === "down") {
    if (cmp.deltaPercent != null) return tr(keys.less, { pct: cmp.deltaPercent });
    return "";
  }
  if (cmp.direction === "up") {
    if (L?.preferSpendCompareAmountCaption?.(cmp) && readData().ledger && keys.moreAmount) {
      const ledger = L.normalize(readData().ledger, { lang: pageState.currentLang });
      const locale = pageState.i18n[pageState.currentLang]?.locale || "de-DE";
      const amount = L.formatMoney(Math.abs(cmp.deltaMinor), ledger.settings.defaultCurrency, locale);
      return tr(keys.moreAmount, { amount });
    }
    const pct = L?.displaySpendDeltaPercent?.(cmp.deltaPercent, "up");
    if (pct != null) return tr(keys.more, { pct });
    return tr(keys.new);
  }
  if (cmp.currentExpenseMinor === 0 && cmp.previousExpenseMinor > 0 && keys.zero) return tr(keys.zero);
  return "";
}

export function habitStreak(habitId, date) {
  let streak = 0;
  const cursorDate = parseDate(date);
  for (let i = 0; i < 36500; i++) { // stops at the first missed day; the cap is only a safety net (M5-23)
    const key = isoDate(cursorDate);
    const log = getLog(key);
    // Today not ticked yet does not end the streak; it only does not add to it (M5-5).
    if (!log.completed.includes(habitId)) { if (i === 0 && key === isoDate(new Date())) { cursorDate.setDate(cursorDate.getDate() - 1); continue; } break; }
    streak += 1;
    cursorDate.setDate(cursorDate.getDate() - 1);
  }
  return streak;
}

export function renderWeekPromotedReview() {
  const key = cardWeek("reflection");
  const output = readData().weeklyOutputs[key] || "";
  const art = $("#weekReviewHairline");
  const artSrc = output.trim() ? "./assets/hairline/week-review-done.svg" : "./assets/hairline/week-review-empty.svg";
  if (art && art.dataset.hairlineSrc !== artSrc) {
    art.dataset.hairlineSrc = artSrc;
    art.dataset.hairlineReady = "true";
    mountHairline(art, artSrc);
  }
}

export function hairlineEmptyMarkup(asset, title, help, attrs = "") {
  return `<div class="hairline-empty ll-empty-enter"><div class="hairline-mount is-empty" data-hairline-src="${escapeHtml(asset)}" ${attrs} aria-hidden="true"></div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(help)}</p></div>`;
}

export function hydrateHairlineMounts(scope = document) {
  scope.querySelectorAll(".hairline-mount[data-hairline-src]:not([data-hairline-ready])").forEach(host => {
    host.dataset.hairlineReady = "true";
    mountHairline(host, host.dataset.hairlineSrc);
  });
}

export function weekDaysWithCompletion(key) {
  const { monday } = weekDatesFromKey(key);
  let filled = 0;
  for (let index = 0; index < 7; index += 1) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const day = isoDate(date);
    if (getLog(day).completed.length) filled += 1;
  }
  return Math.min(7, filled);
}

// Month filter: a native menu of the months that have entries (was an empty <input type=month> "---- --").
// views/Timeline.jsx renders these as the select's options.
export function journalMonths() {
  return [...new Set(Object.keys(readData().logs).filter(key => /^\d{4}-\d{2}-\d{2}$/.test(key) && !isFutureDate(key)).map(key => key.slice(0, 7)))].sort().reverse();
}

export function dominantMoodBetween(fromIso, toIso) {
  const counts = { 很好: 0, 平静: 0, 低落: 0 };
  Object.entries(readData().logs || {}).forEach(([date, log]) => {
    if (date < fromIso || date > toIso || !log?.mood) return;
    if (counts[log.mood] != null) counts[log.mood] += 1;
  });
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best?.[1] ? best[0] : "";
}

export function feedMoodClass(mood) {
  if (mood === "很好") return "mood-good";
  if (mood === "平静") return "mood-calm";
  if (mood === "低落") return "mood-low";
  return "";
}

export function goTodayJournal() {
  // "Write today's reflection" means today, not the day looked at last (M5-22).
  pageState.cursor = new Date();
  pageState.cursor.setHours(12, 0, 0, 0);
  pageState.selectedPlanningDate = isoDate(pageState.cursor);
  switchToView("today");
  setDailyToolPage("journal", { smooth: false });
  requestAnimationFrame(() => ($("#homeDayNote") || $("#dayNote"))?.focus({ preventScroll: true }));
}

// Weekly reflection: the empty card XOR the editor. null until the week first syncs (no card yet), then
// views/Week.jsx WeekReviewEmpty draws it; "writing" keeps the editor open after its empty card was clicked.
let weekReviewEmpty = null, weekReviewWriting = false;
export const weekReviewEmptyState = () => weekReviewEmpty;

export function startWeekReview() {
  weekReviewWriting = true;
  syncWeekReviewEmptyHint("");
  requestAnimationFrame(() => {
    $("#weeklyOutputText")?.scrollIntoView({ block: "center" });
    $("#weeklyOutputText")?.focus({ preventScroll: true });
  });
}

export function syncWeekReviewEmptyHint(output, reset = false) {
  if (!$("#module-body-review")) return;
  // An editor with the cursor in it stays open for the new week as well: closing it on blur would swallow a click on Dictate.
  if (reset) weekReviewWriting = document.activeElement?.id === "weeklyOutputText";
  weekReviewEmpty = !(output.trim() || weekReviewWriting || weekDictating() || document.activeElement?.id === "weeklyOutputText");
  window.LifeLedgerViews.render("weekReviewEmpty");
}

export function openWeekFromTimeline(key) {
  chooseWeek(key);
  switchToView('week');
  $('#weeklyOutputText')?.focus({preventScroll:true});
}

export function timelineEntriesForMonth(monthDate) {
  const { from, to } = timelineRange(monthDate);
  const dates = new Set(Object.keys(readData().logs || {}).filter(date => date >= from && date <= to));
  return [...dates]
    .map(date => ({ date, log: getLog(date) }))
    .filter(entry => entry.log.mood || entry.log.moodReason || entry.log.note || entry.log.completed.length)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function timelineMonthEntryBasis(monthDate, photosInMonth = []) {
  const basis = timelineEntriesForMonth(monthDate);
  const seen = new Set(basis.map(entry => entry.date));
  photosInMonth.forEach(photo => {
    if (!photo?.date || seen.has(photo.date)) return;
    seen.add(photo.date);
    basis.push({ date: photo.date, log: getLog(photo.date) });
  });
  return basis;
}

export function applyTimelineFilter(entries) {
  if (pageState.timelineFilter === "photos") return entries.filter(entry => (calendarPhotosByDate.get(entry.date) || []).length);
  if (pageState.timelineFilter === "notes") return entries.filter(entry => String(entry.log.note || "").trim());
  return entries;
}

export function renderTimelineEntryList(visibleEntries = [], monthEntries = visibleEntries) {
  pageState.timelineListModel = { visible: visibleEntries, month: monthEntries };
  window.LifeLedgerViews.render("timelineList");
}

export async function renderTimelineDetail() {
  window.LifeLedgerViews.render("timelineDetail");
}

export function renderJournalPhotoLibrary(photos) {
  pageState.journalLibraryPhotos = photos;
  window.LifeLedgerViews.render("journalLibrary");
}

export function renderJournalComposer() {
  window.LifeLedgerViews.render("journalComposer");
}

export function init() {
  pageState.selectedTimelineDate = isoDate(new Date());
}
