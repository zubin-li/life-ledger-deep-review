// Data, storage keys and cloud sync live in the data core (core/, built to public/core.js).
const { STORAGE_KEY, LANGUAGE_KEY, LANGUAGE_PREFERENCE_KEY, THEME_KEY, SIDEBAR_KEY, CALENDAR_VIEW_KEY, REMINDER_KEY,
  RESTORE_SAFETY_KEY, LOCAL_EDITION_KEY, LOCAL_EDITION, LOCAL_BACKUP_KEY, KEEP_ON_CLEAR, FOCUS_ACTIVE_KEY, BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION, MAX_IMPORT_BYTES, NAV_PAGES, DEMO_PREVIEW_SLUG, cloneData, createId, seed,
  STARTER_PACK_VERSION } = LifeLedgerCore.config;
const coreStore = LifeLedgerCore.store, coreCloud = LifeLedgerCore.cloud;
const stateStorage = coreStore.stateStorage;
// Saves reach IndexedDB in the background; let them land before the page goes away.
function reloadAfterSave() {
  Promise.resolve(stateStorage.flush?.()).finally(() => location.reload());
}
function lifeLedgerStorageKeys() {
  return [...new Set([...Object.keys(localStorage), ...(stateStorage.keys?.() || [])])];
}
// Removes every local record (logs, goals, photos, widget state, sample flags); keeps appearance + language.
function wipeLocalRecords() {
  lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).forEach(key => stateStorage.removeItem(key));
  // The photo walls are the only IndexedDB stores. Runs at boot, before the walls open them, so the
  // delete is never blocked by an open connection (a blocked delete would stall every later one).
  ["", "-2", "-3"].forEach(suffix => indexedDB.deleteDatabase(`life-ledger-wall${suffix}`));
  indexedDB.deleteDatabase(`life-ledger-photos${window.LifeLedgerStorageSuffix || ""}`); // day photos of the local edition
  indexedDB.deleteDatabase(`life-ledger-insights${window.LifeLedgerStorageSuffix || ""}`); // insight originals of the local edition
}
// Mac app: the sample only ever replaces localStorage records; the user's own photo walls (IndexedDB) stay.
function removeLocalKeys() {
  lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).forEach(key => stateStorage.removeItem(key));
}
function removeDemoWallPhotos() {
  const ns = window.LifeLedgerStorageSuffix || "";
  return Promise.all(["", "-2", "-3"].map(suffix => new Promise(done => {
    const request = indexedDB.open(`life-ledger-wall${suffix}${ns}`, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("photos", { keyPath: "id" });
    request.onerror = () => done();
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction("photos", "readwrite"), store = tx.objectStore("photos");
      const keys = store.getAllKeys();
      keys.onsuccess = () => keys.result.filter(key => String(key).startsWith("demo-")).forEach(key => store.delete(key));
      tx.oncomplete = tx.onerror = tx.onabort = () => { db.close(); done(); };
    };
  })));
}
const colors = {
  sage: { solid: "#6f8f7d", soft: "#dbe6dc" },
  amber: { solid: "#d7a84c", soft: "#f3e5bf" },
  coral: { solid: "#d97861", soft: "#f4d8d0" },
  blue: { solid: "#6e8c98", soft: "#d9e4e7" },
  violet: { solid: "#8b79c6", soft: "#e7e0f4" },
  cyan: { solid: "#4d9db3", soft: "#d9eef3" },
};
const moodCalendarIcons = {
  低落: '<path d="M4 12a8 8 0 0 1 16 0H4Z"/><path d="M12 4v13a3 3 0 0 0 6 0"/>',
  平静: '<path d="M20 4C10.4 4.5 4.3 9.8 4 19c7.1.8 14.7-3.1 16-15Z"/><path d="M4 21c3.4-7.5 8-11.8 14.4-16"/>',
  很好: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
};
const iconCatalog = {
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  footprints: '<path d="M4 16v-2.4C4 10.5 6.5 8 9.6 8H12M12 8 9 5m3 3-3 3"/><path d="M20 8v2.4c0 3.1-2.5 5.6-5.6 5.6H12m0 0 3 3m-3-3 3-3"/>',
  sunrise: '<path d="M12 2v8M4.9 4.9l3 3M2 12h4M18 12h4m-2.9-7.1-3 3"/><path d="M4 18h16M6 22h12"/><path d="M8 18a4 4 0 0 1 8 0"/>',
  alarm: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3 2 3m12-3 2 3M6.5 20.5 5 22m12.5-1.5L19 22"/>',
  dumbbell: '<path d="M6.5 6.5h-2v11h2m11-11h2v11h-2M6.5 9h3v6h-3m11-6h-3v6h3M9.5 12h5"/>',
  running: '<circle cx="13" cy="4" r="2"/><path d="m10 8 3 2 2-2m-5 0-2 5 4 2-2 6m2-6 4 2 2 4"/>',
  bike: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="m15 6-3 11-4-7h8l2.5 7.5M9 6h3"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21.2l7.8-7.7 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/><path d="M3.5 12h4l1.5-3 3 6 2-3h6.5"/>',
  bed: '<path d="M2 4v16M2 15h20v5M6 11V7h5a3 3 0 0 1 3 3v5M2 11h4v4"/>',
  apple: '<path d="M12 6c-1.5-2.2-4.5-2.1-6 .1-2.5 3.7.5 12 4 14 1.2.7 2-.4 3-.4s1.8 1.1 3 .4c3.5-2 6.5-10.3 4-14-1.5-2.2-4.5-2.3-6-.1"/><path d="M12 6c0-2 1.2-3.5 3-4"/>',
  droplets: '<path d="M12 2 7 8a7 7 0 1 0 10 0Z"/><path d="M8.5 14.5a3.5 3.5 0 0 0 3.5 3.5"/>',
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v12a4 4 0 0 0-4-4H2Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a4 4 0 0 1 4-4h6Z"/>',
  brain: '<path d="M9.5 4.5A3 3 0 0 0 6 8a3 3 0 0 0-1 5.8A3.5 3.5 0 0 0 9 19v1a2 2 0 0 0 4 0V6a3 3 0 0 0-3.5-1.5Z"/><path d="M14.5 4.5A3 3 0 0 1 18 8a3 3 0 0 1 1 5.8A3.5 3.5 0 0 1 15 19v1a2 2 0 0 1-2 2"/>',
  pen: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6M12 2v3"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
};
const defaultHabitIcons = {
  wake: "sunrise", move: "footprints", protein: "apple", strength: "dumbbell",
  exercise: "running", reading: "book", sleep2330: "bed", hydration: "droplets",
  meditation: "brain", deepwork: "timer", language: "pen",
};
const iconLabels = {
  zh: { target: "目标", footprints: "步行", sunrise: "早起", alarm: "闹钟", dumbbell: "力量", running: "跑步", bike: "骑行", heart: "健康", bed: "睡眠", apple: "营养", droplets: "饮水", book: "阅读", brain: "冥想", pen: "日记", timer: "专注", moon: "休息" },
  en: { target: "Target", footprints: "Walking", sunrise: "Wake early", alarm: "Alarm", dumbbell: "Strength", running: "Running", bike: "Cycling", heart: "Health", bed: "Sleep", apple: "Nutrition", droplets: "Hydration", book: "Reading", brain: "Mindfulness", pen: "Journal", timer: "Focus", moon: "Rest" },
  de: { target: "Ziel", footprints: "Gehen", sunrise: "Früh aufstehen", alarm: "Wecker", dumbbell: "Kraft", running: "Laufen", bike: "Radfahren", heart: "Gesundheit", bed: "Schlaf", apple: "Ernährung", droplets: "Trinken", book: "Lesen", brain: "Achtsamkeit", pen: "Tagebuch", timer: "Fokus", moon: "Erholung" },
};
const { i18n, dailyQuoteLibrary, monthNames, supportedLanguages } = LifeLedgerCore.i18n;
const requestedLanguage = new URLSearchParams(location.search).get("lang");
let currentLang = LifeLedgerCore.i18n.initialLanguage({
  search: location.search, stored: localStorage.getItem(LANGUAGE_KEY), explicit: localStorage.getItem(LANGUAGE_PREFERENCE_KEY),
});
const tr = (path, vars = {}) => LifeLedgerCore.i18n.translate(currentLang, path, vars);

// The state object is owned by the data core; `state` here is a live view of it (assigning replaces it there).
Object.defineProperty(globalThis, "state", { configurable: true, get: coreStore.getState, set: coreStore.replaceState });
let cursor = new Date();
cursor.setHours(12, 0, 0, 0);
let selectedDate = isoDate(cursor);
let selectedPlanningDate = isoDate(cursor);
let editingHabitId = null;
let selectedReviewWeek = isoWeekKey(new Date());
let focusReviewScope = "week";
let selectedFocusReviewMonth = monthKey(new Date());
let selectedWorkspaceWeek = isoWeekKey(new Date());
let weekNavPulse = false;
let dayPlanRoutinesExpanded = false;
let selectedAnalyticsHabitIds = [];
let analyticsChartType = "line";
let calendarViewMode = localStorage.getItem(CALENDAR_VIEW_KEY) === "heatmap" ? "heatmap" : "mood";
const previewName = DEMO_PREVIEW_SLUG;
const dayPlanPrototype = previewName === "day-plan-calendar-v1";
const searchParams = new URLSearchParams(location.search);
const { requestedMode, desktopMode, cloudBaseConfigured, deploymentMode, hostedCloudMode, cloudProvider, photosEnabled } = LifeLedgerCore.config;
const { cloudMode, cloudBaseAdapter } = coreCloud;
const desktopBridge = desktopMode === "tauri-local" ? window.LifeLedgerDesktopBridge : null;
// Confirmation / notice: the Mac app injects native sheets (window.appConfirm/appAlert) before this script runs;
// the browser keeps its own dialogs.
window.appConfirm ||= message => Promise.resolve(window.confirm(message));
window.appAlert ||= message => Promise.resolve(window.alert(message));
const desktopNativeBackup = Boolean(
  desktopBridge?.saveBackupJson
  && desktopBridge?.openBackupJson
  && desktopBridge?.saveBackupBinary
  && desktopBridge?.openBackupFile,
);
const androidNativeBackup = Boolean(
  !desktopBridge
  && window.LifeLedgerAndroidBackup?.pickImport
  && window.LifeLedgerAndroidBackup?.pickExport
  && window.__TAURI__?.core?.invoke,
);
let cloudBaseLoginState = null;
let deferredInstallPrompt = null;
let themeChoice = ["system", "light", "dark"].includes(localStorage.getItem(THEME_KEY)) ? localStorage.getItem(THEME_KEY) : "system";
let reminderSettings = loadReminderSettings();
let reminderTimer = null;
let focusTimer = null;
let voiceReflection = null;
let photoMemories = null;
const calendarPhotosByDate = new Map();
const calendarPhotoLoadedMonths = new Set();
const calendarPhotoLoadingMonths = new Set();
let timelineCursor = new Date();
timelineCursor.setDate(1);
timelineCursor.setHours(12, 0, 0, 0);
let timelineRenderVersion = 0;
let googleCalendar = {
  configured: false,
  connected: false,
  hideRecurring: true,
  accounts: [],
  lastSyncedAt: 0,
  stale: false,
};
const googleCalendarEvents = new Map();
const googleCalendarLoadedMonths = new Set();
const googleCalendarLoadingMonths = new Set();
let focusWakeLock = null;
let focusAudioContext = null;
let pendingImport = null;
let pendingMediaImport = null;
let pendingMoodDate = null;
let pendingMood = "";
let persistenceRequested = false;
let demoLanguageSynced = null; // reconcile once on boot too (a stale stored tag stranded old-language text)
let dailyToolPage = "journal";
let dailyToolScrollFrame = 0;
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
function weekdayName(day) { return i18n[currentLang].weekdayNames[day]; }
function weekdayShortName(day) {
  const name = weekdayName(day);
  return currentLang === "zh" ? name.replace(/^星期/, "周") : name.slice(0, 3);
}
function monthName(monthIndex) { return monthNames[currentLang]?.[monthIndex] || String(monthIndex + 1); }
function formatDateChip(date) {
  return tr("dateChip", { year: date.getFullYear(), month: date.getMonth() + 1, monthName: monthName(date.getMonth()), day: date.getDate(), weekday: weekdayName(date.getDay()) });
}
// Built-in habits are shown in the UI language until the user renames them.
function displayHabitName(habit) {
  const local = i18n[currentLang].defaultHabits[habit.id];
  if (!local) return habit.name;
  const isDefaultName = !habit.name || Object.values(i18n).some(lang => lang.defaultHabits?.[habit.id] === habit.name);
  return isDefaultName ? local : habit.name;
}
function displayUnit(unit) { return i18n[currentLang].units[unit] || unit; }
function moodLabel(mood) { return i18n[currentLang].mood.values[mood] || mood; }
function iconKey(habit) { return iconCatalog[habit.icon] ? habit.icon : (defaultHabitIcons[habit.id] || "target"); }
function renderIcon(value, className = "") {
  const key = iconCatalog[value] ? value : "target";
  return `<svg class="lucide-icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconCatalog[key]}</svg>`;
}
function setText(selector, value) { const el = $(selector); if (el && !el.closest("[data-react-owned]")) el.textContent = value; }
function setPlaceholder(selector, value) { const el = $(selector); if (el && !el.closest("[data-react-owned]")) el.placeholder = value; }
function setAria(selector, value) { const el = $(selector); if (el && !el.closest("[data-react-owned]")) el.setAttribute("aria-label", value); }
function languageText(zh, en, de) { return currentLang === "zh" ? zh : currentLang === "de" ? de : en; }
// "慎终如始，则无败事。——《道德经》" → { text, source }; the source part is optional.
function parseCustomQuotes(raw) {
  return String(raw || "").split(/\n+/).map(line => line.trim()).filter(Boolean).slice(0, 100).map(line => {
    const m = /^(.*?)\s*(?:——|—|--)\s*(.+)$/.exec(line);
    return m && m[1] ? { text: m[1].trim().slice(0, 300), source: m[2].trim().slice(0, 120) } : { text: line.slice(0, 300), source: "" };
  });
}
function customQuotes() {
  const q = state?.quoteSettings;
  return q?.mode === "custom" && Array.isArray(q.items) ? q.items.filter(item => item && String(item.text || "").trim()) : [];
}
function quoteFor(slot = 0) {
  const custom = customQuotes();
  const library = custom.length ? custom : dailyQuoteLibrary[currentLang] || dailyQuoteLibrary.en;
  const now = new Date();
  const dayNumber = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return library[(dayNumber + slot) % library.length];
}
function applyTheme() {
  const resolved = themeChoice === "system" ? (systemTheme.matches ? "dark" : "light") : themeChoice;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#17191d" : "#f5f5f7");
  if ($("#themeSelect")) $("#themeSelect").value = themeChoice;
  setText("#themeCurrentIcon", { system: "◐", light: "☀", dark: "☾" }[themeChoice]);
}
function applyFont() {
  const storedFont = localStorage.getItem("life-ledger-font");
  const font = ["rounded", "serif"].includes(storedFont) ? storedFont : "system";
  if (document.documentElement?.dataset) {
    if (font === "system") delete document.documentElement.dataset.font;
    else document.documentElement.dataset.font = font;
  }
  if ($("#fontSelect")) $("#fontSelect").value = font;
}
function applyLanguage() {
  // only on change: every write fires a mutation the Mac shell turns into a native menu rebuild
  if (document.documentElement.lang !== i18n[currentLang].locale) document.documentElement.lang = i18n[currentLang].locale;
  document.body.dataset.language = currentLang;
  document.title = tr("title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", tr("metaDescription"));
  window.LifeLedgerShell?.notify();
  renderDeviceProfile();
  $$('[data-install-app]').forEach(button => {
    button.setAttribute("title", deferredInstallPrompt ? tr("pwa.ready") : tr("pwa.install"));
    button.setAttribute("aria-label", tr("pwa.install"));
  });
  const activeView = $(".nav-item.active")?.dataset.view || "today";
  document.body.dataset.activeView = activeView;
  const heroQuote = quoteFor(0);
  setText(".hero-copy h2", heroQuote.text);
  setText(".quote-source", heroQuote.source);
  setText(".progress-orbit-label", tr("hero.progress"));
  setText(".mood-card .kicker", tr("mood.kicker"));
  setText(".mood-card h3", tr("mood.title"));
  applyMoodReasonLanguage();
  photoMemories?.setLanguage(currentLang);
  $$("#quickMood button, #drawerMood button").forEach(button => {
    button.innerHTML = `<span class="mood-option-icon mood-${button.dataset.mood === "低落" ? "low" : button.dataset.mood === "平静" ? "calm" : "good"}">${moodCalendarIcon(button.dataset.mood)}</span>${moodLabel(button.dataset.mood)}`;
  });
  setText("#timelineKicker", tr("timeline.kicker"));
  setText("#timelineTitle", tr("timeline.title"));
  setText("#timelineDescription", tr("timeline.description"));
  setAria("#timelinePreviousMonth", tr("timeline.previous"));
  setAria("#timelineNextMonth", tr("timeline.next"));
  setText(".habits-heading .kicker", tr("foundations.kicker"));
  setText(".habits-heading h2", tr("foundations.title"));
  setAria("#todayHabitCarousel", tr("foundations.carousel"));
  setAria("#todayHabitViewport", tr("foundations.carousel"));
  setAria("#habitCarouselNav", tr("foundations.carousel"));
  setAria("#previousHabitPage", tr("foundations.previousPage"));
  setAria("#nextHabitPage", tr("foundations.nextPage"));
  applyFocusLanguage();
  setText('[data-plan="selected-day"] .kicker', tr("todayGoals.kicker"));
  setText('[data-plan="selected-day"] .daily-goals-heading h3', tr("todayGoals.title"));
  setText('[data-plan="selected-day"] .daily-goals-heading p', tr("todayGoals.desc"));
  setAria("#previousPlanDay", tr("todayGoals.previous"));
  setAria("#nextPlanDay", tr("todayGoals.next"));
  setText("#openDayPlan span", tr("dayPlan.open"));
  setAria("#openDayPlan", tr("dayPlan.open"));
  setAria(".close-day-plan", tr("dayPlan.close"));
  applyCalendarLanguage();
  setText(".daily-journal-card .kicker", tr("journal.kicker"));
  setText(".daily-journal-card h3", tr("journal.title"));
  setText(".daily-journal-card .daily-goals-heading p", tr("journal.desc"));
  setText("#homeJournalSave", tr("journal.autosaved"));
  setPlaceholder("#homeDayNote", tr("journal.placeholder"));
  setText("#journalToolTab span", tr("journal.tabReflection"));
  setText("#focusToolTab span", tr("journal.tabFocus"));
  setAria("#dailyToolTabs", tr("journal.switchAria"));
  setAria('#dailyToolTabs [data-daily-tool="journal"]', tr("journal.showReflection"));
  setAria('#dailyToolTabs [data-daily-tool="focus"]', tr("journal.showFocus"));
  setAria('[data-daily-tool-page="journal"]', tr("journal.showReflection"));
  setAria('[data-daily-tool-page="focus"]', tr("journal.showFocus"));
  setAria(".daily-tool-pagination", tr("journal.switchAria"));
  setText(".calendar-toolbar .kicker", tr("calendar.kicker"));
  setText(".calendar-toolbar p", tr("calendar.desc"));
  setAria("#prevMonth", tr("calendar.prev"));
  setAria("#nextMonth", tr("calendar.next"));
  setAria("#calendarViewSwitch", tr("calendar.viewMode"));
  setText('[data-calendar-view="mood"] span', tr("calendar.viewMood"));
  setText('[data-calendar-view="heatmap"] span', tr("calendar.viewHeatmap"));
  const weekdayRow = $(".weekdays");
  if (weekdayRow) weekdayRow.innerHTML = i18n[currentLang].calendar.weekdays.map(day => `<span>${day}</span>`).join("");
  renderCalendarLegend();
  setAria("#previousWorkspaceWeek", tr("week.previous"));
  setAria("#nextWorkspaceWeek", tr("week.next"));
  setText(".weekly-card-heading .kicker", tr("week.checklist"));
  setText(".weekly-card-heading h3", tr("week.goalsTitle"));
  setText('[data-goal-horizon="week"]', tr("longTerm.tabWeek"));
  setText('[data-goal-horizon="long"]', tr("longTerm.tabLong"));
  setAria("#goalHorizonSwitch", languageText("目标周期", "Goal horizon", "Zielhorizont"));
  setText(".weekly-writing-heading .kicker", tr("week.outputKicker"));
  setText(".weekly-writing-heading h3", tr("week.outputTitle"));
  setText(".weekly-writing-heading .autosave", tr("week.autosave"));
  setPlaceholder("#weeklyOutputText", tr("week.outputPlaceholder"));
  const weeklyFooter = $(".weekly-writing-panel footer span:last-child");
  if (weeklyFooter) weeklyFooter.textContent = tr("week.savedToWeek");
  setText(".chart-panel .kicker", languageText("节奏", "RHYTHM", "RHYTHMUS"));
  setText(".chart-panel h3", tr("review.rhythm"));
  setText(".chart-panel .panel-meta", tr("review.byDate"));
  setText(".resistance-panel .kicker", tr("review.analyticsKicker"));
  setText(".resistance-panel h3", tr("review.analyticsTitle"));
  setText("#addPeriodTarget", tr("review.addMetric"));
  setText('[data-analytics-chart="line"]', tr("review.lineView"));
  setText('[data-analytics-chart="bar"]', tr("review.barView"));
  setAria("#analyticsChartMode", tr("review.chartType"));
  setText(".monthly-reflection-panel .kicker", languageText("月度感想", "MONTHLY REFLECTION", "MONATSREFLEXION"));
  setText(".monthly-reflection-panel h3", tr("review.reflection"));
  setText(".monthly-reflection-panel .autosave", tr("week.autosave"));
  
  setText(".settings-intro .kicker", languageText("习惯", "HABITS", "GEWOHNHEITEN"));
  setText("#addHabitButton", tr("habits.add"));
  applyDialogLanguage();
  setText("#saveState", tr("drawer.saveIdle"));
  setText("#completeDay", tr("drawer.complete"));
  setAria("#closeDrawer", tr("drawer.close"));
  setText(".drawer-content section:nth-child(1) .drawer-section-title h3", tr("drawer.goalTitle"));
  setText(".drawer-content section:nth-child(2) .drawer-section-title h3", tr("dayPlan.schedule"));
  setText(".drawer-content section:nth-child(3) .drawer-section-title h3", tr("drawer.moodTitle"));
  setText('label[for="dayNote"] h3', tr("drawer.noteTitle"));
  setText('label[for="dayNote"] span', tr("drawer.markdown"));
  const drawerDate = parseDate(selectedDate);
  setText("#drawerWeekday", weekdayName(drawerDate.getDay()).toUpperCase());
  setText("#drawerDate", formatDateChip(drawerDate));
  setPlaceholder("#dayNote", tr("drawer.notePlaceholder"));
  setText("#toast p", tr("toast.saved"));
  $("#themeControl")?.setAttribute("aria-label", tr("theme.label"));
  setAria("#themeSelect", tr("theme.label"));
  const themeSelect = $("#themeSelect");
  if (themeSelect) {
    themeSelect.options[0].textContent = tr("theme.system");
    themeSelect.options[1].textContent = tr("theme.light");
    themeSelect.options[2].textContent = tr("theme.dark");
    const fontOptions = $("#fontSelect")?.options;
    if (fontOptions) {
      setAria("#fontSelect", languageText("字体", "Font", "Schrift"));
      fontOptions[0].textContent = languageText("苹方 / SF", "SF Pro", "SF Pro");
      fontOptions[1].textContent = languageText("圆体", "SF Rounded", "SF Rounded");
      fontOptions[2].textContent = languageText("宋体 / New York", "New York", "New York");
    }
  }
  setAria(".backup-tabs", tr("backup.tabsAria"));
  setText("#clearImportFile", tr("backup.reselect"));
  setText("#restoreImport", tr("backup.restore"));
  setText("#undoRestore", tr("backup.undo"));
  setText("#downloadConflictRecovery", tr("backup.conflictDownload"));
  setText("#dismissConflictRecovery", tr("backup.conflictDismiss"));
  setText("#exportConfirm", tr("export.confirm"));
  applyCloudBaseLanguage();
  applyReminderLanguage();
  applyTheme();
  renderIconPicker();
  setSaveMode(cloudMode ? "cloud" : "", cloudMode ? tr("save.cloudSaved") : tr("save.localPreview"));
  if (isDemoWorkspaceActive() && demoLanguageSynced !== currentLang) {
    const api = demoWorkspaceApi();
    if (api) {
      state = api.relocalizeDemoWorkspace(state, currentLang);
      if (window.LifeLedgerLedger?.relocalizeDemoLedger) {
        state.ledger = window.LifeLedgerLedger.relocalizeDemoLedger(state.ledger, currentLang);
      }
      demoLanguageSynced = currentLang;
      saveState({ skipCloud: true });
    }
  }
  applyStaticLanguage();
  syncJournalMonthOptions();
}
// Strings that are created once (static HTML, one-off widgets) and so are missed by the page renderers.
function applyStaticLanguage() {
  const L = languageText, each = (sel, fn) => $$(sel).filter(n => !n.closest("[data-react-owned]")).forEach(fn);
  setAria(".daily-planning-grid", L("今日日程与复盘", "Daily calendar and reflection", "Tagesplan und Reflexion"));
  setAria("#weekCalendar", L("周日历", "Week calendar", "Wochenkalender"));
  setAria("#weekAgenda", L("本周日程", "Week agenda", "Wochenagenda"));
  setAria("#weeklyGoalInput", L("添加本周目标", "Add weekly goal", "Wochenziel hinzufügen"));
  setAria("#habitLibraryOverview", L("习惯概览", "Habit overview", "Gewohnheiten im Überblick"));
  setAria(".habit-settings-table", L("习惯列表", "Habits", "Gewohnheiten"));
  setAria("#habitStreakCalendar", L("连续记录", "Habit streak", "Serie"));
  setAria("#timelineFilter", L("时间轴筛选", "Timeline filter", "Zeitleisten-Filter"));
  setAria("#timelineEntryList", L("时间轴条目", "Timeline entries", "Einträge"));
  setAria("#timelineDetail", L("条目详情", "Entry detail", "Eintrag"));
  setAria("#journalFeedPane", L("时间轴", "Timeline", "Zeitleiste"));
  setAria("#focusPresetGroup", L("计时长度", "Timer length", "Timerlänge"));
  // timeline calendar repeats the Today calendar controls
  setAria("#journalCalendarViewSwitch", tr("calendar.viewMode"));
  each('#journalCalendarViewSwitch [data-calendar-view="mood"] span', n => { n.textContent = tr("calendar.viewMood"); });
  each('#journalCalendarViewSwitch [data-calendar-view="heatmap"] span', n => { n.textContent = tr("calendar.viewHeatmap"); });
  setAria("#journalPrevMonth", tr("calendar.prev")); setAria("#journalNextMonth", tr("calendar.next"));
  each(".weekdays", row => [...row.children].forEach((n, i) => { n.textContent = i18n[currentLang].calendar.weekdays[i]; }));
  // settings dialog
  setAria("#settingsDialog .close-settings", L("关闭", "Close", "Schließen"));
  // dictation buttons + week module collapse
  each(".field-voice-button:not(.is-listening)", b => { b.querySelector("span").textContent = L("语音输入", "Dictate", "Diktieren"); b.setAttribute("aria-label", L("语音输入", "Dictate", "Diktieren")); });
  each("#weekView .module-card[data-module] .module-collapse-toggle", t => t.setAttribute("aria-label", t.closest(".module-card").classList.contains("is-collapsed") ? L("展开", "Expand", "Ausklappen") : L("收起", "Collapse", "Einklappen")));
  // habit inspector form: its values were filled once in the old language
  if (selectedHabitSettingsId && $("#habitInspectorForm") && !$("#habitInspectorForm").dataset.dirty) populateHabitInspectorForm(selectedHabitSettingsId);
  // focus label falls back to the sample's default topic, which is localized with the sample
  setText("#focusInlineLabel", focusTimer?.snapshot?.()?.label || state.focusSettings?.defaultTopic || tr("focus.untitled"));
}
function applyFocusLanguage() {
  setAria("#openFocusTimer", tr("focus.settings"));
  setAria("#focusQuickPresets", tr("focus.presetSummary", { focus: 25, break: 5 }));
  setPlaceholder("#focusCustomLabel", tr("focus.customPlaceholder"));
  setText("#focusFinish", tr("focus.finish"));
  setText("#focusInterrupt", tr("focus.interrupt"));
  setText("#focusSkipBreak", tr("focus.skipBreak"));
  setAria(".close-focus-dialog", tr("focus.close"));
  setAria("#focusReviewScope", tr("focus.reviewScope"));
  $$('[data-focus-review-scope]').forEach(button => { button.textContent = tr(`focus.${button.dataset.focusReviewScope === "week" ? "scopeWeek" : "scopeMonth"}`); });
  setAria("#focusReviewBars", tr("focus.reviewChart"));
  renderFocusOverview();
  renderFocusTimer(focusTimer?.snapshot() || null);
}
function applyCloudBaseLanguage() {
  setPlaceholder("#cloudbaseCode", tr("cloudbase.codePlaceholder"));
  setText("#cloudbaseSendCode", tr("cloudbase.send"));
  setText("#cloudbaseAuthConfirm", tr("cloudbase.confirm"));
  setText("#cloudbaseSignOut", tr("cloudbase.signOut"));
  setAria(".close-cloudbase-auth", tr("cloudbase.close"));
}
function applyDialogLanguage() {
  setText("#habitForm header .kicker", tr("dialog.kicker"));
  setAria(".close-habit-dialog", tr("dialog.close"));
  setPlaceholder('#habitForm textarea[name="note"]', tr("dialog.notePlaceholder"));
  setAria("#iconPickerPopover", tr("dialog.icon"));
  setAria("#colorPickerPopover", tr("dialog.color"));
  setPlaceholder('#habitForm input[name="name"]', tr("dialog.namePlaceholder"));
  $$('select[name="frequency"]').forEach(frequency => {
    frequency.options[0].textContent = tr("habits.daily");
    frequency.options[1].textContent = languageText("每周", "Weekly", "Wöchentlich");
    frequency.options[2].textContent = languageText("每月", "Monthly", "Monatlich");
  });
  setText(".daily-score-choice strong", tr("dialog.dailyScore"));
  setText(".daily-score-choice small", tr("dialog.dailyScoreHelp"));
  setText(".form-hint", tr("dialog.hint"));
  setText("#deleteHabitButton", tr("dialog.delete"));
  setText("#habitForm .secondary-button", tr("dialog.cancel"));
  const habit = state?.habits?.find(h => h.id === editingHabitId);
  setText("#habitDialogTitle", habit ? tr("dialog.editTitle", { habit: displayHabitName(habit) }) : tr("dialog.addTitle"));
  renderColorPicker();
  updateHabitFormPreview();
}

function demoWorkspaceApi() {
  return window.LifeLedgerDemoWorkspace;
}

function demoDismissedStorageKey() {
  return demoWorkspaceApi()?.resolveDismissedKey(previewName) || "life-ledger-demo-dismissed-v1";
}

function isDemoWorkspaceActive() {
  return Boolean(demoWorkspaceApi()?.isDemoActive(state));
}

/** Demo workspaces pretend today is at least mid-month in the current month so review charts are not empty on the 1st. */
function effectiveDemoTodayIso() {
  const real = isoDate(new Date());
  if (!isDemoWorkspaceActive()) return real;
  const cap = isoDate(demoWorkspaceApi().demoSeedAnchor(new Date()));
  if (cap.slice(0, 7) !== real.slice(0, 7)) return real;
  return cap > real ? cap : real;
}

function demoPhotoAnchorDate() {
  const seededAt = state?.meta?.demo?.seededAt;
  if (seededAt && !Number.isNaN(Date.parse(seededAt))) return new Date(seededAt);
  return new Date();
}

function mergeDemoTimelinePhotos(photos, from, to) {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return photos;
  const demoPhotos = api.demoPhotosForRange(from, to, demoPhotoAnchorDate());
  if (!demoPhotos.length) return photos;
  return [...photos, ...demoPhotos];
}

function syncDemoCalendarPhotos(date) {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return;
  const year = date.getFullYear();
  const month = date.getMonth();
  const from = isoDate(new Date(year, month, 1, 12));
  const to = isoDate(new Date(year, month + 1, 0, 12));
  [...calendarPhotosByDate.keys()].filter(day => day >= from && day <= to).forEach(day => {
    const kept = (calendarPhotosByDate.get(day) || []).filter(photo => !photo.demo);
    if (kept.length) calendarPhotosByDate.set(day, kept);
    else calendarPhotosByDate.delete(day);
  });
  api.demoPhotosForRange(from, to, demoPhotoAnchorDate()).forEach(photo => {
    const existing = (calendarPhotosByDate.get(photo.date) || []).filter(item => !item.demo);
    calendarPhotosByDate.set(photo.date, [...existing, photo]);
  });
}

function stripDemoCalendarPhotos() {
  [...calendarPhotosByDate.keys()].forEach(day => {
    const kept = (calendarPhotosByDate.get(day) || []).filter(photo => !photo.demo);
    if (kept.length) calendarPhotosByDate.set(day, kept);
    else calendarPhotosByDate.delete(day);
  });
}

function maybeApplyDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api) return;
  const params = new URLSearchParams(location.search);
  if (previewName === api.DEMO_PREVIEW_ID && params.get("demo-reset") === "1") {
    stateStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(demoDismissedStorageKey());
    const url = new URL(location.href);
    url.searchParams.delete("demo-reset");
    history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    state = coreStore.loadState();
  }
  const macLocal = desktopMode === "tauri-local";
  const showcase = Boolean(api.isPreviewShowcaseEligible?.(previewName));
  const localEdition = macLocal || api.isLocalOnlyEligible({ deploymentMode, cloudBaseConfigured });
  if ((localEdition || showcase) && localStorage.getItem(LOCAL_EDITION_KEY) === "wipe") {
    wipeLocalRecords(); // finishing "清除本机数据": photos go here, before anything reopens them
    localStorage.setItem(demoDismissedStorageKey(), "1"); // the user chose a blank start
    localStorage.setItem(LOCAL_EDITION_KEY, LOCAL_EDITION);
    state = coreStore.loadState();
  }
  // No edition shows the fictional sample by itself any more (user 12/01: friends took the sample persona for the
  // owner's own leaked records). It is kept only behind ?local-preview=demo-showcase-v1, in its own storage key.
  // A device that still holds the sample drops it once at boot; the pre-sample backup in Settings stays.
  if (!showcase) {
    if (localEdition && api.isDemoActive(state)) dropSampleWorkspace(api);
    return;
  }
  const eligible = true;
  const dismissed = localStorage.getItem(demoDismissedStorageKey()) === "1";
  const storedRaw = stateStorage.getItem(STORAGE_KEY);
  if (!api.shouldSeedDemo({ eligible, dismissed, storedRaw, state })) return;
  const demoAnchor = api.demoSeedAnchor?.(new Date()) ?? new Date();
  const demoState = api.buildDemoWorkspace({
    now: demoAnchor,
    lang: currentLang,
    seedHabits: cloneData(seed.habits),
  });
  if (window.LifeLedgerLedger?.buildDemoSample) {
    demoState.ledger = window.LifeLedgerLedger.buildDemoSample({
      now: demoAnchor,
      realToday: isoDate(new Date()),
      lang: currentLang,
      contentSeed: demoState.meta?.demo?.contentSeed,
    });
    const habitIds = (demoState.habits || []).map(h => h.id);
    window.LifeLedgerLedger.alignDemoMoodWithSpend?.(demoState.logs, demoState.ledger, demoAnchor);
    window.LifeLedgerLedger.alignDemoMoodWithBudgetOverspend?.(demoState.logs, demoState.ledger, demoAnchor);
    window.LifeLedgerLedger.alignDemoHabitCompletionWithSpend?.(demoState.logs, demoState.ledger, habitIds, demoAnchor);
    demoState.focusSessions = window.LifeLedgerLedger.alignDemoFocusWithSpend?.(
      demoState.focusSessions,
      demoState.ledger,
      demoAnchor,
    ) ?? demoState.focusSessions;
  }
  state = { ...cloneData(seed), ...demoState };
  saveState();
}

function maybeRealignDemoInsights() {
  const api = demoWorkspaceApi();
  if (!api?.needsDemoInsightAlign?.(state)) return;
  const patch = api.realignDemoInsights(state, window.LifeLedgerLedger, new Date());
  if (!patch) return;
  state = { ...state, ...patch };
  saveState();
}

function maybeClipDemoLedgerFuture() {
  if (!isDemoWorkspaceActive()) return;
  const clip = window.LifeLedgerLedger?.clipDemoTransactionsToRealToday;
  if (!clip) return;
  const real = isoDate(new Date());
  const next = clip(state.ledger, real);
  if (next === state.ledger || !next) return;
  state = { ...state, ledger: next };
  saveState();
}

function renderDemoNotice() { window.LifeLedgerShell?.notify(); }

// Replaces the sample with a blank workspace: records, plans, money, focus and the sample photos on the walls.
function dropSampleWorkspace(api) {
  state = api.buildClearedWorkspace({
    seedHabits: cloneData(seed.habits),
    starterPackVersion: STARTER_PACK_VERSION,
  });
  localStorage.setItem(demoDismissedStorageKey(), "1");
  stripDemoCalendarPhotos();
  void removeDemoWallPhotos().then(() => window.LifeLedgerTodayWidgets?.render?.());
  saveState();
}

async function clearDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return;
  const copy = api.demoNoticeCopy(currentLang);
  if (!(await appConfirm(copy.confirm))) return;
  dropSampleWorkspace(api);
  renderDemoNotice();
  renderAll();
  showToast(copy.cleared);
}

async function resetPreviewDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api || previewName !== api.DEMO_PREVIEW_ID) return;
  const copy = api.demoNoticeCopy(currentLang);
  if (!(await appConfirm(copy.confirm))) return;
  stateStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(demoDismissedStorageKey());
  state = coreStore.loadState();
  maybeApplyDemoWorkspace();
  maybeRealignDemoInsights();
  maybeClipDemoLedgerFuture();
  stripDemoCalendarPhotos();
  renderDemoNotice();
  renderAll();
  showToast(copy.cleared);
}

function cleanStarterWorkspaceBase() {
  const api = demoWorkspaceApi();
  if (api) {
    return api.buildClearedWorkspace({
      seedHabits: cloneData(seed.habits),
      starterPackVersion: STARTER_PACK_VERSION,
    });
  }
  return {
    ...cloneData(seed),
    meta: { updatedAt: Date.now(), starterPackVersion: STARTER_PACK_VERSION },
  };
}

function dismissDemoMetadataAfterRestore() {
  const api = demoWorkspaceApi();
  if (!api) return;
  localStorage.setItem(demoDismissedStorageKey(), "1");
  if (!api.isDemoActive(state)) return;
  state.meta = {
    ...(state.meta || {}),
    demo: { version: api.DEMO_META_VERSION, active: false },
  };
}
// The sync engine lives in core/sync.js; these are the conflict-record helpers the backup dialog uses.
const { clearSyncConflictRecord, clearSyncConflictStorageBlock, conflictRecoveryDownloadName,
  conflictRecoveryStorageFallbackActive, readSyncConflictRecord, syncConflictRecordPendingRemote } = LifeLedgerCore.sync;
// The data core (core/store.js, core/cloud.js) owns the state, saving and cloud sync. This file connects it
// to the page: the save-status badge, toasts and re-rendering after a cloud copy arrived.
const { pull: pullCloudState, push: pushCloudState, reconnect: runCloudReconnectSync, markAuthExpired,
  storageBlockPaused: cloudSyncStorageBlockPaused, conflictBlocksAutoPush: cloudSyncConflictBlocksAutoPush,
  syncConflictRecordOptions } = coreCloud;
// A failed save is never silent again (12/2026: a full localStorage made "Import" do nothing).
coreStore.onLocalSaveError(error => {
  console.error("Life Ledger: saving on this device failed", error);
  setSaveMode("", tr("save.localFailed"));
  showToast(tr("save.localFailed"));
});
const saveState = options => coreStore.save(options);
// The data API for new code (React views): read the current state, or change it inside update(); the change
// is then saved, queued for sync and every subscriber is notified. One write path.
const updateState = (change, options) => coreStore.update(change, options);
globalThis.LifeLedgerData = { read: coreStore.getState, update: updateState, subscribe: coreStore.subscribe };
coreStore.subscribe(() => globalThis.LifeLedgerUI?.notify());
coreCloud.connect({
  status: (mode, key) => setSaveMode(mode, tr(key)),
  toast: key => showToast(tr(key)),
  remoteApplied: () => renderAll(),
  adoptRemote(payload, { full }) {
    adoptCloudProfile(payload, { skipCloud: true, preserveUpdatedAt: true });
    if (!full) return;
    renderDeviceProfile();
    applyCloudPrefs({ skipCloud: true, preserveUpdatedAt: true });
  },
  conflictChanged: () => refreshConflictRecoveryVisibility(),
});
// The top bar badge and the sidebar line show this (ui/shell).
let lastSaveMode = "", lastSaveText = "";
function setSaveMode(mode, text) {
  lastSaveMode = mode;
  lastSaveText = text;
  window.LifeLedgerShell?.notify();
}
function saveModeTitle(mode = lastSaveMode) {
  return mode === "auth" ? cloudProvider === "cloudbase" ? tr("cloudbase.title") : tr("save.authTitle") : "";
}
function profileSaveModeText(mode = lastSaveMode) {
  return mode === "cloud"
      ? cloudProvider === "cloudbase" ? tr("save.profileCloudBase") : tr("save.profileCloud")
      : mode === "syncing"
        ? tr("save.profileSyncing")
        : mode === "auth"
          ? tr("save.profileAuth")
        : cloudMode
          ? tr("save.profilePending")
          : tr("save.profileLocal");
}
function setCloudBaseAuthStatus(message = "", isError = false) {
  const status = $("#cloudbaseAuthStatus");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("error", isError);
}
async function refreshCloudBaseAccount() {
  if (!cloudBaseAdapter) return null;
  try {
    cloudBaseLoginState = await cloudBaseAdapter.loginState();
  } catch (error) {
    console.warn("CloudBase account check failed", error);
    cloudBaseLoginState = null;
  }
  $("#cloudbaseSignOut").hidden = !cloudBaseLoginState?.user;
  return cloudBaseLoginState;
}
async function openCloudBaseAuth() {
  if (!cloudBaseAdapter) return;
  setCloudBaseAuthStatus();
  await refreshCloudBaseAccount();
  $("#cloudbaseAuthDialog").showModal();
}

function applyCalendarLanguage() {
  const button = $("#calendarConnectionButton");
  if (button) {
    $("span", button).textContent = googleCalendar.connected ? tr("calendarSync.connectedTrigger") : tr("calendarSync.trigger");
    button.setAttribute("aria-label", googleCalendar.connected ? tr("calendarSync.connectedTrigger") : tr("calendarSync.trigger"));
  }
  setText("#calendarConnectButton", tr("calendarSync.connect"));
  setText("#calendarRefreshButton", tr("calendarSync.refresh"));
  setText("#calendarAddAccountButton", tr("calendarSync.addAccount"));
  setText("#calendarPreferencesSave", tr("calendarSync.save"));
  setAria(".close-calendar-settings", tr("calendarSync.close"));
  renderCalendarConnection();
}

function formatCalendarSyncTime(timestamp) {
  if (!timestamp) return tr("calendarSync.neverSynced");
  const locale = currentLang === "zh" ? "zh-CN" : currentLang === "de" ? "de-DE" : "en-GB";
  return tr("calendarSync.lastSync", {
    time: new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(timestamp)),
  });
}

function setCalendarSettingsStatus(message = "", isError = false) {
  const status = $("#calendarSettingsStatus");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function renderCalendarConnection() {
  const available = cloudProvider === "cloudflare" && googleCalendar.configured;
  const trigger = $("#calendarConnectionButton");
  if (trigger) {
    trigger.hidden = !available;
    trigger.classList.toggle("connected", googleCalendar.connected);
    $("span", trigger).textContent = googleCalendar.connected ? tr("calendarSync.connectedTrigger") : tr("calendarSync.trigger");
  }
  const disconnected = $("#calendarDisconnectedState");
  const connected = $("#calendarConnectedState");
  if (!disconnected || !connected) return;
  disconnected.hidden = googleCalendar.connected;
  connected.hidden = !googleCalendar.connected;
  $("#calendarPreferencesSave").hidden = !googleCalendar.connected;
  $("#calendarHideRecurring").checked = googleCalendar.hideRecurring;
  $("#calendarConnectedLabel").textContent = tr("calendarSync.connected", { count: googleCalendar.accounts.length });
  $("#calendarAddAccountButton").hidden = googleCalendar.accounts.length >= 2;
  $("#calendarLastSync").textContent = formatCalendarSyncTime(googleCalendar.lastSyncedAt);
  if (googleCalendar.connected) renderCalendarPicker();
}

function renderCalendarPicker() {
  const list = $("#calendarAccountsList");
  if (!list) return;
  if (!googleCalendar.accounts.length) {
    list.innerHTML = `<p class="calendar-picker-empty">${escapeHtml(tr("calendarSync.noCalendars"))}</p>`;
    return;
  }
  list.innerHTML = googleCalendar.accounts.map(account => {
    const selected = new Set(account.selectedCalendarIds || []);
    const calendars = account.calendars || [];
    return `<section class="calendar-account-card" data-connection-id="${escapeHtml(account.connectionId)}">
      <header><div><strong>${escapeHtml(account.accountLabel || "Google Calendar")}</strong><small>${escapeHtml(account.errorCode ? tr("calendarSync.accountNeedsReconnect") : tr("calendarSync.accountCalendars"))}</small></div><button type="button" class="calendar-account-disconnect" aria-label="${escapeHtml(tr("calendarSync.disconnectAccount"))}">×</button></header>
      <div class="calendar-picker-list">${calendars.length ? calendars.map(calendar => `<label class="calendar-picker-option">
        <input type="checkbox" value="${escapeHtml(calendar.id)}" ${selected.has(calendar.id) ? "checked" : ""} />
        <i style="--calendar-color:${escapeHtml(calendar.color || "#6f95c8")}" aria-hidden="true"></i>
        <span><strong>${escapeHtml(calendar.name)}</strong>${calendar.primary ? `<small>${escapeHtml(languageText("主日历", "Primary", "Primär"))}</small>` : ""}</span>
      </label>`).join("") : `<p class="calendar-picker-empty">${escapeHtml(account.errorCode ? tr("calendarSync.accountNeedsReconnect") : tr("calendarSync.noCalendars"))}</p>`}</div>
    </section>`;
  }).join("");
  $$(".calendar-account-disconnect", list).forEach(button => button.addEventListener("click", () => {
    const connectionId = button.closest(".calendar-account-card")?.dataset.connectionId;
    if (connectionId) disconnectGoogleCalendar(connectionId);
  }));
}

async function calendarApi(path, options = {}) {
  const response = await fetch(`/api/calendar/${path}`, {
    ...options,
    headers: { accept: "application/json", ...(options.body ? { "content-type": "application/json" } : {}), ...(options.headers || {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || `HTTP ${response.status}`);
    error.code = payload.code || "CALENDAR_FAILED";
    error.status = response.status;
    throw error;
  }
  return payload;
}

function calendarMonthRange(date) {
  const value = typeof date === "string" ? parseDate(date) : new Date(date);
  const year = value.getFullYear();
  const month = value.getMonth();
  const first = new Date(year, month, 1, 0, 0, 0, 0);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset, 0, 0, 0, 0);
  const end = new Date(start); end.setDate(start.getDate() + 42);
  return { key: `${year}-${String(month + 1).padStart(2, "0")}`, start, end };
}

function resetCalendarEventCache() {
  googleCalendarEvents.clear();
  googleCalendarLoadedMonths.clear();
  googleCalendarLoadingMonths.clear();
}

function calendarEventTime(value, allDay) {
  if (allDay || !value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(11, 16);
  return new Intl.DateTimeFormat(currentLang === "zh" ? "zh-CN" : currentLang === "de" ? "de-DE" : "en-GB", {
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(date);
}

function calendarEventsForDate(date) {
  if (dayPlanPrototype) return calendarPreviewEvents(date);
  // sample workspace: the persona's own calendar, until a real calendar is connected
  if (!googleCalendar.connected && demoWorkspaceApi()?.isDemoActive(state)) return demoWorkspaceApi().demoScheduleFor(currentLang, date, new Date());
  return [...googleCalendarEvents.values()]
    .filter(event => event.date === date)
    .map(event => ({
      ...event,
      routine: Boolean(event.recurring),
      start: calendarEventTime(event.start, event.allDay),
      end: calendarEventTime(event.end, event.allDay),
    }))
    .sort((a, b) => Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || String(a.start || "").localeCompare(String(b.start || "")));
}

async function loadGoogleCalendarMonth(date, options = {}) {
  if (!googleCalendar.connected) return;
  const range = calendarMonthRange(date);
  if (!options.force && (googleCalendarLoadedMonths.has(range.key) || googleCalendarLoadingMonths.has(range.key))) return;
  googleCalendarLoadingMonths.add(range.key);
  renderDaySchedule();
  try {
    const query = new URLSearchParams({ timeMin: range.start.toISOString(), timeMax: range.end.toISOString() });
    const payload = await calendarApi(`events?${query}`);
    const startKey = isoDate(range.start), endKey = isoDate(range.end);
    for (const [id, event] of googleCalendarEvents) {
      if (event.date >= startKey && event.date < endKey) googleCalendarEvents.delete(id);
    }
    for (const event of payload.events || []) googleCalendarEvents.set(event.id, event);
    googleCalendar.lastSyncedAt = Number(payload.syncedAt || Date.now());
    googleCalendar.stale = Boolean(payload.stale);
    googleCalendar.hideRecurring = payload.hideRecurring !== false;
    if (Array.isArray(payload.accountErrors) && payload.accountErrors.length) {
      setCalendarSettingsStatus(tr("calendarSync.accountNeedsReconnect"), true);
    }
    googleCalendarLoadedMonths.add(range.key);
    renderDailyGoals();
    renderCalendar();
    if ($("#dayDrawer").classList.contains("open")) renderDrawer();
    if ($("#dayPlanDialog").open) renderDayPlanDialog();
    renderCalendarConnection();
    if (googleCalendar.stale) setCalendarSettingsStatus(tr("calendarSync.stale"));
  } catch (error) {
    console.warn("Calendar event load failed", { code: error.code, status: error.status });
    if (error.code === "CALENDAR_NOT_CONNECTED") {
      googleCalendar.connected = false;
      renderCalendarConnection();
      setCalendarSettingsStatus(tr("calendarSync.authExpired"), true);
    } else {
      setCalendarSettingsStatus(tr("calendarSync.error"), true);
    }
  } finally {
    googleCalendarLoadingMonths.delete(range.key);
    renderDaySchedule();
  }
}

async function loadGoogleCalendarChoices() {
  if (!googleCalendar.connected) return;
  try {
    const payload = await calendarApi("calendars");
    googleCalendar.accounts = payload.accounts || [];
    googleCalendar.connected = googleCalendar.accounts.length > 0;
    googleCalendar.hideRecurring = payload.hideRecurring !== false;
    renderCalendarConnection();
  } catch (error) {
    console.warn("Calendar list failed", { code: error.code, status: error.status });
    setCalendarSettingsStatus(error.code === "CALENDAR_RECONNECT_REQUIRED" ? tr("calendarSync.authExpired") : tr("calendarSync.error"), true);
  }
}

async function initializeGoogleCalendar() {
  if (cloudProvider !== "cloudflare") return;
  try {
    const status = await calendarApi("status");
    googleCalendar = { ...googleCalendar, ...status, accounts: status.accounts || [], configured: Boolean(status.configured), connected: Boolean(status.connected) };
    renderCalendarConnection();
    if (!googleCalendar.configured || !googleCalendar.connected) return;
    await Promise.all([loadGoogleCalendarChoices(), loadGoogleCalendarMonth(cursor), loadGoogleCalendarMonth(selectedPlanningDate)]);
  } catch (error) {
    console.warn("Calendar status failed", { code: error.code, status: error.status });
  }
}

async function openGoogleCalendarSettings() {
  renderCalendarConnection();
  setCalendarSettingsStatus();
  $("#calendarSettingsDialog").showModal();
  if (googleCalendar.connected) await loadGoogleCalendarChoices();
}

async function connectGoogleCalendar() {
  if (googleCalendar.accounts.length >= 2) {
    setCalendarSettingsStatus(tr("calendarSync.accountLimit"), true);
    return;
  }
  const button = googleCalendar.connected ? $("#calendarAddAccountButton") : $("#calendarConnectButton");
  button.disabled = true;
  button.textContent = tr("calendarSync.connecting");
  try {
    const payload = await calendarApi("connect", {
      method: "POST",
      headers: desktopMode === "tauri-cloud" ? { "X-Life-Ledger-Desktop": "tauri-cloud" } : {},
    });
    location.assign(payload.authorizationUrl);
  } catch (error) {
    button.disabled = false;
    button.textContent = googleCalendar.connected ? tr("calendarSync.addAccount") : tr("calendarSync.connect");
    setCalendarSettingsStatus(tr("calendarSync.error"), true);
  }
}

async function saveGoogleCalendarPreferences() {
  const accounts = $$(".calendar-account-card", $("#calendarAccountsList")).map(card => ({
    connectionId: card.dataset.connectionId,
    selectedCalendarIds: $$('input:checked', card).map(input => input.value),
  }));
  if (!accounts.some(account => account.selectedCalendarIds.length)) {
    setCalendarSettingsStatus(tr("calendarSync.noCalendars"), true);
    return;
  }
  const button = $("#calendarPreferencesSave");
  button.disabled = true;
  button.textContent = tr("calendarSync.saving");
  try {
    const payload = await calendarApi("preferences", {
      method: "PUT",
      body: JSON.stringify({ accounts, hideRecurring: $("#calendarHideRecurring").checked }),
    });
    googleCalendar.accounts = googleCalendar.accounts.map(account => ({
      ...account,
      selectedCalendarIds: payload.accounts.find(item => item.connectionId === account.connectionId)?.selectedCalendarIds || account.selectedCalendarIds,
    }));
    googleCalendar.hideRecurring = payload.hideRecurring;
    dayPlanRoutinesExpanded = !googleCalendar.hideRecurring;
    resetCalendarEventCache();
    await Promise.all([loadGoogleCalendarMonth(cursor, { force: true }), loadGoogleCalendarMonth(selectedPlanningDate, { force: true })]);
    setCalendarSettingsStatus(tr("calendarSync.saved"));
  } catch (error) {
    setCalendarSettingsStatus(tr("calendarSync.error"), true);
  } finally {
    button.disabled = false;
    button.textContent = tr("calendarSync.save");
  }
}

async function refreshGoogleCalendar() {
  const button = $("#calendarRefreshButton");
  button.disabled = true;
  button.textContent = tr("calendarSync.refreshing");
  resetCalendarEventCache();
  await Promise.all([loadGoogleCalendarMonth(cursor, { force: true }), loadGoogleCalendarMonth(selectedPlanningDate, { force: true })]);
  button.disabled = false;
  button.textContent = tr("calendarSync.refresh");
}

async function disconnectGoogleCalendar(connectionId) {
  if (!(await appConfirm(tr("calendarSync.disconnectConfirm")))) return;
  try {
    const payload = await calendarApi(`disconnect?connectionId=${encodeURIComponent(connectionId)}`, { method: "DELETE" });
    resetCalendarEventCache();
    googleCalendar = { ...googleCalendar, connected: Boolean(payload.connected), accounts: payload.accounts || [], lastSyncedAt: 0, stale: false };
    if (!googleCalendar.connected) $("#calendarSettingsDialog").close();
    else await loadGoogleCalendarChoices();
    renderCalendarConnection();
    renderDailyGoals();
    renderCalendar();
    showToast(tr("calendarSync.disconnected"));
  } catch (error) {
    setCalendarSettingsStatus(tr("calendarSync.error"), true);
  }
}

function isoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function parseDate(value) { const [y, m, d] = value.split("-").map(Number); return new Date(y, m - 1, d, 12); }
function monthKey(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`; }
function getLog(date) { return state.logs[date] || { completed: [], mood: "", moodReason: "", note: "" }; }
function activeHabits(date) {
  return state.habits.filter(h => h.active && h.versions.some(v => v.effectiveDate <= date));
}
function versionFor(habit, date) {
  let latest;
  for (const version of habit.versions) {
    if (version.effectiveDate <= date && (!latest || version.effectiveDate.localeCompare(latest.effectiveDate) > 0)) latest = version;
  }
  return latest;
}
function countsTowardDaily(habit, date) {
  const version = versionFor(habit, date);
  if (!version) return false;
  return version.countsTowardDaily ?? version.frequency === "daily";
}
function dailyHabits(date) {
  return activeHabits(date).filter(habit => countsTowardDaily(habit, date));
}
function periodTargetFor(version) {
  return version?.periodTarget ?? version?.weeklyTarget ?? 1;
}
function frequencyLabel(version) {
  if (version.frequency === "weekly") return tr("habits.weekly", { target: periodTargetFor(version) });
  if (version.frequency === "monthly") return tr("habits.monthly", { target: periodTargetFor(version) });
  return tr("habits.daily");
}
function scheduleLabel(version) {
  const explicit = String(version?.scheduleTime || "").trim();
  if (explicit) return explicit;
  const legacyUnit = String(version?.unit || "").trim();
  return /^\d{1,2}:\d{2}(?:\s*[–—-]\s*\d{1,2}:\d{2})?$/.test(legacyUnit) ? legacyUnit : "";
}
function trackingModeFor(version) {
  if (version?.trackingMode === "check" || version?.trackingMode === "measured") return version.trackingMode;
  const unit = String(version?.unit || "").trim();
  return /^\d{1,2}:\d{2}(?:\s*[–—-]\s*\d{1,2}:\d{2})?$/.test(unit) ? "check" : "measured";
}
function habitMetaLabel(version) {
  if (!version) return "";
  const schedule = scheduleLabel(version);
  const unit = String(version.unit || "").trim();
  const unitIsSchedule = /^\d{1,2}:\d{2}(?:\s*[–—-]\s*\d{1,2}:\d{2})?$/.test(unit);
  const quantity = trackingModeFor(version) === "check" || unitIsSchedule ? "" : `${version.target}${displayUnit(unit)}`;
  return [frequencyLabel(version), schedule, quantity].filter(Boolean).join(" · ");
}
function habitStyle(habit) {
  const c = colors[habit.color] || colors.sage;
  return `--habit-color:${c.solid};--habit-soft:${c.soft}`;
}
function completionFor(date) {
  const habits = dailyHabits(date);
  const log = getLog(date);
  return habits.length ? Math.round((log.completed.filter(id => habits.some(h => h.id === id)).length / habits.length) * 100) : 0;
}
/* life-ledger-habit-delete-undo-start */
function ensureToastActionButton(toast) {
  if (!toast) return null;
  let button = $(".toast-action", toast) || toast.querySelector?.(".toast-action");
  if (!button && typeof document !== "undefined" && typeof document.createElement === "function") {
    button = document.createElement("button");
    button.type = "button";
    button.className = "toast-action";
    button.id = "toastAction";
    button.hidden = true;
    button.disabled = true;
    toast.appendChild?.(button);
  }
  return button;
}

function clearToastActionState(toast = $("#toast")) {
  showToast.activeAction = null;
  if (!toast) return;
  toast.classList?.remove("has-action");
  const button = $(".toast-action", toast) || toast.querySelector?.(".toast-action");
  if (button) {
    button.hidden = true;
    button.disabled = true;
    button.textContent = "";
    button.onclick = null;
    button.onkeydown = null;
  }
}

function dismissToast(toast = $("#toast")) {
  clearTimeout(showToast.timer);
  showToast.timer = null;
  clearToastActionState(toast);
  toast?.classList?.remove("show");
}

function showToast(message, options = {}) {
  const toast = $("#toast");
  clearTimeout(showToast.timer);
  showToast.timer = null;
  clearToastActionState(toast);
  if (!toast) return;
  const textNode = $("p", toast) || toast.querySelector?.("p");
  if (textNode) textNode.textContent = message;
  const actionLabel = typeof options?.actionLabel === "string" ? options.actionLabel.trim() : "";
  const onAction = typeof options?.onAction === "function" ? options.onAction : null;
  const hasAction = Boolean(actionLabel && onAction);
  if (hasAction) {
    const button = ensureToastActionButton(toast);
    let consumed = false;
    const runOnce = () => {
      if (consumed || showToast.activeAction !== runOnce) return false;
      consumed = true;
      dismissToast(toast);
      onAction();
      return true;
    };
    showToast.activeAction = runOnce;
    toast.classList?.add("has-action");
    if (button) {
      button.type = "button";
      button.textContent = actionLabel;
      button.hidden = false;
      button.disabled = false;
      button.onclick = event => {
        event?.preventDefault?.();
        runOnce();
      };
      button.onkeydown = event => {
        if (event?.key === "Enter" || event?.key === " " || event?.key === "Spacebar") {
          event.preventDefault?.();
          runOnce();
        } else if (event?.key === "Escape") {
          event.preventDefault?.();
          dismissToast(toast);
        }
      };
    }
  }
  toast.classList?.add("show");
  const duration = Number.isFinite(options?.duration) ? options.duration : (hasAction ? 4500 : 1600);
  showToast.timer = setTimeout(() => {
    dismissToast(toast);
  }, duration);
}

function createHabitDeletionSnapshot(habitId) {
  const index = state.habits.findIndex(item => item.id === habitId);
  if (index < 0) return null;
  const habit = cloneData(state.habits[index]);
  const logs = [];
  for (const [date, log] of Object.entries(state.logs || {})) {
    if (Array.isArray(log?.completed) && log.completed.includes(habit.id)) {
      logs.push({ date, completed: [...log.completed] });
    }
  }
  return { habit, index, logs };
}

function restoreFocusAfterHabitChange(targetHabitId, source = "") {
  const inHabitsView = source === "inspector" || document?.body?.dataset?.activeView === "habits";
  if (inHabitsView) {
    const rowButton = targetHabitId
      ? $$(".habit-settings-main").find(button => button.dataset?.id === targetHabitId)
      : null;
    const fallback = rowButton
      || (!($("#habitInspectorForm")?.hidden) && $("#habitInspectorForm input[name=\"name\"]"))
      || $("#openHabitDialog")
      || $(".nav-item.active");
    fallback?.focus?.({ preventScroll: true });
    return;
  }
  const active = document?.activeElement;
  if (!active || active === document?.body || active.isConnected === false || active.closest?.("dialog:not([open])")) {
    const fallback = $(".habit-card button, .habit-card") || $("#openHabitDialog") || $(".nav-item.active");
    fallback?.focus?.({ preventScroll: true });
  }
}

function restoreHabitDeletion(snapshot, options = {}) {
  if (!snapshot?.habit) return false;
  const restoredHabit = cloneData(snapshot.habit);
  const existingIndex = state.habits.findIndex(item => item.id === restoredHabit.id);
  if (existingIndex >= 0) state.habits.splice(existingIndex, 1);
  const targetIndex = Math.max(0, Math.min(snapshot.index, state.habits.length));
  state.habits.splice(targetIndex, 0, restoredHabit);
  if (!state.logs || typeof state.logs !== "object") state.logs = {};
  for (const entry of snapshot.logs || []) {
    const existingLog = state.logs[entry.date];
    if (existingLog && typeof existingLog === "object") {
      existingLog.completed = [...entry.completed];
    } else {
      state.logs[entry.date] = { completed: [...entry.completed], mood: null, note: "" };
    }
  }
  selectedHabitSettingsId = restoredHabit.id;
  const inspectorForm = $("#habitInspectorForm");
  if (inspectorForm) {
    if (inspectorForm.dataset) delete inspectorForm.dataset.dirty;
    populateHabitInspectorForm(restoredHabit.id);
  }
  saveState();
  renderAll();
  restoreFocusAfterHabitChange(restoredHabit.id, options.source);
  return true;
}

async function confirmAndDeleteHabit(habitId, options = {}) {
  const initialHabit = state.habits.find(item => item.id === habitId);
  if (!initialHabit) return false;
  const confirmed = await appConfirm(tr("habits.deleteConfirm", { habit: displayHabitName(initialHabit) }));
  if (!confirmed) return false;
  const snapshot = createHabitDeletionSnapshot(initialHabit.id);
  if (!snapshot) return false;
  const { habit: removedHabit, index } = snapshot;
  const wasSelected = selectedHabitSettingsId === removedHabit.id;
  state.habits = state.habits.filter(item => item.id !== removedHabit.id);
  Object.values(state.logs || {}).forEach(log => {
    if (Array.isArray(log?.completed)) {
      log.completed = log.completed.filter(id => id !== removedHabit.id);
    }
  });
  if (editingHabitId === removedHabit.id && !options.closeDialog) editingHabitId = null;
  if (wasSelected || !selectedHabitSettingsId || !state.habits.some(item => item.id === selectedHabitSettingsId)) {
    selectedHabitSettingsId = state.habits[index]?.id || state.habits[index - 1]?.id || state.habits[0]?.id || "";
  }
  const inspectorForm = $("#habitInspectorForm");
  if (inspectorForm) {
    if (inspectorForm.dataset) delete inspectorForm.dataset.dirty;
    if (selectedHabitSettingsId) populateHabitInspectorForm(selectedHabitSettingsId);
    else {
      inspectorForm.reset?.();
      renderHabitStreakCalendar("");
    }
  }
  saveState();
  if (options.closeDialog) closeHabitDialog();
  renderAll();
  restoreFocusAfterHabitChange(selectedHabitSettingsId, options.source);
  showToast(tr("habits.deleted", { habit: displayHabitName(removedHabit) }), {
    actionLabel: languageText("撤销", "Undo", "Rückgängig"),
    onAction: () => {
      restoreHabitDeletion(snapshot, options);
    },
  });
  return true;
}
/* life-ledger-habit-delete-undo-end */

function jumpToMonth(year, month) {
  cursor.setFullYear(year, month);
  renderAll();
  void loadGoogleCalendarMonth(cursor);
}

function renderAll() {
  applyLanguage();
  applyPortedPageLanguage();
  renderDemoNotice();
  renderToday();
  updateDailyToolControls(dailyToolPage);
  renderFocusOverview();
  renderCalendar();
  // Only the page on screen is redrawn; switchToView() redraws a page when it is opened
  // (a mood click used to rebuild Week + Review too: 62 ms, 340 ms at 4x CPU throttle, 2026-12-22).
  const view = document.body.dataset.activeView || "today";
  if (view === "week") renderWeeklyWorkspace();
  if (view === "review") renderReview();
  if (view === "habits") renderHabitSettings();
  if (document.body.dataset.activeView === "longrange") renderLongRange();
  if (document.body.dataset.activeView === "ledger") renderLedger();
  if ($("#timelineView")?.classList.contains("active")) void renderTimeline();
  decorateMotionSurfaces();
  globalThis.LifeLedgerUI?.notify();
  window.dispatchEvent(new Event("life-ledger-rendered"));
}

// Today's card motion (pointer glow, hover lift / tilt) on every page (user 10/21).
const motionSurfaceSelector = ".hero-card, .mood-card, .habit-card, .daily-goals-card, .calendar-card, .panel, .weekly-goals-panel, .weekly-writing-panel, .score-card, .setting-row, " +
  "#weekView .module-card, .week-calendar-day, .week-insight-card, .horizon-phase-card, .horizon-goal, .horizon-monthly, .horizon-note, .feed-paper, " +
  "#reviewView .insight-metrics > article, #reviewView .insight-observations > article, .review-trend-chart, .insight-habit-panel, .insight-weekday-panel, .insight-period-habits, .review-narrative, .habit-management-editor";
const tiltSurfaceSelector = ".mood-card, .habit-card, .daily-goals-card, .score-card, .setting-row, .week-insight-card, .horizon-goal, #reviewView .insight-metrics > article";
function motionAllowed() {
  return matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}
// Pages render their cards later (long-range, timeline feed, habit settings): decorate whatever appears.
let motionObserver = null;
function decorateMotionSurfaces() {
  if (!motionAllowed()) return;
  if (!motionObserver && document.querySelector(".main-content")) {
    let queued = 0;
    motionObserver = new MutationObserver(mutations => { if (mutations.every(m => m.target.closest?.("[data-react-owned]"))) return; if (!queued) queued = requestAnimationFrame(() => { queued = 0; decorateMotionSurfaces(); }); });
    motionObserver.observe(document.querySelector(".main-content"), { childList: true, subtree: true });
  }
  $$(motionSurfaceSelector).forEach(surface => {
    if (surface.closest("[data-react-owned]")) return;
    surface.classList.add("apple-interactive");
    if (surface.matches(tiltSurfaceSelector)) surface.classList.add("apple-tilt");
    if (!surface.querySelector(":scope > .pointer-aura")) {
      const aura = document.createElement("span");
      aura.className = "pointer-aura";
      aura.setAttribute("aria-hidden", "true");
      surface.prepend(aura);
    }
  });
}
function bindPointerMotion() {
  if (!motionAllowed()) return;
  let pendingFrame = 0;
  let pointerEvent = null;
  document.addEventListener("pointermove", event => {
    const surface = event.target.closest?.(motionSurfaceSelector);
    if (!surface) return;
    pointerEvent = { surface, clientX: event.clientX, clientY: event.clientY };
    if (pendingFrame) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      if (!pointerEvent) return;
      const { surface: activeSurface, clientX, clientY } = pointerEvent;
      const rect = activeSurface.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
      // Only the aura reads the pointer position; setting it on the surface made WebKit
      // restyle the whole card subtree (tables included) on every mouse move.
      const aura = activeSurface.querySelector(":scope > .pointer-aura");
      if (aura) {
        aura.style.setProperty("--pointer-x", `${x}px`);
        aura.style.setProperty("--pointer-y", `${y}px`);
      }
      if (activeSurface.matches(tiltSurfaceSelector)) {
        activeSurface.style.setProperty("--tilt-x", `${((rect.height / 2 - y) / rect.height * 2.2).toFixed(2)}deg`);
        activeSurface.style.setProperty("--tilt-y", `${((x - rect.width / 2) / rect.width * 2.2).toFixed(2)}deg`);
      }
    });
  }, { passive: true });
  document.addEventListener("pointerout", event => {
    const surface = event.target.closest?.(motionSurfaceSelector);
    if (!surface || surface.contains(event.relatedTarget)) return;
    surface.style.setProperty("--tilt-x", "0deg");
    surface.style.setProperty("--tilt-y", "0deg");
  }, { passive: true });
}

function autoGrowTextarea(textarea) {
  if (!textarea) return;
  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;
}

let weekRevision = 0;
function renderWeeklyWorkspace() {
  weekRevision++;
  globalThis.LifeLedgerUI?.notify();
}

function pulseWeekWorkspaceMotion() {
  const retarget = window.LifeLedgerInteraction?.retarget;
  const header = $("#weekView .week-page-header");
  retarget?.(header);
  $("#weekView")?.querySelectorAll(".module-card").forEach((card, index) => {
    card.style.setProperty("--module-i", String(index));
    retarget?.(card);
  });
}

function pulseModalDialog(dialog) {
  if (!dialog || document.documentElement.classList.contains("motion-reduced")) return;
  window.LifeLedgerInteraction.restartClass(dialog, "is-modal-enter", 520);
}

let lastBackupTab = "";

function pulseBackupTabSwitch(selected) {
  const panel = $(`[data-backup-panel="${selected}"]`);
  window.LifeLedgerInteraction?.retarget?.(panel);
  const tabs = $(".backup-tabs");
  if (!tabs || document.documentElement.classList.contains("motion-reduced")) return;
  window.LifeLedgerInteraction.restartClass(tabs, "is-tab-switch", 440);
}


function spotlightReviewScatterSection(section) {
  if (!section) return;
  const reduced = document.documentElement.classList.contains("motion-reduced");
  section.classList.remove(reduced ? "is-scatter-spotlight" : "is-scatter-spotlight-static");
  window.LifeLedgerInteraction.restartClass(section, reduced ? "is-scatter-spotlight-static" : "is-scatter-spotlight", reduced ? 1400 : 720);
}

function openLongTermWorkspace() { switchToView('longrange'); }

function timelineRange(date) {
  const from = isoDate(new Date(date.getFullYear(), date.getMonth(), 1, 12));
  const to = isoDate(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12));
  return { from, to };
}

function timelineDateLabel(value) {
  const date = parseDate(value);
  return {
    weekday: formatLocalizedDate(date, { weekday: "short" }),
    day: formatLocalizedDate(date, { day: "numeric" }),
    detail: formatLocalizedDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  };
}

function setJournalCalendarPaintLoading(loading) {
  const card = document.querySelector("#timelineView .timeline-calendar-card.ll-paint-host");
  if (!card) return;
  card.classList.toggle("ll-paint-host--ready", !loading);
}

async function renderTimeline() {
  if (['weeks','months','timeline'].includes(journalMode)) {
    const version = ++timelineRenderVersion;
    timelineRendering = false;
    await window.LifeLedgerViews.journalFeed(version);
    return;
  }
  const version = ++timelineRenderVersion;
  timelineRendering = true;
  const photoMonthKey = monthKey(timelineCursor);
  const awaitingPhotos = Boolean(photoMemories && photosEnabled && !calendarPhotoLoadedMonths.has(photoMonthKey));
  if (awaitingPhotos) setJournalCalendarPaintLoading(true);
  // The photo library reads every month, not only the calendar's month (photos before November were hidden, user 11/15).
  const { from, to } = journalMode === "photos" ? { from: "1970-01-01", to: isoDate(new Date()) } : timelineRange(timelineCursor);
  let photos = [];
  try {
    photos = await photoMemories?.listRange(from, to) || [];
  } catch {
    photos = [];
  }
  photos = mergeDemoTimelinePhotos(photos, from, to);
  if (version !== timelineRenderVersion) {
    timelineRendering = false;
    return;
  }
  [...calendarPhotosByDate.keys()].filter(day => day >= from && day <= to).forEach(day => calendarPhotosByDate.delete(day));
  photos.forEach(photo => calendarPhotosByDate.set(photo.date, [...(calendarPhotosByDate.get(photo.date) || []), photo]));
  calendarPhotoLoadedMonths.add(photoMonthKey);
  const photoDates = new Set(photos.map(photo => photo.date));
  const monthEntryBasis = timelineMonthEntryBasis(timelineCursor, photos);
  const entries = [...monthEntryBasis];
  if (selectedTimelineDate && !entries.some(entry => entry.date === selectedTimelineDate)) {
    entries.push({ date: selectedTimelineDate, log: getLog(selectedTimelineDate) });
  }
  entries.sort((a, b) => b.date.localeCompare(a.date));
  const visibleEntries = applyTimelineFilter(entries);
  if (!visibleEntries.some(entry => entry.date === selectedTimelineDate)) {
    const todayKey = isoDate(new Date());
    selectedTimelineDate = visibleEntries[0]?.date || (todayKey >= from && todayKey <= to ? todayKey : to);
  }
  renderJournalCalendar();
  setJournalCalendarPaintLoading(false);
  renderTimelineEntryList(visibleEntries, monthEntryBasis);
  renderJournalPhotoLibrary(photos);
  renderJournalComposer();
  void renderTimelineDetail();
  $$(".calendar-day").forEach(day => day.classList.toggle("selected", day.dataset.date === selectedTimelineDate));
  const calendarEmptyArt = $("#journalCalendarEmptyArt");
  if (calendarEmptyArt) {
    const isCalendarMode = journalMode === "calendar";
    const isEmpty = monthEntryBasis.length === 0;
    const shouldShow = isCalendarMode && isEmpty;
    calendarEmptyArt.hidden = !shouldShow;
    calendarEmptyArt.setAttribute("aria-hidden", String(!shouldShow));
    if (shouldShow) {
      const cta = languageText("去写今日复盘", "Write today's reflection", "Heutige Reflexion schreiben");
      calendarEmptyArt.className = "journal-calendar-empty ll-polished";
      calendarEmptyArt.innerHTML = `${hairlineEmptyMarkup("./assets/hairline/journal-calendar-empty.svg", tr("timeline.emptyTitle"), tr("timeline.emptyHelp"))}<button type="button" class="primary-button" id="timelineCalendarEmptyWriteToday">${escapeHtml(cta)}</button>`;
      hydrateHairlineMounts(calendarEmptyArt);
      calendarEmptyArt.querySelector(".hairline-empty")?.classList.add("ll-empty");
      wireJournalFeedEmptyActions();
    } else {
      calendarEmptyArt.className = "journal-calendar-empty hairline-mount is-empty";
      calendarEmptyArt.innerHTML = "";
    }
  }
  timelineRendering = false;
}
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

const emptyWeekGoals = [];

// A read-only UI projection: state, save/sync and all domain rules remain here during S2.
globalThis.LifeLedgerFoundation = {
  review: {
    read() {
      const key = monthKey(cursor);
      // Same title the dashboard used to stamp over the language default once analytics are loaded.
      const title = analyticsApi()?.dailySummary ? languageText("这个月的复盘", "This month in words", "Der Monat in Worten") : tr("review.narrativeTitle");
      return { key, text: writtenReview(state.reviews[key]), lang: currentLang, title };
    },
    write(key, text) { updateState(data => { data.reviews[key] = text; }); },
    tr, languageText, fit: () => fitReviewText(), hydrate: hydrateHairlineMounts,
  },
  read() {
    const date = selectedPlanningDate;
    return {
      motion: motionAllowed(), date, locked: isFutureDate(date), completed: [...getLog(date).completed],
      perPage: Number(document.querySelector('[data-card="habits"]')?.dataset.per) || 4,
      labels: { carousel: tr("foundations.carousel"), previous: tr("foundations.previousPage"), next: tr("foundations.nextPage") },
      habits: activeHabits(date).map(habit => {
        const color = colors[habit.color] || colors.sage;
        return {
          id: habit.id, name: displayHabitName(habit), icon: renderIcon(iconKey(habit)),
          target: habitMetaLabel(versionFor(habit, date)),
          period: countsTowardDaily(habit, date) ? "" : tr("foundations.periodNote"),
          style: { "--habit-color": color.solid, "--habit-soft": color.soft },
        };
      }),
    };
  },
  week: {
    read() {
      const key = selectedWorkspaceWeek, goals = state.weeklyGoals[key] || emptyWeekGoals;
      return { key, goals, output: state.weeklyOutputs[key] || "", lang: currentLang, revision: weekRevision };
    },
    tr, languageText, range: formatWeekRange,
    relative(key) {
      const n = weekDistance(isoWeekKey(new Date()), key);
      return n === 0 ? tr("week.relativeCurrent") : n === 1 ? tr("week.relativeNext") : n === -1 ? tr("week.relativePrevious") : n > 0 ? tr("week.relativeFuture", { n }) : tr("week.relativePast", { n: Math.abs(n) });
    },
    add(key, text) {
      text = text.trim();
      if (!text) return;
      updateState(data => { data.weeklyGoals[key] = [...(data.weeklyGoals[key] || []), { id: createId(), text, done: false }]; });
      showToast(tr("week.added"));
    },
    act(key, id, action) {
      const goals = state.weeklyGoals[key] || [];
      if (!goals.some(goal => goal.id === id)) return;
      updateState(data => {
        data.weeklyGoals[key] = action === "delete" ? goals.filter(goal => goal.id !== id) :
          goals.map(goal => goal.id === id ? { ...goal, done: !goal.done } : goal);
      });
    },
    write(key, text) {
      updateState(data => { data.weeklyOutputs[key] = text; });
    },
    navigate(delta) {
      const next = delta === 0 ? isoWeekKey(new Date()) : shiftWeekKey(selectedWorkspaceWeek, delta);
      if (next === selectedWorkspaceWeek) return;
      selectedWorkspaceWeek = next; weekNavPulse = true; renderWeeklyWorkspace();
    },
    archive() { selectedArchiveWeek=selectedWorkspaceWeek; syncJournalMonthOptions(); $("#journalMonthFilter").value=isoDate(weekDatesFromKey(selectedWorkspaceWeek).monday).slice(0,7); setJournalMode("weeks"); switchToView("timeline"); },
    afterCommit() {
      if (document.body.dataset.activeView !== "week") return;
      renderWeekCalendar();
      if (googleCalendar.connected) void loadGoogleCalendarMonth(weekDatesFromKey(selectedWorkspaceWeek).monday);
      window.LifeLedgerViews.render("weekInsights"); renderWeekPromotedReview();
      if (weekNavPulse) { weekNavPulse = false; pulseWeekWorkspaceMotion(); }
      wirePolishedEmptyCtas();
    },
    syncEmpty(output, reset = false) {
      const body = $("#module-body-review");
      if (reset && body) delete body.dataset.writing;
      syncWeekReviewEmptyHint(output);
      wirePolishedEmptyCtas();
    },
    syncOutput() {
      const field = $("#weeklyOutputText");
      if (!field || !field.getClientRects().length) return;
      field.style.height = "auto";
      window.LifeLedgerInteraction.afterRender(() => {
        if (!field.isConnected || !field.getClientRects().length) return;
        const height = field.scrollHeight;
        return () => { if (field.isConnected && field.getClientRects().length) field.style.height = `${height}px`; };
      }, field);
    },
    attachVoice: attachVoiceInput,
    hydrateGoals(host, key) {
      hydrateHairlineMounts(host);
      const mount = host.querySelector(".hairline-mount");
      if (mount) mount.dataset.filled = String(weekDaysWithCompletion(key));
      host.querySelector(".hairline-empty")?.classList.add("ll-empty", "ll-empty-enter");
    },
    mountDone(host) { window.LifeLedgerHairline?.mount(host, "week-all-done"); host.style.setProperty("--accent", "#d97861"); },
  },
  pageLabel: (page, total) => tr("foundations.page", { page, total }),
  toggle: (date, id) => toggleHabit(date, id),
  openSettings() {
    if (!$("#todayView")?.classList.contains("tc-editing")) $("#foundationsCardHit")?.click();
  },
  decorate: () => decorateMotionSurfaces(),
};

function renderToday() {
  const date = selectedPlanningDate;
  const selected = parseDate(date);
  const viewingToday = date === isoDate(new Date());
  const future = isFutureDate(date);
  const log = getLog(date);
  const scoredHabits = dailyHabits(date);
  const complete = log.completed.filter(id => scoredHabits.some(h => h.id === id)).length;
  const progress = scoredHabits.length ? Math.round(complete / scoredHabits.length * 100) : 0;
  const heroCard = $(".hero-card");
  if (heroCard) {
    heroCard.dataset.viewingToday = viewingToday ? "true" : "false";
    if (viewingToday) {
      const hour = new Date().getHours();
      const daypart = hour >= 5 && hour < 12 ? "morning"
        : hour >= 12 && hour < 18 ? "afternoon"
          : hour >= 18 && hour < 23 ? "evening"
            : "night";
      heroCard.dataset.daypart = daypart;
    } else {
      delete heroCard.dataset.daypart;
    }
  }
  $("#todayDateChip").textContent = formatDateChip(selected);
  const heroCardEl = $(".hero-card");
  if (heroCardEl && heroCardEl.dataset.planDate && heroCardEl.dataset.planDate !== date) {
    window.LifeLedgerInteraction.restartClass(heroCardEl, "is-day-retarget", 480);
  }
  if (heroCardEl) heroCardEl.dataset.planDate = date;
  // Future day (user 10/22: "什么都点不了"): say why, and point to what can be done — goals and schedule.
  $("#heroProgressText").textContent = future
    ? languageText("这一天还没到 · 可以先安排目标和日程", "This day hasn't come yet · plan goals and schedule now", "Dieser Tag kommt noch · Ziele und Termine jetzt planen")
    : tr("hero.progressText", { done: complete, total: scoredHabits.length });
  $(".mood-card")?.classList.toggle("is-future", future);
  $(".mood-card")?.setAttribute("data-future-hint", future ? languageText("当天再记录心情", "Mood opens on the day", "Stimmung am Tag selbst") : "");
  setText(".progress-orbit-label", tr(viewingToday ? "hero.progress" : "hero.selectedProgress"));
  setText(".mood-card h3", tr(viewingToday ? "mood.title" : "mood.selectedTitle"));
  const moodHit = $("#moodCardHit");
  if (moodHit) moodHit.setAttribute("aria-label", `${tr(viewingToday ? "mood.title" : "mood.selectedTitle")}, ${log.mood ? moodLabel(log.mood) : "—"}, ${tr("drawer.moodTitle")}`);
  setText(".habits-heading h2", tr(viewingToday ? "foundations.title" : "foundations.selectedTitle"));
  const foundationsCount = `${complete}/${scoredHabits.length}`;
  const foundationsCountEl = $("#foundationsCount");
  if (foundationsCountEl) foundationsCountEl.textContent = foundationsCount;
  const foundationsHit = $("#foundationsCardHit");
  if (foundationsHit) foundationsHit.setAttribute("aria-label", `${tr(viewingToday ? "foundations.title" : "foundations.selectedTitle")}, ${foundationsCount}, ${tr("foundations.adjust")}`);
  const progressNumber = $("#progressNumber");
  const progressCount = `${complete} / ${scoredHabits.length}`;
  if (progressNumber && progressNumber.dataset.value !== progressCount) {
    progressNumber.dataset.value = progressCount;
    const prevComplete = progressNumber.dataset.complete || "";
    const nextComplete = String(complete);
    progressNumber.innerHTML = `<b>${complete}</b><small>/ ${scoredHabits.length}</small>`;
    const completeEl = progressNumber.querySelector("b");
    if (completeEl && prevComplete && prevComplete !== nextComplete) {
      LifeLedgerInteraction?.rollText(completeEl, nextComplete, prevComplete);
    }
    progressNumber.dataset.complete = nextComplete;
    window.LifeLedgerInteraction.restartClass(progressNumber, "number-pop");
  }
  $("#progressOrbit").style.setProperty("--progress", progress);
  globalThis.LifeLedgerUI?.notify();
  $$("#quickMood button").forEach(button => {
    button.classList.toggle("selected", button.dataset.mood === log.mood);
    button.disabled = future;
  });
  renderMoodReasonSummary("#quickMoodReason", log);
  renderDailyGoals();
}

function renderDailyGoals() {
  renderDayRoll();
  renderDaySchedule();
  const selected = parseDate(selectedPlanningDate);
  $("#todayPlanDate").textContent = formatDateChip(selected);
  $("#journalPlanDate").textContent = formatDateChip(selected);
  renderHomeJournal();
}

function calendarPreviewEvents(date) {
  if (!dayPlanPrototype) return [];
  const selected = parseDate(date);
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const offset = Math.round((selected - today) / 86400000);
  const routines = [
    { id: "routine-morning", start: "06:30", end: "07:30", routine: true, title: languageText("早起与健身", "Morning routine & gym", "Morgenroutine & Training") },
    { id: "routine-reading", start: "08:00", end: "08:30", routine: true, title: languageText("晨间阅读", "Morning reading", "Morgenlektüre") },
    { id: "routine-plan", start: "09:15", end: "09:35", routine: true, title: languageText("整理今日计划", "Review today's plan", "Tagesplan prüfen") },
    { id: "routine-cat", start: "21:30", end: "21:40", routine: true, title: languageText("给猫零食", "Cat treat", "Katzensnack") },
    { id: "routine-tidy", start: "22:00", end: "22:20", routine: true, title: languageText("每日整理", "Daily tidy", "Tägliches Aufräumen") },
  ];
  const oneOffByOffset = {
    "-1": [{ id: "writing-time", start: "16:00", end: "17:30", title: languageText("个人写作时间", "Personal writing time", "Persönliche Schreibzeit") }],
    0: [
      { id: "weekly-plan", start: "09:00", end: "09:45", title: languageText("整理本周计划", "Review the week plan", "Wochenplan ordnen") },
      { id: "reading-notes", start: "14:30", end: "15:15", title: languageText("整理阅读笔记", "Organise reading notes", "Lesenotizen ordnen") },
      { id: "evening-walk", start: "18:00", end: "19:00", title: languageText("傍晚散步", "Evening walk", "Abendspaziergang") },
    ],
    2: [{ id: "dentist", start: "08:00", end: "10:00", title: languageText("牙医检查", "Dentist appointment", "Zahnarzttermin") }],
    4: [{ id: "book-evening", allDay: true, title: languageText("朋友读书会", "Book evening with friends", "Bücherabend mit Freunden") }],
  };
  return [...(oneOffByOffset[offset] || []), ...routines].map(event => ({ ...event, date }));
}

function eventDuration(event) {
  if (event.allDay || !event.start || !event.end) return "";
  const [startHour, startMinute] = event.start.split(":").map(Number);
  const [endHour, endMinute] = event.end.split(":").map(Number);
  const minutes = Math.max(0, (endHour * 60 + endMinute) - (startHour * 60 + startMinute));
  if (!minutes) return "";
  if (currentLang === "zh") return minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} 小时` : `${minutes} 分钟`;
  if (currentLang === "de") return minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} Std.` : `${minutes} Min.`;
  return minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} hr` : `${minutes} min`;
}

function scheduleEventMarkup(event, compact = false) {
  const time = event.allDay ? tr("dayPlan.allDay") : event.start;
  const duration = eventDuration(event);
  const details = [...new Set([duration, event.calendarName, event.accountLabel].filter(Boolean))];
  return `<article class="day-schedule-event ${event.routine ? "routine" : ""} ${event.allDay ? "all-day" : ""}" style="--event-color:${escapeHtml(event.calendarColor || "#6f95c8")}">
    <time>${escapeHtml(time)}</time>
    <div><strong>${escapeHtml(event.title)}</strong>${details.length ? `<small>${details.map(escapeHtml).join(" · ")}</small>` : ""}</div>
    ${event.routine && !compact ? `<span class="routine-label">${escapeHtml(tr("dayPlan.routine"))}</span>` : ""}
  </article>`;
}

function renderDaySchedule() {
  const events = calendarEventsForDate(selectedPlanningDate);
  const important = events.filter(event => !event.routine);
  const routines = events.filter(event => event.routine);
  $("#dayScheduleList").innerHTML = important.length
    ? important.slice(0, 3).map(event => scheduleEventMarkup(event, true)).join("")
    : `<p class="day-schedule-empty">${tr("dayPlan.noEvents")}</p>`;
  const toggle = $("#toggleRoutineEvents");
  toggle.hidden = !routines.length;
  toggle.setAttribute("aria-expanded", String(dayPlanRoutinesExpanded));
  $("span", toggle).textContent = dayPlanRoutinesExpanded ? tr("dayPlan.routinesShown") : tr("dayPlan.routinesHidden", { count: routines.length });
  $("b", toggle).textContent = dayPlanRoutinesExpanded ? "⌃" : "⌄";
  $("#routineEventList").hidden = !dayPlanRoutinesExpanded;
  $("#routineEventList").innerHTML = routines.map(event => scheduleEventMarkup(event)).join("");
}

function formatDayPlanDialogDate(date) {
  const value = parseDate(date);
  if (currentLang === "zh") return `${value.getMonth() + 1}月${value.getDate()}日 · ${weekdayName(value.getDay())}`;
  const locale = currentLang === "de" ? "de-DE" : "en-GB";
  return `${new Intl.DateTimeFormat(locale, { month: "long", day: "numeric" }).format(value)} · ${weekdayName(value.getDay())}`;
}

function renderDayPlanDialog() {
  const events = calendarEventsForDate(selectedPlanningDate);
  const ordered = [...events].sort((a, b) => Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || String(a.start || "").localeCompare(String(b.start || "")));
  $("#dayPlanDialogDate").textContent = formatDayPlanDialogDate(selectedPlanningDate);
  $("#dayPlanTimeline").innerHTML = ordered.map(event => scheduleEventMarkup(event)).join("");
}

function openDayPlanDialog() {
  renderDayPlanDialog();
  $("#dayPlanDialog").showModal();
}

function renderDayRoll() {
  const selected = parseDate(selectedPlanningDate);
  const today = isoDate(new Date());
  $("#dayRoll").innerHTML = Array.from({ length: 5 }, (_, index) => {
    const date = new Date(selected);
    date.setDate(selected.getDate() + index - 2);
    const key = isoDate(date);
    return `<button type="button" class="day-roll-item ${key === selectedPlanningDate ? "active" : ""} ${key === today ? "today" : ""}" data-date="${key}">
      <span>${weekdayShortName(date.getDay())}</span><strong>${date.getDate()}</strong>
    </button>`;
  }).join("");
  $$("#dayRoll .day-roll-item").forEach(button => button.addEventListener("click", () => selectPlanningDate(button.dataset.date)));
}

function selectPlanningDate(date, options = {}) {
  selectedPlanningDate = date;
  dayPlanRoutinesExpanded = false;
  const selected = parseDate(date);
  cursor = new Date(selected);
  setDailyToolPage("journal", { smooth: false });
  renderAll();
  void loadGoogleCalendarMonth(selected);
  if (options.scroll) $(".daily-planning-grid")?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function shiftPlanningDay(amount) {
  const date = parseDate(selectedPlanningDate);
  date.setDate(date.getDate() + amount);
  selectPlanningDate(isoDate(date));
}

function isFutureDate(date) {
  return date > isoDate(new Date());
}

function updateDailyToolControls(page) {
  if (page === "focus" || page === "journal") dailyToolPage = page;
  const card = $(".daily-tool-card");
  if (card) card.dataset.toolPage = dailyToolPage;
  $$('[data-daily-tool]').forEach(button => {
    const active = button.dataset.dailyTool === dailyToolPage;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $$('[data-daily-tool-page]').forEach(button => {
    const active = button.dataset.dailyToolPage === dailyToolPage;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "true" : "false");
  });
  const journal = $("#journalToolPanel");
  const focus = $("#focusToolPanel");
  journal?.setAttribute("aria-hidden", String(dailyToolPage !== "journal"));
  focus?.setAttribute("aria-hidden", String(dailyToolPage !== "focus"));
  if (journal) journal.inert = dailyToolPage !== "journal";
  if (focus) focus.inert = dailyToolPage !== "focus";
}

function setDailyToolPage(page, options = {}) {
  const nextPage = page === "focus" ? "focus" : "journal";
  updateDailyToolControls(nextPage);
  const viewport = $("#dailyToolViewport");
  if (!viewport) return;
  const left = nextPage === "focus" ? viewport.clientWidth : 0;
  if (typeof viewport.scrollTo === "function") {
    viewport.scrollTo({ left, behavior: options.smooth === false ? "auto" : "smooth" });
  } else {
    viewport.scrollLeft = left;
  }
}

function syncDailyToolPageFromScroll() {
  const viewport = $("#dailyToolViewport");
  if (!viewport?.clientWidth) return;
  updateDailyToolControls(viewport.scrollLeft >= viewport.clientWidth / 2 ? "focus" : "journal");
}

function voiceContextTerms(date) {
  const terms = [];
  const add = value => {
    const term = String(value || "").replace(/\s+/g, " ").trim();
    if (!term || terms.some(existing => existing.toLocaleLowerCase() === term.toLocaleLowerCase())) return;
    if (terms.length < 16) terms.push(term.slice(0, 64));
  };

  activeHabits(date).forEach(habit => add(displayHabitName(habit)));
  add(state.focusSettings?.defaultTopic);
  [...(state.focusSessions || [])].reverse().slice(0, 12).forEach(session => add(session.label));
  (state.weeklyGoals[isoWeekKey(parseDate(date))] || []).forEach(goal => add(goal.text));
  (state.longTermGoals || []).filter(goal => (goal.status || "active") === "active").forEach(goal => add(goal.name));
  return terms;
}

function renderHomeJournal() {
  const future = isFutureDate(selectedPlanningDate);
  const textarea = $("#homeDayNote");
  textarea.value = getLog(selectedPlanningDate).note || "";
  textarea.disabled = future;
  $(".daily-journal-card").classList.toggle("future-locked", future);
  $("#journalAvailability").textContent = future ? tr("journal.futureLocked") : "";
  voiceReflection?.setContext({
    date: selectedPlanningDate,
    isToday: selectedPlanningDate === isoDate(new Date()),
    disabled: future,
    terms: voiceContextTerms(selectedPlanningDate),
  });
}

// Voice into any writing field (user 10/22: weekly review gets voice too). Hosted: the existing voice
// reflection dialog (transcribe + refine) writes into the field; local/offline: the browser's own dictation.
let voiceTarget = null;
function appendToField(field, text) {
  const value = field.value.trimEnd();
  field.value = value ? `${value}\n${text.trim()}` : text.trim();
  field.dispatchEvent(new Event("input", { bubbles: true }));
  autoGrowTextarea?.(field);
}
function attachVoiceInput(field, existingButton) {
  if (!field || field.dataset.voice) return;
  field.dataset.voice = "1";
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const button = existingButton || document.createElement("button");
  button.type = "button";
  button.className = "field-voice-button";
  if (!existingButton) button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg><span></span>';
  const label = () => { button.querySelector("span").textContent = button.classList.contains("is-listening") ? languageText("正在听…点按结束", "Listening… tap to stop", "Hört zu … tippen zum Beenden") : languageText("语音输入", "Dictate", "Diktieren"); button.setAttribute("aria-label", button.querySelector("span").textContent); };
  label();
  let recognition = null;
  button.addEventListener("click", () => {
    if (voiceReflection) { voiceReflection.setContext({ date: isoDate(new Date()), isToday: true, disabled: false }); voiceReflection.open(); voiceTarget = text => appendToField(field, text); return; }
    if (!Speech) { showToast(languageText("这个浏览器不支持语音输入，可用 Safari 或 Chrome", "This browser has no dictation — try Safari or Chrome", "Dieser Browser kann nicht diktieren — Safari oder Chrome versuchen")); return; }
    if (recognition) { recognition.stop(); return; }
    recognition = new Speech();
    recognition.lang = { zh: "zh-CN", de: "de-DE" }[currentLang] || "en-US";
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.onresult = event => { const text = [...event.results].slice(event.resultIndex).filter(r => r.isFinal).map(r => r[0].transcript).join(""); if (text.trim()) appendToField(field, text); };
    recognition.onerror = event => { if (event.error !== "aborted") showToast(languageText("没有听清，请再试一次", "Didn't catch that — try again", "Nicht verstanden — bitte noch einmal")); };
    recognition.onend = () => { recognition = null; button.classList.remove("is-listening"); label(); };
    recognition.start();
    button.classList.add("is-listening"); label();
  });
  if (!existingButton) field.after(button);
}

async function saveVoiceReflection({ date, text }) {
  if (voiceTarget) { const target = voiceTarget; voiceTarget = null; target(text); return; }
  if (isFutureDate(date)) throw new Error("Voice reflection cannot be saved to a future date");
  let pullResult = null;
  if (cloudMode && !coreCloud.authExpired) pullResult = await pullCloudState();
  if (cloudMode && (!coreCloud.runtime.state.syncReady || pullResult?.outcome === "auth" || pullResult?.outcome === "failure")) return;
  const existing = getLog(date).note || "";
  const note = window.LifeLedgerVoiceCheckin.appendReflection(existing, text);
  state.logs[date] = { ...getLog(date), note };
  saveState({ skipCloud: true, bumpUpdatedAt: true });
  renderHomeJournal();
  if (cloudMode) await pushCloudState({ force: true });
}

function initVoiceReflection() {
  const button = $("#voiceReflectionButton");
  const dialog = $("#voiceReflectionDialog");
  if (!button) return;
  button.hidden = !hostedCloudMode;
  button.addEventListener("click", () => { voiceTarget = null; }, true); // Today's own voice button always writes the day note
  if (!hostedCloudMode) return;
  if (!window.LifeLedgerVoiceCheckin || !dialog) {
    button.disabled = true;
    button.querySelector("span").textContent = languageText("语音服务正在载入", "Voice service loading", "Sprachdienst wird geladen");
    console.warn("Voice reflection UI could not initialize");
    return;
  }
  try {
    voiceReflection = window.LifeLedgerVoiceCheckin.create({
      button,
      dialog,
      enabled: true,
      language: currentLang,
      context: {
        date: selectedPlanningDate,
        isToday: selectedPlanningDate === isoDate(new Date()),
        disabled: isFutureDate(selectedPlanningDate),
        terms: voiceContextTerms(selectedPlanningDate),
      },
      onSave: saveVoiceReflection,
      onToast: showToast,
    });
  } catch (error) {
    button.hidden = false;
    button.disabled = true;
    console.warn("Voice reflection UI could not initialize", error);
  }
}

function initPhotoMemories() {
  if (!window.LifeLedgerPhotoMemories) return;
  photoMemories = window.LifeLedgerPhotoMemories.create({
    section: $("#moodPhotoSection"),
    enabled: photosEnabled,
    storage: hostedCloudMode ? "cloud" : "local",
    language: currentLang,
    onToast: showToast,
    onChange: ({ date, photos }) => {
      calendarPhotosByDate.set(date, photos);
      calendarPhotoLoadedMonths.delete(date.slice(0, 7));
      renderCalendar();
      if ($("#dayDrawer")?.classList.contains("open") && selectedDate === date) renderDrawerMemory(date);
      if ($("#timelineView")?.classList.contains("active")) void renderTimeline();
    },
  });
}

async function loadCalendarPhotoMonth(date) {
  if (!photoMemories || !photosEnabled) return;
  const key = monthKey(date);
  if (calendarPhotoLoadedMonths.has(key) || calendarPhotoLoadingMonths.has(key)) return;
  calendarPhotoLoadingMonths.add(key);
  const year = date.getFullYear();
  const month = date.getMonth();
  const from = isoDate(new Date(year, month, 1, 12));
  const to = isoDate(new Date(year, month + 1, 0, 12));
  try {
    const photos = await photoMemories.listRange(from, to);
    [...calendarPhotosByDate.keys()].filter(day => day >= from && day <= to).forEach(day => calendarPhotosByDate.delete(day));
    photos.forEach(photo => calendarPhotosByDate.set(photo.date, [...(calendarPhotosByDate.get(photo.date) || []), photo]));
    calendarPhotoLoadedMonths.add(key);
    if (monthKey(cursor) === key) renderCalendar();
    if ($("#timelineView")?.classList.contains("active") && !["weeks", "months", "timeline"].includes(journalMode)) {
      renderJournalCalendar();
      setJournalCalendarPaintLoading(false);
    }
    if ($("#dayDrawer")?.classList.contains("open") && selectedDate.slice(0, 7) === key) renderDrawerMemory(selectedDate);
  } catch {
    // Calendar memory markers are optional; the photo editor keeps its own actionable status.
  } finally {
    calendarPhotoLoadingMonths.delete(key);
  }
}

function applyHabitCardPulse(card, nowDone) {
  if (!card || card.classList.contains("future-locked")) return;
  card.classList.toggle("completed", nowDone);
  card.setAttribute("aria-pressed", nowDone ? "true" : "false");
  card.classList.remove(nowDone ? "just-unchecked" : "just-checked");
  window.LifeLedgerInteraction.restartClass(card, nowDone ? "just-checked" : "just-unchecked");
}

function pulseProgressOrbit() {
  const orbit = $("#progressOrbit");
  if (!orbit || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  window.LifeLedgerInteraction.restartClass(orbit, "is-progress-bump", 560);
}

function toggleHabit(date, id) {
  if (isFutureDate(date)) return;
  if (document.querySelector(`#todayHabits .habit-card:is(.just-checked, .just-unchecked)[data-id="${CSS.escape(id)}"]`)) return; // pop in flight
  const log = { ...getLog(date), completed: [...getLog(date).completed] };
  const scored = activeHabits(date).filter(habit => countsTowardDaily(habit, date));
  const wasComplete = scored.length > 0 && scored.every(habit => log.completed.includes(habit.id));
  const i = log.completed.indexOf(id);
  if (i >= 0) log.completed.splice(i, 1); else log.completed.push(id);
  const nowDone = log.completed.includes(id);
  // Apply only this habit's change to the latest log at commit time: a second tap, a mood pick or a
  // sync landing during the 420 ms pop must never be overwritten by a stale copy.
  const commit = () => {
    const latest = { ...getLog(date), completed: getLog(date).completed.filter(x => x !== id) };
    if (nowDone) latest.completed.push(id);
    state.logs[date] = latest;
    saveState();
    renderAll();
    if ($("#dayDrawer").classList.contains("open")) renderDrawer();
  };
  const card = document.querySelector(`#todayHabits .habit-card[data-id="${CSS.escape(id)}"]`);
  // Checking: the card pops in place, then moves to the end. Unchecking moves at once (as before
  // S2), so a quick re-click is never swallowed by the "pop in flight" guard.
  if (card && nowDone && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    applyHabitCardPulse(card, true);
    pulseProgressOrbit();
    setTimeout(() => {
      card.classList.remove("just-checked", "just-unchecked");
      commit();
    }, 420);
  } else commit();
  const isComplete = scored.length > 0 && scored.every(habit => log.completed.includes(habit.id));
  if (!wasComplete && isComplete) showCelebration();
  showToast(i >= 0 ? tr("toast.habitOff") : tr("toast.habitOn"));
}
function renderMoodReasonSummary(selector, log) {
  const button = $(selector);
  if (!button) return;
  const reason = String(log?.moodReason || "").replace(/\s+/g, " ").trim();
  button.hidden = !reason;
  button.textContent = reason ? tr("moodReason.summary", { reason }) : "";
  button.title = reason;
}

function applyMoodReasonLanguage() {
  const mood = pendingMood || "平静";
  setText("#moodReasonTitle", tr("moodReason.title", { mood: moodLabel(mood) }));
  setPlaceholder("#moodReasonText", tr("moodReason.placeholder"));
  setAria(".close-mood-reason", tr("moodReason.close"));
}

function closeMoodReasonDialog() {
  const dialog = $("#moodReasonDialog");
  if (dialog.open) dialog.close();
  pendingMoodDate = null;
  pendingMood = "";
}

function openMoodReasonDialog(date, mood) {
  if (!mood || isFutureDate(date)) return;
  pendingMoodDate = date;
  pendingMood = mood;
  const log = getLog(date);
  $("#moodReasonIcon").innerHTML = moodCalendarIcon(mood);
  $("#moodReasonIcon").dataset.mood = mood === "低落" ? "low" : mood === "平静" ? "calm" : "good";
  $("#moodReasonMood").textContent = moodLabel(mood);
  $("#moodReasonDate").textContent = formatDateChip(parseDate(date));
  $("#moodReasonText").value = log.mood === mood ? log.moodReason || "" : "";
  applyMoodReasonLanguage();
  void photoMemories?.load(date);
  $("#moodReasonDialog").showModal();
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    window.setTimeout(() => $("#moodReasonText").focus({ preventScroll: true }), 60);
  }
}

function pulseMoodButton(button) {
  if (!button || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  LifeLedgerInteraction?.retarget?.(button);
  window.LifeLedgerInteraction.restartClass(button, "just-picked", 480);
}

function pulseHomeJournalSaved() {
  const badge = $("#homeJournalSave");
  if (!badge) return;
  window.LifeLedgerInteraction.restartClass(badge, "is-saved", 900);
}

function setMood(date, mood, promptReason = true, sourceButton = null) {
  if (isFutureDate(date)) return;
  const current = getLog(date);
  state.logs[date] = { ...current, mood, moodReason: current.mood === mood ? current.moodReason || "" : "" };
  saveState();
  pulseMoodButton(sourceButton);
  renderAll();
  if ($("#dayDrawer").classList.contains("open")) renderDrawer();
  showToast(tr("toast.mood"));
  if (promptReason) openMoodReasonDialog(date, mood);
}

function saveMoodReason(event) {
  event.preventDefault();
  if (!pendingMoodDate || !pendingMood) return;
  const date = pendingMoodDate;
  const mood = pendingMood;
  const reason = $("#moodReasonText").value.trim();
  state.logs[date] = { ...getLog(date), mood, moodReason: reason };
  saveState();
  closeMoodReasonDialog();
  renderAll();
  if ($("#dayDrawer").classList.contains("open")) renderDrawer();
  showToast(tr("toast.moodReason"));
}

// Old builds wrote machine drafts into the monthly review (a facts + habit list, later the week notes copied in).
// The user never wrote those; show a review only when the text is the user's own (user 11/15).
const GENERATED_REVIEW_TAILS = [
  "## My perspective\n- What deserves to continue?\n- What is draining energy?\n- What is the most important next step?",
  "## 我的理解\n这个月哪些做法值得保留？哪些目标需要调整？\n\n## 下个月的一个关键改变",
  "## My Understanding\nWhat should I keep? Which goals need to evolve?\n\n## One key change for next month",
  "## Meine Einordnung\nWas sollte bleiben? Welche Ziele dürfen wachsen?\n\n## Eine zentrale Veränderung für den nächsten Monat",
];
function writtenReview(text) {
  const value = String(text || "");
  const trimmed = value.trim();
  return GENERATED_REVIEW_TAILS.some(tail => trimmed.endsWith(tail)) && /^# .+\n\n## /.test(trimmed) ? "" : value;
}

// A day photo's saved framing (focus point + fit, set in the mood panel), as an inline style.
function photoFrameStyle(photo) { return escapeHtml(window.LifeLedgerPhotoMemories?.frameStyle?.(photo) || ""); }

function moodCalendarIcon(mood) {
  const paths = moodCalendarIcons[mood];
  return paths ? `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>` : "";
}

function moodCalendarClass(mood) {
  return mood === "低落" ? "mood-low" : mood === "平静" ? "mood-calm" : mood === "很好" ? "mood-good" : "mood-none";
}

function calendarHeatLevel(progress) {
  if (!progress) return 0;
  if (progress < 34) return 1;
  if (progress < 67) return 2;
  if (progress < 100) return 3;
  return 4;
}

function renderCalendarLegend() {
  const legend = $(".calendar-legend");
  if (!legend) return;
  legend.dataset.mode = calendarViewMode;
  legend.innerHTML = calendarViewMode === "mood"
    ? `<span><i class="legend-mood mood-good">${moodCalendarIcon("很好")}</i>${tr("calendar.moodGood")}</span><span><i class="legend-mood mood-calm">${moodCalendarIcon("平静")}</i>${tr("calendar.moodCalm")}</span><span><i class="legend-mood mood-low">${moodCalendarIcon("低落")}</i>${tr("calendar.moodLow")}</span>`
    : `<span><i class="legend-heat heat-0"></i>${tr("calendar.heatNone")}</span><span><i class="legend-heat heat-1"></i>${tr("calendar.heatLow")}</span><span><i class="legend-heat heat-2"></i>${tr("calendar.heatMedium")}</span><span><i class="legend-heat heat-4"></i>${tr("calendar.heatHigh")}</span>`;
}

function setCalendarViewMode(mode) {
  calendarViewMode = mode === "heatmap" ? "heatmap" : "mood";
  localStorage.setItem(CALENDAR_VIEW_KEY, calendarViewMode);
  notePrefChange();
  renderCalendar();
}

function renderCalendar() {
  const year = cursor.getFullYear(), month = cursor.getMonth();
  $("#calendarTitle").textContent = tr("calendar.title", { year, month: month + 1, monthName: monthName(month) });
  syncDemoCalendarPhotos(cursor);
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset, 12);
  const today = isoDate(new Date());
  const cells = [];
  const currentWeek = isoWeekKey(new Date());
  let monthProgressTotal = 0;
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = isoDate(d), log = getLog(key), scoredHabits = dailyHabits(key);
    const completed = scoredHabits.filter(h => log.completed.includes(h.id)).length;
    const progress = scoredHabits.length ? Math.round(completed / scoredHabits.length * 100) : 0;
    if (d.getMonth() === month) monthProgressTotal += progress;
    const schedule = calendarEventsForDate(key);
    const dayPhotos = calendarPhotosByDate.get(key) || [];
    const reason = String(log.moodReason || "").trim();
    const moodClass = calendarViewMode === "mood" ? moodCalendarClass(log.mood) : "";
    const heatClass = calendarViewMode === "heatmap" ? `heat-${calendarHeatLevel(progress)}` : "";
    const moodText = log.mood ? moodLabel(log.mood) : tr("calendar.empty");
    const memoryStatus = [reason ? tr("moodReason.summary", { reason }) : "", dayPhotos.length ? tr("drawer.photoCount", { count: dayPhotos.length }) : ""].filter(Boolean).join(" · ");
    const accessibleStatus = [calendarViewMode === "mood" ? moodText : `${progress}%`, memoryStatus].filter(Boolean).join(" · ");
    cells.push(`<button class="calendar-day ${moodClass} ${heatClass} ${d.getMonth() !== month ? "outside" : ""} ${key === today ? "today" : ""} ${key > today ? "future" : ""} ${isoWeekKey(d) === currentWeek ? "current-week" : ""}" data-date="${key}" aria-label="${escapeHtml(formatDateChip(d))} · ${escapeHtml(accessibleStatus)}">
      <span class="day-number">${d.getDate()}</span>${calendarViewMode === "mood" && log.mood ? `<span class="day-mood mood-${log.mood === "低落" ? "low" : log.mood === "平静" ? "calm" : "good"}">${moodCalendarIcon(log.mood)}</span>` : ""}
      ${reason || dayPhotos.length ? `<span class="day-memory-status">${dayPhotos.length ? `<i class="day-photo-marker" title="${escapeHtml(tr("drawer.photoCount", { count: dayPhotos.length }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="m5 18 5-4 3 2 3-3 3 5"/></svg><b>${dayPhotos.length}</b></i>` : ""}${reason ? `<i class="day-reason-marker" title="${escapeHtml(reason)}">“</i>` : ""}</span>` : ""}
      ${schedule.length ? `<span class="day-calendar-status" title="${escapeHtml(tr("calendarSync.calendarEvents"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 9.5h17"/></svg><b>${schedule.length}</b></span>` : ""}
      ${calendarViewMode === "heatmap" ? `<span class="day-percent">${progress}%</span>` : ""}
    </button>`);
  }
  $("#calendarMonthMark").textContent = String(month + 1).padStart(2, "0");
  $("#monthCompletion").textContent = `${Math.round(monthProgressTotal / new Date(year, month + 1, 0).getDate())}%`;
  $("#monthCompletion").parentElement.lastChild.textContent = ` ${tr("calendar.monthCompletion")}`;
  $("#calendarGrid").dataset.mode = calendarViewMode;
  $("#calendarGrid").innerHTML = cells.join("");
  $$('[data-calendar-view]').forEach(button => {
    const active = button.dataset.calendarView === calendarViewMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderCalendarLegend();
  void loadCalendarPhotoMonth(cursor);
  $$(".calendar-day").forEach(day => day.addEventListener("click", () => {
    if (isFutureDate(day.dataset.date)) selectPlanningDate(day.dataset.date, { scroll: true });
    else openDrawer(day.dataset.date);
  }));
}

function renderReviewHealth() {
  const today = effectiveDemoTodayIso();
  const end = monthKey(cursor) === today.slice(0, 7) ? today : isoDate(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 12));
  globalThis.LifeLedgerHealthReview?.render(state.health, end, analyticsWindow);
}

function renderReview() {
  return window.LifeLedgerLedger.withReadCache(renderReviewBody);
}

function renderReviewBody() {
  const key = monthKey(cursor), year = cursor.getFullYear(), month = cursor.getMonth();
  const days = new Date(year, month + 1, 0).getDate();
  const monthDates = Array.from({ length: days }, (_, i) => isoDate(new Date(year, month, i + 1, 12)));
  const todayKey = isoDate(new Date());
  const elapsedDates = monthDates.filter(date => date <= todayKey);
  const habits = activeHabits(monthDates[monthDates.length - 1]);
  setInsightView(insightView);
  window.LifeLedgerViews?.render("reviewLedger");
  renderReviewHealth();
  renderReviewInspectorTable();
  window.LifeLedgerViews.render("reviewDashboard");
  pulseReviewInsightMotion();
  const scoreHost = $("#scoreGrid");
  const previewRates = [];
  const detailsOpen = $("#reviewDetailedMetrics")?.open;
  const scoreHtml = habits.length ? habits.map((h, idx) => {
    const version = versionFor(h, monthDates[monthDates.length - 1]);
    const count = elapsedDates.filter(date => getLog(date).completed.includes(h.id)).length;
    const stagger = ` style="--score-i:${idx}"`;
    if (version?.frequency === "daily") {
      const denominator = Math.max(1, elapsedDates.length);
      const rate = Math.round(count / denominator * 100);
      previewRates.push(rate);
      if (!detailsOpen) return "";
      return `<article class="score-card score-card--enter"${stagger} data-habit-id="${escapeHtml(h.id)}"><div class="score-card-header"><span class="inline-habit-label">${renderIcon(iconKey(h))} ${escapeHtml(displayHabitName(h))}</span><span class="score-rate">${rate}%</span></div><strong><span class="score-count">${count}</span><small> / ${denominator}</small></strong></article>`;
    }
    const groups = periodDateGroups(elapsedDates, version?.frequency);
    const target = periodTargetFor(version);
    const met = groups.filter(group => group.filter(date => getLog(date).completed.includes(h.id)).length >= target).length;
    const rate = Math.round(met / Math.max(1, groups.length) * 100);
    previewRates.push(rate);
    if (!detailsOpen) return "";
    return `<article class="score-card period-score-card score-card--enter"${stagger} data-habit-id="${escapeHtml(h.id)}"><div class="score-card-header"><span class="inline-habit-label">${renderIcon(iconKey(h))} ${escapeHtml(displayHabitName(h))}</span><span class="score-rate">${rate}%</span></div><strong><span class="score-count">${count}</span></strong><p>${tr("review.periodSummary", { met, periods: groups.length })}</p></article>`;
  }).join("") : !detailsOpen ? "" : `<div class="review-score-empty ll-polished">${hairlineEmptyMarkup(
    "./assets/hairline/empty-habits.svg",
    languageText("还没有习惯分数", "No habit scores yet", "Noch keine Gewohnheitswerte"),
    languageText("在习惯页添加日常习惯后，这里会显示本月完成率。", "Add daily habits on the Habits page to see completion rates here.", "Lege Gewohnheiten an — hier erscheinen die Monatsquoten."),
  )}<button type="button" class="primary-button" id="reviewScoreEmptyAddHabit">${escapeHtml(languageText("去习惯页添加", "Add habits", "Gewohnheiten anlegen"))}</button></div>`;
  if (detailsOpen) {
    scoreHost.innerHTML = scoreHtml;
    rollScoreGridValues(scoreHost);
    hydrateHairlineMounts(scoreHost);
    scoreHost.querySelector(".hairline-empty")?.classList.add("ll-empty", "ll-empty-enter");
  }
  const monthEnd = isoDate(new Date(year, month + 1, 0, 12));
  const focusMinutes = focusSessionsBetween(`${key}-01`, monthEnd).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
  const avgRate = window.LifeLedgerReviewMetricsPreview?.averageRate(previewRates);
  const habitChipModels = habits.map((h, idx) => ({
    rate: previewRates[idx],
    label: displayHabitName(h),
    color: (colors[h.color] || colors.sage).solid,
  }));
  const habitChips = window.LifeLedgerReviewMetricsPreview?.pickTopHabitScores(habitChipModels, 3) || [];
  updateReviewDetailedMetricsSummary(avgRate, focusMinutes, habitChips);
  if (detailsOpen) {
    const barHost = $("#barChart");
    barHost.innerHTML = monthDates.map((d, i) => {
      const p = completionFor(d);
      return `<i class="bar ${p >= 75 ? "high" : ""}" title="${tr("calendar.dayPercent", { day: i + 1, month: month + 1, percent: p })}" style="height:${Math.max(3, p)}%;--bar-i:${i}"></i>`;
    }).join("");
    pulseReviewRhythmBars();
    requestAnimationFrame(() => requestAnimationFrame(() => pulseReviewRhythmBars()));
    renderPeriodicGoals(monthDates);
    renderFocusReview(year, month);
  }
  globalThis.LifeLedgerUI?.notify();
  fitReviewText();
  window.LifeLedgerInteraction?.syncSegments($("#reviewView"));
  wirePolishedEmptyCtas();
  if (pendingReviewScatterFocus) {
    requestAnimationFrame(() => tryFocusPendingReviewScatter());
    requestAnimationFrame(() => requestAnimationFrame(() => tryFocusPendingReviewScatter()));
  }
}

function periodDateGroups(dates, frequency) {
  if (!dates.length) return [];
  if (frequency === "monthly") return [dates];
  const groups = new Map();
  dates.forEach(date => {
    const key = isoWeekKey(parseDate(date));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(date);
  });
  return [...groups.values()];
}
function focusTopics(sessions) {
  return [...sessions.reduce((groups, session) => {
    const label = String(session.label || tr("focus.untitled")).trim() || tr("focus.untitled");
    groups.set(label, (groups.get(label) || 0) + focusSessionMinutes(session));
    return groups;
  }, new Map()).entries()].filter(([, minutes]) => minutes >= .5).sort((a, b) => b[1] - a[1]);
}

function renderFocusReview(year, month) {
  const weeks = new Set();
  for (let day = 1; day <= new Date(year, month + 1, 0).getDate(); day++) weeks.add(isoWeekKey(new Date(year, month, day, 12)));
  const keys = [...weeks];
  if (!keys.includes(selectedReviewWeek)) selectedReviewWeek = keys.includes(isoWeekKey(new Date())) ? isoWeekKey(new Date()) : keys[0];
  $("#focusReviewWeekSelect").innerHTML = keys.map(key => `<option value="${key}" ${key === selectedReviewWeek ? "selected" : ""}>${formatWeekRangeFull(key)}</option>`).join("");
  $("#focusReviewMonthSelect").innerHTML = Array.from({ length: 120 }, (_, index) => {
    const optionYear = 2026 + Math.floor(index / 12);
    const optionMonth = index % 12 + 1;
    const key = `${optionYear}-${String(optionMonth).padStart(2, "0")}`;
    return `<option value="${key}" ${key === selectedFocusReviewMonth ? "selected" : ""}>${escapeHtml(reviewPeriodLabel("month", key))}</option>`;
  }).join("");
  $$('[data-focus-review-scope]').forEach(button => button.classList.toggle("active", button.dataset.focusReviewScope === focusReviewScope));
  $("#focusReviewWeekField").hidden = focusReviewScope !== "week";
  $("#focusReviewMonthField").hidden = focusReviewScope !== "month";
  const chart = $("#focusReviewBars");
  chart.classList.toggle("month-view", focusReviewScope === "month");

  let total = 0;
  let byTopic = [];
  if (focusReviewScope === "month") {
    const [selectedYear, selectedMonth] = selectedFocusReviewMonth.split("-").map(Number);
    const dayCount = new Date(selectedYear, selectedMonth, 0).getDate();
    const daily = Array.from({ length: dayCount }, (_, index) => {
      const date = new Date(selectedYear, selectedMonth - 1, index + 1, 12);
      const minutes = focusSessionsBetween(isoDate(date), isoDate(date)).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
      return { date, minutes };
    });
    const monthStart = `${selectedFocusReviewMonth}-01`;
    const monthEnd = isoDate(new Date(selectedYear, selectedMonth, 0, 12));
    const sessions = focusSessionsBetween(monthStart, monthEnd);
    total = sessions.reduce((sum, session) => sum + focusSessionMinutes(session), 0);
    byTopic = focusTopics(sessions);
    const previousDate = new Date(selectedYear, selectedMonth - 2, 1, 12);
    const previousKey = monthKey(previousDate);
    const previousTotal = focusSessionsBetween(`${previousKey}-01`, isoDate(new Date(previousDate.getFullYear(), previousDate.getMonth() + 1, 0, 12))).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
    const difference = Math.round(total - previousTotal);
    const activeDays = daily.filter(item => item.minutes > 0).length;
    const max = Math.max(1, ...daily.map(item => item.minutes));
    const offset = (daily[0].date.getDay() + 6) % 7;
    chart.innerHTML = `${Array.from({ length: offset }, () => '<span class="focus-heatmap-spacer"></span>').join("")}${daily.map(item => {
      const level = item.minutes ? Math.max(.16, item.minutes / max) : 0;
      return `<span class="focus-heatmap-day" style="--focus-level:${level}" title="${escapeHtml(formatDateChip(item.date))} · ${Math.round(item.minutes)} ${escapeHtml(tr("focus.reviewUnit"))}"><b>${item.date.getDate()}</b><small>${item.minutes ? Math.round(item.minutes) : ""}</small></span>`;
    }).join("")}`;
    window.LifeLedgerInteraction?.retarget(chart);
    setText("#focusReviewRange", reviewPeriodLabel("month", selectedFocusReviewMonth));
    setText("#focusReviewComparison", total === 0 ? tr("focus.noFocus") : difference > 0 ? tr("focus.moreThanPreviousMonth", { minutes: difference }) : difference < 0 ? tr("focus.lessThanPreviousMonth", { minutes: Math.abs(difference) }) : tr("focus.sameAsPreviousMonth"));
    setText("#focusReviewMonthTotal", tr("focus.monthActivity", { days: activeDays, average: activeDays ? Math.round(total / activeDays) : 0 }));
  } else {
    const { monday, sunday } = weekDatesFromKey(selectedReviewWeek);
    const daily = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      const minutes = focusSessionsBetween(isoDate(date), isoDate(date)).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
      return { date, minutes };
    });
    total = daily.reduce((sum, item) => sum + item.minutes, 0);
    const sessions = focusSessionsBetween(isoDate(monday), isoDate(sunday));
    byTopic = focusTopics(sessions);
    const previous = weekDatesFromKey(shiftWeekKey(selectedReviewWeek, -1));
    const previousTotal = focusSessionsBetween(isoDate(previous.monday), isoDate(previous.sunday)).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
    const difference = Math.round(total - previousTotal);
    const monthStart = `${year}-${String(month + 1).padStart(2, "0")}-01`;
    const monthEnd = isoDate(new Date(year, month + 1, 0, 12));
    const monthTotal = focusSessionsBetween(monthStart, monthEnd).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
    const max = Math.max(25, ...daily.map(item => item.minutes));
    chart.innerHTML = daily.map((item, index) => `<span class="focus-review-day" style="--focus-bar-i:${index}" title="${escapeHtml(formatDateChip(item.date))} · ${Math.round(item.minutes)} ${escapeHtml(tr("focus.reviewUnit"))}"><b>${item.minutes ? Math.round(item.minutes) : ""}</b><i style="height:${Math.max(4, item.minutes / max * 100)}%"></i><small>${escapeHtml(weekdayShortName(item.date.getDay()))}</small></span>`).join("");
    window.LifeLedgerInteraction?.retarget(chart);
    setText("#focusReviewRange", formatWeekRange(selectedReviewWeek));
    setText("#focusReviewComparison", total === 0 ? tr("focus.noFocus") : difference > 0 ? tr("focus.moreThanPrevious", { minutes: difference }) : difference < 0 ? tr("focus.lessThanPrevious", { minutes: Math.abs(difference) }) : tr("focus.sameAsPrevious"));
    setText("#focusReviewMonthTotal", tr("focus.monthTotal", { month: currentLang === "zh" ? `${month + 1}月` : monthName(month), minutes: Math.round(monthTotal) }));
  }
  setText("#focusReviewTotal", Math.round(total));
  $("#focusReviewBreakdown").hidden = !byTopic.length;
  $("#focusReviewBreakdown").innerHTML = byTopic.slice(0, 4).map(([label, minutes]) => `<span><b>${escapeHtml(label)}</b><small>${Math.round(minutes)} ${escapeHtml(tr("focus.reviewUnit"))}</small></span>`).join("");
}
function renderPeriodicGoals(dates) {
  const finalDate = dates[dates.length - 1];
  const habits = activeHabits(finalDate);
  if (!habits.length) {
    $("#analyticsMetricPicker").innerHTML = "";
    const metricCta = languageText("去习惯页添加", "Add habits", "Gewohnheiten anlegen");
    $("#weeklyResistance").innerHTML = `<div class="period-dashboard-empty review-metric-empty ll-polished ll-empty ll-empty-enter"><span>${renderIcon("target")}</span><strong>${tr("review.noPeriodic")}</strong><p>${tr("review.noPeriodicHelp")}</p><button type="button" class="primary-button" id="reviewMetricEmptyAddHabit">${escapeHtml(metricCta)}</button></div>`;
    return;
  }
  selectedAnalyticsHabitIds = selectedAnalyticsHabitIds.filter(id => habits.some(habit => habit.id === id));
  if (!selectedAnalyticsHabitIds.length) selectedAnalyticsHabitIds = habits.slice(0, 2).map(habit => habit.id);
  $("#analyticsMetricPicker").innerHTML = habits.map(habit => `<button type="button" class="analytics-metric-chip ${selectedAnalyticsHabitIds.includes(habit.id) ? "active" : ""}" data-habit="${habit.id}" style="--metric-color:${colors[habit.color]?.solid || colors.sage.solid}"><i></i>${escapeHtml(displayHabitName(habit))}</button>`).join("");
  $$("#analyticsMetricPicker .analytics-metric-chip").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.habit;
    if (selectedAnalyticsHabitIds.includes(id)) {
      if (selectedAnalyticsHabitIds.length > 1) selectedAnalyticsHabitIds = selectedAnalyticsHabitIds.filter(item => item !== id);
    } else if (selectedAnalyticsHabitIds.length < 2) {
      selectedAnalyticsHabitIds.push(id);
    } else {
      selectedAnalyticsHabitIds = [selectedAnalyticsHabitIds[1], id];
    }
    renderPeriodicGoals(dates);
  }));
  const selectedHabits = selectedAnalyticsHabitIds.map(id => habits.find(habit => habit.id === id)).filter(Boolean);
  const todayKey = isoDate(new Date());
  const elapsedDates = dates.filter(date => date <= todayKey);
  if (!elapsedDates.length) {
    $("#weeklyResistance").innerHTML = `<div class="period-dashboard-empty ll-empty ll-empty-enter"><span>${renderIcon("chart")}</span><strong>${tr("review.noDataYet")}</strong></div>`;
    return;
  }
  const groups = new Map();
  elapsedDates.forEach(date => {
    const key = isoWeekKey(parseDate(date));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(date);
  });
  const periods = [...groups.values()].map(groupDates => ({ label: formatCompactDateSpan(groupDates[0], groupDates[groupDates.length - 1]), dates: groupDates }));
  const series = selectedHabits.map(habit => {
    const version = versionFor(habit, finalDate);
    const target = periodTargetFor(version);
    let cumulative = 0;
    const values = periods.map(period => {
      const count = period.dates.filter(date => getLog(date).completed.includes(habit.id)).length;
      cumulative += count;
      const rawRate = version.frequency === "daily"
        ? count / Math.max(1, period.dates.length) * 100
        : version.frequency === "monthly"
          ? cumulative / Math.max(1, target) * 100
          : count / Math.max(1, target) * 100;
      return { count, rate: Math.min(100, Math.round(rawRate)) };
    });
    return {
      habit,
      color: colors[habit.color]?.solid || colors.sage.solid,
      values,
      total: elapsedDates.filter(date => getLog(date).completed.includes(habit.id)).length,
      average: Math.round(values.reduce((sum, value) => sum + value.rate, 0) / Math.max(1, values.length)),
    };
  });
  const chartLeft = 28, chartRight = 306, chartTop = 12, chartBottom = 106;
  const xFor = index => periods.length === 1 ? 167 : chartLeft + index * ((chartRight - chartLeft) / (periods.length - 1));
  const yFor = rate => chartBottom - Math.min(100, rate) / 100 * (chartBottom - chartTop);
  const chartMarks = analyticsChartType === "bar"
    ? series.map((item, seriesIndex) => item.values.map((value, index) => {
        const groupWidth = Math.min(34, (chartRight - chartLeft) / Math.max(1, periods.length) * .62);
        const barWidth = groupWidth / Math.max(1, series.length) - 2;
        const x = xFor(index) - groupWidth / 2 + seriesIndex * (barWidth + 2);
        const y = yFor(value.rate);
        return `<rect class="analytics-bar" x="${x}" y="${y}" width="${barWidth}" height="${chartBottom - y}" rx="${Math.min(4, barWidth / 2)}" style="--series-color:${item.color};--series-i:${seriesIndex}"><title>${escapeHtml(displayHabitName(item.habit))} · ${periods[index].label}: ${value.rate}%</title></rect>`;
      }).join("")).join("")
    : series.map((item, seriesIndex) => {
        const points = item.values.map((value, index) => ({ x: xFor(index), y: yFor(value.rate), value: value.rate }));
        const line = smoothDashboardPath(points);
        return `<path class="analytics-line" d="${line}" style="--series-color:${item.color};--series-i:${seriesIndex}"/>${points.map((point, index) => `<circle class="analytics-point" cx="${point.x}" cy="${point.y}" r="3.8" style="--series-color:${item.color};--series-i:${seriesIndex}"><title>${escapeHtml(displayHabitName(item.habit))} · ${periods[index].label}: ${point.value}%</title></circle>`).join("")}`;
      }).join("");
  const firstLabel = periods[0]?.label || "";
  const lastLabel = periods.at(-1)?.label || "";
  $("#weeklyResistance").innerHTML = `
    <div class="analytics-series-summary">
      ${series.map(item => `<div style="--series-color:${item.color}"><span><i></i>${escapeHtml(displayHabitName(item.habit))}</span><strong>${item.average}%</strong><small>${tr("review.monthlyAverage")} · ${item.total} ${tr("review.totalCheckins")}</small></div>`).join("")}
    </div>
    <div class="analytics-chart">
      <svg viewBox="0 0 320 128" role="img" aria-label="${tr("review.analyticsTitle")}">
        <text x="2" y="16">100%</text><text x="8" y="63">50%</text><text x="14" y="109">0</text>
        <line x1="28" y1="12" x2="306" y2="12"/><line x1="28" y1="59" x2="306" y2="59"/><line x1="28" y1="106" x2="306" y2="106"/>
        ${chartMarks}
      </svg>
      <div class="period-chart-axis"><span>${firstLabel}</span><span>${lastLabel !== firstLabel ? lastLabel : ""}</span></div>
    </div>`;
  pulsePeriodicAnalyticsChart();
  requestAnimationFrame(() => pulsePeriodicAnalyticsChart());
}

function smoothDashboardPath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  return points.slice(1).reduce((path, point, index) => {
    const previous = points[index];
    const middle = (previous.x + point.x) / 2;
    return `${path} C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }, `M ${points[0].x} ${points[0].y}`);
}
function weekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}
function isoWeekKey(date) { return `${date.getFullYear()}-W${String(weekNumber(date)).padStart(2, "0")}`; }
function shiftWeekKey(key, amount) {
  const { monday } = weekDatesFromKey(key);
  monday.setDate(monday.getDate() + amount * 7);
  return isoWeekKey(monday);
}
function weekDistance(fromKey, toKey) {
  const from = weekDatesFromKey(fromKey).monday;
  const to = weekDatesFromKey(toKey).monday;
  return Math.round((to - from) / 604800000);
}
function weekDatesFromKey(key) {
  const [yearText, weekText] = key.split("-W");
  const year = +yearText, week = +weekText;
  const jan4 = new Date(year, 0, 4, 12);
  const monday = new Date(jan4);
  monday.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (week - 1) * 7);
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
  return { monday, sunday };
}
function formatWeekRange(key) {
  const { monday, sunday } = weekDatesFromKey(key);
  const sameYear = monday.getFullYear() === sunday.getFullYear();
  if (currentLang === "zh") {
    return sameYear
      ? `${monday.getFullYear()}年${monday.getMonth() + 1}月${monday.getDate()}日 — ${sunday.getMonth() + 1}月${sunday.getDate()}日`
      : `${monday.getFullYear()}年${monday.getMonth() + 1}月${monday.getDate()}日 — ${sunday.getFullYear()}年${sunday.getMonth() + 1}月${sunday.getDate()}日`;
  }
  const locale = currentLang === "de" ? "de-DE" : "en-GB";
  const dayMonth = date => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(date);
  const fullDate = date => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(date);
  return sameYear ? `${dayMonth(monday)} — ${dayMonth(sunday)} ${sunday.getFullYear()}` : `${fullDate(monday)} — ${fullDate(sunday)}`;
}

function formatCompactDateSpan(startValue, endValue) {
  const start = typeof startValue === "string" ? parseDate(startValue) : startValue;
  const end = typeof endValue === "string" ? parseDate(endValue) : endValue;
  if (currentLang === "zh") {
    return start.getMonth() === end.getMonth()
      ? `${start.getMonth() + 1}月${start.getDate()}—${end.getDate()}日`
      : `${start.getMonth() + 1}月${start.getDate()}日—${end.getMonth() + 1}月${end.getDate()}日`;
  }
  const locale = currentLang === "de" ? "de-DE" : "en-GB";
  const formatter = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  return start.getTime() === end.getTime() ? formatter.format(start) : `${formatter.format(start)} — ${formatter.format(end)}`;
}

// The week picker names the whole Monday–Sunday week, the same span the numbers under it cover (user 10/27:
// "26 Oct — 31 Oct" above "26 Oct — 1 Nov" was a mismatch).
function formatWeekRangeFull(key) {
  const { monday, sunday } = weekDatesFromKey(key);
  return formatCompactDateSpan(monday, sunday);
}

// The habit library itself is ui/views/HabitLibrary.jsx; this keeps the inspector form beside it in step.
function renderHabitSettings() {
  $('#habitInspectorForm').hidden = !state.habits.length;
  $("#habitsView")?.classList.toggle("habits-view--empty", !state.habits.length);
  if (!state.habits.some(h=>h.id===selectedHabitSettingsId)) selectedHabitSettingsId=null;
  $('#habitEditorKicker').textContent=languageText('习惯设置','HABIT SETTINGS','GEWOHNHEIT EINSTELLEN');
  $('#habitEditorHelp').textContent=languageText('频率、目标与备注按生效日期保存；名称、图标和启用状态全局更新。','Frequency, targets and notes use the effective date. Name, icon and enabled state change globally.','Häufigkeit, Ziele und Notizen gelten ab dem gewählten Datum. Name, Symbol und Aktivierung ändern sich global.');
  const fields={habitInspectorBasicsLegend:languageText('基础','Basics','Grundlagen'),habitInspectorTrackingLegend:languageText('记录方式','Tracking','Erfassung'),habitInspectorScheduleLegend:languageText('安排','Schedule','Zeitplan'),habitInspectorNameLabel:tr('dialog.name'),habitInspectorNoteLabel:tr('dialog.note'),habitInspectorIconLabel:tr('dialog.icon'),habitInspectorColorLabel:tr('dialog.color'),habitInspectorTrackingModeLabel:tr('dialog.trackingMode'),habitInspectorTrackingCheckLabel:tr('dialog.trackingCheck'),habitInspectorTrackingMeasuredLabel:tr('dialog.trackingMeasured'),habitInspectorTargetLabel:tr('dialog.target'),habitInspectorUnitLabel:tr('dialog.unit'),habitInspectorFrequencyLabel:tr('dialog.frequency'),habitInspectorScheduleLabel:tr('dialog.schedule'),habitInspectorPeriodTargetLabel:tr('dialog.periodTarget'),habitInspectorEffectiveDateLabel:tr('dialog.effectiveDate'),habitInspectorCountsLabel:tr('dialog.dailyScore'),habitInspectorActiveLabel:tr('habits.active'),inspectorDeleteHabitButton:tr('dialog.delete'),inspectorSaveHabitButton:tr('dialog.save')};
  Object.entries(fields).forEach(([id,label])=>setText('#'+id,label));
  $('#habitInspectorForm [name="frequency"]').querySelectorAll('option').forEach(option=>{option.textContent=option.value==='daily'?tr('habits.daily'):option.value==='weekly'?languageText('每周','Weekly','Wöchentlich'):languageText('每月','Monthly','Monatlich');});
  if (!selectedHabitSettingsId && state.habits[0]) {
    selectedHabitSettingsId = state.habits[0].id;
    populateHabitInspectorForm(selectedHabitSettingsId);
  }
  const selected=state.habits.find(h=>h.id===selectedHabitSettingsId);
  $('#habitEditorTitle').textContent=selected?displayHabitName(selected):languageText('选择一个习惯','Choose a habit','Gewohnheit wählen');
  window.LifeLedgerViews?.notify();
}

function moveHabit(id, direction) {
  const index = state.habits.findIndex(habit => habit.id === id);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= state.habits.length) return;
  const [habit] = state.habits.splice(index, 1);
  state.habits.splice(nextIndex, 0, habit);
  saveState();
  renderAll();
  showToast(tr("habits.moved"));
  const nextButton = $(`.habit-drag-handle[data-id="${CSS.escape(id)}"]`);
  nextButton?.focus({ preventScroll: true });
}

function renderIconPicker() {
  const input = $('#habitForm input[name="icon"]');
  const popover = $("#iconPickerPopover");
  if (!input || !popover) return;
  const selected = iconCatalog[input.value] ? input.value : "target";
  $("#iconPickerPreview").innerHTML = renderIcon(selected);
  $("#iconPickerName").textContent = iconLabels[currentLang][selected];
  popover.innerHTML = Object.keys(iconCatalog).map(key => `<button type="button" class="icon-choice ${key === selected ? "selected" : ""}" data-icon="${key}" title="${escapeHtml(iconLabels[currentLang][key])}">${renderIcon(key)}<span>${escapeHtml(iconLabels[currentLang][key])}</span></button>`).join("");
  $$(".icon-choice", popover).forEach(button => button.addEventListener("click", () => {
    input.value = button.dataset.icon;
    popover.hidden = true;
    $("#iconPickerTrigger").setAttribute("aria-expanded", "false");
    renderIconPicker();
  }));
}

function closeHabitPickers(except = "", restoreFocus = false) {
  const pickers = [
    { key: "icon", panel: $("#iconPickerPopover"), trigger: $("#iconPickerTrigger") },
    { key: "color", panel: $("#colorPickerPopover"), trigger: $("#colorPickerTrigger") },
  ];
  pickers.forEach(({ key, panel, trigger }) => {
    if (!panel || !trigger || key === except || panel.hidden) return;
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
  });
}

function toggleHabitPicker(key) {
  const panel = $(`#${key}PickerPopover`);
  const trigger = $(`#${key}PickerTrigger`);
  if (!panel || !trigger) return;
  const opening = panel.hidden;
  closeHabitPickers(opening ? key : "");
  panel.hidden = !opening;
  trigger.setAttribute("aria-expanded", String(opening));
}

function renderColorPicker() {
  const input = $('#habitForm input[name="color"]');
  const popover = $("#colorPickerPopover");
  if (!input || !popover) return;
  const selected = colors[input.value] ? input.value : "sage";
  const selectedColor = colors[selected];
  $("#colorPickerPreview").style.background = selectedColor.solid;
  $("#colorPickerName").textContent = tr(`dialog.colors.${selected}`);
  popover.innerHTML = Object.entries(colors).map(([key, value]) => `
    <button type="button" class="color-choice ${key === selected ? "selected" : ""}" data-color="${key}">
      <i style="--choice-color:${value.solid};--choice-soft:${value.soft}" aria-hidden="true"></i>
      <span>${escapeHtml(tr(`dialog.colors.${key}`))}</span>
      <b aria-hidden="true">${key === selected ? "✓" : ""}</b>
    </button>`).join("");
  $$(".color-choice", popover).forEach(button => button.addEventListener("click", () => {
    input.value = button.dataset.color;
    popover.hidden = true;
    $("#colorPickerTrigger").setAttribute("aria-expanded", "false");
    renderColorPicker();
    updateHabitFormPreview();
  }));
}

function updateHabitFormPreview() {
  const form = $("#habitForm");
  if (!form) return;
  const colorKey = colors[form.elements.color.value] ? form.elements.color.value : "sage";
  const color = colors[colorKey];
  const icon = iconCatalog[form.elements.icon.value] ? form.elements.icon.value : "target";
  const version = {
    trackingMode: form.elements.trackingMode.value,
    note: form.elements.note.value.trim(),
    target: Math.max(1, Number(form.elements.target.value) || 1),
    unit: form.elements.unit.value.trim(),
    frequency: form.elements.frequency.value,
    periodTarget: Number(form.elements.periodTarget.value) || 1,
    scheduleTime: form.elements.scheduleTime.value,
  };
  const preview = $("#habitLivePreview");
  preview.style.setProperty("--habit-color", color.solid);
  preview.style.setProperty("--habit-soft", color.soft);
  $("#habitPreviewIcon").innerHTML = renderIcon(icon);
  $("#habitPreviewName").textContent = form.elements.name.value.trim() || tr("dialog.previewName");
  $("#habitPreviewMeta").textContent = habitMetaLabel(version);
  const previewNote = $("#habitPreviewNote");
  previewNote.textContent = version.note;
  previewNote.hidden = !version.note;
}

function pulseAllCompleteOrbit() {
  const orbit = $("#progressOrbit");
  if (!orbit || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  orbit.classList.remove("is-progress-bump");
  window.LifeLedgerInteraction.restartClass(orbit, "is-all-complete-orbit", 1900);
}

function pulseHabitsAllCompleteCard() {
  const card = document.querySelector('[data-card="habits"]');
  if (!card || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  window.LifeLedgerInteraction.restartClass(card, "is-all-complete", 1900);
}

function showCelebration() {
  const celebration = $("#celebration");
  if (!celebration || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  pulseAllCompleteOrbit();
  pulseHabitsAllCompleteCard();
  window.LifeLedgerInteraction.restartClass(celebration, "show", 1900);
}

function pulseReviewLedgerStatBtn(btn) {
  LifeLedgerInteraction?.pressBump?.(btn, "is-stat-press");
}

function pulseReviewScatterJumpChip(btn) {
  LifeLedgerInteraction?.pressBump?.(btn, "is-jump-press");
}

function isGenericTypingTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target.getAttribute("type") || "text").toLowerCase();
    return type !== "button" && type !== "submit" && type !== "reset" && type !== "checkbox" && type !== "radio";
  }
  return false;
}

function shouldIgnoreGlobalKeyboardShortcut() {
  if (document.querySelector("dialog[open], .day-drawer.open")) return true;
  if (document.querySelector(".ledger-edit-popover, .ledger-recurring-popover, .ledger-import-popover")) return true;
  return false;
}

let globalKeyboardShortcutBound = false;
function bindGlobalKeyboardShortcuts() {
  if (globalKeyboardShortcutBound) return;
  globalKeyboardShortcutBound = true;
  document.addEventListener("keydown", event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (shouldIgnoreGlobalKeyboardShortcut()) return;
    if ((event.key === "m" || event.key === "M") && !isGenericTypingTarget(event.target)) {
      event.preventDefault();
      switchToView("ledger");
      requestAnimationFrame(() => requestAnimationFrame(() => window.LifeLedgerLedgerUI?.focusQuickEntry?.()));
    }
  });
}

function openDrawer(date) {
  selectedDate = date; renderDrawer();
  $("#dayDrawer").classList.add("open"); $("#drawerBackdrop").classList.add("open");
  $("#dayDrawer").setAttribute("aria-hidden", "false");
}
function closeDrawer() {
  $("#dayDrawer").classList.remove("open"); $("#drawerBackdrop").classList.remove("open");
  $("#dayDrawer").setAttribute("aria-hidden", "true");
  renderDailyGoals();
  if ($("#timelineView")?.classList.contains("active")) void renderTimelineDetail();
}
function renderDrawerMemory(date) {
  const log = getLog(date);
  const memoryPhotos = calendarPhotosByDate.get(date) || [];
  const memoryContainer = $("#drawerMemoryPhotos");
  memoryContainer.innerHTML = memoryPhotos.map(photo => `<img src="${photo.url}" width="${photo.width || 720}" height="${photo.height || 720}" loading="lazy" alt="" />`).join("");
  memoryContainer.hidden = !memoryPhotos.length;
  const memoryEdit = $("#drawerMemoryEdit");
  memoryEdit.textContent = tr("drawer.memoryEdit");
  memoryEdit.hidden = isFutureDate(date) || !log.mood;
  memoryEdit.title = memoryPhotos.length ? tr("drawer.photoCount", { count: memoryPhotos.length }) : tr("drawer.memoryEdit");
}
function renderDrawer() {
  const d = parseDate(selectedDate), log = getLog(selectedDate), habits = activeHabits(selectedDate), scoredHabits = dailyHabits(selectedDate), future = isFutureDate(selectedDate);
  $("#drawerWeekday").textContent = weekdayName(d.getDay()).toUpperCase();
  $("#drawerDate").textContent = tr("calendar.dayTitle", { month: d.getMonth() + 1, monthName: monthName(d.getMonth()), day: d.getDate() });
  $("#drawerProgress").textContent = `${log.completed.filter(id => scoredHabits.some(h => h.id === id)).length} / ${scoredHabits.length}`;
  const drawerTitles = $$("#dayDrawer .drawer-section-title h3");
  if (drawerTitles[0]) drawerTitles[0].textContent = tr("drawer.goalTitle");
  if (drawerTitles[1]) drawerTitles[1].textContent = tr("dayPlan.schedule");
  if (drawerTitles[2]) drawerTitles[2].textContent = tr("drawer.moodTitle");
  if (drawerTitles[3]) drawerTitles[3].textContent = tr("drawer.noteTitle");
  setText("label.drawer-section-title span", tr("drawer.markdown"));
  const futureNotice = $("#drawerFutureNotice");
  futureNotice.hidden = !future;
  futureNotice.textContent = future ? tr("drawer.futureLocked") : "";
  $("#drawerHabits").innerHTML = habits.map(h => {
    const done = log.completed.includes(h.id), v = versionFor(h, selectedDate);
    const periodNote = countsTowardDaily(h, selectedDate) ? "" : `<small class="period-note">${v.frequency === "monthly" ? tr("drawer.periodMonthly") : tr("drawer.periodWeekly")}</small>`;
    const habitNote = String(v?.note || "").trim();
    const target = habitMetaLabel(v);
    return `<details class="drawer-habit ${done ? "done" : ""}" data-id="${h.id}" style="${habitStyle(h)}">
      <summary><span><span class="habit-icon">${renderIcon(iconKey(h))}</span><strong>${escapeHtml(displayHabitName(h))}</strong></span><span class="habit-check">${done ? "✓" : "⌄"}</span></summary>
      <div class="drawer-habit-details"><p>${escapeHtml(target)}</p>${habitNote ? `<p class="drawer-habit-note">${escapeHtml(habitNote)}</p>` : ""}${periodNote}<button class="drawer-habit-toggle" type="button" ${future ? "disabled" : ""}>${done ? tr("drawer.undoComplete") : tr("drawer.markComplete")}</button></div>
    </details>`;
  }).join("");
  $$(".drawer-habit-toggle").forEach(button => button.addEventListener("click", () => toggleHabit(selectedDate, button.closest(".drawer-habit").dataset.id)));
  const schedule = calendarEventsForDate(selectedDate);
  $("#drawerScheduleCount").textContent = tr("dayPlan.events", { count: schedule.length });
  $("#drawerScheduleList").innerHTML = schedule.map(event => scheduleEventMarkup(event)).join("");
  $$("#drawerMood button").forEach(button => {
    button.classList.toggle("selected", button.dataset.mood === log.mood);
    button.disabled = future;
  });
  renderMoodReasonSummary("#drawerMoodReason", log);
  renderDrawerMemory(selectedDate);
  void loadCalendarPhotoMonth(d);
  $("#dayNote").value = log.note || "";
  $("#dayNote").disabled = future;
  $("#completeDay").disabled = future;
}

function openHabitDialog(id = null) {
  closeHabitPickers();
  editingHabitId = id;
  const form = $("#habitForm"), habit = state.habits.find(h => h.id === id);
  const v = habit ? versionFor(habit, isoDate(new Date())) || habit.versions[habit.versions.length - 1] : null;
  $("#habitDialogTitle").textContent = habit ? tr("dialog.editTitle", { habit: displayHabitName(habit) }) : tr("dialog.addTitle");
  form.elements.name.value = habit?.name || "";
  form.elements.note.value = v?.note || "";
  form.elements.icon.value = habit ? iconKey(habit) : "target";
  form.elements.color.value = habit?.color || "sage";
  form.elements.target.value = v?.target || 30;
  form.elements.unit.value = v?.unit || "分钟";
  form.elements.trackingMode.value = v ? trackingModeFor(v) : "check";
  form.elements.frequency.value = v?.frequency || "daily";
  form.elements.scheduleTime.value = v?.scheduleTime || String(v?.unit || "").match(/^(\d{1,2}:\d{2})/)?.[1] || "";
  form.elements.periodTarget.value = v ? periodTargetFor(v) : 3;
  form.elements.countsTowardDaily.checked = v ? countsTowardDaily(habit, isoDate(new Date())) : true;
  form.elements.effectiveDate.value = isoDate(new Date());
  $("#deleteHabitButton").hidden = !habit;
  applyDialogLanguage();
  renderIconPicker();
  renderColorPicker();
  updateHabitFormRules();
  updateHabitFormPreview();
  $("#habitDialog").showModal();
}
function closeHabitDialog() {
  closeHabitPickers();
  $("#habitDialog").close();
  $("#habitForm").reset();
  editingHabitId = null;
}
function updateHabitFormRules() {
  const form = $("#habitForm");
  const frequency = form.elements.frequency.value;
  const measured = form.elements.trackingMode.value === "measured";
  const periodField = $("#periodTargetField");
  $("#habitTargetField").hidden = !measured;
  $("#habitUnitField").hidden = !measured;
  form.elements.target.required = measured;
  form.elements.unit.required = measured;
  periodField.style.display = frequency === "daily" ? "none" : "";
  form.elements.periodTarget.required = frequency !== "daily";
  form.elements.periodTarget.max = frequency === "weekly" ? 7 : 31;
  updateHabitFormPreview();
}
function saveHabitFromForm(event) {
  event.preventDefault();
  const isEditing = Boolean(editingHabitId);
  const form = new FormData(event.currentTarget);
  const measured = form.get("trackingMode") === "measured";
  const version = {
    trackingMode: measured ? "measured" : "check",
    note: String(form.get("note") || "").trim(),
    target: measured ? +form.get("target") : 1,
    unit: measured ? String(form.get("unit") || "").trim() : "",
    frequency: form.get("frequency"),
    scheduleTime: form.get("scheduleTime") || "",
    periodTarget: form.get("frequency") === "daily" ? null : +form.get("periodTarget"),
    weeklyTarget: form.get("frequency") === "weekly" ? +form.get("periodTarget") : null,
    countsTowardDaily: form.get("countsTowardDaily") === "on",
    effectiveDate: form.get("effectiveDate"),
  };
  if (editingHabitId) {
    const h = state.habits.find(x => x.id === editingHabitId);
    h.name = form.get("name"); h.icon = form.get("icon"); h.color = form.get("color");
    h.versions = h.versions.filter(v => v.effectiveDate !== version.effectiveDate);
    h.versions.push(version);
  } else {
    state.habits.push({ id: createId(), name: form.get("name"), icon: form.get("icon"), color: form.get("color"), active: true, versions: [version] });
  }
  saveState(); closeHabitDialog(); renderAll(); showToast(isEditing ? tr("habits.updated") : tr("habits.added"));
}
async function deleteHabit() {
  return confirmAndDeleteHabit(editingHabitId, { source: "dialog", closeDialog: true });
}

function reviewPeriodLabel(scope, key) {
  if (scope === "week") {
    const { monday, sunday } = weekDatesFromKey(key);
    return formatCompactDateSpan(monday, sunday);
  }
  const [year, month] = key.split("-").map(Number);
  return currentLang === "zh" ? `${year}年${month}月` : `${monthName(month - 1)} ${year}`;
}

function exportRange(scope) {
  const selected = $("#exportDate").value || isoDate(new Date());
  let start = null, end = null;
  if (scope === "month") {
    const value = $("#exportMonth").value || monthKey(new Date());
    const [year, month] = value.split("-").map(Number);
    start = `${value}-01`;
    end = isoDate(new Date(year, month, 0, 12));
  } else if (scope === "week") {
    const dates = weekDatesFromKey(isoWeekKey(parseDate(selected)));
    start = isoDate(dates.monday);
    end = isoDate(dates.sunday);
  } else if (scope === "day") {
    start = end = selected;
  }
  return { scope, start, end };
}
function withinRange(date, range) { return range.scope === "all" || (date >= range.start && date <= range.end); }
function scopedState(range) {
  const result = { habits: cloneData(state.habits), logs: {}, reviews: {}, dailyGoals: {}, weeklyGoals: {}, longTermGoals: cloneData(state.longTermGoals || []), weeklyOutputs: {}, weeklyReviews: {}, focusSessions: [], focusSettings: cloneData(state.focusSettings || seed.focusSettings), quoteSettings: cloneData(state.quoteSettings || { mode: "auto", items: [] }), ...(range.scope === "all" && state.insights ? { insights: cloneData(state.insights) } : {}), ...(range.scope === "all" && state.health ? { health: cloneData(state.health) } : {}), exportMeta: { ...range, exportedAt: new Date().toISOString() } };
  Object.entries(state.logs || {}).forEach(([key, value]) => { if (withinRange(key, range)) result.logs[key] = value; });
  Object.entries(state.dailyGoals || {}).forEach(([key, value]) => { if (withinRange(key, range)) result.dailyGoals[key] = value; });
  Object.entries(state.reviews || {}).forEach(([key, value]) => {
    if (range.scope === "all" || (range.start.slice(0, 7) <= key && key <= range.end.slice(0, 7))) result.reviews[key] = value;
  });
  Object.entries(state.weeklyGoals || {}).forEach(([key, value]) => {
    const { monday, sunday } = weekDatesFromKey(key);
    if (range.scope === "all" || (isoDate(sunday) >= range.start && isoDate(monday) <= range.end)) result.weeklyGoals[key] = value;
  });
  Object.entries(state.weeklyOutputs || {}).forEach(([key, value]) => {
    const { monday, sunday } = weekDatesFromKey(key);
    if (range.scope === "all" || (isoDate(sunday) >= range.start && isoDate(monday) <= range.end)) result.weeklyOutputs[key] = value;
  });
  Object.entries(state.weeklyReviews || {}).forEach(([key, value]) => {
    const { monday, sunday } = weekDatesFromKey(key);
    if (range.scope === "all" || (isoDate(sunday) >= range.start && isoDate(monday) <= range.end)) result.weeklyReviews[key] = value;
  });
  result.focusSessions = (state.focusSessions || []).filter(session => withinRange(session.date, range)).map(cloneData);
  if (state.ledger && window.LifeLedgerLedger?.scopeLedgerForBackup) {
    result.ledger = window.LifeLedgerLedger.scopeLedgerForBackup(
      state.ledger,
      date => withinRange(date, range),
      { lang: currentLang },
    );
  } else if (state.ledger) {
    result.ledger = cloneData(state.ledger);
  }
  return result;
}
function updateExportFields() {
  const scope = $('#exportForm input[name="exportScope"]:checked')?.value || "all";
  $("#exportMonth").hidden = scope !== "month";
  $("#exportDate").hidden = !["week", "day"].includes(scope);
  const includePhotos = $("#includePhotos");
  if (includePhotos) {
    includePhotos.disabled = scope !== "month";
    if (scope !== "month") includePhotos.checked = false;
  }
}
function setBackupTab(tab = "export") {
  const selected = tab === "import" ? "import" : "export";
  if (lastBackupTab && lastBackupTab !== selected) pulseBackupTabSwitch(selected);
  lastBackupTab = selected;
  $$('[data-backup-tab]').forEach(button => {
    const active = button.dataset.backupTab === selected;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
  $$('[data-backup-panel]').forEach(panel => { panel.hidden = panel.dataset.backupPanel !== selected; });
  $("#exportConfirm").hidden = selected !== "export";
  if (selected === "import") refreshConflictRecoveryVisibility();
}
function renderConflictLedgerPreview() {
  const el = $("#conflictLedgerPreview");
  if (!el) return;
  const record = readSyncConflictRecord(stateStorage, syncConflictRecordOptions());
  const L = globalThis.LifeLedgerLedger;
  if (!record || !L) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }
  const cmp = L.ledgerConflictCompare(record.backup?.data?.ledger, state.ledger, { lang: currentLang });
  if (!cmp) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }
  const { preserved, current } = cmp;
  const txLabel = languageText("笔交易", "transactions", "Buchungen");
  const preservedTitle = languageText("保留副本（本机）", "Preserved copy (this device)", "Aufbewahrte Kopie (dieses Gerät)");
  const currentTitle = languageText("当前记录（云端）", "Current records (cloud)", "Aktuelle Einträge (Cloud)");
  const hint = cmp.differs
    ? languageText(
      "记账条目数量不一致；下载保留副本可恢复本机账本。",
      "Money entry counts differ; download the preserved copy to recover this device’s ledger.",
      "Die Anzahl der Finanzeinträge weicht ab; lade die aufbewahrte Kopie herunter, um das Geräte-Ledger wiederherzustellen.",
    )
    : languageText(
      "记账条目数量一致。",
      "Money entry counts match.",
      "Finanzeinträge stimmen überein.",
    );
  el.hidden = false;
  el.innerHTML = `<p class="conflict-ledger-preview-kicker">${escapeHtml(languageText("记账合并预览", "Money merge preview", "Finanzen-Vorschau"))}</p>
    <dl class="conflict-ledger-preview-grid">
      <div><dt>${escapeHtml(preservedTitle)}</dt><dd>${preserved.transactions} ${escapeHtml(txLabel)} · ${preserved.categories} ${escapeHtml(languageText("分类", "categories", "Kategorien"))}</dd></div>
      <div><dt>${escapeHtml(currentTitle)}</dt><dd>${current.transactions} ${escapeHtml(txLabel)} · ${current.categories} ${escapeHtml(languageText("分类", "categories", "Kategorien"))}</dd></div>
    </dl>
    <p class="conflict-ledger-preview-hint">${escapeHtml(hint)}</p>`;
}
function refreshConflictRecoveryVisibility() {
  const row = $("#conflictRecoveryRow");
  if (!row) return;
  const record = readSyncConflictRecord(stateStorage, syncConflictRecordOptions());
  const fallback = conflictRecoveryStorageFallbackActive(record, cloudProvider, localStorage, sessionStorage);
  row.hidden = !record && !fallback;
  const dismiss = $("#dismissConflictRecovery");
  if (dismiss) dismiss.hidden = fallback || !record;
  renderConflictLedgerPreview();
}
function downloadStoredConflictRecovery() {
  const record = readSyncConflictRecord(stateStorage, syncConflictRecordOptions());
  const fallback = conflictRecoveryStorageFallbackActive(record, cloudProvider, localStorage, sessionStorage);
  if (fallback) {
    try {
      const backup = createBackup("all");
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      triggerFileDownload(blob, `life-ledger-conflict-backup-${isoDate(new Date())}.json`);
      clearSyncConflictStorageBlock(localStorage, sessionStorage);
      refreshConflictRecoveryVisibility();
      void pullCloudState();
      showToast(tr("backup.conflictDownloaded"));
    } catch (error) {
      console.warn("Conflict storage fallback download failed", error);
      setSaveMode("", tr("save.conflictStorageFailed"));
    }
    return;
  }
  if (!record) {
    refreshConflictRecoveryVisibility();
    return;
  }
  const blob = new Blob([JSON.stringify(record.backup, null, 2)], { type: "application/json" });
  triggerFileDownload(blob, conflictRecoveryDownloadName(record));
  showToast(tr("backup.conflictDownloaded"));
}
async function dismissStoredConflictRecovery() {
  const record = readSyncConflictRecord(stateStorage, syncConflictRecordOptions());
  if (!record) {
    refreshConflictRecoveryVisibility();
    return;
  }
  if (!await appConfirm(tr("backup.conflictDismissConfirm"))) return;
  clearSyncConflictRecord(stateStorage);
  refreshConflictRecoveryVisibility();
}
function openBackupDialog() {
  $("#exportMonth").value = monthKey(new Date());
  $("#exportDate").value = isoDate(new Date());
  updateExportFields();
  clearImportSelection();
  $("#undoRestore").hidden = !stateStorage.getItem(RESTORE_SAFETY_KEY);
  $("#mediaBackupOption").hidden = !photosEnabled;
  lastBackupTab = "";
  setBackupTab("export");
  refreshConflictRecoveryVisibility();
  pulseModalDialog($("#exportDialog"));
  $("#exportDialog").showModal();
}
// Settings codec and restore safety snapshot: core/preferences.js.
const { encodeBackupPreferences, decodeBackupPreferences, backupPreferencesForScope, importedBackupPreferences,
  applyBackupPreferences, restoreBackupPreferences, createRestoreSafetySnapshot, RESTORE_SAFETY_VERSION } = LifeLedgerCore.preferences;
function createBackup(scope) {
  const range = exportRange(scope);
  const preferences = backupPreferencesForScope(scope, localStorage, { suffix: window.LifeLedgerStorageSuffix || "" });
  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: "Life Ledger · Deep Review",
    exportedAt: new Date().toISOString(),
    scope,
    range,
    data: scopedState(range),
    ...(preferences ? { preferences } : {}),
  };
}
function triggerFileDownload(blob, filename) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  // WebKit may cancel a download when a Blob URL is revoked immediately.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
function inspectorSolidColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : colors.sage.solid;
}
function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
function base64ToBytes(base64) {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
async function androidWriteSink(uri) {
  const { handle } = await window.LifeLedgerAndroidBackup.openWrite(uri);
  const chunkSize = window.LifeLedgerMediaBackup.STREAM_CHUNK_BYTES;
  let closed = false;
  return {
    async write(chunk) {
      let offset = 0;
      while (offset < chunk.byteLength) {
        const slice = chunk.subarray(offset, offset + chunkSize);
        await window.LifeLedgerAndroidBackup.writeChunk(handle, bytesToBase64(slice));
        offset += slice.byteLength;
      }
    },
    async close() {
      if (closed) return;
      closed = true;
      await window.LifeLedgerAndroidBackup.closeWrite(handle);
    },
  };
}
async function androidReadSource(uri) {
  const { length } = await window.LifeLedgerAndroidBackup.documentLength(uri);
  const { handle } = await window.LifeLedgerAndroidBackup.openRead(uri);
  let pending = new Uint8Array(0);
  let closed = false;
  return {
    length,
    async read(maxLength) {
      while (pending.byteLength < maxLength) {
        const chunk = await window.LifeLedgerAndroidBackup.readChunk(handle, maxLength);
        if (chunk.done) break;
        const bytes = base64ToBytes(chunk.data);
        if (!bytes.byteLength) break;
        const next = new Uint8Array(pending.byteLength + bytes.byteLength);
        next.set(pending);
        next.set(bytes, pending.byteLength);
        pending = next;
      }
      const take = pending.subarray(0, Math.min(maxLength, pending.byteLength));
      pending = pending.subarray(take.byteLength);
      return take;
    },
    async close() {
      if (closed) return;
      closed = true;
      await window.LifeLedgerAndroidBackup.closeRead(handle);
    },
  };
}
async function readAndroidTextBackup(source) {
  const chunks = [];
  let total = 0;
  while (true) {
    const part = await source.read(65_536);
    if (!part.byteLength) break;
    chunks.push(part);
    total += part.byteLength;
    if (total > MAX_IMPORT_BYTES) throw new Error("too-large");
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}
async function exportAndroidJsonBackup(backup, filename) {
  const picked = await window.LifeLedgerAndroidBackup.pickExport(filename, "application/json");
  if (picked?.cancelled || !picked?.uri) return;
  const sink = await androidWriteSink(picked.uri);
  try {
    await sink.write(new TextEncoder().encode(JSON.stringify(backup, null, 2)));
    showToast(tr("toast.exported"));
  } finally {
    await sink.close().catch(() => {});
  }
}
async function exportAndroidMediaBackup(backup, photos) {
  const filename = `life-ledger-media-${backup.range.start.slice(0, 7)}-${isoDate(new Date())}.llmedia`;
  const picked = await window.LifeLedgerAndroidBackup.pickExport(filename, "application/octet-stream");
  if (picked?.cancelled || !picked?.uri) return;
  const sink = await androidWriteSink(picked.uri);
  try {
    await window.LifeLedgerMediaBackup.writeBundle(sink, backup, photos);
    showToast(tr("toast.exported"));
  } finally {
    await sink.close().catch(() => {});
  }
}
function decodeNativeOpenBackupPayload(buffer) {
  const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(buffer);
  if (bytes.length < 3 || bytes[0] !== 1) throw new Error("invalid-bridge-frame");
  const nameLength = bytes[1] | (bytes[2] << 8);
  const nameStart = 3;
  const nameEnd = nameStart + nameLength;
  if (nameLength < 1 || nameEnd > bytes.length) throw new Error("invalid-bridge-frame");
  const name = new TextDecoder().decode(bytes.subarray(nameStart, nameEnd));
  const data = bytes.subarray(nameEnd);
  const type = name.endsWith(".llmedia") ? "application/x-life-ledger-media" : "application/json";
  return { name, file: new File([data], name, { type }) };
}
async function saveBackupBlob(blob, filename) {
  if (!desktopNativeBackup) {
    triggerFileDownload(blob, filename);
    showToast(tr("toast.exported"));
    return;
  }
  if (filename.endsWith(".llmedia") || blob.type === "application/x-life-ledger-media") {
    const result = await desktopBridge.saveBackupBinary(new Uint8Array(await blob.arrayBuffer()), filename);
    if (!result?.cancelled) showToast(tr("toast.exported"));
    return;
  }
  if (blob.type !== "application/json" && !filename.endsWith(".json")) {
    triggerFileDownload(blob, filename);
    showToast(tr("toast.exported"));
    return;
  }
  const contents = await blob.text();
  const result = await desktopBridge.saveBackupJson({ filename, contents });
  if (!result?.cancelled) showToast(tr("toast.exported"));
}
async function downloadExport(event) {
  event.preventDefault();
  const scope = $('#exportForm input[name="exportScope"]:checked').value;
  const backup = createBackup(scope);
  const includePhotos = photosEnabled && $("#includePhotos")?.checked;
  const confirmButton = $("#exportConfirm");
  const originalLabel = confirmButton.textContent;
  confirmButton.disabled = true;
  try {
    if (includePhotos) {
      if (scope !== "month") throw new Error("photo-backup-month-only");
      confirmButton.textContent = tr("backup.mediaExporting");
      const photos = await photoMemories?.listRange(backup.range.start, backup.range.end) || [];
      if (androidNativeBackup) {
        await exportAndroidMediaBackup(backup, photos);
      } else {
        const blob = await window.LifeLedgerMediaBackup.createBundle(backup, photos);
        await saveBackupBlob(blob, `life-ledger-media-${backup.range.start.slice(0, 7)}-${isoDate(new Date())}.llmedia`);
      }
    } else {
      const filename = `life-ledger-backup-${scope}-${backup.range.start || "all"}-${isoDate(new Date())}.json`;
      if (androidNativeBackup) {
        await exportAndroidJsonBackup(backup, filename);
      } else {
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        await saveBackupBlob(blob, filename);
      }
    }
  } catch (error) {
    console.warn("Backup export failed", error);
    void appAlert(error?.message === "photo-backup-month-only" ? tr("backup.mediaOnlyMonth") : tr("backup.mediaInvalid"));
  } finally {
    confirmButton.disabled = false;
    confirmButton.textContent = originalLabel;
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
// Backups never contain the cloud photo wall (its files live in R2, only the list is in the record), so a restore
// or its Undo keeps the current list instead of silently emptying the wall on every device.
function keepCloudWallMedia(wallMedia) {
  if (cloudMode && isRecord(wallMedia) && !isRecord(state.wallMedia)) state.wallMedia = cloneData(wallMedia);
}
function importedPayload(raw) {
  const modern = raw?.format === BACKUP_FORMAT && isRecord(raw.data);
  if (modern && Number(raw.schemaVersion) > BACKUP_SCHEMA_VERSION) throw new Error("unsupported-backup-version");
  const payload = modern ? raw.data : raw;
  if (!isRecord(payload) || !Array.isArray(payload.habits) || !isRecord(payload.logs)) throw new Error("invalid-backup");
  if (payload.habits.some(habit => !isRecord(habit) || typeof habit.id !== "string" || !Array.isArray(habit.versions))) throw new Error("invalid-habits");
  for (const key of ["reviews", "dailyGoals", "weeklyGoals", "weeklyOutputs", "weeklyReviews"]) {
    if (payload[key] !== undefined && !isRecord(payload[key])) throw new Error(`invalid-${key}`);
  }
  if (payload.focusSessions !== undefined && !Array.isArray(payload.focusSessions)) throw new Error("invalid-focusSessions");
  if (payload.longTermGoals !== undefined && !Array.isArray(payload.longTermGoals)) throw new Error("invalid-longTermGoals");
  if (payload.focusSettings !== undefined && !isRecord(payload.focusSettings)) throw new Error("invalid-focusSettings");
  const scope = modern ? raw.scope : payload.exportMeta?.scope || "all";
  return {
    modern,
    scope: ["all", "month", "week", "day"].includes(scope) ? scope : "all",
    exportedAt: modern ? raw.exportedAt : payload.exportMeta?.exportedAt,
    preferences: modern ? importedBackupPreferences(raw) : null,
    data: {
      ...cloneData(seed),
      habits: cloneData(payload.habits),
      logs: cloneData(payload.logs),
      reviews: cloneData(payload.reviews || {}),
      dailyGoals: cloneData(payload.dailyGoals || {}),
      weeklyGoals: cloneData(payload.weeklyGoals || {}),
      longTermGoals: cloneData(payload.longTermGoals || []),
      weeklyOutputs: cloneData(payload.weeklyOutputs || {}),
      weeklyReviews: cloneData(payload.weeklyReviews || {}),
      focusSessions: cloneData(payload.focusSessions || []),
      focusSettings: { ...cloneData(seed.focusSettings), ...cloneData(payload.focusSettings || {}) },
      ...(isRecord(payload.quoteSettings) ? { quoteSettings: cloneData(payload.quoteSettings) } : {}),
      ...(isRecord(payload.ledger) ? { ledger: cloneData(payload.ledger) } : {}),
      ...(isRecord(payload.insights) && isRecord(payload.insights.weeks) && isRecord(payload.insights.marks) ? { insights: cloneData(payload.insights) } : {}),
      ...(isRecord(payload.health) && (isRecord(payload.health.sleep) || isRecord(payload.health.steps) || isRecord(payload.health.vitals)) ? { health: cloneData(payload.health) } : {}),
    },
  };
}
function importStats(candidate) {
  const dayKeys = new Set([
    ...Object.keys(candidate.data.logs || {}),
    ...Object.keys(candidate.data.dailyGoals || {}),
  ]);
  const date = candidate.exportedAt && !Number.isNaN(Date.parse(candidate.exportedAt))
    ? new Intl.DateTimeFormat(i18n[currentLang].locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(candidate.exportedAt))
    : tr("backup.legacy");
  return tr("backup.summary", {
    scope: candidate.scope === "all" ? tr("backup.scopeAll") : tr("backup.scopePartial"),
    habits: candidate.data.habits.length,
    days: dayKeys.size,
    date,
  });
}
function clearImportSelection() {
  pendingImport = null;
  pendingMediaImport = null;
  $("#importFile").value = "";
  $("#importPreview").hidden = true;
  $("#importError").hidden = true;
  $("#chooseImportFile").hidden = false;
}
async function previewImportFile(file) {
  clearImportSelection();
  if (!file) return;
  const mediaBundle = await window.LifeLedgerMediaBackup?.isBundle(file).catch(() => false);
  if (!mediaBundle && file.size > MAX_IMPORT_BYTES) {
    $("#importError").textContent = tr("backup.tooLarge");
    $("#importError").hidden = false;
    return;
  }
  try {
    const media = mediaBundle ? await window.LifeLedgerMediaBackup.parseBundle(file) : null;
    if (media && !photosEnabled) throw new Error("media-cloud-only");
    const candidate = importedPayload(media ? media.manifest.backup : JSON.parse(await file.text()));
    pendingImport = candidate;
    pendingMediaImport = media;
    $("#importFileName").textContent = file.name;
    $("#importSummary").textContent = importStats(candidate);
    $(".import-file-badge").textContent = media ? "MEDIA" : "JSON";
    $("#chooseImportFile").hidden = true;
    $("#importPreview").hidden = false;
  } catch (error) {
    console.warn("Backup validation failed", error);
    $("#importError").textContent = mediaBundle ? tr("backup.mediaInvalid") : tr("backup.invalid");
    $("#importError").hidden = false;
  }
}
async function previewAndroidImport() {
  clearImportSelection();
  try {
    const picked = await window.LifeLedgerAndroidBackup.pickImport();
    if (picked?.cancelled || !picked?.uri) return;
    const name = picked.displayName || "life-ledger-backup";
    const source = await androidReadSource(picked.uri);
    let manifest = null;
    try {
      manifest = await window.LifeLedgerMediaBackup.parseBundlePreview(source, source.length);
    } catch (error) {
      manifest = null;
    } finally {
      await source.close().catch(() => {});
    }
    if (manifest) {
      if (!photosEnabled) throw new Error("media-cloud-only");
      const candidate = importedPayload(manifest.backup);
      pendingImport = candidate;
      pendingMediaImport = { manifest, androidUri: picked.uri, androidImport: true };
      $("#importFileName").textContent = name;
      $("#importSummary").textContent = importStats(candidate);
      $(".import-file-badge").textContent = "MEDIA";
      $("#chooseImportFile").hidden = true;
      $("#importPreview").hidden = false;
      return;
    }
    const jsonSource = await androidReadSource(picked.uri);
    let contents;
    try {
      contents = await readAndroidTextBackup(jsonSource);
    } finally {
      await jsonSource.close().catch(() => {});
    }
    const candidate = importedPayload(JSON.parse(contents));
    pendingImport = candidate;
    pendingMediaImport = null;
    $("#importFileName").textContent = name;
    $("#importSummary").textContent = importStats(candidate);
    $(".import-file-badge").textContent = "JSON";
    $("#chooseImportFile").hidden = true;
    $("#importPreview").hidden = false;
  } catch (error) {
    if (String(error?.message || "").includes("backup-cancelled")) return;
    console.warn("Android backup import failed", error);
    $("#importError").textContent = String(error?.message || "").includes("too-large")
      ? tr("backup.tooLarge")
      : tr("backup.invalid");
    $("#importError").hidden = false;
  }
}
function mergeBackupData(current, incoming) {
  const habits = new Map((current.habits || []).map(habit => [habit.id, cloneData(habit)]));
  (incoming.habits || []).forEach(habit => {
    const existing = habits.get(habit.id);
    if (!existing) {
      habits.set(habit.id, cloneData(habit));
      return;
    }
    const versions = new Map((habit.versions || []).map(version => [version.effectiveDate || JSON.stringify(version), cloneData(version)]));
    (existing.versions || []).forEach(version => versions.set(version.effectiveDate || JSON.stringify(version), cloneData(version)));
    habits.set(habit.id, { ...cloneData(habit), ...cloneData(existing), versions: [...versions.values()].sort((a, b) => String(a.effectiveDate).localeCompare(String(b.effectiveDate))) });
  });
  const focusSessions = new Map((current.focusSessions || []).map(session => [session.id, cloneData(session)]));
  (incoming.focusSessions || []).forEach(session => focusSessions.set(session.id, cloneData(session)));
  const ledger = window.LifeLedgerLedger?.mergeLedgerForBackup
    ? window.LifeLedgerLedger.mergeLedgerForBackup(current.ledger, incoming.ledger, { lang: currentLang })
    : (incoming.ledger ? cloneData(incoming.ledger) : current.ledger ? cloneData(current.ledger) : undefined);
  return {
    ...cloneData(current),
    habits: [...habits.values()],
    logs: { ...(current.logs || {}), ...(incoming.logs || {}) },
    reviews: { ...(current.reviews || {}), ...(incoming.reviews || {}) },
    dailyGoals: { ...(current.dailyGoals || {}), ...(incoming.dailyGoals || {}) },
    weeklyGoals: { ...(current.weeklyGoals || {}), ...(incoming.weeklyGoals || {}) },
    longTermGoals: [...new Map([...(current.longTermGoals || []), ...(incoming.longTermGoals || [])].map(goal => [goal.id, cloneData(goal)])).values()],
    weeklyOutputs: { ...(current.weeklyOutputs || {}), ...(incoming.weeklyOutputs || {}) },
    weeklyReviews: { ...(current.weeklyReviews || {}), ...(incoming.weeklyReviews || {}) },
    focusSessions: [...focusSessions.values()].sort((a, b) => Number(a.startedAt || 0) - Number(b.startedAt || 0)),
    focusSettings: { ...(current.focusSettings || seed.focusSettings) },
    ...(ledger ? { ledger } : {}),
    ...(current.insights || incoming.insights ? { insights: window.LifeLedgerInsights?.merge(current.insights, incoming.insights) || cloneData(current.insights || incoming.insights) } : {}),
  };
}
function syncBackupPreferencesToRuntime() {
  const storedLang = localStorage.getItem(LANGUAGE_KEY);
  const explicitLang = localStorage.getItem(LANGUAGE_PREFERENCE_KEY);
  currentLang = explicitLang !== "false" && supportedLanguages.includes(storedLang)
    ? storedLang
    : supportedLanguages.includes(requestedLanguage)
      ? requestedLanguage
      : "en";
  voiceReflection?.setLanguage?.(currentLang);
  photoMemories?.setLanguage?.(currentLang);
  const storedTheme = localStorage.getItem(THEME_KEY);
  themeChoice = ["system", "light", "dark"].includes(storedTheme) ? storedTheme : "system";
  applyTheme();
  applyFont();
  window.LifeLedgerShell?.reload();
  calendarViewMode = localStorage.getItem(CALENDAR_VIEW_KEY) === "heatmap" ? "heatmap" : "mood";
  reminderSettings = loadReminderSettings();
  if (reminderSettings.enabled && reminderPermission() !== "granted") {
    reminderSettings = { ...reminderSettings, enabled: false };
    try { localStorage.setItem(REMINDER_KEY, JSON.stringify({ enabled: false, time: reminderSettings.time })); } catch { /* quota */ }
  }
  if ($("#reminderEnabled")) $("#reminderEnabled").checked = Boolean(reminderSettings.enabled);
  if ($("#reminderTime")) $("#reminderTime").value = reminderSettings.time;
  updateReminderStatus();
  armReminderClock();
  deviceProfileCache = null;
  if (cloudMode && state) {
    const localProfile = readDeviceProfile(localStorage.getItem(PROFILE_KEY));
    let frame = profileFrame();
    try { frame = profileFrame(JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}").frame); } catch { frame = profileFrame(); }
    if (localProfile.name || localProfile.avatar) state.profile = { ...localProfile, frame };
    else delete state.profile;
  }
  renderDeviceProfile();
  renderNavOrderSettings();
  syncWeekCollapseState();
  window.LifeLedgerTodayCards?.reload?.();
  window.LifeLedgerTodayWidgets?.reload?.();
  if (cloudMode && state && !(window.LifeLedgerStorageSuffix || "")) {
    const nextPrefs = localPrefs();
    if (Object.keys(nextPrefs).length) state.prefs = nextPrefs;
    else delete state.prefs;
  }
}
async function restorePendingImport() {
  if (!pendingImport) return;
  const isComplete = pendingImport.scope === "all";
  const warning = `${tr(isComplete ? "backup.confirmFull" : "backup.confirmPartial")}${cloudMode ? `\n\n${tr("backup.cloudWarning")}` : ""}`;
  if (!(await appConfirm(warning))) return;
  const media = pendingMediaImport;
  const restoreButton = $("#restoreImport");
  const originalLabel = restoreButton.textContent;
  restoreButton.disabled = true;
  const suffix = window.LifeLedgerStorageSuffix || "";
  stateStorage.setItem(RESTORE_SAFETY_KEY, JSON.stringify(createRestoreSafetySnapshot(state, localStorage, { suffix })));
  const demoWasActive = isDemoWorkspaceActive();
  const wallMedia = state.wallMedia;
  state = isComplete
    ? cloneData(pendingImport.data)
    : mergeBackupData(demoWasActive ? cleanStarterWorkspaceBase() : state, pendingImport.data);
  keepCloudWallMedia(wallMedia);
  if (demoWasActive) {
    dismissDemoMetadataAfterRestore();
    stripDemoCalendarPhotos();
  }
  if (isComplete && pendingImport.preferences && applyBackupPreferences(localStorage, pendingImport.preferences, { suffix })) {
    syncBackupPreferencesToRuntime();
  }
  saveState();
  if (media?.androidImport && media?.androidUri) {
    restoreButton.textContent = tr("backup.mediaRestoring");
    const source = await androidReadSource(media.androidUri);
    try {
      const parsed = await window.LifeLedgerMediaBackup.parseBundleStream(source, source.length);
      for (const entry of parsed.entries) {
        await photoMemories.restorePhoto(entry.photo, await entry.readBlob());
      }
    } catch (error) {
      console.warn("Photo restore failed", error);
      void appAlert(tr("backup.mediaInvalid"));
    } finally {
      await source.close().catch(() => {});
    }
  } else if (media?.entries?.length) {
    restoreButton.textContent = tr("backup.mediaRestoring");
    try {
      for (const entry of media.entries) await photoMemories.restorePhoto(entry.photo, entry.blob);
    } catch (error) {
      console.warn("Photo restore failed", error);
      void appAlert(tr("backup.mediaInvalid"));
    }
  }
  selectedAnalyticsHabitIds = [];
  clearImportSelection();
  $("#undoRestore").hidden = false;
  $("#exportDialog").close();
  renderAll();
  if ($("#dayDrawer")?.classList.contains("open")) renderDrawer();
  showToast(tr("toast.restored"));
  restoreButton.disabled = false;
  restoreButton.textContent = originalLabel;
}
function undoLastRestore() {
  try {
    const safety = JSON.parse(stateStorage.getItem(RESTORE_SAFETY_KEY));
    if (!isRecord(safety)) throw new Error("invalid-restore-safety");
    // Historical snapshots stored the raw application state (habits/logs at top level); they carry no preferences.
    const legacyRawState = Array.isArray(safety.habits) && isRecord(safety.logs);
    const hasPreferences = !legacyRawState && safety.preferences !== undefined;
    if (hasPreferences && (safety.version !== RESTORE_SAFETY_VERSION || !decodeBackupPreferences(safety.preferences))) {
      throw new Error("invalid-restore-safety-preferences");
    }
    const previous = importedPayload(legacyRawState ? safety : safety.state).data;
    const suffix = window.LifeLedgerStorageSuffix || "";
    const wallMedia = state.wallMedia;
    state = previous;
    keepCloudWallMedia(wallMedia);
    if (hasPreferences && restoreBackupPreferences(localStorage, safety.preferences, { suffix })) {
      syncBackupPreferencesToRuntime();
    }
    saveState();
    // Undo is single-use: drop the safety copy so no redo toggle is created.
    stateStorage.removeItem(RESTORE_SAFETY_KEY);
    $("#undoRestore").hidden = true;
    selectedAnalyticsHabitIds = [];
    renderAll();
    if ($("#dayDrawer")?.classList.contains("open")) renderDrawer();
    showToast(tr("toast.restoreUndone"));
  } catch (error) {
    console.warn("Restore safety copy is unavailable", error);
    stateStorage.removeItem(RESTORE_SAFETY_KEY);
    $("#undoRestore").hidden = true;
  }
}

async function installApp() {
  if (!deferredInstallPrompt) {
    showToast(tr("pwa.manual"));
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  $$('[data-install-app]').forEach(button => {
    button.classList.remove("ready");
    button.setAttribute("title", tr("pwa.install"));
  });
}

function loadReminderSettings() {
  try {
    return { enabled: false, time: "21:00", lastSent: "", ...JSON.parse(localStorage.getItem(REMINDER_KEY) || "{}") };
  } catch {
    return { enabled: false, time: "21:00", lastSent: "" };
  }
}

function reminderPermission() {
  return "Notification" in window ? Notification.permission : "unsupported";
}

function updateReminderStatus() {
  const status = reminderPermission();
  const dot = $(".reminder-status-dot");
  dot?.classList.toggle("ready", reminderSettings.enabled && status === "granted");
  dot?.classList.toggle("blocked", status === "denied" || status === "unsupported");
  if (status === "unsupported") {
    setText("#reminderStatusTitle", tr("reminder.unsupported"));
    setText("#reminderStatusHelp", tr("reminder.unsupportedHelp"));
  } else if (status === "denied") {
    setText("#reminderStatusTitle", tr("reminder.denied"));
    setText("#reminderStatusHelp", tr("reminder.deniedHelp"));
  } else if (reminderSettings.enabled && status === "granted") {
    setText("#reminderStatusTitle", tr("reminder.ready"));
    setText("#reminderStatusHelp", tr("reminder.readyHelp", { time: reminderSettings.time }));
  } else {
    setText("#reminderStatusTitle", tr("reminder.off"));
    setText("#reminderStatusHelp", tr("reminder.offHelp"));
  }
  const ready = reminderSettings.enabled && status === "granted";
  $("#habitReminderCard")?.classList.toggle("ready", ready);
  $("#habitReminderCard")?.classList.toggle("blocked", status === "denied" || status === "unsupported");
  setText("#habitReminderStatus", ready ? tr("reminder.cardOn", { time: reminderSettings.time }) : tr("reminder.cardOff"));
}

function applyReminderLanguage() {
  setText("#testReminderButton", tr("reminder.test"));
  setText("#saveReminderButton", tr("reminder.save"));
  setAria(".close-reminder-dialog", tr("reminder.close"));
  setAria("#habitReminderCard", tr("reminder.title"));
  updateReminderStatus();
}

async function requestNotificationPermission() {
  if (!("Notification" in window)) return "unsupported";
  if (Notification.permission === "granted" || Notification.permission === "denied") return Notification.permission;
  return Notification.requestPermission();
}

async function sendReminderNotification(isTest = false) {
  if (reminderPermission() !== "granted") return false;
  const options = {
    body: tr(isTest ? "reminder.testBody" : "reminder.body"),
    icon: "./assets/app-icon-192.png",
    badge: "./assets/app-icon-192.png",
    tag: isTest ? "life-ledger-reminder-test" : `life-ledger-reminder-${isoDate(new Date())}`,
    renotify: false,
  };
  if ("serviceWorker" in navigator) {
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(tr("title"), options);
  } else {
    new Notification(tr("title"), options);
  }
  return true;
}

async function maybeSendDailyReminder() {
  if (!reminderSettings.enabled || reminderPermission() !== "granted") return;
  const now = new Date();
  const today = isoDate(now);
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  if (currentTime < reminderSettings.time || reminderSettings.lastSent === today) return;
  if (await sendReminderNotification()) {
    reminderSettings.lastSent = today;
    localStorage.setItem(REMINDER_KEY, JSON.stringify(reminderSettings));
  }
}

function armReminderClock() {
  clearInterval(reminderTimer);
  reminderTimer = window.setInterval(maybeSendDailyReminder, 30000);
  maybeSendDailyReminder();
}

function openReminderDialog() {
  $("#reminderEnabled").checked = reminderSettings.enabled;
  $("#reminderTime").value = reminderSettings.time;
  updateReminderStatus();
  $("#reminderDialog").showModal();
}

function focusSessionMinutes(session) {
  return Math.max(0, Number(session?.actualMinutes) || 0);
}

function focusSessionsBetween(start, end) {
  return (state.focusSessions || []).filter(session => session.date >= start && session.date <= end);
}

function focusTodayStats() {
  const today = isoDate(new Date());
  const sessions = focusSessionsBetween(today, today);
  return {
    minutes: Math.round(sessions.reduce((sum, session) => sum + focusSessionMinutes(session), 0)),
  };
}

function renderFocusOverview() {
  const settings = { ...seed.focusSettings, ...(state.focusSettings || {}) };
  const today = focusTodayStats();
  setText("#focusPresetSummary", tr("focus.presetSummary", { focus: settings.focusMinutes, break: settings.breakMinutes }));
  setText("#focusTodaySummary", tr("focus.todaySummary", { minutes: today.minutes }));
  const todayKey = isoDate(new Date());
  const byTopic = [...focusSessionsBetween(todayKey, todayKey).reduce((groups, session) => {
    const label = String(session.label || tr("focus.untitled")).trim() || tr("focus.untitled");
    groups.set(label, (groups.get(label) || 0) + focusSessionMinutes(session));
    return groups;
  }, new Map()).entries()].filter(([, minutes]) => minutes >= .5).sort((a, b) => b[1] - a[1]);
  $("#focusTodayBreakdown").hidden = !byTopic.length;
  $("#focusTodayBreakdown").innerHTML = byTopic.slice(0, 3).map(([label, minutes]) => `<span><b>${escapeHtml(label)}</b><small>${Math.round(minutes)} ${escapeHtml(tr("focus.reviewUnit"))}</small></span>`).join("");
  const recentTopics = [...new Set([...(state.focusSessions || [])].reverse().map(session => String(session.label || "").trim()).filter(label => label && label !== tr("focus.untitled")))].slice(0, 8);
  $("#focusTopicSuggestions").innerHTML = recentTopics.map(label => `<option value="${escapeHtml(label)}"></option>`).join("");
  $$('[data-quick-focus-preset]').forEach(button => {
    button.classList.toggle("active", button.dataset.quickFocusPreset === settings.preset);
    button.disabled = Boolean(focusTimer?.snapshot());
  });
}

function formatFocusTime(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil((Number(milliseconds) || 0) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function focusPresetValues(preset) {
  if (preset === "deep") return { focusMinutes: 50, breakMinutes: 10 };
  if (preset === "custom") return { focusMinutes: Math.max(1, Number($("#focusMinutes")?.value) || state.focusSettings.focusMinutes || 25), breakMinutes: Math.max(1, Number($("#focusBreakMinutes")?.value) || state.focusSettings.breakMinutes || 5) };
  return { focusMinutes: 25, breakMinutes: 5 };
}

function selectFocusPreset(preset, options = {}) {
  const value = ["classic", "deep", "custom"].includes(preset) ? preset : "classic";
  $$('[data-focus-preset]').forEach(button => button.classList.toggle("active", button.dataset.focusPreset === value));
  $("#focusCustomFields").hidden = value !== "custom";
  if (!options.skipSave) {
    const values = focusPresetValues(value);
    state.focusSettings = { ...state.focusSettings, preset: value, ...values };
    saveState();
    renderFocusOverview();
    renderFocusTimer(focusTimer?.snapshot() || null);
  }
}

function selectQuickFocusPreset(preset) {
  if (focusTimer?.snapshot()) return;
  const values = focusPresetValues(preset);
  state.focusSettings = { ...seed.focusSettings, ...(state.focusSettings || {}), preset, ...values };
  saveState();
  renderFocusOverview();
  renderFocusTimer(null);
}

async function acquireFocusWakeLock() {
  if (!state.focusSettings?.wakeLock || document.hidden || !navigator.wakeLock?.request || focusWakeLock) return;
  try {
    focusWakeLock = await navigator.wakeLock.request("screen");
    focusWakeLock.addEventListener("release", () => { focusWakeLock = null; }, { once: true });
  } catch (error) {
    console.warn("Focus wake lock was not available", error);
  }
}

async function releaseFocusWakeLock() {
  const lock = focusWakeLock;
  focusWakeLock = null;
  try { await lock?.release(); } catch { /* already released */ }
}

function playFocusChime() {
  if (!state.focusSettings?.sound) return;
  try {
    focusAudioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const now = focusAudioContext.currentTime;
    [0, .18].forEach((offset, index) => {
      const oscillator = focusAudioContext.createOscillator();
      const gain = focusAudioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = index ? 659.25 : 523.25;
      gain.gain.setValueAtTime(.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(.12, now + offset + .025);
      gain.gain.exponentialRampToValueAtTime(.0001, now + offset + .28);
      oscillator.connect(gain).connect(focusAudioContext.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + .3);
    });
  } catch (error) {
    console.warn("Focus chime could not play", error);
  }
}

async function sendFocusNotification(title, body, tag) {
  if (!state.focusSettings?.notify || reminderPermission() !== "granted") return;
  const options = { body, icon: "./assets/app-icon-192.png", badge: "./assets/app-icon-192.png", tag, renotify: false };
  try {
    const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (registration) await registration.showNotification(title, options);
    else new Notification(title, options);
  } catch (error) {
    console.warn("Focus notification could not be sent", error);
  }
}

function recordFocusSession(session) {
  if (!session || (state.focusSessions || []).some(existing => existing.id === session.id)) return;
  state.focusSessions = [...(state.focusSessions || []), session];
  saveState();
  renderFocusOverview();
  renderReview();
}

function handleFocusComplete(session) {
  recordFocusSession(session);
  releaseFocusWakeLock();
  playFocusChime();
  const label = session.label || tr("focus.untitled");
  sendFocusNotification(tr("focus.completed"), tr("focus.notificationBody", { label, minutes: Math.round(session.actualMinutes) }), `life-ledger-focus-${session.id}`);
  showToast(session.outcome === "completed" ? tr("focus.completed") : tr("focus.interrupted"));
  const clock = $("#focusClock");
  window.LifeLedgerInteraction.restartClass(clock, "focus-complete");
}

function handleFocusPhaseComplete(phase) {
  if (phase === "focus") {
    showToast(tr("focus.breakReady"));
    return;
  }
  releaseFocusWakeLock();
  playFocusChime();
  sendFocusNotification(tr("focus.breakDone"), tr("focus.breakDone"), "life-ledger-focus-break");
  showToast(tr("focus.breakDone"));
}

function renderFocusTimer(snapshot) {
  const isFocus = snapshot?.phase === "focus";
  const isBreak = snapshot?.phase === "break";
  const running = snapshot?.status === "running";
  const paused = snapshot?.status === "paused";
  const readyBreak = isBreak && snapshot?.status === "ready";
  const duration = snapshot?.durationMs || focusPresetValues(state.focusSettings?.preset || "classic").focusMinutes * 60000;
  const remaining = snapshot?.remainingMs ?? duration;
  const progress = snapshot ? Math.max(0, Math.min(1, 1 - remaining / Math.max(1, duration))) : 0;
  $("#focusClock")?.style.setProperty("--focus-progress", progress);
  setText("#focusTime", formatFocusTime(remaining));
  setText("#focusPhase", isBreak ? tr("focus.phaseBreak") : tr("focus.phaseFocus"));
  setText("#focusCurrentLabel", snapshot?.label || (readyBreak ? tr("focus.breakReady") : tr("focus.ready")));
  $("#focusSetup").hidden = Boolean(snapshot);
  $("#focusFinish").hidden = !isFocus;
  $("#focusInterrupt").hidden = !isFocus;
  $("#focusSkipBreak").hidden = !isBreak;
  setText("#focusPrimary", readyBreak ? tr("focus.startBreak") : running ? tr("focus.pause") : paused ? tr("focus.resume") : tr("focus.start"));
  $("#focusPrimary").disabled = isBreak && !readyBreak && !running && !paused;
  const inlineTimer = $("#focusInlineTimer");
  inlineTimer?.style.setProperty("--focus-inline-progress", progress);
  inlineTimer?.classList.toggle("is-active", Boolean(snapshot));
  inlineTimer?.classList.toggle("is-running", Boolean(running));
  inlineTimer?.classList.toggle("is-paused", Boolean(paused));
  inlineTimer?.classList.toggle("is-break", Boolean(isBreak));
  setText("#focusInlineTime", formatFocusTime(remaining));
  setText("#focusInlinePhase", isBreak ? tr("focus.phaseBreak") : tr("focus.phaseFocus"));
  setText("#focusInlineLabel", snapshot?.label || state.focusSettings?.defaultTopic || tr("focus.untitled"));
  setText("#focusQuickPrimary", readyBreak ? tr("focus.startBreak") : running ? tr("focus.pause") : paused ? tr("focus.resume") : tr("focus.start"));
  $("#focusQuickFinish").hidden = !isFocus;
  $("#focusQuickSkip").hidden = !isBreak;
  $("#focusQuickPrimary").disabled = isBreak && !readyBreak && !running && !paused;
  const miniStatus = $("#focusMiniStatus");
  if (miniStatus) {
    miniStatus.hidden = !snapshot;
    miniStatus.classList.toggle("running", running);
    miniStatus.setAttribute("aria-label", snapshot ? `${formatFocusTime(remaining)} · ${snapshot.label || state.focusSettings?.defaultTopic || tr("focus.untitled")}` : tr("journal.showFocus"));
  }
  setText("#focusMiniTime", formatFocusTime(remaining));
  setText("#focusMiniLabel", snapshot?.label || state.focusSettings?.defaultTopic || tr("focus.untitled"));
  renderFocusOverview();
  if (snapshot) {
    document.title = `${formatFocusTime(remaining)} · ${tr("title")}`;
  } else {
    document.title = tr("title");
  }
}

function openFocusTimerDialog() {
  const snapshot = focusTimer?.snapshot();
  if (!snapshot) {
    $("#focusCustomLabel").value = state.focusSettings?.defaultTopic || "";
    $("#focusMinutes").value = state.focusSettings?.focusMinutes || 25;
    $("#focusBreakMinutes").value = state.focusSettings?.breakMinutes || 5;
    $("#focusSound").checked = state.focusSettings?.sound !== false;
    $("#focusNotify").checked = state.focusSettings?.notify !== false;
    $("#focusWakeLock").checked = state.focusSettings?.wakeLock !== false;
    selectFocusPreset(state.focusSettings?.preset || "classic", { skipSave: true });
  }
  renderFocusTimer(snapshot);
  $("#focusDialog").showModal();
}

async function startFocusSession() {
  const preset = $('[data-focus-preset].active')?.dataset.focusPreset || "classic";
  const values = focusPresetValues(preset);
  const label = $("#focusCustomLabel").value.trim() || tr("focus.untitled");
  state.focusSettings = {
    preset,
    ...values,
    defaultTopic: label === tr("focus.untitled") ? "" : label,
    sound: $("#focusSound").checked,
    notify: $("#focusNotify").checked,
    wakeLock: $("#focusWakeLock").checked,
  };
  saveState();
  if (state.focusSettings.notify) requestNotificationPermission();
  focusTimer.start({ date: isoDate(new Date()), label, linkedGoalId: "", preset, durationMinutes: values.focusMinutes, breakMinutes: values.breakMinutes });
  setDailyToolPage("focus");
  acquireFocusWakeLock();
}

async function startQuickFocusSession() {
  const settings = { ...seed.focusSettings, ...(state.focusSettings || {}) };
  if (settings.notify) requestNotificationPermission();
  focusTimer.start({
    date: isoDate(new Date()),
    label: settings.defaultTopic || tr("focus.untitled"),
    preset: settings.preset,
    durationMinutes: settings.focusMinutes,
    breakMinutes: settings.breakMinutes,
  });
  setDailyToolPage("focus");
  acquireFocusWakeLock();
}

function handleFocusPrimary() {
  const snapshot = focusTimer?.snapshot();
  if (!snapshot) { startFocusSession(); return; }
  if (snapshot.phase === "break" && snapshot.status === "ready") {
    focusTimer.startBreak();
    acquireFocusWakeLock();
    return;
  }
  if (snapshot.status === "running") {
    focusTimer.pause();
    releaseFocusWakeLock();
  } else if (snapshot.status === "paused") {
    focusTimer.resume();
    acquireFocusWakeLock();
  }
}

function handleFocusQuickPrimary() {
  if (!focusTimer?.snapshot()) {
    startQuickFocusSession();
    return;
  }
  handleFocusPrimary();
}

function initFocusTimer() {
  if (!window.LifeLedgerFocusTimer) return;
  focusTimer = window.LifeLedgerFocusTimer.createTimer({
    storageKey: FOCUS_ACTIVE_KEY,
    onChange: renderFocusTimer,
    onFocusComplete: handleFocusComplete,
    onPhaseComplete: handleFocusPhaseComplete,
  });
  const active = focusTimer.initialize();
  if (active?.status === "running") acquireFocusWakeLock();
}

function bindEvents() {
  $$("[data-journal-mode]").forEach(button => button.addEventListener("click", () => setJournalMode(button.dataset.journalMode)));
  $('#journalMonthFilter').addEventListener('change',()=>{journalVisibleCount=24;pulseJournalFeedFilter();void renderTimeline();});
  $('#journalAllMonths').addEventListener('click',()=>{$('#journalMonthFilter').value='';journalVisibleCount=24;pulseJournalFeedFilter();void renderTimeline();});
  $('#journalLoadMore').addEventListener('click',()=>{journalFeedRevealFrom=journalVisibleCount;journalVisibleCount+=24;void renderTimeline();});

    $$("[data-analytics-window]").forEach(button => button.addEventListener("click", () => {
    const next = Number(button.dataset.analyticsWindow);
    if (![7, 30, 90].includes(next) || next === analyticsWindow) return;
    analyticsWindow = next;
    $$("[data-analytics-window]").forEach(item => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderReview();
  }));
  $$("[data-timeline-filter]").forEach(button => button.addEventListener("click", () => {
    timelineFilter = button.dataset.timelineFilter || "all";
    $$("[data-timeline-filter]").forEach(item => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    timelineListEntering = true;
    void renderTimeline();
  }));

  $$("#insightViewSwitch [data-insight-view]").forEach(button => button.addEventListener("click", () => setInsightView(button.dataset.insightView)));
  const reviewScoreDetails = $(".review-score-table");
  if (reviewScoreDetails && !reviewScoreDetails.dataset.toggleBound) {
    reviewScoreDetails.dataset.toggleBound = "1";
    reviewScoreDetails.addEventListener("toggle", () => renderReviewInspectorTable());
  }

  $("#journalComposerSave")?.addEventListener("click", () => {
    const field = $("#journalQuickNote");
    if (!field) return;
    const date = field.dataset.date || selectedTimelineDate || isoDate(new Date());
    runSubmitButton($("#journalComposerSave"), () => {
      state.logs[date] = { ...getLog(date), note: field.value };
      saveState();
      const status = $("#journalQuickSave");
      if (status) {
        delete status.dataset.pending;
        status.textContent = languageText("已保存", "Saved", "Gespeichert");
      }
      selectedTimelineDate = date;
      if ($("#timelineView")?.classList.contains("active")) {
        const monthEntries = timelineEntriesForMonth(timelineCursor);
        renderTimelineEntryList(applyTimelineFilter(monthEntries), monthEntries);
        void renderTimelineDetail();
      }
    });
  });
  $("#journalQuickNote")?.addEventListener("input", event => {
    const field = event.currentTarget;
    const date = field.dataset.date || selectedTimelineDate || isoDate(new Date());
    const status = $("#journalQuickSave");
    if (status) {
      status.dataset.pending = "1";
      status.textContent = languageText("正在保存", "Saving", "Speichert");
    }
    window.clearTimeout(journalSaveTimer);
    journalSaveTimer = window.setTimeout(() => {
      state.logs[date] = { ...getLog(date), note: field.value };
      saveState();
      if (status) {
        delete status.dataset.pending;
        status.textContent = languageText("已保存", "Saved", "Gespeichert");
      }
      selectedTimelineDate = date;
      if ($("#timelineView")?.classList.contains("active")) {
        const monthEntries = timelineEntriesForMonth(timelineCursor);
        renderTimelineEntryList(applyTimelineFilter(monthEntries), monthEntries);
        void renderTimelineDetail();
      }
    }, 280);
  });

  // Week module collapse (from 858ede8 modules.js): body hides, chevron turns, choice is remembered.
  const reviewMetricsDetails = $("#reviewDetailedMetrics");
  if (reviewMetricsDetails && !reviewMetricsDetails.dataset.metricsBound) {
    reviewMetricsDetails.dataset.metricsBound = "1";
    reviewMetricsDetails.addEventListener("toggle", () => {
      if (reviewMetricsDetails.open) {
        localStorage.setItem(REVIEW_METRICS_OPENED_KEY, "1");
        renderReview();
      }
      syncReviewDetailedMetricsHint();
    });
  }
  const weekCollapseKey = "life-ledger-week-collapsed";
  const applyWeekCollapse = (card, collapsed) => {
    card.classList.toggle("is-collapsed", collapsed);
    const toggle = card.querySelector(".module-collapse-toggle"), body = card.querySelector(".module-body");
    toggle?.setAttribute("aria-expanded", String(!collapsed));
    toggle?.setAttribute("aria-label", collapsed ? languageText("展开", "Expand", "Ausklappen") : languageText("收起", "Collapse", "Einklappen"));
    if (body) body.hidden = collapsed;
  };
  let weekCollapsed = [];
  try { weekCollapsed = JSON.parse(localStorage.getItem(weekCollapseKey) || "[]"); } catch {}
  $$("#weekView .module-card[data-module]").forEach(card => applyWeekCollapse(card, weekCollapsed.includes(card.dataset.module)));
  $("#weekView")?.addEventListener("click", event => {
    const toggle = event.target.closest(".module-collapse-toggle"), card = toggle?.closest(".module-card[data-module]");
    if (!card) return;
    event.preventDefault();
    const collapsed = !card.classList.contains("is-collapsed");
    applyWeekCollapse(card, collapsed);
    if (!collapsed) { const body = card.querySelector(".module-body"); window.LifeLedgerInteraction.restartClass(body, "module-open"); }
    weekCollapsed = collapsed ? [...new Set([...weekCollapsed, card.dataset.module])] : weekCollapsed.filter(id => id !== card.dataset.module);
    try { localStorage.setItem(weekCollapseKey, JSON.stringify(weekCollapsed)); } catch {}
  });
  $('#weekCalendarConnect').addEventListener('click',openGoogleCalendarSettings);

  $("#habitInspectorForm")?.addEventListener("submit", saveHabitFromInspector);
  $("#habitInspectorForm")?.elements.frequency?.addEventListener("change", updateHabitInspectorRules);
  $$('#habitInspectorForm input[name="trackingMode"]').forEach(input => input.addEventListener("change", updateHabitInspectorRules));
  $("#inspectorIconPickerTrigger")?.addEventListener("click", () => {
    const popover = $("#inspectorIconPickerPopover");
    const trigger = $("#inspectorIconPickerTrigger");
    if (!popover || !trigger) return;
    const opening = popover.hidden;
    popover.hidden = !opening;
    trigger.setAttribute("aria-expanded", String(opening));
  });
  $("#inspectorDeleteHabitButton")?.addEventListener("click", deleteHabitFromInspector);
  $$("#habitContextMenu [data-habit-context]").forEach(button => button.addEventListener("click", () => handleHabitContextAction(button.dataset.habitContext)));
  document.addEventListener("click", event => {
    if (!event.target.closest("#habitContextMenu")) closeHabitContextMenu();
  });
  document.addEventListener("keydown", event => {
    if (!habitContextMenu.open) return;
    const menu = $("#habitContextMenu");
    const items = [...$$("#habitContextMenu [role='menuitem']")];
    const index = items.indexOf(document.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      closeHabitContextMenu();
      return;
    }
    if (event.key === "ArrowDown" && items.length) {
      event.preventDefault();
      items[(index + 1 + items.length) % items.length]?.focus();
    }
    if (event.key === "ArrowUp" && items.length) {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    }
  });

  // Font mode (user 10/22): Apple system fonts by default; rounded and serif as calm alternatives.
  const fontSelect = $("#fontSelect");
  if (fontSelect) {
    fontSelect.value = ["rounded", "serif"].includes(localStorage.getItem("life-ledger-font")) ? localStorage.getItem("life-ledger-font") : "system";
    fontSelect.addEventListener("change", () => {
      const font = fontSelect.value;
      localStorage.setItem("life-ledger-font", font);
      if (font === "system") delete document.documentElement.dataset.font; else document.documentElement.dataset.font = font;
      showToast(languageText("字体已切换", "Font changed", "Schrift geändert"));
    });
  }
  $("#themeSelect").addEventListener("change", event => {
    themeChoice = event.target.value;
    localStorage.setItem(THEME_KEY, themeChoice);
    applyTheme();
  });
  systemTheme.addEventListener("change", () => { if (themeChoice === "system") applyTheme(); });
  $("#timelinePreviousMonth").addEventListener("click", () => { timelineCursor.setMonth(timelineCursor.getMonth() - 1); void renderTimeline(); });
  $("#timelineNextMonth").addEventListener("click", () => { timelineCursor.setMonth(timelineCursor.getMonth() + 1); void renderTimeline(); });
  initSettingsDialog();
  $("#prevMonth").addEventListener("click", () => { cursor.setMonth(cursor.getMonth() - 1); renderAll(); void loadGoogleCalendarMonth(cursor); });
  $("#nextMonth").addEventListener("click", () => { cursor.setMonth(cursor.getMonth() + 1); renderAll(); void loadGoogleCalendarMonth(cursor); });
  $$('[data-calendar-view]').forEach(button => button.addEventListener("click", () => setCalendarViewMode(button.dataset.calendarView)));
  $$('[data-daily-tool]').forEach(button => button.addEventListener("click", () => setDailyToolPage(button.dataset.dailyTool)));
  $$('[data-daily-tool-page]').forEach(button => button.addEventListener("click", () => setDailyToolPage(button.dataset.dailyToolPage)));
  $("#focusMiniStatus").addEventListener("click", () => setDailyToolPage("focus"));
  $("#dailyToolViewport").addEventListener("scroll", () => {
    cancelAnimationFrame(dailyToolScrollFrame);
    dailyToolScrollFrame = requestAnimationFrame(syncDailyToolPageFromScroll);
  }, { passive: true });
  $("#dailyToolViewport").addEventListener("keydown", event => {
    if (event.target !== event.currentTarget || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    setDailyToolPage(event.key === "ArrowRight" ? "focus" : "journal");
  });
  $("#openFocusTimer").addEventListener("click", () => openFocusTimerDialog());
  $$('[data-quick-focus-preset]').forEach(button => button.addEventListener("click", () => selectQuickFocusPreset(button.dataset.quickFocusPreset)));
  $("#focusQuickPrimary").addEventListener("click", handleFocusQuickPrimary);
  $("#focusQuickFinish").addEventListener("click", () => focusTimer?.endFocus("finishedEarly"));
  $("#focusQuickSkip").addEventListener("click", () => {
    focusTimer?.skipBreak();
    releaseFocusWakeLock();
  });
  $$(".close-focus-dialog").forEach(button => button.addEventListener("click", () => $("#focusDialog").close()));
  $("#focusDialog").addEventListener("cancel", event => {
    event.preventDefault();
    $("#focusDialog").close();
  });
  $$('[data-focus-preset]').forEach(button => button.addEventListener("click", () => selectFocusPreset(button.dataset.focusPreset)));
  $("#focusPrimary").addEventListener("click", handleFocusPrimary);
  $("#focusFinish").addEventListener("click", () => {
    focusTimer?.endFocus("finishedEarly");
    $("#focusDialog").close();
  });
  $("#focusInterrupt").addEventListener("click", async () => {
    if (!(await appConfirm(tr("focus.confirmEnd")))) return;
    focusTimer?.endFocus("interrupted");
    $("#focusDialog").close();
  });
  $("#focusSkipBreak").addEventListener("click", () => {
    focusTimer?.skipBreak();
    releaseFocusWakeLock();
    $("#focusDialog").close();
  });
  $$("#quickMood button").forEach(b => b.addEventListener("click", () => setMood(selectedPlanningDate, b.dataset.mood, true, b)));
  $("#moodCardHit")?.addEventListener("click", () => {
    if ($("#todayView")?.classList.contains("tc-editing")) return;
    openDrawer(selectedPlanningDate);
  });
  $("#quickMood")?.addEventListener("click", event => {
    if (event.target.closest("button")) return;
    if ($("#todayView")?.classList.contains("tc-editing")) return;
    $("#moodCardHit")?.click();
  });
  $("#foundationsCardHit")?.addEventListener("click", () => {
    if ($("#todayView")?.classList.contains("tc-editing")) return;
    switchToView("habits");
  });
  $$("#drawerMood button").forEach(b => b.addEventListener("click", () => setMood(selectedDate, b.dataset.mood, true, b)));
  $("#quickMoodReason").addEventListener("click", () => {
    const date = selectedPlanningDate;
    const log = getLog(date);
    if (log.mood) openMoodReasonDialog(date, log.mood);
  });
  $("#drawerMoodReason").addEventListener("click", () => {
    const log = getLog(selectedDate);
    if (log.mood) openMoodReasonDialog(selectedDate, log.mood);
  });
  $("#drawerMemoryEdit").addEventListener("click", () => {
    const mood = getLog(selectedDate).mood;
    if (mood) openMoodReasonDialog(selectedDate, mood);
  });
  $$(".close-mood-reason").forEach(button => button.addEventListener("click", closeMoodReasonDialog));
  $("#moodReasonForm").addEventListener("submit", saveMoodReason);
  $("#moodReasonDialog").addEventListener("cancel", event => {
    event.preventDefault();
    closeMoodReasonDialog();
  });
  $("#previousPlanDay").addEventListener("click", () => shiftPlanningDay(-1));
  $("#nextPlanDay").addEventListener("click", () => shiftPlanningDay(1));
  $("#toggleRoutineEvents").addEventListener("click", () => {
    dayPlanRoutinesExpanded = !dayPlanRoutinesExpanded;
    renderDaySchedule();
  });
  $("#openDayPlan").addEventListener("click", openDayPlanDialog);
  $$(".close-day-plan").forEach(button => button.addEventListener("click", () => $("#dayPlanDialog").close()));
  $("#dayPlanDialog").addEventListener("cancel", event => { event.preventDefault(); $("#dayPlanDialog").close(); });
  $("#calendarConnectionButton").addEventListener("click", openGoogleCalendarSettings);
  $("#calendarConnectButton").addEventListener("click", connectGoogleCalendar);
  $("#calendarAddAccountButton").addEventListener("click", connectGoogleCalendar);
  $("#calendarRefreshButton").addEventListener("click", refreshGoogleCalendar);
  $("#calendarPreferencesSave").addEventListener("click", saveGoogleCalendarPreferences);
  $$(".close-calendar-settings").forEach(button => button.addEventListener("click", () => $("#calendarSettingsDialog").close()));
  $("#calendarSettingsDialog").addEventListener("cancel", event => { event.preventDefault(); $("#calendarSettingsDialog").close(); });
  $("#homeDayNote").addEventListener("input", event => {
    if (isFutureDate(selectedPlanningDate)) return;
    state.logs[selectedPlanningDate] = { ...getLog(selectedPlanningDate), note: event.target.value };
    saveState();
    clearTimeout(pulseHomeJournalSaved.debounce);
    pulseHomeJournalSaved.debounce = setTimeout(pulseHomeJournalSaved, 380);
  });
  $("#closeDrawer").addEventListener("click", closeDrawer); $("#drawerBackdrop").addEventListener("click", closeDrawer);
  $("#dayNote").addEventListener("input", event => {
    if (isFutureDate(selectedDate)) return;
    state.logs[selectedDate] = { ...getLog(selectedDate), note: event.target.value }; saveState();
    $("#saveState").textContent = tr("drawer.saved"); clearTimeout(bindEvents.saveTimer);
    bindEvents.saveTimer = setTimeout(() => $("#saveState").textContent = tr("drawer.saveIdle"), 1300);
  });
  $("#completeDay").addEventListener("click", () => { closeDrawer(); renderAll(); showToast(tr("drawer.completeToast")); });
  $("#addHabitButton").addEventListener("click", () => openHabitDialog());
  $$(".close-habit-dialog").forEach(button => button.addEventListener("click", closeHabitDialog));
  $("#deleteHabitButton").addEventListener("click", deleteHabit);
  $("#habitDialog").addEventListener("cancel", event => {
    event.preventDefault();
    closeHabitDialog();
  });
  $("#habitForm").elements.frequency.addEventListener("change", updateHabitFormRules);
  $$('#habitForm input[name="trackingMode"]').forEach(input => input.addEventListener("change", updateHabitFormRules));
  $("#habitForm").addEventListener("input", updateHabitFormPreview);
  $("#iconPickerTrigger").addEventListener("click", () => {
    toggleHabitPicker("icon");
  });
  $("#colorPickerTrigger").addEventListener("click", () => {
    toggleHabitPicker("color");
  });
  $("#habitForm").addEventListener("submit", saveHabitFromForm);
  $$("[data-analytics-chart]").forEach(button => button.addEventListener("click", () => {
    analyticsChartType = button.dataset.analyticsChart;
    $$("[data-analytics-chart]").forEach(item => item.classList.toggle("active", item === button));
    renderReview();
  }));
  $("#focusReviewWeekSelect").addEventListener("change", event => {
    selectedReviewWeek = event.target.value;
    focusReviewScope = "week";
    renderReview();
  });
  $("#focusReviewMonthSelect").addEventListener("change", event => {
    selectedFocusReviewMonth = event.target.value;
    focusReviewScope = "month";
    renderReview();
  });
  $$('[data-focus-review-scope]').forEach(button => button.addEventListener("click", () => {
    focusReviewScope = button.dataset.focusReviewScope === "month" ? "month" : "week";
    renderReview();
  }));
  $("#addPeriodTarget").addEventListener("click", () => openHabitDialog());
  // "Longer term" opens the long-range page; "This week" is the pane already shown.
  $('[data-goal-horizon="long"]').addEventListener("click", openLongTermWorkspace);
  $$('[data-backup-tab]').forEach(button => button.addEventListener("click", () => setBackupTab(button.dataset.backupTab)));
  $("#cloudAccountButton").addEventListener("click", openCloudBaseAuth);
  $$(".close-cloudbase-auth").forEach(button => button.addEventListener("click", () => $("#cloudbaseAuthDialog").close()));
  $("#cloudbaseSendCode").addEventListener("click", async () => {
    const email = $("#cloudbaseEmail").value.trim();
    if (!email || !$("#cloudbaseEmail").checkValidity()) {
      $("#cloudbaseEmail").reportValidity();
      return;
    }
    const button = $("#cloudbaseSendCode");
    button.disabled = true;
    button.textContent = tr("cloudbase.sending");
    setCloudBaseAuthStatus();
    try {
      await cloudBaseAdapter.sendEmailCode(email);
      setCloudBaseAuthStatus(tr("cloudbase.sent"));
      $("#cloudbaseCode").focus();
    } catch (error) {
      console.warn("CloudBase verification request failed", error);
      setCloudBaseAuthStatus(error?.message || tr("cloudbase.error"), true);
    } finally {
      button.disabled = false;
      button.textContent = tr("cloudbase.send");
    }
  });
  $("#cloudbaseAuthForm").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("#cloudbaseAuthConfirm");
    button.disabled = true;
    button.textContent = tr("cloudbase.signingIn");
    setCloudBaseAuthStatus();
    try {
      await cloudBaseAdapter.signInWithEmailCode($("#cloudbaseEmail").value, $("#cloudbaseCode").value);
      coreCloud.setAuthExpired(false);
      await refreshCloudBaseAccount();
      setCloudBaseAuthStatus(tr("cloudbase.connected"));
      const pullResult = await pullCloudState();
      if (pullResult?.outcome === "auth") markAuthExpired();
      setTimeout(() => $("#cloudbaseAuthDialog").close(), 450);
    } catch (error) {
      console.warn("CloudBase sign-in failed", error);
      setCloudBaseAuthStatus(error?.message || tr("cloudbase.error"), true);
    } finally {
      button.disabled = false;
      button.textContent = tr("cloudbase.confirm");
    }
  });
  $("#cloudbaseSignOut").addEventListener("click", async () => {
    await cloudBaseAdapter.signOut();
    cloudBaseLoginState = null;
    markAuthExpired();
    $("#cloudbaseSignOut").hidden = true;
    setCloudBaseAuthStatus(tr("cloudbase.signedOut"));
  });
  $("#habitReminderCard").addEventListener("click", openReminderDialog);
  $$(".close-reminder-dialog").forEach(button => button.addEventListener("click", () => $("#reminderDialog").close()));
  $("#testReminderButton").addEventListener("click", async () => {
    const permission = await requestNotificationPermission();
    updateReminderStatus();
    if (permission === "granted") await sendReminderNotification(true);
  });
  $("#saveReminderButton").addEventListener("click", async () => {
    const enabled = $("#reminderEnabled").checked;
    const time = $("#reminderTime").value || "21:00";
    const permission = enabled ? await requestNotificationPermission() : reminderPermission();
    reminderSettings = { ...reminderSettings, enabled: enabled && permission === "granted", time };
    localStorage.setItem(REMINDER_KEY, JSON.stringify(reminderSettings));
    updateReminderStatus();
    armReminderClock();
    showToast(tr("reminder.saved"));
    if (!enabled || permission === "granted") $("#reminderDialog").close();
  });
  $$('[data-install-app]').forEach(button => button.addEventListener("click", installApp));
  $$('#exportForm input[name="exportScope"]').forEach(input => input.addEventListener("change", updateExportFields));
  $("#exportForm").addEventListener("submit", downloadExport);
  $("#chooseImportFile").addEventListener("click", async () => {
    if (androidNativeBackup) {
      await previewAndroidImport();
      return;
    }
    if (!desktopNativeBackup) {
      $("#importFile").click();
      return;
    }
    try {
      const payload = await desktopBridge.openBackupFile();
      const { file } = decodeNativeOpenBackupPayload(payload);
      await previewImportFile(file);
    } catch (error) {
      if (String(error?.message || error || "").includes("backup-cancelled")) return;
      console.warn("Native backup import failed", error);
      clearImportSelection();
      $("#importError").textContent = String(error?.message || "").includes("file-too-large")
        ? tr("backup.tooLarge")
        : tr("backup.invalid");
      $("#importError").hidden = false;
    }
  });
  $("#clearImportFile").addEventListener("click", () => {
    clearImportSelection();
    if (!desktopNativeBackup && !androidNativeBackup) $("#importFile").click();
  });
  $("#importFile").addEventListener("change", event => previewImportFile(event.target.files?.[0]));
  $("#restoreImport").addEventListener("click", restorePendingImport);
  $("#undoRestore").addEventListener("click", undoLastRestore);
  $("#downloadConflictRecovery")?.addEventListener("click", downloadStoredConflictRecovery);
  $("#dismissConflictRecovery")?.addEventListener("click", () => { void dismissStoredConflictRecovery(); });
  $$(".close-export-dialog").forEach(button => button.addEventListener("click", () => {
    clearImportSelection();
    $("#exportDialog").close();
  }));
  // A sign-in problem is checked again on every return and reconnect, so sync resumes by itself once it
  // clears instead of waiting for an app restart (CloudBase keeps its own sign-in dialog).
  const syncRecheckAllowed = () => cloudMode && !(coreCloud.authExpired && cloudProvider === "cloudbase");
  window.addEventListener("online", () => {
    if (!syncRecheckAllowed()) return;
    if (coreCloud.authExpired) void pullCloudState();
    else void runCloudReconnectSync();
  });
  // Cloud edition: coming back to the window (tab switch or app switch on the Mac) picks up other devices' changes.
  let lastReturnPull = 0;
  const pullOnReturn = () => {
    if (!syncRecheckAllowed() || Date.now() - lastReturnPull < 10000) return;
    lastReturnPull = Date.now(); void pullCloudState();
  };
  window.addEventListener("focus", pullOnReturn);
  document.addEventListener("visibilitychange", () => {
    focusTimer?.reconcile();
    if (!document.hidden) {
      pullOnReturn();
      maybeSendDailyReminder();
      if (focusTimer?.snapshot()?.status === "running") acquireFocusWakeLock();
    }
  });
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    $$('[data-install-app]').forEach(button => {
      button.classList.add("ready");
      button.setAttribute("title", tr("pwa.ready"));
    });
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    $$('[data-install-app]').forEach(button => button.classList.remove("ready"));
    showToast(tr("pwa.installed"));
  });
  window.addEventListener("resize", () => {
    autoGrowTextarea($("#weeklyOutputText"));
    setDailyToolPage(dailyToolPage, { smooth: false });
    syncReviewScoreDetailsOpen();
    if ($("#reviewView")?.classList.contains("active")) renderReviewInspectorTable();
  }, { passive: true });
  document.addEventListener("pointerdown", event => {
    if (!$("#habitDialog").open || event.target.closest(".icon-picker-field, .color-picker-field")) return;
    closeHabitPickers();
  });
  document.addEventListener("focusin", event => {
    if (!$("#habitDialog").open || event.target.closest(".icon-picker-field, .color-picker-field")) return;
    closeHabitPickers();
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const pickerOpen = [$("#iconPickerPopover"), $("#colorPickerPopover")].some(panel => panel && !panel.hidden);
    if (pickerOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeHabitPickers("", true);
      return;
    }
    closeDrawer();
  }, true);
  bindGlobalKeyboardShortcuts();
}

// Top bar actions (ui/shell/Topbar.jsx calls these by name).
function changeLanguage(lang) {
  currentLang = lang;
  localStorage.setItem(LANGUAGE_KEY, currentLang);
  localStorage.setItem(LANGUAGE_PREFERENCE_KEY, "true");
  const url = new URL(location.href);
  url.searchParams.set("lang", currentLang);
  history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  window.LifeLedgerInteraction.restartClass(document.body, "language-changing", 260);
  voiceReflection?.setLanguage(currentLang);
  renderAll();
  if ($("#dayDrawer").classList.contains("open")) renderDrawer();
}
function goToToday() {
  cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  selectedPlanningDate = isoDate(cursor);
  setDailyToolPage("journal", { smooth: false });
  renderAll();
  void loadGoogleCalendarMonth(cursor);
}
function saveModeClicked() {
  if (!coreCloud.authExpired) return;
  if (cloudProvider === "cloudbase") openCloudBaseAuth();
  else reloadAfterSave();
}

let weekCalendarReadError = false;
let selectedTimelineDate = isoDate(new Date());
let timelineFilter = "all";
let journalMode = "timeline";
let journalVisibleCount = 24;
let journalFeedRevealFrom = 0;
let journalFeedFilterEntering = false;
let timelineListEntering = false;

function pulseJournalFeedFilter() {
  journalFeedRevealFrom = 0;
  journalFeedFilterEntering = true;
  $("#journalFeedPane")?.classList.add("is-filter-entering");
}

function finishJournalFeedFilterMotion() {
  if (!journalFeedFilterEntering) return;
  const feedPane = $("#journalFeedPane");
  requestAnimationFrame(() => {
    feedPane?.classList.remove("is-filter-entering");
    journalFeedFilterEntering = false;
  });
}
let insightView = "trend";
let analyticsWindow = 30;
let selectedHabitSettingsId = "";
let habitContextMenu = { open: false, habitId: "", anchor: null, date: "" };
let journalSaveTimer = 0;
let selectedArchiveWeek = '';

function renderWeekCalendar() {
  const host = $('#weekCalendar');
  if (!host) return;
  const {monday} = weekDatesFromKey(selectedWorkspaceWeek);
  const range = calendarMonthRange(monday), loading = googleCalendarLoadingMonths.has(range.key);
  const available = cloudProvider === 'cloudflare' && googleCalendar.configured;
  let count = 0;
  host.innerHTML = Array.from({length:7},(_,index)=>{
    const day = new Date(monday);day.setDate(monday.getDate()+index);const key = isoDate(day);
    const demo = !googleCalendar.connected && demoWorkspaceApi()?.isDemoActive(state);
    const events = googleCalendar.connected || demo ? calendarEventsForDate(key) : [];
    count += events.length;
    return `<section class="week-calendar-day ${key === isoDate(new Date()) ? 'is-today' : ''}" role="listitem"><header><span>${escapeHtml(formatLocalizedDate(day,{weekday:'short'}))}</span><strong>${escapeHtml(formatLocalizedDate(day,{month:'short',day:'numeric'}))}</strong></header><div>${events.length ? events.map(event=>`<article class="week-calendar-event"><time>${escapeHtml(event.allDay ? languageText('全天','All day','Ganztägig') : [event.start,event.end].filter(Boolean).join('–'))}</time><strong>${escapeHtml(event.title || languageText('未命名日程','Untitled event','Unbenannter Termin'))}</strong>${event.calendarName ? `<small>${escapeHtml(event.calendarName)}</small>` : ''}</article>`).join('') : `<p class="week-calendar-empty ll-empty-enter">${escapeHtml(googleCalendar.connected ? loading ? languageText('读取中…','Loading…','Wird geladen…') : languageText('留一点空白','Room to breathe','Raum für dich') : '—')}</p>`}</div></section>`;
  }).join('');
  const status = $('#weekCalendarStatus'), connect = $('#weekCalendarConnect');
  const demoCalendar = !googleCalendar.connected && demoWorkspaceApi()?.isDemoActive(state);
  status.textContent = demoCalendar ? languageText('示例日程','Sample schedule','Beispieltermine') : !googleCalendar.connected ? available ? languageText('连接后，这一周的日程会显示在这里。','Connect to see this week’s schedule here.','Verbinde deinen Kalender für die Termine dieser Woche.') : languageText('在线连接版可读取 Google 日历；纯本地模式尚未连接。','Google Calendar is available in the connected edition; local mode is not connected.','Google Kalender ist in der verbundenen Ausgabe verfügbar; lokal nicht verbunden.') : loading ? languageText('正在读取本周日程…','Reading this week’s events…','Wochentermine werden geladen…') : weekCalendarReadError || googleCalendar.stale ? languageText('暂时无法更新，保留已缓存日程。','Cannot refresh. Showing any cached events.','Aktualisierung nicht möglich. Vorhandene Termine bleiben sichtbar.') : languageText(`${count} 项日程 · 只读`,`${count} events · Read only`,`${count} Termine · Nur lesen`);
  connect.hidden = !available;
  connect.textContent = googleCalendar.connected ? languageText('选择日历','Calendars','Kalender wählen') : tr('calendarSync.trigger');
  host.dataset.connected = String(googleCalendar.connected);
}

function formatLocalizedDate(date, options = {}) {
  return new Intl.DateTimeFormat(dateLocale(), options).format(date);
}

function dateLocale() {
  return currentLang === "zh" ? "zh-CN" : currentLang === "de" ? "de-DE" : "en-GB";
}

/** Shared caption for Today / Week / Review temporal spend compare rows. */
function temporalSpendCompareHint(cmp, keys) {
  const L = globalThis.LifeLedgerLedger;
  if (!cmp || !keys) return "";
  if (cmp.direction === "same") return tr(keys.same);
  if (cmp.direction === "down") {
    if (cmp.deltaPercent != null) return tr(keys.less, { pct: cmp.deltaPercent });
    return "";
  }
  if (cmp.direction === "up") {
    if (L?.preferSpendCompareAmountCaption?.(cmp) && state.ledger && keys.moreAmount) {
      const ledger = L.normalize(state.ledger, { lang: currentLang });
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

function habitStreak(habitId, date) {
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

function renderWeekPromotedReview() {
  const key = selectedWorkspaceWeek;
  const output = state.weeklyOutputs[key] || "";
  const art = $("#weekReviewHairline");
  const artSrc = output.trim() ? "./assets/hairline/week-review-done.svg" : "./assets/hairline/week-review-empty.svg";
  if (art && art.dataset.hairlineSrc !== artSrc) {
    art.dataset.hairlineSrc = artSrc;
    art.dataset.hairlineReady = "true";
    window.LifeLedgerInteraction?.mountHairline(art, artSrc);
  }
}

function hairlineEmptyMarkup(asset, title, help, attrs = "") {
  return `<div class="hairline-empty ll-empty-enter"><div class="hairline-mount is-empty" data-hairline-src="${escapeHtml(asset)}" ${attrs} aria-hidden="true"></div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(help)}</p></div>`;
}

function hydrateHairlineMounts(scope = document) {
  scope.querySelectorAll(".hairline-mount[data-hairline-src]:not([data-hairline-ready])").forEach(host => {
    host.dataset.hairlineReady = "true";
    window.LifeLedgerInteraction?.mountHairline(host, host.dataset.hairlineSrc);
  });
}

function weekDaysWithCompletion(key) {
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
function syncJournalMonthOptions() {
  const select = $('#journalMonthFilter');
  if (!select || select.tagName !== 'SELECT') return;
  const months = [...new Set(Object.keys(state.logs).filter(key => /^\d{4}-\d{2}-\d{2}$/.test(key) && !isFutureDate(key)).map(key => key.slice(0, 7)))].sort().reverse();
  const current = select.value;
  select.innerHTML = `<option value="">${escapeHtml(languageText('全部月份', 'All months', 'Alle Monate'))}</option>` + months.map(m => `<option value="${m}">${escapeHtml(formatLocalizedDate(new Date(`${m}-01T12:00:00`), { year: 'numeric', month: 'long' }))}</option>`).join('');
  select.value = months.includes(current) ? current : '';
}

function dominantMoodBetween(fromIso, toIso) {
  const counts = { 很好: 0, 平静: 0, 低落: 0 };
  Object.entries(state.logs || {}).forEach(([date, log]) => {
    if (date < fromIso || date > toIso || !log?.mood) return;
    if (counts[log.mood] != null) counts[log.mood] += 1;
  });
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best?.[1] ? best[0] : "";
}

function feedMoodClass(mood) {
  if (mood === "很好") return "mood-good";
  if (mood === "平静") return "mood-calm";
  if (mood === "低落") return "mood-low";
  return "";
}

function goTodayJournal() {
  switchToView("today");
  setDailyToolPage("journal", { smooth: false });
  requestAnimationFrame(() => ($("#homeDayNote") || $("#dayNote"))?.focus({ preventScroll: true }));
}

function wireJournalFeedEmptyActions() {
  ["timelineEmptyWriteToday", "timelineCalendarEmptyWriteToday"].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn || btn.dataset.emptyCtaWired === "1") return;
    btn.dataset.emptyCtaWired = "1";
    btn.addEventListener("click", goTodayJournal);
  });
}

function wirePolishedEmptyCtas() {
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
  bind("#reviewScoreEmptyAddHabit", () => {
    switchToView("habits");
    requestAnimationFrame(() => openHabitDialog());
  });
  bind("#reviewMetricEmptyAddHabit", () => {
    switchToView("habits");
    requestAnimationFrame(() => openHabitDialog());
  });
  bind("#reviewInspectorEmptyToday", () => switchToView("today"));
}

function syncWeekReviewEmptyHint(output) {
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

function openWeekFromTimeline(key) {
  selectedWorkspaceWeek = key;
  selectedPlanningDate = isoDate(weekDatesFromKey(key).monday);
  switchToView('week');
  $('#weeklyOutputText')?.focus({preventScroll:true});
}

function timelineEntriesForMonth(monthDate) {
  const { from, to } = timelineRange(monthDate);
  const dates = new Set(Object.keys(state.logs || {}).filter(date => date >= from && date <= to));
  return [...dates]
    .map(date => ({ date, log: getLog(date) }))
    .filter(entry => entry.log.mood || entry.log.moodReason || entry.log.note || entry.log.completed.length)
    .sort((a, b) => b.date.localeCompare(a.date));
}

function timelineMonthEntryBasis(monthDate, photosInMonth = []) {
  const basis = timelineEntriesForMonth(monthDate);
  const seen = new Set(basis.map(entry => entry.date));
  photosInMonth.forEach(photo => {
    if (!photo?.date || seen.has(photo.date)) return;
    seen.add(photo.date);
    basis.push({ date: photo.date, log: getLog(photo.date) });
  });
  return basis;
}

function applyTimelineFilter(entries) {
  if (timelineFilter === "photos") return entries.filter(entry => (calendarPhotosByDate.get(entry.date) || []).length);
  if (timelineFilter === "notes") return entries.filter(entry => String(entry.log.note || "").trim());
  return entries;
}

function renderTimelineEntryList(visibleEntries = [], monthEntries = visibleEntries) {
  const container = $("#timelineEntryList");
  if (!container) return;
  const listEntering = timelineListEntering;
  if (listEntering) timelineListEntering = false;
  if (!monthEntries.length) {
    const cta = languageText("去写今日复盘", "Write today's reflection", "Heutige Reflexion schreiben");
    container.innerHTML = `<div class="timeline-list-empty ll-polished">${hairlineEmptyMarkup("./assets/hairline/empty-journal.svg", tr("timeline.emptyTitle"), tr("timeline.emptyHelp"))}<button type="button" class="primary-button" id="timelineEmptyWriteToday">${escapeHtml(cta)}</button></div>`;
    hydrateHairlineMounts(container);
    container.querySelector(".hairline-empty")?.classList.add("ll-empty");
    wireJournalFeedEmptyActions();
    return;
  }
  if (!visibleEntries.length) {
    const title = languageText("没有符合筛选的条目", "Nothing matches this filter", "Keine Einträge für diesen Filter");
    const help = languageText("试试「全部」或换一个月。", "Try All or another month.", "„Alle“ wählen oder einen anderen Monat.");
    container.innerHTML = `<div class="timeline-filter-quiet ll-polished" role="status">${hairlineEmptyMarkup("./assets/hairline/search-empty.svg", title, help)}</div>`;
    hydrateHairlineMounts(container);
    container.querySelector(".hairline-empty")?.classList.add("ll-empty");
    return;
  }
  container.innerHTML = visibleEntries.map(entry => {
    const label = timelineDateLabel(entry.date);
    const noteLines = String(entry.log.note || "").trim().split("\n").filter(Boolean);
    const excerpt = noteLines.slice(0, 2).join(" ");
    const mood = entry.log.mood ? `<span class="timeline-entry-mood" aria-label="${escapeHtml(moodLabel(entry.log.mood))}">${moodCalendarIcon(entry.log.mood)}</span>` : "";
    const photos = calendarPhotosByDate.get(entry.date) || [];
    const collage = photoCollageMarkup(photos);
    const photoIcon = photos.length && !collage ? `<span class="timeline-entry-photos" aria-label="${escapeHtml(tr("drawer.photoCount", { count: photos.length }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="m5 18 5-4 3 2 3-3 3 5"/></svg></span>` : "";
    const trailing = mood || photoIcon || collage ? `<span class="timeline-entry-trailing">${mood}${photoIcon}${collage}</span>` : "";
    return `<button type="button" class="timeline-entry-row ${entry.date === selectedTimelineDate ? "selected" : ""}" data-date="${entry.date}" role="listitem">
      <span class="timeline-entry-date"><strong>${escapeHtml(label.weekday)}</strong><span>${escapeHtml(label.day)}</span></span>
      <span class="timeline-entry-note">${escapeHtml(excerpt)}</span>
      ${trailing}
    </button>`;
  }).join("");
  container.querySelectorAll(".timeline-entry-row").forEach(button => button.addEventListener("click", () => {
    selectedTimelineDate = button.dataset.date;
    const monthEntries = timelineEntriesForMonth(timelineCursor);
    renderTimelineEntryList(applyTimelineFilter(monthEntries), monthEntries);
    renderTimelineDetail();
    $$("#timelineView .calendar-day").forEach(day => day.classList.toggle("selected", day.dataset.date === selectedTimelineDate));
  }));
  if (listEntering) {
    container.classList.add("timeline-entry-list--entering");
    requestAnimationFrame(() => container.classList.remove("timeline-entry-list--entering"));
  }
  window.LifeLedgerInteraction?.glideTo(container, container.querySelector(".timeline-entry-row.selected"));
}

function photoCollageMarkup(photos) {
  const items = (photos || []).filter(photo => photo?.url);
  if (!items.length) return "";
  const cell = (photo, extra = "") => `<span class="journal-collage-cell ${extra}"><img style="${photoFrameStyle(photo)}" src="${escapeHtml(photo.url)}" alt="" /></span>`;
  if (items.length === 1) return `<span class="journal-collage is-single">${cell(items[0])}</span>`;
  if (items.length === 2) return `<span class="journal-collage is-two">${items.map(photo => cell(photo)).join("")}</span>`;
  if (items.length === 3) return `<span class="journal-collage is-mosaic">${cell(items[0], "is-span")}${cell(items[1])}${cell(items[2])}</span>`;
  if (items.length === 4) return `<span class="journal-collage is-grid">${items.map(photo => cell(photo)).join("")}</span>`;
  const visible = items.slice(0, 6);
  const overflow = items.length - visible.length;
  return `<span class="journal-collage is-six">${visible.map((photo, index) => `${cell(photo)}${index === visible.length - 1 && overflow > 0 ? `<b class="journal-collage-more">+${overflow}</b>` : ""}`).join("")}</span>`;
}

async function renderTimelineDetail() {
  const container = $("#timelineDetail");
  if (!container) return;
  const date = selectedTimelineDate;
  if (date && container.dataset.shownDate && container.dataset.shownDate !== date) {
    window.LifeLedgerInteraction?.retarget(container);
  }
  if (date) container.dataset.shownDate = date;
  if (!date) {
    container.innerHTML = `<p class="timeline-detail-empty">${escapeHtml(tr("timeline.selectDay"))}</p>`;
    return;
  }
  const log = getLog(date);
  const label = timelineDateLabel(date);
  const events = calendarEventsForDate(date).filter(event => !event.routine);
  const scored = dailyHabits(date);
  const doneCount = scored.filter(habit => log.completed.includes(habit.id)).length;
  const mood = log.mood
    ? `<span class="timeline-detail-mood-glyph">${moodCalendarIcon(log.mood)}</span><span>${escapeHtml(moodLabel(log.mood))}</span>`
    : escapeHtml(tr("today.noReflection"));
  const photos = calendarPhotosByDate.get(date) || [];
  container.innerHTML = `
    <div class="day-page day-page-composed">
      <header class="day-page-header timeline-detail-header">
        <div class="day-page-title-row">
          <h2 class="timeline-detail-date">${escapeHtml(label.detail)}</h2>
          <span class="day-page-status">${doneCount}/${scored.length} ${escapeHtml(tr("today.open"))}</span>
        </div>
        <div class="mood-options tl-edit-mood" role="group" aria-label="${escapeHtml(tr("drawer.moodTitle"))}">${["很好", "平静", "低落"].map(m => `<button type="button" class="${log.mood === m ? "selected" : ""}" data-tl-mood="${m}" aria-pressed="${log.mood === m}" ${isFutureDate(date) ? "disabled" : ""}><span class="mood-option-icon ${moodCalendarClass(m)}"><svg viewBox="0 0 24 24" aria-hidden="true">${moodCalendarIcons[m]}</svg></span>${escapeHtml(moodLabel(m))}</button>`).join("")}</div>
        <button type="button" class="secondary-button tl-open-day" data-edit-day="${date}">${escapeHtml(languageText("完整编辑这一天", "Edit this day", "Diesen Tag bearbeiten"))}</button>
      </header>
      <section class="day-page-note">
        <h3 class="day-page-label">${escapeHtml(tr("today.reflectionLabel"))}</h3>
        <textarea class="timeline-detail-note tl-note" data-tl-note="${date}" rows="4" ${isFutureDate(date) ? "disabled" : ""} placeholder="${escapeHtml(languageText("这一天发生了什么？点这里直接写。", "What happened this day? Write here.", "Was ist an diesem Tag passiert? Hier schreiben."))}" aria-label="${escapeHtml(tr("today.reflectionLabel"))}">${escapeHtml(log.note || "")}</textarea><small class="tl-note-status" role="status"></small>
      </section>
      <section class="photo-library photo-library-story day-page-photos ${photos.length ? "" : "is-empty"}" id="timelineDetailPhotos" data-photo-editor>
        <div class="mood-photo-heading day-page-meta">
          <strong data-photo-title>${escapeHtml(tr("drawer.photos"))}</strong><span class="photo-count-inline" data-photo-count>${photos.length} of 3</span>
          <small data-photo-help></small>
        </div>
        <div class="photo-drop" data-photo-drop>
          <div class="journal-photo-grid-composed">
            <button class="mood-photo-add" data-photo-add type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="m5 18 5-4 3 2 3-3 3 5"/></svg><span>${escapeHtml(languageText("添加照片", "Add photo", "Foto hinzufügen"))}</span></button>
            <div class="mood-photo-list" data-photo-list></div>
          </div>
          <p class="photo-drop-empty" data-photo-empty hidden></p>
        </div>
        <input data-photo-input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" hidden />
        <input data-photo-replace type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" hidden />
        <p class="mood-photo-status" data-photo-status role="status" hidden></p>
      </section>
      <section class="timeline-detail-habits day-page-habits">
        <h3 class="day-page-meta"><span>${escapeHtml(tr("timeline.habitsHeading"))}</span><b>${doneCount}/${scored.length}</b></h3>
        <ul class="timeline-habit-list" data-layout="compact-grid">${scored.map(habit => `<li class="timeline-habit-row ${log.completed.includes(habit.id) ? "done" : ""}" style="${habitStyle(habit)}"><button type="button" class="tl-habit" data-tl-habit="${escapeHtml(habit.id)}" aria-pressed="${log.completed.includes(habit.id)}" ${isFutureDate(date) ? "disabled" : ""}>${renderIcon(iconKey(habit))}<span>${escapeHtml(displayHabitName(habit))}</span><i class="tl-check" aria-hidden="true">✓</i></button></li>`).join("")}</ul>
      </section>
      ${events.length ? `<section class="timeline-detail-events"><h3>${escapeHtml(tr("dayPlan.schedule"))}</h3><ul>${events.map(event => `<li>${escapeHtml(event.allDay ? tr("dayPlan.allDay") : event.start)} · ${escapeHtml(event.title)}</li>`).join("")}</ul></section>` : ""}
    </div>`;
  // ponytail: current photo library has no mount(); show the day's photos read-only here (editing stays in the mood note).
  const photoHost = $("#timelineDetailPhotos");
  if (photoHost) {
    photoHost.querySelectorAll("[data-photo-add],[data-photo-input],[data-photo-replace]").forEach(node => node.remove());
    const list = photoHost.querySelector("[data-photo-list]"), empty = photoHost.querySelector("[data-photo-empty]");
    if (list) list.innerHTML = photos.length ? `<div class="memory-entry-photos" data-count="${photos.length}">${photos.map(photo => `<figure class="memory-entry-photo"><img style="${photoFrameStyle(photo)}" src="${escapeHtml(photo.url)}" width="${photo.width || 720}" height="${photo.height || 720}" loading="lazy" alt="" /></figure>`).join("")}</div>` : "";
    if (empty) { empty.hidden = photos.length > 0; empty.textContent = languageText("这一天没有照片", "No photos this day", "Keine Fotos an diesem Tag"); }
  }
  hydrateHairlineMounts(container);
  wireTimelineDetail(container, date);
}

// Timeline day detail is editable in place (user 10/21): habits toggle, mood, note autosave, full drawer.
function wireTimelineDetail(container, date) {
  const pop = el => { window.LifeLedgerInteraction.restartClass(el, "tl-pop"); };
  const refreshList = () => {
    const monthEntries = timelineEntriesForMonth(timelineCursor);
    renderTimelineEntryList(applyTimelineFilter(monthEntries), monthEntries);
  };
  container.querySelectorAll("[data-tl-habit]").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.tlHabit, log = getLog(date), on = !log.completed.includes(id);
    state.logs[date] = { ...log, completed: on ? [...log.completed, id] : log.completed.filter(x => x !== id) };
    saveState();
    // update in place (no re-render) so the tap keeps its own feedback
    button.setAttribute("aria-pressed", String(on)); button.closest(".timeline-habit-row").classList.toggle("done", on); pop(button);
    const scored = dailyHabits(date), done = scored.filter(h => state.logs[date].completed.includes(h.id)).length;
    container.querySelectorAll(".day-page-habits h3 b").forEach(el => { el.textContent = `${done}/${scored.length}`; pop(el); });
    renderJournalCalendar(); refreshList();
    if (date === isoDate(new Date())) renderToday();
  }));
  container.querySelectorAll("[data-tl-mood]").forEach(button => button.addEventListener("click", () => {
    const mood = button.dataset.tlMood;
    state.logs[date] = { ...getLog(date), mood, moodReason: getLog(date).mood === mood ? getLog(date).moodReason || "" : "" };
    saveState();
    container.querySelectorAll("[data-tl-mood]").forEach(b => { const on = b === button; b.classList.toggle("selected", on); b.setAttribute("aria-pressed", String(on)); });
    pop(button); showToast(tr("toast.mood"));
    renderJournalCalendar(); refreshList();
    if (date === isoDate(new Date())) renderToday();
  }));
  const note = container.querySelector("[data-tl-note]"), status = container.querySelector(".tl-note-status");
  let timer = 0;
  note?.addEventListener("input", () => {
    status.textContent = languageText("正在保存…", "Saving…", "Speichert …");
    clearTimeout(timer);
    timer = setTimeout(() => { state.logs[date] = { ...getLog(date), note: note.value }; saveState(); status.textContent = languageText("已保存", "Saved", "Gespeichert"); refreshList(); renderJournalComposer(); }, 400);
  });
  container.querySelector("[data-edit-day]")?.addEventListener("click", () => openDrawer(date));
}

function renderJournalPhotoLibrary(photos) {
  const host = $("#journalPhotoLibrary");
  if (!host) return;
  host.classList.remove("journal-library--ready");
  if (!photos.length) {
    host.innerHTML = hairlineEmptyMarkup(
      "./assets/hairline/empty-photos.svg",
      languageText("照片", "Photos", "Fotos"),
      languageText("还没有照片。在一天的详情里添加，它们会按月份出现在这里。", "No photos yet. Add one from a day and it will appear here by month.", "Noch keine Fotos. Füge eines bei einem Tag hinzu, dann erscheint es hier nach Monat."),
    );
    hydrateHairlineMounts(host);
    requestAnimationFrame(() => host.classList.add("journal-library--ready"));
    return;
  }
  const groups = new Map();
  photos.forEach(photo => {
    const key = String(photo.date || "").slice(0, 7);
    if (!key) return;
    groups.set(key, [...(groups.get(key) || []), photo]);
  });
  host.innerHTML = [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, items]) => {
    const label = formatLocalizedDate(parseDate(`${key}-01`), { month: "long", year: "numeric" });
    return `<section class="journal-library-month"><h3>${escapeHtml(label)}</h3><div class="journal-library-grid">${items.map(photo => `<button type="button" class="journal-library-card" data-date="${escapeHtml(photo.date)}"><img style="${photoFrameStyle(photo)}" src="${escapeHtml(photo.url)}" alt="" /><span>${escapeHtml(formatLocalizedDate(parseDate(photo.date), { day: "numeric", month: "short" }))}</span></button>`).join("")}</div></section>`;
  }).join("");
  host.querySelectorAll(".journal-library-card").forEach(button => button.addEventListener("click", () => {
    selectedTimelineDate = button.dataset.date;
    openDrawer(selectedTimelineDate);
  }));
  requestAnimationFrame(() => host.classList.add("journal-library--ready"));
}

function renderJournalComposer() {
  const field = $("#journalQuickNote");
  const status = $("#journalQuickSave");
  if (!field || document.activeElement === field) return;
  const date = selectedTimelineDate || isoDate(new Date());
  field.dataset.date = date;
  field.value = getLog(date).note || "";
  if (status && !status.dataset.pending) status.textContent = languageText("已保存", "Saved", "Gespeichert");
}

function syncReviewScoreDetailsOpen() {
  const table = $(".review-score-table");
  if (!table) return;
  if (window.matchMedia("(min-width: 960px)").matches) {
    table.open = true;
    return;
  }
  if (document.documentElement.hasAttribute("data-workspace") && insightView === "table") {
    table.open = true;
    return;
  }
  table.open = false;
}

function setInsightView(view) {
  if (view) insightView = view;
  const review = $("#reviewView");
  const deskUnified = !document.documentElement.dataset.workspace;
  const layoutView = deskUnified ? "trend" : insightView;
  if (review) review.dataset.insightView = layoutView;
  syncReviewScoreDetailsOpen();
  renderReviewCalendar();
  $$("#insightViewSwitch [data-insight-view]").forEach(button => {
    const active = button.dataset.insightView === insightView;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
}

function rollInsightMetricValues(container, selector, storageKey) {
  const roll = globalThis.LifeLedgerInteraction?.rollText;
  if (!roll || !container) return;
  container.querySelectorAll(selector).forEach((el, index) => {
    const next = el.textContent?.trim() || "";
    const key = `${storageKey}-${index}`;
    const prev = container.dataset[key] || "";
    if (prev && prev !== next) roll(el, next, prev);
    container.dataset[key] = next;
  });
}

function rollHabitLibraryOverview() {
  const roll = globalThis.LifeLedgerInteraction?.rollText;
  const host = $("#habitLibraryOverview");
  if (!roll || !host) return;
  host.querySelectorAll(".habit-overview-stat").forEach((el, index) => {
    const next = el.textContent.trim();
    const key = `stat-${index}`;
    const prev = host.dataset[key] || "";
    if (prev && prev !== next) roll(el, next, prev);
    host.dataset[key] = next;
  });
}

const REVIEW_METRICS_OPENED_KEY = "life-ledger-review-metrics-opened";

function reviewDetailedHabitChipsMarkup(chips) {
  if (!chips?.length) return "";
  const inner = chips.map(chip => {
    const rate = Math.round(Number(chip.rate));
    return `<span class="review-detailed-habit-chip" style="--chip-color:${escapeHtml(chip.color || "")}"><span class="review-detailed-habit-chip-rate">${escapeHtml(String(rate))}%</span><span class="review-detailed-habit-chip-name">${escapeHtml(chip.label || "")}</span></span>`;
  }).join("");
  return `<span class="review-detailed-summary-chips" aria-hidden="true">${inner}</span>`;
}

function updateReviewDetailedMetricsSummary(avgRate, focusMinutes, habitChips = []) {
  const details = $("#reviewDetailedMetrics");
  const summary = $("#reviewDetailedSummary");
  if (!details || !summary) return;
  const previewApi = window.LifeLedgerReviewMetricsPreview;
  const preview = previewApi?.formatPreview({ avgRate, focusMinutes, lang: currentLang }) || "";
  summary.innerHTML = `<span class="review-detailed-summary-title">${escapeHtml(tr("review.detailedSummary"))}</span><span class="review-detailed-summary-preview">${escapeHtml(preview)}</span>${reviewDetailedHabitChipsMarkup(habitChips)}`;
  const opened = localStorage.getItem(REVIEW_METRICS_OPENED_KEY) === "1";
  details.classList.toggle("is-metrics-hint", !opened && !details.open);
}

function syncReviewDetailedMetricsHint() {
  const details = $("#reviewDetailedMetrics");
  if (!details) return;
  const opened = localStorage.getItem(REVIEW_METRICS_OPENED_KEY) === "1";
  details.classList.toggle("is-metrics-hint", !opened && !details.open);
}

function rollScoreGridValues(grid) {
  const roll = globalThis.LifeLedgerInteraction?.rollText;
  if (!roll || !grid) return;
  grid.querySelectorAll(".score-card[data-habit-id]").forEach(card => {
    const rateEl = card.querySelector(".score-rate");
    const countEl = card.querySelector(".score-count");
    if (rateEl) {
      const next = rateEl.textContent.trim();
      const prev = card.dataset.prevRate || "";
      if (prev && prev !== next) roll(rateEl, next, prev);
      card.dataset.prevRate = next;
    }
    if (countEl) {
      const next = countEl.textContent.trim();
      const prev = card.dataset.prevCount || "";
      if (prev && prev !== next) roll(countEl, next, prev);
      card.dataset.prevCount = next;
    }
  });
}

function pulseReviewRhythmBars() {
  const bars = window.LifeLedgerReviewBars;
  const retarget = window.LifeLedgerInteraction?.retarget;
  const roll = window.LifeLedgerInteraction?.rollText;
  const barHost = $("#barChart");
  if (barHost) {
    barHost.querySelectorAll(".bar").forEach((el, index) => el.style.setProperty("--bar-i", String(index)));
    retarget?.(barHost);
  }
}

function pulseReviewHabitCompareMotion() {
  const bars = window.LifeLedgerReviewBars;
  const retarget = window.LifeLedgerInteraction?.retarget;
  const roll = window.LifeLedgerInteraction?.rollText;
  const compare = $("#reviewHabitCompare");
  if (!compare || !bars) return;
  compare.querySelectorAll("tbody tr").forEach((row, index) => row.style.setProperty("--spark-row-i", String(index)));
  bars.animateBarWidthFills(compare);
  retarget?.(compare);
  const weekdayPanel = compare.querySelector(".insight-weekday-panel .rv-weekdays")
    || compare.querySelector(".analytics-bars:last-of-type");
  retarget?.(weekdayPanel);
  bars.rollPanelTextValues(weekdayPanel || compare, "strong, .analytics-bar-row span", "rvWd", roll);
  bars.rollPanelTextValues(compare, ".rv-bar + b, .analytics-bar-row span", "rvPct", roll);
}

function pulseReviewInsightMotion() {
  const retarget = window.LifeLedgerInteraction?.retarget;
  const metrics = $("#reviewInsights")?.querySelector(".rv-metrics");
  retarget?.(metrics);
  const title = $("#reviewTitle");
  if (title?.dataset.rvMonthPulse === "1") {
    delete title.dataset.rvMonthPulse;
    retarget?.(title);
  }
  requestAnimationFrame(() => pulseReviewHabitCompareMotion());
}

function pulsePeriodicAnalyticsChart() {
  const host = $("#weeklyResistance");
  const chart = host?.querySelector(".analytics-chart");
  if (!chart) return;
  chart.querySelectorAll(".analytics-bar").forEach((node, index) => node.style.setProperty("--bar-i", String(index)));
  chart.querySelectorAll(".analytics-line").forEach((node, index) => node.style.setProperty("--series-i", String(index)));
  chart.querySelectorAll(".analytics-point").forEach((node, index) => node.style.setProperty("--dot-i", String(index)));
  window.LifeLedgerInteraction?.retarget(chart);
}

function disconnectReviewScatterJumpSpy(host) {
  host?._reviewJumpSpy?.disconnect?.();
  if (host?._reviewJumpSpyScroll) window.removeEventListener("scroll", host._reviewJumpSpyScroll);
  if (host) {
    host._reviewJumpSpy = null;
    host._reviewJumpSpyScroll = null;
  }
}

function hideReviewScatterTip(host) {
  if (host) host._scatterTipVersion = (host._scatterTipVersion || 0) + 1;
  const tip = host?.querySelector(".review-scatter-tip");
  if (tip) {
    tip.hidden = true;
    tip.setAttribute("aria-hidden", "true");
  }
  host?.querySelectorAll(".review-scatter-dot-hit.is-active").forEach(el => el.classList.remove("is-active"));
}

function bindReviewScatterDotTips(host) {
  const grid = host?.querySelector(".review-scatter-grid, .ledger-wellness-grid");
  if (!grid) return;
  let tip = grid.querySelector(".review-scatter-tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "review-scatter-tip";
    tip.hidden = true;
    tip.setAttribute("aria-hidden", "true");
    tip.innerHTML = "<strong></strong><span></span>";
    grid.appendChild(tip);
  }
  if (host._scatterTipOver) {
    grid.removeEventListener("pointerover", host._scatterTipOver);
    grid.removeEventListener("pointermove", host._scatterTipMove);
    grid.removeEventListener("pointerleave", host._scatterTipLeave);
  }
  if (host._scatterTipFocus) {
    grid.removeEventListener("focusin", host._scatterTipFocus);
    grid.removeEventListener("focusout", host._scatterTipFocusOut);
    grid.removeEventListener("keydown", host._scatterTipKey);
  }
  const placeTip = (dot, clientX, clientY) => {
    const version = host._scatterTipVersion = (host._scatterTipVersion || 0) + 1;
    window.LifeLedgerInteraction.afterRender(() => {
      if (host._scatterTipVersion !== version || !dot.isConnected) return;
      const gridRect = grid.getBoundingClientRect();
      const dotRect = clientX == null ? dot.getBoundingClientRect() : null;
      const x = Math.min(Math.max((clientX ?? dotRect.left + dotRect.width / 2) - gridRect.left, 12), gridRect.width - 12);
      const y = Math.max((clientY ?? dotRect.top + dotRect.height / 2) - gridRect.top - 8, 12);
      return () => {
        const strong = tip.querySelector("strong");
        const span = tip.querySelector("span");
        if (strong) strong.textContent = dot.dataset.tipLine1 || "";
        if (span) span.textContent = dot.dataset.tipLine2 || "";
        tip.hidden = false;
        tip.removeAttribute("aria-hidden");
        tip.style.left = `${x}px`;
        tip.style.top = `${y}px`;
        grid.querySelectorAll(".review-scatter-dot-hit.is-active").forEach(el => el.classList.remove("is-active"));
        dot.classList.add("is-active");
        const live = host.querySelector(".review-scatter-live, .ledger-scatter-live");
        if (live) live.textContent = `${dot.dataset.tipLine1 || ""} — ${dot.dataset.tipLine2 || ""}`.trim();
      };
    }, tip);
  };
  host._scatterTipOver = event => {
    const dot = event.target.closest?.(".review-scatter-dot-hit");
    if (!dot || !grid.contains(dot)) {
      hideReviewScatterTip(host);
      return;
    }
    placeTip(dot, event.clientX, event.clientY);
  };
  host._scatterTipMove = event => {
    const dot = event.target.closest?.(".review-scatter-dot-hit");
    if (!dot || !grid.contains(dot)) return;
    placeTip(dot, event.clientX, event.clientY);
  };
  host._scatterTipLeave = () => hideReviewScatterTip(host);
  const placeTipFromDot = dot => placeTip(dot);
  const dotsInChart = dot => [...(dot.closest("svg")?.querySelectorAll(".review-scatter-dot-hit") || [])];
  const focusScatterDot = dot => {
    if (!dot) return;
    dotsInChart(dot).forEach(d => d.setAttribute("tabindex", d === dot ? "0" : "-1"));
    dot.focus({ preventScroll: true });
    placeTipFromDot(dot);
  };
  host._scatterTipFocus = event => {
    const dot = event.target.closest?.(".review-scatter-dot-hit");
    if (!dot || !grid.contains(dot)) return;
    dotsInChart(dot).forEach(d => d.setAttribute("tabindex", d === dot ? "0" : "-1"));
    placeTipFromDot(dot);
  };
  host._scatterTipFocusOut = event => {
    const next = event.relatedTarget;
    if (next && grid.contains(next)) return;
    hideReviewScatterTip(host);
  };
  host._scatterTipKey = event => {
    const dot = event.target.closest?.(".review-scatter-dot-hit");
    if (!dot || !grid.contains(dot)) return;
    const dots = dotsInChart(dot);
    const idx = dots.indexOf(dot);
    if (idx < 0) return;
    let nextIdx = idx;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIdx = Math.min(idx + 1, dots.length - 1);
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIdx = Math.max(idx - 1, 0);
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = dots.length - 1;
    else return;
    if (nextIdx === idx) return;
    event.preventDefault();
    focusScatterDot(dots[nextIdx]);
  };
  grid.addEventListener("pointerover", host._scatterTipOver);
  grid.addEventListener("pointermove", host._scatterTipMove);
  grid.addEventListener("pointerleave", host._scatterTipLeave);
  grid.addEventListener("focusin", host._scatterTipFocus);
  grid.addEventListener("focusout", host._scatterTipFocusOut);
  grid.addEventListener("keydown", host._scatterTipKey);
}

function bindReviewScatterJumpSpy(panel) {
  const nav = panel?.querySelector(".review-scatter-jump");
  if (!nav) return;
  disconnectReviewScatterJumpSpy(panel);
  const chips = [...nav.querySelectorAll("[data-review-scatter-jump]")];
  const sections = chips
    .map(btn => document.getElementById(btn.getAttribute("data-review-scatter-jump")))
    .filter(Boolean);
  if (sections.length < 2) return;
  const setActive = id => {
    chips.forEach(btn => {
      const on = btn.getAttribute("data-review-scatter-jump") === id;
      btn.classList.toggle("is-active", on);
      if (on) btn.setAttribute("aria-current", "location");
      else btn.removeAttribute("aria-current");
    });
  };
  const pickSectionByViewport = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const anchor = vh * 0.36;
    let lineHit = "";
    const rects = sections.map(sec => ({ sec, rect: sec.getBoundingClientRect() }));
    rects.forEach(({ sec, rect }) => {
      if (rect.top <= anchor && rect.bottom >= anchor) lineHit = sec.id;
    });
    if (lineHit) return lineHit;
    let bestId = sections[0].id;
    let bestScore = Infinity;
    rects.forEach(({ sec, rect }) => {
      const centerDist = Math.abs((rect.top + rect.bottom) / 2 - anchor);
      if (centerDist < bestScore) {
        bestScore = centerDist;
        bestId = sec.id;
      }
    });
    return bestId;
  };
  const syncActiveFromScroll = () => {
    const holdUntil = panel._reviewJumpHoldUntil || 0;
    if (panel._reviewJumpHoldId && performance.now() < holdUntil) {
      setActive(panel._reviewJumpHoldId);
      return;
    }
    panel._reviewJumpHoldId = "";
    window.LifeLedgerInteraction.afterRender(() => {
      if (!panel.isConnected) return;
      const id = pickSectionByViewport();
      return () => { if (panel.isConnected) setActive(id); };
    }, panel);
  };
  const observer = new IntersectionObserver(
    () => syncActiveFromScroll(),
    { root: null, rootMargin: "-12% 0px -48% 0px", threshold: [0, 0.05, 0.15, 0.35, 0.55, 0.8] },
  );
  sections.forEach(sec => observer.observe(sec));
  panel._reviewJumpSpy = observer;
  panel._reviewJumpSpyScroll = () => syncActiveFromScroll();
  window.addEventListener("scroll", panel._reviewJumpSpyScroll, { passive: true });
  syncActiveFromScroll();
}

function scrollToLedgerRecurringDue() {
  (window.LifeLedgerLedgerUI?.ready?.() || Promise.resolve()).then(() => requestAnimationFrame(() => {
    const reduced = document.documentElement.classList.contains("motion-reduced");
    document.querySelector(".ledger-recurring-due")?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "nearest",
    });
  }));
}

/** ISO dates in `YYYY-MM` for ledger/review wellness rows (past months whole; current month through today). */
function ledgerViewMonthDates(ym) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || ""))) return [];
  const [y, m] = ym.split("-").map(Number);
  const today = effectiveDemoTodayIso();
  const todayYm = today.slice(0, 7);
  if (ym > todayYm) return [];
  const days = new Date(y, m, 0).getDate();
  const all = Array.from({ length: days }, (_, i) => isoDate(new Date(y, m - 1, i + 1, 12)));
  if (ym === todayYm) return all.filter(d => d <= today);
  return all;
}

function buildLedgerMonthDailyRows(ym) {
  const L = globalThis.LifeLedgerLedger;
  if (!L || !state.ledger?.transactions?.length) return null;
  const ledger = L.readNormalized(state.ledger, { lang: currentLang });
  const dates = ledgerViewMonthDates(ym);
  if (!dates.length) return null;
  const spending = L.dailySpendHeatmap(ledger, ym);
  const focusByDate = new Map();
  for (const session of focusSessionsBetween(dates[0], dates.at(-1))) {
    const date = session.date;
    focusByDate.set(date, (focusByDate.get(date) || 0) + focusSessionMinutes(session));
  }
  return dates.map(date => {
    const scored = dailyHabits(date);
    const done = scored.filter(h => getLog(date).completed.includes(h.id)).length;
    const completionPercent = scored.length ? Math.round((done / scored.length) * 100) : null;
    return {
      date,
      mood: getLog(date).mood,
      spendMinor: spending.get(date) || 0,
      focusMinutes: focusByDate.get(date) || 0,
      completionPercent,
    };
  });
}

function openReviewScatterForMonth(ym, scatterId) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || "")) || !scatterId) return;
  const [y, m] = ym.split("-").map(Number);
  cursor = new Date(y, m - 1, 15, 12);
  pendingReviewScatterFocus = scatterId;
  void switchToView("review");
}

window.addEventListener("money-open-analysis", event => {
  const ym = event.detail?.month;
  if (!/^\d{4}-\d{2}$/.test(ym || "")) return;
  const [year, month] = ym.split("-").map(Number);
  cursor = new Date(year, month - 1, 15, 12);
  switchToView("review");
});

function openLedgerForReviewMonth(ym) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || ""))) return;
  window.LifeLedgerLedgerUI?.openToMonth?.(ym, { scrollToList: false, pulseMonth: true });
  switchToView("ledger");
}

function tryFocusPendingReviewScatter() {
  if (!pendingReviewScatterFocus) return;
  const scatterId = pendingReviewScatterFocus;
  const target = document.getElementById(scatterId);
  if (!target) return;
  pendingReviewScatterFocus = "";
  const reduced = document.documentElement.classList.contains("motion-reduced");
  spotlightReviewScatterSection(target);
  target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  target?.focus?.({ preventScroll: true });
}

function runWhenIdle(fn, { timeout = 120 } = {}) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(() => fn(), { timeout });
  else requestAnimationFrame(() => requestAnimationFrame(() => fn()));
}

function analyticsApi() {
  return globalThis.LifeLedgerAnalytics;
}

function analyticsDates() {
  return reviewMonthDates(cursor);
}
// The elapsed days of a calendar month (whole month when it is over, nothing when it has not started).
function reviewMonthDates(date) {
  const year = date.getFullYear(), month = date.getMonth(), today = effectiveDemoTodayIso();
  return Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => isoDate(new Date(year, month, i + 1, 12))).filter(d => d <= today);
}

function slotTotals(dates) {
  let completed = 0;
  let eligible = 0;
  dates.forEach(date => {
    const habits = dailyHabits(date);
    const done = new Set(getLog(date).completed);
    eligible += habits.length;
    completed += habits.filter(habit => done.has(habit.id)).length;
  });
  return analyticsApi().rate(completed, eligible);
}

function reportRangeSentence(dates) {
  if (!dates.length) return "";
  const label = value => formatLocalizedDate(parseDate(value), { day: "numeric", month: "short" });
  const start = label(dates[0]);
  const end = label(dates[dates.length - 1]);
  return start === end ? start : `${start} ${tr("review.rangeTo")} ${end}`;
}

function habitWindowStats(habit, dates) {
  let completed = 0;
  const flags = [];
  dates.forEach(date => {
    if (!countsTowardDaily(habit, date)) return;
    const done = getLog(date).completed.includes(habit.id);
    flags.push(done);
    if (done) completed += 1;
  });
  const rated = analyticsApi().rate(completed, flags.length);
  const today = isoDate(new Date());
  const ignoreTrailingMiss = dates[dates.length - 1] === today;
  return { ...rated, flags, streaks: analyticsApi().streaks(flags, { ignoreTrailingMiss }) };
}

function formatRate(stats) {
  if (!stats || stats.percent == null) return "—";
  return `${stats.percent}%`;
}

function countLabel(count) {
  const value = Number(count) || 0;
  const api = analyticsApi();
  if (currentLang === "en" && api?.pluralEn) return api.pluralEn(value, tr("review.timeSingular"), tr("review.timePlural"));
  if (currentLang === "de") return `${value} Mal`;
  return `${value} 次`;
}

function renderReviewCalendar() {
  if ($("#reviewView")?.dataset.insightView !== "heatmap") return;
  const dates = analyticsDates();
  const heatmap = $("#reviewHeatmap");
  if (heatmap) heatmap.innerHTML = slotTotals(dates).eligible ? renderConsistencyHeatmap(dates) : "";
}

function renderConsistencyHeatmap(dates) {
  const first = parseDate(dates[0]);
  const lead = (first.getDay() + 6) % 7;
  const points = insightDailyModel(dates).points;
  const cells = [...Array.from({ length: lead }, () => null), ...points.map(p => ({date:p.date,value:p.recorded?p.percent:null}))];
  const valueLabel = value => value == null ? languageText('未记录或无日常计划','Not recorded or no daily plan','Nicht erfasst oder kein Tagesplan') : `${value}%`;
  const weeks = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  const level = value => {
    if (value == null) return "empty";
    if (value <= 0) return "0";
    if (value <= 25) return "1";
    if (value <= 50) return "2";
    if (value <= 75) return "3";
    return "4";
  };
  const grid = weeks.map(week => `<div class="analytics-heat-week">${week.map(cell => {
    if (!cell) return `<span class="analytics-heat-cell is-pad" aria-hidden="true"></span>`;
    const label = formatLocalizedDate(parseDate(cell.date), { day: "numeric", month: "short" });
    return `<span class="analytics-heat-cell level-${level(cell.value)}" title="${escapeHtml(`${label}: ${valueLabel(cell.value)}`)}" aria-label="${escapeHtml(`${label}: ${valueLabel(cell.value)}`)}"></span>`;
  }).join("")}</div>`).join("");
  const table = points.map(point => {
    const {date}=point,value=point.recorded?point.percent:null;
    const label = formatLocalizedDate(parseDate(date), { weekday: "short", day: "numeric", month: "short" });
    return `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(valueLabel(value))}</td></tr>`;
  }).join("");
  return `<section class="analytics-heatmap" aria-label="${escapeHtml(tr("review.heatmapTitle"))}"><h3>${escapeHtml(tr("review.heatmapTitle"))}</h3><div class="analytics-heat-grid">${grid}</div><ul class="analytics-heat-legend"><li><i class="level-0"></i><span>0%</span></li><li><i class="level-2"></i><span>50%</span></li><li><i class="level-4"></i><span>100%</span></li></ul><details class="analytics-heat-fallback"><summary>${escapeHtml(tr("review.valuesSummary"))}</summary><table><tbody>${table}</tbody></table></details></section>`;
}

function insightDailyModel(dates) {
  return analyticsApi().dailySummary(dates,state.habits,state.logs,(habit,date)=>Boolean(versionFor(habit,date)) && countsTowardDaily(habit,date));
}

function renderReviewInspectorTable() {
  const table = $("#inspectorReviewTable");
  if (!table || !analyticsApi()) return;
  window.LifeLedgerInteraction.afterRender(() => {
    const tableVisible = table.offsetParent !== null;
    const focusVisible = $("#inspectorReviewFocus")?.offsetParent != null;
    return () => {
    const dates = analyticsDates();
    const current = slotTotals(dates);
    if (!tableVisible) {
      const focusPanelHidden = $("#inspectorReviewFocus");
      if (focusPanelHidden && focusVisible) {
        const sessions = focusSessionsBetween(dates[0], dates[dates.length - 1]);
        const byTopic = focusTopics(sessions);
        const rows = byTopic.slice(0, 4).map(([label, minutes]) => `<span>${escapeHtml(label)} · ${Math.round(minutes)} ${escapeHtml(tr("focus.reviewUnit"))}</span>`).join("");
        focusPanelHidden.innerHTML = rows ? `<h4 class="inspector-review-focus-title">${escapeHtml(tr("review.focusByTopic"))}</h4>${rows}` : "";
      }
      return;
    }
    if (!current.eligible) {
      const todayCta = languageText("去 Today 打卡", "Check in on Today", "Heute einchecken");
      table.innerHTML = `<div class="review-inspector-empty ll-polished">${hairlineEmptyMarkup(
        "./assets/hairline/empty-insights.svg",
        tr("review.insufficient"),
        languageText(
          "这个月还没有足够的打卡或习惯计划。坚持记录几天后再来看明细。",
          "Not enough check-ins or planned habits this month yet. Keep logging for a few days.",
          "Noch zu wenig Check-ins oder geplante Gewohnheiten in diesem Monat. Halte ein paar Tage durch.",
        ),
      )}<button type="button" class="primary-button" id="reviewInspectorEmptyToday">${escapeHtml(todayCta)}</button></div>`;
      hydrateHairlineMounts(table);
      table.querySelector(".hairline-empty")?.classList.add("ll-empty");
      const focusPanel = $("#inspectorReviewFocus");
      if (focusPanel) focusPanel.innerHTML = "";
      return;
    }
    const habits = activeHabits(dates[dates.length - 1]);
    table.innerHTML = `<div class="inspector-stat-list inspector-stat-list--live">${habits.map(habit => {
      const stats = habitWindowStats(habit, dates);
      if (!stats.eligible) return "";
      return `<article><strong>${escapeHtml(displayHabitName(habit))}</strong><span>${stats.completed}/${stats.eligible} · ${formatRate(stats)}</span><span>${escapeHtml(tr("review.streakLabel"))} ${stats.streaks.current} · ${escapeHtml(tr("review.bestStreakLabel"))} ${stats.streaks.best}</span></article>`;
    }).join("")}</div>`;
    requestAnimationFrame(() => {
      table.querySelector(".inspector-stat-list--live")?.classList.add("inspector-stat-list--enter");
    });
    const focusPanel = $("#inspectorReviewFocus");
    if (focusPanel) {
      const sessions = focusSessionsBetween(dates[0], dates[dates.length - 1]);
      const byTopic = focusTopics(sessions);
      const rows = byTopic.slice(0, 4).map(([label, minutes]) => `<span>${escapeHtml(label)} · ${Math.round(minutes)} ${escapeHtml(tr("focus.reviewUnit"))}</span>`).join("");
      focusPanel.innerHTML = rows ? `<h4 class="inspector-review-focus-title">${escapeHtml(tr("review.focusByTopic"))}</h4>${rows}` : "";
    }
    };
  });
}

function renderInsights() {
  window.LifeLedgerInsights?.render({
    state: () => state, save: () => saveState(), text: languageText, escape: escapeHtml,
    toast: showToast, changed: () => window.LifeLedgerViews.render("weekInsights"), lang: dateLocale, currentWeek: () => isoWeekKey(new Date()),
    // same rule as the photo wall: cloud edition → R2, everything else → this device
    cloud: () => !window.LifeLedgerStorageSuffix && cloudMode && cloudProvider === "cloudflare", ns: () => window.LifeLedgerStorageSuffix || "",
  });
}
function renderLongRange() {
  window.LifeLedgerLongRange?.render({
    state:()=>state,save:()=>saveState(),text:languageText,escape:escapeHtml,iso:isoDate,
    date:value=>formatLocalizedDate(parseDate(value),{year:'numeric',month:'short',day:'numeric'}),
    icon:renderIcon,status:value=>tr(`longTerm.${value}`),changed:()=>renderWeeklyWorkspace(),
    openMonth:key=>{syncJournalMonthOptions();$('#journalMonthFilter').value=key;setJournalMode('months');switchToView('timeline');},
    hairlineEmpty: hairlineEmptyMarkup,
    hydrateHairline: scope => hydrateHairlineMounts(scope || document),
  });
}

function renderLedger() {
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

function setJournalMode(mode) {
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

  $$("[data-journal-mode]").forEach(button => {
    const active = button.dataset.journalMode === journalMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  if (journalMode === "photos") timelineFilter = "photos";
  else if (timelineFilter === "photos") timelineFilter = "all";
  $$("[data-timeline-filter]").forEach(button => button.classList.toggle("active", button.dataset.timelineFilter === timelineFilter));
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

function captureSiblingRects(selector, key = node => node.dataset.id || node.dataset.date) {
  const map = new Map();
  $$(selector).forEach(node => {
    const id = key(node);
    if (!id) return;
    const rect = node.getBoundingClientRect();
    map.set(id, { x: rect.left, y: rect.top, width: rect.width, height: rect.height });
  });
  return map;
}

function playFlipFromMap(previous, selector, key = node => node.dataset.id || node.dataset.date) {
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

function populateHabitInspectorForm(id) {
  const form = $("#habitInspectorForm");
  if (!form) return;
  delete form.dataset.dirty;
  if (!form.dataset.dirtyWatch) { form.dataset.dirtyWatch = "1"; form.addEventListener("input", () => { form.dataset.dirty = "1"; }); form.addEventListener("submit", () => { delete form.dataset.dirty; }); }
  const habit = state.habits.find(item => item.id === id);
  if (!habit) return;
  const v = versionFor(habit, isoDate(new Date())) || habit.versions[habit.versions.length - 1];
  form.elements.name.value = displayHabitName(habit);
  form.elements.note.value = v?.note || "";
  form.elements.icon.value = iconKey(habit);
  form.elements.color.value = habit.color || "sage";
  form.elements.target.value = v?.target || 30;
  form.elements.unit.value = v?.unit || "min";
  form.elements.trackingMode.value = trackingModeFor(v);
  form.elements.frequency.value = v?.frequency || "daily";
  form.elements.scheduleTime.value = v?.scheduleTime || "";
  form.elements.periodTarget.value = periodTargetFor(v);
  form.elements.countsTowardDaily.checked = countsTowardDaily(habit, isoDate(new Date()));
  if (form.elements.active) form.elements.active.checked = habit.active;
  form.elements.effectiveDate.value = isoDate(new Date());
  updateHabitInspectorRules();
  renderInspectorColorSwatches();
  renderInspectorIconPicker();
  renderHabitStreakCalendar(id);
}

function updateHabitInspectorRules() {
  const form = $("#habitInspectorForm");
  if (!form) return;
  const measured = form.elements.trackingMode.value === "measured";
  const frequency = form.elements.frequency.value;
  $("#habitInspectorTargetField").hidden = !measured;
  $("#habitInspectorPeriodTargetField").style.display = frequency === "daily" ? "none" : "";
  syncHabitPeriodStepper();
}

function syncHabitPeriodStepper() {
  const form = $("#habitInspectorForm");
  const host = $("#habitInspectorPeriodStepper");
  const input = form?.elements.periodTarget;
  if (!form || !host || !input || form.elements.frequency.value === "daily") {
    if (host) host.innerHTML = "";
    return;
  }
  mountNumericStepper(host, {
    min: 1,
    max: 7,
    step: 1,
    ariaLabel: tr("dialog.periodTarget"),
    getValue: () => Number(input.value) || 1,
    onChange: value => {
      input.value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    },
  });
}

function mountNumericStepper(host, { min, max, step, getValue, onChange, suffix = "", ariaLabel = "" }) {
  if (!host || !window.LifeLedgerInteraction) return;
  const paint = () => {
    const value = getValue();
    host.innerHTML = `<div class="stepper-chip" role="group" aria-label="${escapeHtml(ariaLabel)}">
      <button type="button" class="stepper-minus" aria-label="-"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
      <span class="stepper-value" data-stepper-value>${value}</span>
      <button type="button" class="stepper-plus" aria-label="+"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
      ${suffix ? `<span class="stepper-suffix">${escapeHtml(suffix)}</span>` : ""}
    </div>`;
    const valueEl = host.querySelector("[data-stepper-value]");
    host.querySelector(".stepper-minus")?.addEventListener("click", () => {
      const previous = valueEl.textContent;
      onChange(LifeLedgerInteraction.clampStepper(getValue() - step, min, max, step));
      if (valueEl.isConnected) LifeLedgerInteraction.rollText(valueEl, String(getValue()), previous);
    });
    host.querySelector(".stepper-plus")?.addEventListener("click", () => {
      const previous = valueEl.textContent;
      onChange(LifeLedgerInteraction.clampStepper(getValue() + step, min, max, step));
      if (valueEl.isConnected) LifeLedgerInteraction.rollText(valueEl, String(getValue()), previous);
    });
  };
  paint();
}

function renderInspectorColorSwatches() {
  const row = $("#inspectorColorSwatches");
  const input = $('#habitInspectorForm input[name="color"]');
  if (!row || !input) return;
  const selected = colors[input.value] ? input.value : "sage";
  row.innerHTML = Object.keys(colors).map(key => {
    const background = inspectorSolidColor(colors[key].solid);
    return `<button type="button" class="color-swatch ${key === selected ? "selected" : ""}" data-color="${key}" style="background-color:${background} !important" aria-label="${escapeHtml(tr(`dialog.colors.${key}`))}"></button>`;
  }).join("");
  $$(".color-swatch", row).forEach(button => button.addEventListener("click", () => {
    input.value = button.dataset.color;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    renderInspectorColorSwatches();
  }));
}

function renderInspectorIconPicker() {
  const input = $('#habitInspectorForm input[name="icon"]');
  const popover = $("#inspectorIconPickerPopover");
  const trigger = $("#inspectorIconPickerTrigger");
  if (!input || !popover || !trigger) return;
  const selected = iconCatalog[input.value] ? input.value : "target";
  $("#inspectorIconPickerPreview").innerHTML = renderIcon(selected);
  $("#inspectorIconPickerName").textContent = iconLabels[currentLang][selected];
  popover.innerHTML = Object.keys(iconCatalog).map(key => `<button type="button" class="icon-choice ${key === selected ? "selected" : ""}" data-icon="${key}" title="${escapeHtml(iconLabels[currentLang][key])}">${renderIcon(key)}</button>`).join("");
  $$(".icon-choice", popover).forEach(button => button.addEventListener("click", () => {
    input.value = button.dataset.icon;
    popover.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    renderInspectorIconPicker();
  }));
}

function renderHabitStreakCalendar(habitId) {
  const host = $("#habitStreakCalendar");
  if (!host) return;
  if (!habitId) {
    host.innerHTML = "";
    return;
  }
  const today = isoDate(new Date());
  const start = parseDate(today);
  start.setDate(start.getDate() - 27);
  const cells = Array.from({ length: 28 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = isoDate(date);
    const done = getLog(key).completed.includes(habitId);
    return `<i class="${done ? "done" : ""}" style="--cell-i:${index}" title="${key}"></i>`;
  }).join("");
  const streak = habitStreak(habitId, today);
  host.innerHTML = `<p>${escapeHtml(languageText(`${streak} 天连续`, `${streak}-day streak`, `${streak} Tage in Folge`))}</p><div class="habit-streak-grid" aria-hidden="true">${cells}</div>`;
}

function openHabitContextMenu(event, habitId, date = selectedPlanningDate) {
  event.preventDefault();
  const menu = $("#habitContextMenu");
  if (!menu) return;
  habitContextMenu = { open: true, habitId, anchor: { x: event.clientX, y: event.clientY }, date };
  const habit = state.habits.find(item => item.id === habitId);
  const done = getLog(date).completed.includes(habitId);
  setText("#habitContextToggle", done ? tr("drawer.undoComplete") : tr("drawer.markComplete"));
  setText("#habitContextEdit", tr("habits.editLabel", { habit: displayHabitName(habit || { name: "" }) }));
  setText("#habitContextDisable", habit?.active ? tr("habits.inactive") : tr("habits.active"));
  menu.hidden = false;
  menu.style.left = `${event.clientX}px`;
  menu.style.top = `${event.clientY}px`;
  menu.querySelector("[data-habit-context]")?.focus();
}

function saveHabitFromInspector(event) {
  event.preventDefault();
  if (!selectedHabitSettingsId) return openHabitDialog();
  const form = event.currentTarget;
  runSubmitButton($("#inspectorSaveHabitButton"), () => {
  editingHabitId = selectedHabitSettingsId;
  const measured = form.elements.trackingMode.value === "measured";
  const version = {
    trackingMode: measured ? "measured" : "check",
    note: String(form.elements.note.value || "").trim(),
    target: measured ? +form.elements.target.value : 1,
    unit: measured ? String(form.elements.unit.value || "").trim() : "",
    frequency: form.elements.frequency.value,
    scheduleTime: form.elements.scheduleTime.value || "",
    periodTarget: form.elements.frequency.value === "daily" ? null : +form.elements.periodTarget.value,
    weeklyTarget: form.elements.frequency.value === "weekly" ? +form.elements.periodTarget.value : null,
    countsTowardDaily: form.elements.countsTowardDaily.checked,
    effectiveDate: form.elements.effectiveDate.value,
  };
  const habit = state.habits.find(item => item.id === selectedHabitSettingsId);
  if (!habit) return;
  habit.name = form.elements.name.value.trim();
  habit.icon = form.elements.icon.value;
  habit.color = form.elements.color.value;
  habit.active = form.elements.active?.checked ?? habit.active;
  habit.versions = habit.versions.filter(item => item.effectiveDate !== version.effectiveDate);
  habit.versions.push(version);
  saveState();
  renderAll();
  showToast(tr("habits.updated"));
  });
}

function runSubmitButton(button, task, labels = {}) {
  const api = window.LifeLedgerInteraction;
  if (!button || !api) return Promise.resolve(task?.());
  let state = "idle";
  const idleLabel = labels.idle ?? button.dataset.submitIdle ?? button.textContent;
  const busyLabel = labels.busy ?? tr("submit.saving");
  const doneLabel = labels.done ?? tr("submit.saved");
  const errorLabel = labels.error ?? tr("submit.error");
  button.dataset.submitIdle = idleLabel;
  button.style.setProperty("--submit-min-width", `${Math.max(button.offsetWidth, button.scrollWidth)}px`);
  button.classList.add("submit-state-button");
  const setState = next => {
    state = api.submitStateStep(state, next);
    button.dataset.submitState = state;
    button.disabled = state === "busy";
    if (state === "busy") button.textContent = busyLabel;
    if (state === "done") {
      button.textContent = doneLabel;
      announceSubmit(doneLabel);
    }
    if (state === "idle") button.textContent = idleLabel;
    if (state === "error") button.textContent = idleLabel;
  };
  setState("start");
  return Promise.resolve()
    .then(() => task?.())
    .then(() => {
      setState("success");
      window.clearTimeout(button._submitResetTimer);
      button._submitResetTimer = window.setTimeout(() => setState("reset"), 1200);
    })
    .catch(() => {
      setState("fail");
      const error = button.parentElement?.querySelector(".submit-state-error") || (() => {
        const note = document.createElement("p");
        note.className = "submit-state-error";
        button.insertAdjacentElement("afterend", note);
        return note;
      })();
      error.textContent = errorLabel;
      announceSubmit(errorLabel);
    });
}

function announceSubmit(message) {
  const region = $("#submitLiveRegion");
  if (!region) return;
  region.textContent = "";
  requestAnimationFrame(() => {
    region.textContent = message;
  });
}

async function deleteHabitFromInspector() {
  return confirmAndDeleteHabit(selectedHabitSettingsId, { source: "inspector", closeDialog: false });
}

function handleHabitContextAction(action) {
  const { habitId, date } = habitContextMenu;
  const habit = state.habits.find(item => item.id === habitId);
  closeHabitContextMenu();
  if (!habit) return;
  if (action === "toggle") {
    toggleHabit(date, habitId);
    return;
  }
  if (action === "edit") {
    if (document.body.dataset.activeView === "habits") {
      selectedHabitSettingsId = habitId;
      populateHabitInspectorForm(habitId);
      renderHabitSettings();
    } else openHabitDialog(habitId);
    return;
  }
  if (action === "disable") {
    habit.active = !habit.active;
    saveState();
    renderAll();
    return;
  }
  if (action === "delete") {
    selectedHabitSettingsId = habitId;
    deleteHabitFromInspector();
  }
}

function closeHabitContextMenu() {
  const menu = $("#habitContextMenu");
  if (!menu) return;
  menu.hidden = true;
  habitContextMenu = { open: false, habitId: "", anchor: null, date: "" };
}

function renderJournalCalendar() {
  const grid = $("#journalCalendarGrid");
  if (!grid) return;
  const onTimeline = true;
  const viewDate = onTimeline ? timelineCursor : cursor;
  const year = viewDate.getFullYear(), month = viewDate.getMonth();
  $("#journalCalendarTitle").textContent = tr("calendar.title", { year, month: month + 1, monthName: monthName(month) });
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset, 12);
  const today = isoDate(new Date());
  const cells = [];
  const currentWeek = isoWeekKey(new Date());
  let monthProgressTotal = 0;
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = isoDate(d), log = getLog(key), scoredHabits = dailyHabits(key);
    const completed = scoredHabits.filter(h => log.completed.includes(h.id)).length;
    const progress = scoredHabits.length ? Math.round(completed / scoredHabits.length * 100) : 0;
    if (d.getMonth() === month) monthProgressTotal += progress;
    const schedule = calendarEventsForDate(key);
    const dayPhotos = calendarPhotosByDate.get(key) || [];
    const reason = String(log.moodReason || "").trim();
    const moodClass = calendarViewMode === "mood" ? moodCalendarClass(log.mood) : "";
    const heatClass = calendarViewMode === "heatmap" ? `heat-${calendarHeatLevel(progress)}` : "";
    const moodText = log.mood ? moodLabel(log.mood) : tr("calendar.empty");
    const memoryStatus = [reason ? tr("moodReason.summary", { reason }) : "", dayPhotos.length ? tr("drawer.photoCount", { count: dayPhotos.length }) : ""].filter(Boolean).join(" · ");
    const accessibleStatus = [calendarViewMode === "mood" ? moodText : `${progress}%`, memoryStatus].filter(Boolean).join(" · ");
    cells.push(`<button class="calendar-day ${moodClass} ${heatClass} ${d.getMonth() !== month ? "outside" : ""} ${key === today ? "today" : ""} ${key > today ? "future" : ""} ${isoWeekKey(d) === currentWeek ? "current-week" : ""} ${onTimeline && key === selectedTimelineDate ? "selected" : ""}" data-date="${key}" aria-label="${escapeHtml(formatDateChip(d))} · ${escapeHtml(accessibleStatus)}">
      <span class="day-number">${d.getDate()}</span>${calendarViewMode === "mood" && log.mood ? `<span class="day-mood mood-${log.mood === "低落" ? "low" : log.mood === "平静" ? "calm" : "good"}">${moodCalendarIcon(log.mood)}</span>` : ""}
      ${reason || dayPhotos.length ? `<span class="day-memory-status">${dayPhotos.length ? `<i class="day-photo-marker" title="${escapeHtml(tr("drawer.photoCount", { count: dayPhotos.length }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="m5 18 5-4 3 2 3-3 3 5"/></svg><b>${dayPhotos.length}</b></i>` : ""}${reason ? `<i class="day-reason-marker" title="${escapeHtml(reason)}">“</i>` : ""}</span>` : ""}
      ${schedule.length ? `<span class="day-calendar-status" title="${escapeHtml(tr("calendarSync.calendarEvents"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 9.5h17"/></svg><b>${schedule.length}</b></span>` : ""}
      ${calendarViewMode === "heatmap" ? `<span class="day-percent">${progress}%</span>` : ""}
    </button>`);
  }
  const monthMark = $("#journalCalendarMonthMark");
  if (monthMark) monthMark.textContent = String(month + 1).padStart(2, "0");
  const journalMonthCompletion = $("#journalMonthCompletion");
  if (journalMonthCompletion) journalMonthCompletion.textContent = `${Math.round(monthProgressTotal / new Date(year, month + 1, 0).getDate())}%`;
  grid.dataset.mode = calendarViewMode;
  grid.innerHTML = cells.join("");
  $$('#timelineView [data-calendar-view]').forEach(button => {
    const active = button.dataset.calendarView === calendarViewMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderJournalCalendarLegend();
  void loadCalendarPhotoMonth(viewDate);
  $$("#timelineView .calendar-day").forEach(day => day.addEventListener("click", () => {
    if (onTimeline) {
      selectedTimelineDate = day.dataset.date;
      void renderTimeline().then(() => {
        // phones: the detail sits under the calendar — bring it into view so the tap visibly does something
        if (!document.documentElement.hasAttribute("data-workspace")) $("#timelineDetail")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      });
      return;
    }
    if (isFutureDate(day.dataset.date)) selectPlanningDate(day.dataset.date, { scroll: true });
    else openDrawer(day.dataset.date);
  }));
}

function renderJournalCalendarLegend() {
  const legend = $("#timelineView .calendar-legend");
  if (!legend) return;
  legend.dataset.mode = calendarViewMode;
  legend.innerHTML = calendarViewMode === "mood"
    ? `<span><i class="legend-mood mood-good">${moodCalendarIcon("很好")}</i>${tr("calendar.moodGood")}</span><span><i class="legend-mood mood-calm">${moodCalendarIcon("平静")}</i>${tr("calendar.moodCalm")}</span><span><i class="legend-mood mood-low">${moodCalendarIcon("低落")}</i>${tr("calendar.moodLow")}</span>`
    : `<span><i class="legend-heat heat-0"></i>${tr("calendar.heatNone")}</span><span><i class="legend-heat heat-1"></i>${tr("calendar.heatLow")}</span><span><i class="legend-heat heat-2"></i>${tr("calendar.heatMedium")}</span><span><i class="legend-heat heat-4"></i>${tr("calendar.heatHigh")}</span>`;
}

var lastShownView = "";
var pendingReviewScatterFocus = "";
function switchToView(view) {
  if (view === "insights" && !hostedCloudMode) return Promise.resolve();
  if (!NAV_PAGES.includes(view) && view !== "habits") return Promise.resolve();
  const previous = lastShownView || document.body.dataset.activeView || "";
  const apply = () => {
    // Scroll while the old page is still laid out: after the class toggles below, reading
    // scrollY / scrolling would force a full style+layout pass in the middle of the switch.
    if (view !== previous && window.scrollY !== 0) window.scrollTo({ top: 0, behavior: "instant" });
    window.LifeLedgerShell.setView(view);
    $$(".view").forEach(section => section.classList.toggle("active", section.id === view + "View"));
    // entrance stagger only right after switching (re-renders inside a page must not replay it)
    const entering = $(`#${view}View`);
    if (entering && !entering.classList.contains("is-entering")) {
      entering.classList.add("is-entering");
      setTimeout(() => entering.classList.remove("is-entering"), 900);
    }
    document.body.dataset.activeView = view;
    lastShownView = view;
    if (view === "week") renderWeeklyWorkspace();
    if (view === "longrange") renderLongRange();
    if (view === "insights") renderInsights();
    if (view === "timeline") void renderTimeline();
    if (view === "review") renderReview();
    if (view === "habits") renderHabitSettings();
    if (view === "ledger") renderLedger();
  };
  // Instant cut like native Mac sidebar apps: the whole-page view transition snapshotted the
  // outgoing page, costing ~0.9 s leaving Insights on a 5K display (measured in system WKWebView).
  apply();
  return Promise.resolve();
}

function applyPortedPageLanguage() {
  $$("[data-analytics-window]").forEach(button => { button.textContent = tr(`review.window${button.dataset.analyticsWindow}`); });
setAria("#insightViewSwitch", languageText("报表视图", "Report view", "Berichtansicht"));
setPlaceholder("#journalQuickNote", languageText("这一天想记下什么？", "Any thoughts for this day?", "Was möchtest du zu diesem Tag notieren?"));
setAria("#journalComposerLabel", languageText("日志", "Note", "Notiz"));
setText("#journalComposerSave", languageText("保存", "Save", "Speichern"));
setAria("#journalModeSwitch", languageText("时间轴内容", "Timeline content", "Zeitleisteninhalt"));
setAria("#analyticsPeriod", tr("review.windowAria"));


setPlaceholder('#habitInspectorForm input[name="name"]', tr("dialog.namePlaceholder"));
setText("#timelineKicker", tr("timeline.kicker"));
setText("#timelineTitle", tr("timeline.title"));
setText("#timelineDescription", tr("timeline.description"));
setAria("#timelinePreviousMonth", tr("timeline.previous"));
setAria("#timelineNextMonth", tr("timeline.next"));
setAria("#previousWorkspaceWeek", tr("week.previous"));
setAria("#nextWorkspaceWeek", tr("week.next"));
setAria("#goalHorizonSwitch", languageText("目标周期", "Goal horizon", "Zielhorizont"));
setText("#inspectorWeekHeading", languageText("周复盘", "Weekly reflection", "Wochenreflexion"));
setPlaceholder("#weeklyOutputText", tr("week.outputPlaceholder"));
setText("#addPeriodTarget", tr("review.addMetric"));
setAria("#analyticsChartMode", tr("review.chartType"));

setText("#addHabitButton", tr("habits.add"));
setText("#weekCompletedTitle", languageText('周日历', 'Week calendar', 'Wochenkalender'));
}

function bootApplication() {
  // Desktop workspace layout of the approved pages (same breakpoint as 858ede8).
  const workspaceMedia = window.matchMedia("(min-width: 761px)");
  const syncWorkspace = () => document.documentElement.toggleAttribute("data-workspace", workspaceMedia.matches);
  workspaceMedia.addEventListener("change", syncWorkspace); syncWorkspace();
  maybeApplyDemoWorkspace();
  maybeRealignDemoInsights();
  maybeClipDemoLedgerFuture();
  initFocusTimer();
  bindEvents();
  initVoiceReflection();
  initJournalTools();
  initDeviceProfile();
  initQuoteSettings();
  initNavOrderSettings();
  initPhotoMemories();
  bindPointerMotion();
  renderAll();
  armReminderClock();
  initializeCloudSync();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => bootApplication());
else bootApplication();
if (location.protocol === "file:") {
  $$('[data-install-app]').forEach(button => { button.hidden = true; });
}
async function initializeCloudSync() {
  if (!cloudMode) {
    setSaveMode("", tr("save.localPreview"));
    return;
  }
  if (cloudProvider === "cloudbase") {
    try {
      await cloudBaseAdapter.initialize();
      const login = await refreshCloudBaseAccount();
      if (!login?.user) {
        markAuthExpired();
        return;
      }
    } catch (error) {
      console.warn("CloudBase initialization failed", error);
      setSaveMode("", tr("save.networkRetry"));
      return;
    }
  }
  await pullCloudState();
  await initializeGoogleCalendar();
  const calendarResult = new URLSearchParams(location.search).get("calendar");
  if (calendarResult) {
    const url = new URL(location.href);
    url.searchParams.delete("calendar");
    history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    if (calendarResult === "connected" && googleCalendar.connected) {
      showToast(tr("calendarSync.connected"));
      void openGoogleCalendarSettings();
    } else if (calendarResult === "denied") {
      showToast(tr("calendarSync.error"));
    }
  }
}
// Local preview (localhost): no service worker, so every open shows the files on disk.
// An old worker left from an earlier preview is removed and the page reloads once by itself.
// Same as Vite/vite-plugin-pwa: the worker only runs on the deployed site.
const isLocalPreview = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if ("serviceWorker" in navigator && isLocalPreview) {
  navigator.serviceWorker.getRegistrations().then(async regs => {
    if (!regs.length) return;
    await Promise.all(regs.map(r => r.unregister()));
    if (window.caches) await Promise.all((await caches.keys()).map(k => caches.delete(k)));
    if (navigator.serviceWorker.controller) reloadAfterSave();
  });
}
if ("serviceWorker" in navigator && location.protocol !== "file:" && !window.__TAURI__ && !isLocalPreview) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
      .then(registration => registration.update())
      .catch(error => console.warn("Service worker registration failed", error));
  });
}

// Monthly reflection grows with its text instead of scrolling inside a small box (user 10/27).
function fitReviewText() {
  const field = $("#reviewText");
  // Class check, not offsetParent: called mid-switch, a layout read here forced a full pass.
  if (!field || !field.closest(".view.active")) return;
  const previousHeight = field.style.height;
  field.style.height = "auto";
  window.LifeLedgerInteraction.afterRender(() => {
    if (!field.isConnected) return;
    if (!field.offsetParent) return () => { field.style.height = previousHeight; };
    const height = field.scrollHeight + 2;
    return () => { field.style.height = `${height}px`; };
  }, "fitReviewText");
}

// Sidebar profile (restored 10/27; first shipped in 858ede8, lost in the 10/18 revert): a display name and photo.
// Local edition: this device only. Sync edition (10/27): stored in the synced records, the same on every device.
// (function declarations + var: this block sits below the boot call, and applyLanguage reads the profile at boot)
var PROFILE_KEY = "life-ledger-device-profile", deviceProfileCache = null, profileUpload = 0;
const { validAvatar, profileFrame } = LifeLedgerCore.preferences;
function profileUpdatedAt(value) {
  const updatedAt = Number(value);
  return Number.isSafeInteger(updatedAt) && updatedAt >= 0 ? updatedAt : 0;
}
function shouldAdoptCloudProfile(remoteProfile, localProfile) {
  if (!remoteProfile) return false;
  const remoteUpdatedAt = profileUpdatedAt(remoteProfile.updatedAt);
  const localUpdatedAt = profileUpdatedAt(localProfile?.updatedAt);
  return !localProfile || remoteUpdatedAt > localUpdatedAt || (remoteUpdatedAt === 0 && localUpdatedAt === 0);
}
function readDeviceProfile(raw) { try { const p = JSON.parse(raw) || {}; return { name: String(p.name || "").trim().slice(0, 60), avatar: validAvatar(p.avatar) ? p.avatar : "", updatedAt: profileUpdatedAt(p.updatedAt) }; } catch { return { name: "", avatar: "", updatedAt: 0 }; } }
// Online edition (user 10/27): name and photo travel with the synced records, so every device shows the same.
// Local edition: they stay on this device as before.
function getDeviceProfile() {
  if (!deviceProfileCache) { deviceProfileCache = readDeviceProfile(localStorage.getItem("life-ledger-device-profile")); try { deviceProfileCache.frame = profileFrame(JSON.parse(localStorage.getItem("life-ledger-device-profile") || "{}").frame); } catch { deviceProfileCache.frame = profileFrame(); } }
  if (cloudMode && state?.profile) { const p = readDeviceProfile(JSON.stringify(state.profile)); return { ...p, frame: profileFrame(state.profile.frame) }; }
  return deviceProfileCache;
}
function adoptCloudProfile(remote, options = {}) {
  if (!cloudMode) return;
  const remoteProfile = remote?.profile ? { ...readDeviceProfile(JSON.stringify(remote.profile)), frame: profileFrame(remote.profile.frame) } : null;
  const localProfile = state.profile ? { ...readDeviceProfile(JSON.stringify(state.profile)), frame: profileFrame(state.profile.frame) } : null;
  if (shouldAdoptCloudProfile(remoteProfile, localProfile)) {
    state.profile = cloneData(remoteProfile);
    saveState({ ...options, skipCloud: true, preserveUpdatedAt: true });
    return;
  }
  const local = deviceProfileCache || getDeviceProfile();
  if (!state.profile && (local.name || local.avatar)) { state.profile = cloneData(local); saveState(options); coreCloud.markSeedPending(); }
}
function placeAvatar(img, frame) { const f = profileFrame(frame); img.style.objectPosition = `${f.x}% ${f.y}%`; img.style.transformOrigin = `${f.x}% ${f.y}%`; img.style.transform = f.zoom > 1 ? `scale(${f.zoom})` : ""; }
function renderDeviceProfile() {
  const deviceProfile = getDeviceProfile();
  const fallback = demoWorkspaceApi()?.isDemoActive(state) ? languageText("于朦胧", "Alan", "Alan") : tr("profileName");
  const name = deviceProfile.name || fallback;
  const fill = node => {
    if (!node) return;
    node.replaceChildren();
    if (deviceProfile.avatar) { const img = new Image(); img.src = deviceProfile.avatar; img.alt = ""; img.draggable = false; placeAvatar(img, deviceProfile.frame); node.append(img); node.classList.add("has-photo"); }
    else if (deviceProfile.name) { node.textContent = Array.from(deviceProfile.name)[0].toLocaleUpperCase(); node.classList.remove("has-photo"); }
    else { node.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 4.5h11a2 2 0 0 1 2 2v13H8a2 2 0 0 1-2-2v-13Z"/><path d="M8 4.5v15M11 9h5m-5 4h5"/></svg>'; node.classList.remove("has-photo"); }
  };
  fill($("#profileDialogAvatar"));
  window.LifeLedgerShell?.notify();
  setText("#profileChoosePhoto", languageText(deviceProfile.avatar ? "更换头像" : "选择头像", deviceProfile.avatar ? "Change photo" : "Choose photo", deviceProfile.avatar ? "Bild ändern" : "Bild auswählen"));
  setText("#profileRemovePhoto", languageText("移除", "Remove", "Entfernen"));
  if (cloudMode) setText("#profileDeviceNote", languageText("名称和头像随云端同步，所有设备显示一样。拖动照片调整位置，滑块放大缩小。", "Name and photo sync through your cloud, so every device shows the same. Drag the photo to move it; use the slider to zoom.", "Name und Bild werden über deine Cloud synchronisiert. Ziehe das Bild zum Verschieben, der Regler zoomt."));
  else setText("#profileDeviceNote", languageText("名称和头像只保存在这台设备上，不会改动登录账户或同步的记录。拖动照片调整位置，滑块放大缩小。PNG、JPEG 或 WebP，最大 5 MB。", "Name and photo stay on this device; they do not change your sign-in or synced records. Drag the photo to move it; use the slider to zoom. PNG, JPEG or WebP, up to 5 MB.", "Name und Bild bleiben auf diesem Gerät; Anmeldung und synchronisierte Einträge bleiben unverändert. PNG, JPEG oder WebP, bis 5 MB."));
  const input = $("#profileDisplayName");
  if (input) { input.placeholder = fallback; if (document.activeElement !== input) input.value = deviceProfile.name; }
  if ($("#profileRemovePhoto")) $("#profileRemovePhoto").hidden = !deviceProfile.avatar;
  const zoom = $("#profilePhotoZoom");
  if (zoom) { zoom.closest("label").hidden = !deviceProfile.avatar; zoom.value = String(deviceProfile.frame.zoom); zoom.setAttribute("aria-label", languageText("缩放头像", "Zoom photo", "Bild zoomen")); }
}
function saveDeviceProfile(next) {
  next = { name: next.name || "", avatar: next.avatar || "", frame: profileFrame(next.frame), updatedAt: Date.now() };
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); }
  catch { setText("#profileFeedback", languageText("无法保存，请检查设备存储空间。", "Could not save. Check device storage.", "Speichern fehlgeschlagen. Gerätespeicher prüfen.")); return; }
  deviceProfileCache = next;
  if (cloudMode) { state.profile = cloneData(next); saveState(); }
  renderDeviceProfile();
}
async function chooseProfilePhoto(file) {
  const current = ++profileUpload;
  setText("#profileFeedback", "");
  if (!file) return;
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    setText("#profileFeedback", languageText("请选择不超过 5 MB 的 PNG、JPEG 或 WebP 图片。", "Choose a PNG, JPEG or WebP image up to 5 MB.", "Bitte PNG, JPEG oder WebP bis 5 MB auswählen.")); return;
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    if (current !== profileUpload) return;
    if (img.naturalWidth * img.naturalHeight > 25000000) throw new Error("image too large");
    const scale = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas"); canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d"); ctx.fillStyle = "#e4edf4"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let avatar = canvas.toDataURL("image/jpeg", 0.82);
    if (!validAvatar(avatar)) avatar = canvas.toDataURL("image/jpeg", 0.6);
    if (!validAvatar(avatar)) throw new Error("invalid image");
    saveDeviceProfile({ ...getDeviceProfile(), avatar, frame: profileFrame() });
  } catch {
    if (current === profileUpload) setText("#profileFeedback", languageText("图片无法读取，原头像已保留。请换一张较小的图片。", "Could not read this image. Your previous photo is unchanged. Try a smaller image.", "Bild nicht lesbar. Das bisherige Bild bleibt. Bitte ein kleineres Bild wählen."));
  } finally { URL.revokeObjectURL(url); $("#profilePhotoFile").value = ""; }
}
function initDeviceProfile() {
  const dialog = $("#profileDialog");
  if (!dialog) return;
  $("#profileEditButton").addEventListener("click", () => { renderDeviceProfile(); setText("#profileFeedback", ""); dialog.showModal(); });
  $("#profileDisplayName").addEventListener("input", event => saveDeviceProfile({ ...getDeviceProfile(), name: event.target.value.trim().slice(0, 60) }));
  $("#profileChoosePhoto").addEventListener("click", () => $("#profilePhotoFile").click());
  $("#profilePhotoFile").addEventListener("change", event => void chooseProfilePhoto(event.target.files[0]));
  $("#profileRemovePhoto").addEventListener("click", () => { ++profileUpload; saveDeviceProfile({ ...getDeviceProfile(), avatar: "", frame: profileFrame() }); $("#profileChoosePhoto").focus(); });
  // Framing like the photo wall: drag the large preview to move, slider (or wheel / arrow keys) to zoom.
  const stage = $("#profileDialogAvatar"), live = frame => { const img = stage.querySelector("img"); if (img) placeAvatar(img, frame); const side = $("#sidebarAvatar img"); if (side) placeAvatar(side, frame); };
  let drag = null;
  stage.addEventListener("pointerdown", event => { const p = getDeviceProfile(); if (!p.avatar) return; stage.setPointerCapture(event.pointerId); drag = { x: event.clientX, y: event.clientY, frame: { ...p.frame } }; });
  stage.addEventListener("pointermove", event => {
    if (!drag || !stage.hasPointerCapture(event.pointerId)) return;
    const r = stage.getBoundingClientRect(), k = 100 / (r.width * drag.frame.zoom);
    drag.next = profileFrame({ ...drag.frame, x: drag.frame.x - (event.clientX - drag.x) * k, y: drag.frame.y - (event.clientY - drag.y) * k });
    live(drag.next);
  });
  const endDrag = () => { if (drag?.next) saveDeviceProfile({ ...getDeviceProfile(), frame: drag.next }); drag = null; };
  stage.addEventListener("pointerup", endDrag); stage.addEventListener("pointercancel", endDrag);
  stage.addEventListener("wheel", event => { const p = getDeviceProfile(); if (!p.avatar) return; event.preventDefault(); saveDeviceProfile({ ...p, frame: { ...p.frame, zoom: p.frame.zoom - event.deltaY * 0.004 } }); }, { passive: false });
  stage.addEventListener("keydown", event => {
    const p = getDeviceProfile(), d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[event.key];
    if (!p.avatar || !d) return; event.preventDefault();
    saveDeviceProfile({ ...p, frame: { ...p.frame, x: p.frame.x + d[0], y: p.frame.y + d[1] } });
  });
  $("#profilePhotoZoom").addEventListener("input", event => { const p = getDeviceProfile(); live({ ...p.frame, zoom: Number(event.target.value) }); });
  $("#profilePhotoZoom").addEventListener("change", event => { const p = getDeviceProfile(); saveDeviceProfile({ ...p, frame: { ...p.frame, zoom: Number(event.target.value) } }); });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  window.addEventListener("storage", event => { if (event.key === PROFILE_KEY) { deviceProfileCache = readDeviceProfile(event.newValue); renderDeviceProfile(); } });
  renderDeviceProfile();
}

// Settings → quotes (user 10/27): automatic library, or your own list (one = always, several = daily rotation).
function initQuoteSettings() {
  const mode = $("#quoteModeSelect"), box = $("#settingsQuotes"), text = $("#customQuotesText");
  if (!mode || !text) return;
  const sync = () => {
    const q = state.quoteSettings || { mode: "auto", items: [] };
    mode.value = q.mode === "custom" ? "custom" : "auto";
    box.hidden = mode.value !== "custom";
    if (document.activeElement !== text) text.value = (q.items || []).map(item => item.source ? `${item.text}——${item.source}` : item.text).join("\n");
  };
  const store = () => {
    state.quoteSettings = { mode: mode.value === "custom" ? "custom" : "auto", items: parseCustomQuotes(text.value) };
    box.hidden = mode.value !== "custom";
    saveState();
    applyLanguage();
  };
  mode.addEventListener("change", () => { store(); if (mode.value === "custom") text.focus(); });
  let timer = 0;
  text.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(store, 250); });
  text.addEventListener("blur", () => { clearTimeout(timer); store(); });
  $("#settingsButton").addEventListener("click", sync);
}

// Settings → page order: Today, Week, Horizon, Timeline, Insights, Money, Review; Habits stays last.
const coreNavigation = LifeLedgerCore.navigation;
function navOrder() { return coreNavigation.navOrder(coreNavigation.readSavedOrder(localStorage), NAV_PAGES, hostedCloudMode); }
function demoNoticeFacts() {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return { demo: false, demoPreview: false, demoMessage: "", demoClear: "", demoReset: "" };
  const copy = api.demoNoticeCopy(currentLang);
  return { demo: true, demoPreview: previewName === api.DEMO_PREVIEW_ID, demoMessage: copy.message, demoClear: copy.clear, demoReset: copy.previewReset };
}
// What the React shell (ui/shell) shows from state still owned here.
window.LifeLedgerShellFacts = () => {
  const profile = getDeviceProfile(), quote = quoteFor(1), order = navOrder();
  return {
    lang: currentLang, hosted: hostedCloudMode, cloudbase: cloudProvider === "cloudbase",
    name: profile.name || (demoWorkspaceApi()?.isDemoActive(state) ? languageText("于朦胧", "Alan", "Alan") : tr("profileName")),
    hasName: Boolean(profile.name), avatar: profile.avatar, fx: profile.frame.x, fy: profile.frame.y, fz: profile.frame.zoom,
    quoteText: quote.text, quoteSource: quote.source || "", saveMode: lastSaveMode, saveText: profileSaveModeText(),
    order: order.join(), tabs: coreNavigation.phoneTabs(coreNavigation.readSavedOrder(localStorage), order).join(),
    saveBadge: lastSaveText, saveTitle: saveModeTitle(), year: cursor.getFullYear(), month: cursor.getMonth(),
    ...demoNoticeFacts(),
  };
};
function renderNavOrderSettings() {
  const list = $("#navOrderList");
  if (!list) return;
  const order = navOrder(), up = languageText("上移", "Move up", "Nach oben"), down = languageText("下移", "Move down", "Nach unten");
  list.innerHTML = order.map((id, i) => `<li data-id="${id}"><span>${escapeHtml(tr(`nav.${id}`))}</span>
    <button type="button" class="icon-button" data-move="-1" aria-label="${escapeHtml(up)} · ${escapeHtml(tr(`nav.${id}`))}" ${i === 0 ? "disabled" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg></button>
    <button type="button" class="icon-button" data-move="1" aria-label="${escapeHtml(down)} · ${escapeHtml(tr(`nav.${id}`))}" ${i === order.length - 1 ? "disabled" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></li>`).join("");
}
function initNavOrderSettings() {
  const list = $("#navOrderList");
  if (!list) return;
  list.addEventListener("click", event => {
    const button = event.target.closest("[data-move]");
    if (!button) return;
    const id = button.closest("li").dataset.id, order = coreNavigation.move(navOrder(), id, Number(button.dataset.move));
    try { localStorage.setItem(coreNavigation.NAV_ORDER_KEY, JSON.stringify(order)); } catch {}
    notePrefChange();
    window.LifeLedgerShell.notify();
    renderNavOrderSettings();
    list.querySelector(`li[data-id="${id}"] [data-move="${button.dataset.move}"]:not(:disabled)`)?.focus();
  });
  $("#settingsButton").addEventListener("click", renderNavOrderSettings);
}

// Daily review (user 10/27): dictation in every edition, and a larger pop-out to read and write the whole entry.
function dictateInto(field, button) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!field || field.disabled) return;
  if (voiceReflection) { voiceReflection.setContext({ date: isoDate(new Date()), isToday: true, disabled: false }); voiceReflection.open(); voiceTarget = text => appendToField(field, text); return; }
  if (!Speech) { showToast(languageText("这个浏览器不支持语音输入，可用 Safari 或 Chrome", "This browser has no dictation — try Safari or Chrome", "Dieser Browser kann nicht diktieren — Safari oder Chrome versuchen")); return; }
  if (button.recognition) { button.recognition.stop(); return; }
  const recognition = new Speech();
  recognition.lang = { zh: "zh-CN", de: "de-DE" }[currentLang] || "en-US";
  recognition.interimResults = false;
  recognition.continuous = true;
  recognition.onresult = event => { const text = [...event.results].slice(event.resultIndex).filter(r => r.isFinal).map(r => r[0].transcript).join(""); if (text.trim()) appendToField(field, text); };
  recognition.onerror = event => { if (event.error !== "aborted") showToast(languageText("没有听清，请再试一次", "Didn't catch that — try again", "Nicht verstanden — bitte noch einmal")); };
  recognition.onend = () => { button.recognition = null; button.classList.remove("is-listening"); };
  button.recognition = recognition;
  recognition.start();
  button.classList.add("is-listening");
}
function initJournalTools() {
  const note = $("#homeDayNote"), dialog = $("#journalPopout"), big = $("#journalPopoutText");
  const dictate = $("#journalDictate");
  if (!note || !dialog) return;
  const label = () => {
    const d = languageText("语音记录", "Dictate", "Diktieren"), o = languageText("展开查看全文", "Open larger", "Größer öffnen");
    [dictate, $("#journalPopoutDictate")].forEach(b => { b?.setAttribute("aria-label", d); b?.setAttribute("title", d); });
    $("#journalPopoutButton")?.setAttribute("aria-label", o); $("#journalPopoutButton")?.setAttribute("title", o);
  };
  label();
  // the hosted voice button (transcribe + refine) stays; the plain mic covers local and offline use
  if (!$("#voiceReflectionButton")?.hidden) dictate.hidden = true;
  dictate.addEventListener("click", () => dictateInto(note, dictate));
  $("#journalPopoutDictate").addEventListener("click", event => dictateInto(big, event.currentTarget));
  $("#journalPopoutButton").addEventListener("click", () => {
    label();
    big.value = note.value; big.disabled = note.disabled; big.placeholder = note.placeholder;
    setText("#journalPopoutDate", formatDateChip(parseDate(selectedPlanningDate)));
    dialog.showModal();
    if (!big.disabled) { big.focus(); big.setSelectionRange(big.value.length, big.value.length); }
  });
  const overflow = () => {
    const over = note.scrollHeight > note.clientHeight + 2;
    note.classList.toggle("is-overflowing", over);
    $("#journalPopoutButton").classList.toggle("is-hinting", over);
  };
  note.addEventListener("input", overflow);
  note.addEventListener("blur", () => { note.scrollTop = 0; overflow(); });
  new ResizeObserver(overflow).observe(note);
  window.addEventListener("life-ledger-rendered", overflow);
  big.addEventListener("input", () => { note.value = big.value; note.dispatchEvent(new Event("input", { bubbles: true })); });
  dialog.addEventListener("close", () => { $("#journalPopoutDictate").recognition?.stop(); renderHomeJournal(); });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
}

// Settings (user 10/22): appearance + font live here instead of the top bar; local data can be wiped to start fresh.
function initSettingsDialog() {
  const dialog = $("#settingsDialog");
  if (!dialog) return;
  const localOnly = !hostedCloudMode && desktopMode !== "tauri-local";
  const macLocal = desktopMode === "tauri-local";
  const label = () => {
    const qm = $("#quoteModeSelect");
    if (qm) { qm.options[0].text = languageText("自动", "Automatic", "Automatisch"); qm.options[1].text = languageText("自定义", "My own", "Eigene"); }
    $("#customQuotesText")?.setAttribute("placeholder", languageText("每行一条。出处写在 —— 后面，例如：\n慎终如始，则无败事。——《道德经》", "One per line. Put the source after —, e.g.\nWell begun is half done. — Aristotle", "Eins pro Zeile. Quelle nach —, z. B.\nAller Anfang ist schwer. — Sprichwort"));
  };
  $("#settingsButton").addEventListener("click", () => {
    label();
    $("#settingsClearLocal").hidden = !localOnly;
    $("#settingsRestoreLocal").hidden = !localOnly || !stateStorage.getItem(LOCAL_BACKUP_KEY);
    $("#settingsLoadDemo").hidden = true; // sample entry parked (user 12/01); loadMacSample + showcase URL kept for a future "try it" button
    $("#settingsRestoreLocal").hidden = !(localOnly || macLocal) || !stateStorage.getItem(LOCAL_BACKUP_KEY);
    $("#settingsClearLocal").hidden = !(localOnly || macLocal);
    pulseModalDialog(dialog);
    dialog.showModal();
  });
  $("#settingsBackup").addEventListener("click", () => { dialog.close(); openBackupDialog(); });
  $("#settingsHealthImport")?.addEventListener("click", () => { dialog.close(); window.LifeLedgerHealth?.pickAndImport(text => { if (text) showToast(text); }); });
  const version = document.querySelector('script[src*="app.js?v="]')?.getAttribute("src").split("v=")[1];
  if (version) setText("#settingsVersion", `Life Ledger ${version}`);
  // In the Mac app the line names the app's own version too (3.0 = the Mac app with the sync edition).
  void window.__TAURI__?.app?.getVersion?.().then(mac => setText("#settingsVersion", `Life Ledger for Mac ${mac} · ${languageText("页面", "page", "Seite")} ${version}`)).catch(() => {});
  // Mac app: in-app updates (3.0.2+). The app also checks by itself at launch and once a day.
  const checkUpdates = $("#settingsCheckUpdates");
  if (checkUpdates && window.__TAURI__?.core?.invoke) {
    checkUpdates.hidden = false;
    const label = () => setText("#settingsCheckUpdates", languageText("检查更新", "Check for updates", "Nach Updates suchen"));
    label(); dialog.addEventListener("toggle", label);
    checkUpdates.addEventListener("click", () => { void window.__TAURI__.core.invoke("check_for_updates").catch(() => {}); });
  }
  initModeSwitch(dialog);
  $("#settingsInstallApp").addEventListener("click", () => dialog.close(), true);
  $("#settingsLoadDemo").addEventListener("click", () => {
    if (macLocal) { loadMacSample(); return; }
    localStorage.removeItem(demoDismissedStorageKey());
    stateStorage.removeItem(STORAGE_KEY);
    reloadAfterSave();
  });
  $("#settingsRestoreLocal").addEventListener("click", async () => {
    let backup;
    try { backup = JSON.parse(stateStorage.getItem(LOCAL_BACKUP_KEY) || "null"); } catch { backup = null; }
    if (!backup?.keys) return;
    if (!(await appConfirm(languageText("用之前的记录替换当前的示例数据？", "Replace the sample data with your earlier records?", "Beispieldaten durch deine früheren Einträge ersetzen?")))) return;
    if (macLocal) { removeLocalKeys(); await removeDemoWallPhotos(); } else wipeLocalRecords();
    Object.entries(backup.keys).forEach(([key, value]) => stateStorage.setItem(key, value));
    localStorage.setItem(demoDismissedStorageKey(), "1"); // never re-seed over restored records
    stateStorage.removeItem(LOCAL_BACKUP_KEY);
    reloadAfterSave();
  });
  $("#settingsClearLocal").addEventListener("click", async () => {
    if (!(await appConfirm(languageText(
      "确定清除这台设备上的全部记录？此操作不能撤销。需要的话先用「导入与导出」备份。",
      "Clear every record on this device? This cannot be undone. Export a backup first if you need one.",
      "Alle Einträge auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen. Bei Bedarf vorher sichern.")))) return;
    lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).forEach(key => stateStorage.removeItem(key));
    localStorage.setItem(demoDismissedStorageKey(), "1"); // start blank: never re-seed the sample
    localStorage.setItem(LOCAL_EDITION_KEY, "wipe");      // photos are removed on the next boot, see maybeApplyDemoWorkspace
    reloadAfterSave();
  });
}

// Mac app: the sample is only ever loaded on request, never over real records (hasMeaningfulUserData guards the offer).
// Whatever this window held goes into the same restorable backup key the web edition uses.
async function loadMacSample() {
  const api = demoWorkspaceApi();
  if (!api || api.hasMeaningfulUserData(state)) return;
  if (!(await appConfirm(languageText("载入三个月的虚构示例？之后可以在「设置」里换回现在的内容。",
    "Load the fictional three-month sample? You can switch back in Settings.",
    "Das erfundene Drei-Monats-Beispiel laden? In den Einstellungen kannst du zurückwechseln.")))) return;
  const saved = Object.fromEntries(lifeLedgerStorageKeys()
    .filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).map(key => [key, stateStorage.getItem(key)]));
  try { stateStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify({ savedAt: new Date().toISOString(), keys: saved })); }
  catch { return; }
  removeLocalKeys();
  const demoAnchor = api.demoSeedAnchor?.(new Date()) ?? new Date();
  const demoState = api.buildDemoWorkspace({ now: demoAnchor, lang: currentLang, seedHabits: cloneData(seed.habits) });
  if (window.LifeLedgerLedger?.buildDemoSample) {
    demoState.ledger = window.LifeLedgerLedger.buildDemoSample({
      now: demoAnchor,
      realToday: isoDate(new Date()),
      lang: currentLang,
      contentSeed: demoState.meta?.demo?.contentSeed,
    });
    const habitIds = (demoState.habits || []).map(h => h.id);
    window.LifeLedgerLedger.alignDemoMoodWithSpend?.(demoState.logs, demoState.ledger, demoAnchor);
    window.LifeLedgerLedger.alignDemoMoodWithBudgetOverspend?.(demoState.logs, demoState.ledger, demoAnchor);
    window.LifeLedgerLedger.alignDemoHabitCompletionWithSpend?.(demoState.logs, demoState.ledger, habitIds, demoAnchor);
    demoState.focusSessions = window.LifeLedgerLedger.alignDemoFocusWithSpend?.(
      demoState.focusSessions,
      demoState.ledger,
      demoAnchor,
    ) ?? demoState.focusSessions;
  }
  state = { ...cloneData(seed), ...demoState };
  saveState();
  reloadAfterSave();
}
window.LifeLedgerLoadMacSample = () => { if (desktopMode === "tauri-local") loadMacSample(); };

// Settings → switch between the local edition and the sync edition (user 10/28: easy for people upgrading).
// Mac app: back to its launcher (local or your own cloud). Browser: open the other edition; records do not move
// by themselves, so the dialog offers a backup first and says how to bring them over.
var CLOUD_URL_KEY = "life-ledger-cloud-url";
function initModeSwitch(settings) {
  const dialog = $("#modeDialog"), button = $("#settingsSwitchMode");
  if (!dialog || !button) return;
  const mac = Boolean(window.__TAURI__?.core?.invoke) && document.documentElement.classList.contains("ll-mac");
  const toCloud = () => !cloudMode;
  const label = () => {
    setText("#settingsSwitchLabel", toCloud() ? languageText("切换到同步模式", "Switch to sync mode", "Zum Sync-Modus wechseln") : languageText("切换到本机模式", "Switch to local mode", "Zum lokalen Modus wechseln"));
    setText("#settingsSwitchHelp", mac ? languageText("回到启动窗口，选择本机或你自己的云端", "Back to the start window: this Mac or your own cloud", "Zurück zum Startfenster: dieser Mac oder deine eigene Cloud")
      : toCloud() ? languageText("连接你自己部署的云端，所有设备同步", "Connect your own deployment and sync every device", "Mit deiner eigenen Bereitstellung verbinden, alle Geräte synchron")
      : languageText("只在这台设备上使用，不连接云端", "Use it on this device only, without the cloud", "Nur auf diesem Gerät nutzen, ohne Cloud"));
  };
  label();
  settings.addEventListener("close", label);
  settings.addEventListener("toggle", label);
  button.addEventListener("click", () => {
    settings.close();
    if (mac) { void window.__TAURI__.core.invoke("switch_workspace").catch(() => {}); return; }
    const cloud = toCloud(), guide = currentLang === "zh" ? "self-hosting.zh-CN.md" : "self-hosting.md";
    setText("#modeDialogTitle", cloud ? languageText("切换到同步模式", "Switch to sync mode", "Zum Sync-Modus wechseln") : languageText("切换到本机模式", "Switch to local mode", "Zum lokalen Modus wechseln"));
    setText("#modeIntro", cloud
      ? languageText("同步模式打开你自己部署的 Life Ledger：用邮箱验证码登录，手机、电脑和 Mac 应用看到同一份记录。", "Sync mode opens your own Life Ledger deployment: sign in with an email code and your phone, computer and Mac app share the same records.", "Der Sync-Modus öffnet deine eigene Life-Ledger-Bereitstellung: mit E-Mail-Code anmelden, Handy, Computer und Mac-App teilen dieselben Einträge.")
      : languageText("本机模式不连接云端，记录只保存在这台设备的浏览器里。", "Local mode does not use the cloud; records stay in this device's browser.", "Der lokale Modus nutzt keine Cloud; Einträge bleiben im Browser dieses Geräts."));
    setText("#modeNote", cloud
      ? languageText("记录不会自动带过去：先导出备份，打开同步版后在 设置 → 导入与导出 里导入。", "Records do not move by themselves: export a backup first, then import it in the sync edition under Settings → Import & export.", "Einträge wandern nicht von selbst: zuerst ein Backup exportieren, dann in der Sync-Version unter Einstellungen → Import & Export importieren.")
      : languageText("云端记录不会被删除。想在本机版继续用：先导出备份，打开本机版后导入。", "Your cloud records are not deleted. To continue locally: export a backup first, then import it in the local edition.", "Deine Cloud-Einträge bleiben erhalten. Lokal weitermachen: zuerst ein Backup exportieren, dann in der lokalen Version importieren."));
    const note = $("#modeNote");
    if (cloud) { const a = document.createElement("a"); a.href = `https://github.com/zubin-li/life-ledger-deep-review/blob/main/docs/${guide}`; a.target = "_blank"; a.rel = "noopener"; a.textContent = languageText(" 还没有云端？看部署教程", " No cloud yet? Read the setup guide", " Noch keine Cloud? Zur Anleitung"); note.append(a); }
    $("#modeUrlField").hidden = !cloud;
    $("#modeUrl").value = localStorage.getItem(CLOUD_URL_KEY) || "";
    setText("#modeFeedback", "");
    setText("#modeBackup", languageText("先导出备份", "Export a backup first", "Zuerst Backup exportieren"));
    setText("#modeGo", cloud ? languageText("打开同步版", "Open sync edition", "Sync-Version öffnen") : languageText("打开本机版", "Open local edition", "Lokale Version öffnen"));
    dialog.showModal();
  });
  $("#modeBackup").addEventListener("click", () => { dialog.close(); openBackupDialog(); });
  $("#modeGo").addEventListener("click", () => {
    if (!toCloud()) { location.assign("https://zubin-li.github.io/life-ledger-deep-review/?mode=local"); return; }
    let url;
    try { url = new URL($("#modeUrl").value.trim()); } catch { url = null; }
    const local = url && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    if (!url || !(url.protocol === "https:" || local) || url.username || url.password) {
      setText("#modeFeedback", languageText("请输入以 https:// 开头的完整地址。", "Enter a full address starting with https://.", "Bitte eine vollständige Adresse mit https:// eingeben.")); return;
    }
    localStorage.setItem(CLOUD_URL_KEY, url.origin + url.pathname);
    location.assign(url.href);
  });
}

// Cloud edition (user 10/28): the Today layout, weather city and similar view choices travel with the records,
// so the browser, the phone and the Mac app look the same. Local edition: they stay on the device as before.
// Stored as the raw localStorage strings under state.prefs; theme, font and language stay per device.
function syncedPrefKeys() {
  return ["life-ledger-web-today-cards-v4", "life-ledger-weather-city", "life-ledger-heatmap-palette", "life-ledger-freq-habit", "life-ledger-nav-order", "life-ledger-calendar-view",
    "life-ledger-wall-prefs", "life-ledger-wall-prefs-2", "life-ledger-wall-prefs-3", "life-ledger-photo-frames"];
}
function localPrefs({ seed = false } = {}) {
  const prefs = {};
  for (const key of syncedPrefKeys()) {
    const value = localStorage.getItem(key);
    if (value == null) continue;
    // Never share an untouched default layout as if it were a choice.
    if (seed && key === "life-ledger-web-today-cards-v4" && window.LifeLedgerTodayCards?.isDefault?.() !== false) continue;
    prefs[key] = value;
  }
  return prefs;
}
function notePrefChange() {
  if (!cloudMode || typeof state === "undefined") return;
  state.prefs = localPrefs();
  saveState();
}
function applyCloudPrefs(options = {}) {
  if (!cloudMode) return;
  window.LifeLedgerCloudPulled = true;
  window.LifeLedgerTodayWidgets?.syncWalls?.();
  const remote = state.prefs;
  if (!remote || typeof remote !== "object") {
    // First device after the update: share only what the user actually chose here. The browser is the reference
    // (user 10/28), so the Mac app never seeds: it waits for the browser's choices.
    if (window.__TAURI__) return;
    const seed = localPrefs({ seed: true });
    if (Object.keys(seed).length) { state.prefs = seed; saveState(options); coreCloud.markSeedPending(); }
    return;
  }
  let changed = false;
  for (const key of syncedPrefKeys()) {
    if (typeof remote[key] === "string" && localStorage.getItem(key) !== remote[key]) {
      try { localStorage.setItem(key, remote[key]); changed = true; } catch {}
    }
  }
  if (!changed) return;
  calendarViewMode = localStorage.getItem(CALENDAR_VIEW_KEY) === "heatmap" ? "heatmap" : "mood";
  window.LifeLedgerShell.reload();
  window.LifeLedgerTodayCards?.reload?.();
  window.LifeLedgerTodayWidgets?.reload?.();
  renderAll();
}
window.LifeLedgerPrefs = { keys: syncedPrefKeys, changed: () => notePrefChange() };
