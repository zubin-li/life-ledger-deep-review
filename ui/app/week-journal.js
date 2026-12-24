import { readData } from "../data-store.js";
let selectedTimelineDate;
let weekCalendarReadError = false;

let timelineFilter = "all";

let journalMode = "timeline";

let journalVisibleCount = 24;

let journalFeedRevealFrom = 0;

let journalFeedFilterEntering = false;

let timelineListEntering = false;

let timelineListModel = { visible: [], month: [] };

let journalLibraryPhotos = null;

let timelineCalendarEmpty = false;


export function pulseJournalFeedFilter() {
  journalFeedRevealFrom = 0;
  journalFeedFilterEntering = true;
  $("#journalFeedPane")?.classList.add("is-filter-entering");
}

export function finishJournalFeedFilterMotion() {
  if (!journalFeedFilterEntering) return;
  const feedPane = $("#journalFeedPane");
  requestAnimationFrame(() => {
    feedPane?.classList.remove("is-filter-entering");
    journalFeedFilterEntering = false;
  });
}
let analyticsWindow = 30;

let selectedHabitSettingsId = "";

let journalSaveTimer = 0;

let selectedArchiveWeek = '';


export function renderWeekCalendar() {
  const host = $('#weekCalendar');
  if (!host) return;
  const {monday} = weekDatesFromKey(selectedWorkspaceWeek);
  const range = calendarMonthRange(monday), loading = googleCalendarLoadingMonths.has(range.key);
  const available = cloudProvider === 'cloudflare' && googleCalendar.configured;
  let count = 0;
  host.innerHTML = Array.from({length:7},(_,index)=>{
    const day = new Date(monday);day.setDate(monday.getDate()+index);const key = isoDate(day);
    const demo = !googleCalendar.connected && demoWorkspaceApi()?.isDemoActive(readData());
    const events = googleCalendar.connected || demo ? calendarEventsForDate(key) : [];
    count += events.length;
    return `<section class="week-calendar-day ${key === isoDate(new Date()) ? 'is-today' : ''}" role="listitem"><header><span>${escapeHtml(formatLocalizedDate(day,{weekday:'short'}))}</span><strong>${escapeHtml(formatLocalizedDate(day,{month:'short',day:'numeric'}))}</strong></header><div>${events.length ? events.map(event=>`<article class="week-calendar-event"><time>${escapeHtml(event.allDay ? languageText('全天','All day','Ganztägig') : [event.start,event.end].filter(Boolean).join('–'))}</time><strong>${escapeHtml(event.title || languageText('未命名日程','Untitled event','Unbenannter Termin'))}</strong>${event.calendarName ? `<small>${escapeHtml(event.calendarName)}</small>` : ''}</article>`).join('') : `<p class="week-calendar-empty ll-empty-enter">${escapeHtml(googleCalendar.connected ? loading ? languageText('读取中…','Loading…','Wird geladen…') : languageText('留一点空白','Room to breathe','Raum für dich') : '—')}</p>`}</div></section>`;
  }).join('');
  const status = $('#weekCalendarStatus'), connect = $('#weekCalendarConnect');
  const demoCalendar = !googleCalendar.connected && demoWorkspaceApi()?.isDemoActive(readData());
  status.textContent = demoCalendar ? languageText('示例日程','Sample schedule','Beispieltermine') : !googleCalendar.connected ? available ? languageText('连接后，这一周的日程会显示在这里。','Connect to see this week’s schedule here.','Verbinde deinen Kalender für die Termine dieser Woche.') : languageText('在线连接版可读取 Google 日历；纯本地模式尚未连接。','Google Calendar is available in the connected edition; local mode is not connected.','Google Kalender ist in der verbundenen Ausgabe verfügbar; lokal nicht verbunden.') : loading ? languageText('正在读取本周日程…','Reading this week’s events…','Wochentermine werden geladen…') : weekCalendarReadError || googleCalendar.stale ? languageText('暂时无法更新，保留已缓存日程。','Cannot refresh. Showing any cached events.','Aktualisierung nicht möglich. Vorhandene Termine bleiben sichtbar.') : languageText(`${count} 项日程 · 只读`,`${count} events · Read only`,`${count} Termine · Nur lesen`);
  connect.hidden = !available;
  connect.textContent = googleCalendar.connected ? languageText('选择日历','Calendars','Kalender wählen') : tr('calendarSync.trigger');
  host.dataset.connected = String(googleCalendar.connected);
}

export function formatLocalizedDate(date, options = {}) {
  return new Intl.DateTimeFormat(dateLocale(), options).format(date);
}

export function dateLocale() {
  return currentLang === "zh" ? "zh-CN" : currentLang === "de" ? "de-DE" : "en-GB";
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
      const ledger = L.normalize(readData().ledger, { lang: currentLang });
      const locale = i18n[currentLang]?.locale || "de-DE";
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
  for (let i = 0; i < 365; i++) {
    const key = isoDate(cursorDate);
    const log = getLog(key);
    if (!log.completed.includes(habitId)) break;
    streak += 1;
    cursorDate.setDate(cursorDate.getDate() - 1);
  }
  return streak;
}

export function renderWeekPromotedReview() {
  const key = selectedWorkspaceWeek;
  const output = readData().weeklyOutputs[key] || "";
  const art = $("#weekReviewHairline");
  const artSrc = output.trim() ? "./assets/hairline/week-review-done.svg" : "./assets/hairline/week-review-empty.svg";
  if (art && art.dataset.hairlineSrc !== artSrc) {
    art.dataset.hairlineSrc = artSrc;
    art.dataset.hairlineReady = "true";
    window.LifeLedgerInteraction?.mountHairline(art, artSrc);
  }
}

export function hairlineEmptyMarkup(asset, title, help, attrs = "") {
  return `<div class="hairline-empty ll-empty-enter"><div class="hairline-mount is-empty" data-hairline-src="${escapeHtml(asset)}" ${attrs} aria-hidden="true"></div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(help)}</p></div>`;
}

export function hydrateHairlineMounts(scope = document) {
  scope.querySelectorAll(".hairline-mount[data-hairline-src]:not([data-hairline-ready])").forEach(host => {
    host.dataset.hairlineReady = "true";
    window.LifeLedgerInteraction?.mountHairline(host, host.dataset.hairlineSrc);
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
export function syncJournalMonthOptions() {
  const select = $('#journalMonthFilter');
  if (!select || select.tagName !== 'SELECT') return;
  const months = [...new Set(Object.keys(readData().logs).filter(key => /^\d{4}-\d{2}-\d{2}$/.test(key) && !isFutureDate(key)).map(key => key.slice(0, 7)))].sort().reverse();
  const current = select.value;
  select.innerHTML = `<option value="">${escapeHtml(languageText('全部月份', 'All months', 'Alle Monate'))}</option>` + months.map(m => `<option value="${m}">${escapeHtml(formatLocalizedDate(new Date(`${m}-01T12:00:00`), { year: 'numeric', month: 'long' }))}</option>`).join('');
  select.value = months.includes(current) ? current : '';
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
  switchToView("today");
  setDailyToolPage("journal", { smooth: false });
  requestAnimationFrame(() => ($("#homeDayNote") || $("#dayNote"))?.focus({ preventScroll: true }));
}

export function wirePolishedEmptyCtas() {
  const bind = (selector, handler) => {
    const button = $(selector);
    if (!button || button.dataset.emptyCtaBound) return;
    button.dataset.emptyCtaBound = "1";
    button.addEventListener("click", handler);
  };
  bind("#weekEmptyStartReview", () => {
    const body = $("#module-body-review");
    if (body) body.dataset.writing = "1";
    syncWeekReviewEmptyHint("");
    requestAnimationFrame(() => {
      $("#weeklyOutputText")?.scrollIntoView({ block: "center" });
      $("#weeklyOutputText")?.focus({ preventScroll: true });
    });
  });
}

export function syncWeekReviewEmptyHint(output) {
  const body = $("#module-body-review");
  if (!body) return;
  let hint = $("#weekReviewEmptyHint");
  if (!hint) {
    hint = document.createElement("div");
    hint.id = "weekReviewEmptyHint";
    const promoted = body.querySelector(".week-review-promoted-card");
    if (promoted) body.insertBefore(hint, promoted);
    else body.prepend(hint);
  }
  // Empty state XOR editor: the empty card's button opens the editor (it was shown under the empty card too).
  const promoted = body.querySelector(".week-review-promoted-card");
  if (output.trim() || body.dataset.writing || document.activeElement?.id === "weeklyOutputText") {
    if (promoted) promoted.hidden = false;
    hint.hidden = true;
    hint.className = "";
    hint.innerHTML = "";
    return;
  }
  if (promoted) promoted.hidden = true;
  hint.hidden = false;
  hint.className = "week-review-empty-hint ll-polished";
  const cta = languageText("开始写本周复盘", "Start weekly reflection", "Wochenrückblick beginnen");
  hint.innerHTML = `${hairlineEmptyMarkup(
    "./assets/hairline/week-review-empty.svg",
    languageText("本周复盘还是空白", "Weekly reflection is empty", "Wochenrückblick ist leer"),
    languageText("有什么值得记住？什么想继续或改变？", "What is worth remembering? What to keep or change?", "Was bleibt? Was ändern?"),
  )}<button type="button" class="primary-button" id="weekEmptyStartReview">${escapeHtml(cta)}</button>`;
  hydrateHairlineMounts(hint);
  hint.querySelector(".hairline-empty")?.classList.add("ll-empty");
}

export function openWeekFromTimeline(key) {
  selectedWorkspaceWeek = key;
  selectedPlanningDate = isoDate(weekDatesFromKey(key).monday);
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
  if (timelineFilter === "photos") return entries.filter(entry => (calendarPhotosByDate.get(entry.date) || []).length);
  if (timelineFilter === "notes") return entries.filter(entry => String(entry.log.note || "").trim());
  return entries;
}

export function renderTimelineEntryList(visibleEntries = [], monthEntries = visibleEntries) {
  timelineListModel = { visible: visibleEntries, month: monthEntries };
  window.LifeLedgerViews.render("timelineList");
}

export async function renderTimelineDetail() {
  window.LifeLedgerViews.render("timelineDetail");
}

export function renderJournalPhotoLibrary(photos) {
  journalLibraryPhotos = photos;
  window.LifeLedgerViews.render("journalLibrary");
}

export function renderJournalComposer() {
  window.LifeLedgerViews.render("journalComposer");
}

export function init() {
  selectedTimelineDate = isoDate(new Date());
}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { pulseJournalFeedFilter, finishJournalFeedFilterMotion, renderWeekCalendar, formatLocalizedDate, dateLocale, temporalSpendCompareHint, habitStreak, renderWeekPromotedReview, hairlineEmptyMarkup, hydrateHairlineMounts, weekDaysWithCompletion, syncJournalMonthOptions, dominantMoodBetween, feedMoodClass, goTodayJournal, wirePolishedEmptyCtas, syncWeekReviewEmptyHint, openWeekFromTimeline, timelineEntriesForMonth, timelineMonthEntryBasis, applyTimelineFilter, renderTimelineEntryList, renderTimelineDetail, renderJournalPhotoLibrary, renderJournalComposer };
export const variables = {
  selectedTimelineDate: [() => selectedTimelineDate, value => { selectedTimelineDate = value; }],
  weekCalendarReadError: [() => weekCalendarReadError, value => { weekCalendarReadError = value; }],
  timelineFilter: [() => timelineFilter, value => { timelineFilter = value; }],
  journalMode: [() => journalMode, value => { journalMode = value; }],
  journalVisibleCount: [() => journalVisibleCount, value => { journalVisibleCount = value; }],
  journalFeedRevealFrom: [() => journalFeedRevealFrom, value => { journalFeedRevealFrom = value; }],
  journalFeedFilterEntering: [() => journalFeedFilterEntering, value => { journalFeedFilterEntering = value; }],
  timelineListEntering: [() => timelineListEntering, value => { timelineListEntering = value; }],
  timelineListModel: [() => timelineListModel, value => { timelineListModel = value; }],
  journalLibraryPhotos: [() => journalLibraryPhotos, value => { journalLibraryPhotos = value; }],
  timelineCalendarEmpty: [() => timelineCalendarEmpty, value => { timelineCalendarEmpty = value; }],
  analyticsWindow: [() => analyticsWindow, value => { analyticsWindow = value; }],
  selectedHabitSettingsId: [() => selectedHabitSettingsId, value => { selectedHabitSettingsId = value; }],
  journalSaveTimer: [() => journalSaveTimer, value => { journalSaveTimer = value; }],
  selectedArchiveWeek: [() => selectedArchiveWeek, value => { selectedArchiveWeek = value; }]
};
