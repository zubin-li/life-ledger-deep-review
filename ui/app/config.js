// Moved from ui/legacy/01-config.js, ui/legacy/02-i18n.js, ui/legacy/03-runtime.js, ui/legacy/06-data-sync-merge.js (the old public/app.js).
let STORAGE_KEY, LANGUAGE_KEY, LANGUAGE_PREFERENCE_KEY, THEME_KEY, SIDEBAR_KEY, CALENDAR_VIEW_KEY, REMINDER_KEY, RESTORE_SAFETY_KEY, LOCAL_EDITION_KEY, LOCAL_EDITION, LOCAL_BACKUP_KEY, KEEP_ON_CLEAR, FOCUS_ACTIVE_KEY, BACKUP_FORMAT, BACKUP_SCHEMA_VERSION, MAX_IMPORT_BYTES, NAV_PAGES, DEMO_PREVIEW_SLUG, cloneData, createId, seed, STARTER_PACK_VERSION, coreStore, coreCloud, stateStorage, i18n, dailyQuoteLibrary, monthNames, supportedLanguages, requestedLanguage, currentLang, selectedDate, selectedPlanningDate, selectedReviewWeek, selectedFocusReviewMonth, selectedWorkspaceWeek, calendarViewMode, previewName, dayPlanPrototype, searchParams, requestedMode, desktopMode, cloudBaseConfigured, deploymentMode, hostedCloudMode, cloudProvider, photosEnabled, cloudMode, cloudBaseAdapter, desktopBridge, desktopNativeBackup, androidNativeBackup, themeChoice, reminderSettings, systemTheme, clearSyncConflictRecord, clearSyncConflictStorageBlock, conflictRecoveryDownloadName, conflictRecoveryStorageFallbackActive, readSyncConflictRecord, syncConflictRecordPendingRemote;
// Data, storage keys and cloud sync live in the data core (core/, built to public/core.js).

// Saves reach IndexedDB in the background; let them land before the page goes away.
export function reloadAfterSave() {
  Promise.resolve(stateStorage.flush?.()).finally(() => location.reload());
}
export function lifeLedgerStorageKeys() {
  return [...new Set([...Object.keys(localStorage), ...(stateStorage.keys?.() || [])])];
}
// Removes every local record (logs, goals, photos, widget state, sample flags); keeps appearance + language.
export function wipeLocalRecords() {
  lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).forEach(key => stateStorage.removeItem(key));
  // The photo walls are the only IndexedDB stores. Runs at boot, before the walls open them, so the
  // delete is never blocked by an open connection (a blocked delete would stall every later one).
  ["", "-2", "-3"].forEach(suffix => indexedDB.deleteDatabase(`life-ledger-wall${suffix}`));
  indexedDB.deleteDatabase(`life-ledger-photos${window.LifeLedgerStorageSuffix || ""}`); // day photos of the local edition
  indexedDB.deleteDatabase(`life-ledger-insights${window.LifeLedgerStorageSuffix || ""}`); // insight originals of the local edition
}
// Mac app: the sample only ever replaces localStorage records; the user's own photo walls (IndexedDB) stay.
export function removeLocalKeys() {
  lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).forEach(key => stateStorage.removeItem(key));
}
export function removeDemoWallPhotos() {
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


const tr = (path, vars = {}) => LifeLedgerCore.i18n.translate(currentLang, path, vars);


// The state object is owned by the data core; `state` here is a live view of it (assigning replaces it there).

let cursor = new Date();

let editingHabitId = null;

let focusReviewScope = "week";

let weekNavPulse = false;

let dayPlanRoutinesExpanded = false;

let selectedAnalyticsHabitIds = [];

let analyticsChartType = "line";

// Confirmation / notice: the Mac app injects native sheets (window.appConfirm/appAlert) before this script runs;
// the browser keeps its own dialogs.

let cloudBaseLoginState = null;

let deferredInstallPrompt = null;

let reminderTimer = null;

let voiceReflection = null;

let photoMemories = null;

const calendarPhotosByDate = new Map();

const calendarPhotoLoadedMonths = new Set();

const calendarPhotoLoadingMonths = new Set();

let timelineCursor = new Date();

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

let pendingImport = null;

let pendingMediaImport = null;

let backupImportView = null;
 // { name, badge, summary } or { error } for the backup dialog
let backupRestoring = "";
 // progress label while a restore copies photos
let persistenceRequested = false;

let demoLanguageSynced = null;
 // reconcile once on boot too (a stale stored tag stranded old-language text)


const $ = (selector, root = document) => root.querySelector(selector);

const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// The sync engine lives in core/sync.js; these are the conflict-record helpers the backup dialog uses.

export function init() {
  ({ STORAGE_KEY, LANGUAGE_KEY, LANGUAGE_PREFERENCE_KEY, THEME_KEY, SIDEBAR_KEY, CALENDAR_VIEW_KEY, REMINDER_KEY,
    RESTORE_SAFETY_KEY, LOCAL_EDITION_KEY, LOCAL_EDITION, LOCAL_BACKUP_KEY, KEEP_ON_CLEAR, FOCUS_ACTIVE_KEY, BACKUP_FORMAT,
    BACKUP_SCHEMA_VERSION, MAX_IMPORT_BYTES, NAV_PAGES, DEMO_PREVIEW_SLUG, cloneData, createId, seed,
    STARTER_PACK_VERSION } = LifeLedgerCore.config);
  coreStore = LifeLedgerCore.store;
  coreCloud = LifeLedgerCore.cloud;
  stateStorage = coreStore.stateStorage;
  ({ i18n, dailyQuoteLibrary, monthNames, supportedLanguages } = LifeLedgerCore.i18n);
  requestedLanguage = new URLSearchParams(location.search).get("lang");
  currentLang = LifeLedgerCore.i18n.initialLanguage({
    search: location.search, stored: localStorage.getItem(LANGUAGE_KEY), explicit: localStorage.getItem(LANGUAGE_PREFERENCE_KEY),
  });
  Object.defineProperty(globalThis, "state", { configurable: true, get: coreStore.getState, set: coreStore.replaceState });
  cursor.setHours(12, 0, 0, 0);
  selectedDate = isoDate(cursor);
  selectedPlanningDate = isoDate(cursor);
  selectedReviewWeek = isoWeekKey(new Date());
  selectedFocusReviewMonth = monthKey(new Date());
  selectedWorkspaceWeek = isoWeekKey(new Date());
  calendarViewMode = localStorage.getItem(CALENDAR_VIEW_KEY) === "heatmap" ? "heatmap" : "mood";
  previewName = DEMO_PREVIEW_SLUG;
  dayPlanPrototype = previewName === "day-plan-calendar-v1";
  searchParams = new URLSearchParams(location.search);
  ({ requestedMode, desktopMode, cloudBaseConfigured, deploymentMode, hostedCloudMode, cloudProvider, photosEnabled } = LifeLedgerCore.config);
  ({ cloudMode, cloudBaseAdapter } = coreCloud);
  desktopBridge = desktopMode === "tauri-local" ? window.LifeLedgerDesktopBridge : null;
  window.appConfirm ||= message => Promise.resolve(window.confirm(message));
  window.appAlert ||= message => Promise.resolve(window.alert(message));
  desktopNativeBackup = Boolean(
    desktopBridge?.saveBackupJson
    && desktopBridge?.openBackupJson
    && desktopBridge?.saveBackupBinary
    && desktopBridge?.openBackupFile,
  );
  androidNativeBackup = Boolean(
    !desktopBridge
    && window.LifeLedgerAndroidBackup?.pickImport
    && window.LifeLedgerAndroidBackup?.pickExport
    && window.__TAURI__?.core?.invoke,
  );
  themeChoice = ["system", "light", "dark"].includes(localStorage.getItem(THEME_KEY)) ? localStorage.getItem(THEME_KEY) : "system";
  reminderSettings = loadReminderSettings();
  timelineCursor.setDate(1);
  timelineCursor.setHours(12, 0, 0, 0);
  systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  ({ clearSyncConflictRecord, clearSyncConflictStorageBlock, conflictRecoveryDownloadName,
    conflictRecoveryStorageFallbackActive, readSyncConflictRecord, syncConflictRecordPendingRemote } = LifeLedgerCore.sync);
}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { reloadAfterSave, lifeLedgerStorageKeys, wipeLocalRecords, removeLocalKeys, removeDemoWallPhotos, colors, moodCalendarIcons, iconCatalog, defaultHabitIcons, iconLabels, tr, calendarPhotosByDate, calendarPhotoLoadedMonths, calendarPhotoLoadingMonths, googleCalendarEvents, googleCalendarLoadedMonths, googleCalendarLoadingMonths, $, $$ };
export const variables = {
  STORAGE_KEY: [() => STORAGE_KEY, value => { STORAGE_KEY = value; }],
  LANGUAGE_KEY: [() => LANGUAGE_KEY, value => { LANGUAGE_KEY = value; }],
  LANGUAGE_PREFERENCE_KEY: [() => LANGUAGE_PREFERENCE_KEY, value => { LANGUAGE_PREFERENCE_KEY = value; }],
  THEME_KEY: [() => THEME_KEY, value => { THEME_KEY = value; }],
  SIDEBAR_KEY: [() => SIDEBAR_KEY, value => { SIDEBAR_KEY = value; }],
  CALENDAR_VIEW_KEY: [() => CALENDAR_VIEW_KEY, value => { CALENDAR_VIEW_KEY = value; }],
  REMINDER_KEY: [() => REMINDER_KEY, value => { REMINDER_KEY = value; }],
  RESTORE_SAFETY_KEY: [() => RESTORE_SAFETY_KEY, value => { RESTORE_SAFETY_KEY = value; }],
  LOCAL_EDITION_KEY: [() => LOCAL_EDITION_KEY, value => { LOCAL_EDITION_KEY = value; }],
  LOCAL_EDITION: [() => LOCAL_EDITION, value => { LOCAL_EDITION = value; }],
  LOCAL_BACKUP_KEY: [() => LOCAL_BACKUP_KEY, value => { LOCAL_BACKUP_KEY = value; }],
  KEEP_ON_CLEAR: [() => KEEP_ON_CLEAR, value => { KEEP_ON_CLEAR = value; }],
  FOCUS_ACTIVE_KEY: [() => FOCUS_ACTIVE_KEY, value => { FOCUS_ACTIVE_KEY = value; }],
  BACKUP_FORMAT: [() => BACKUP_FORMAT, value => { BACKUP_FORMAT = value; }],
  BACKUP_SCHEMA_VERSION: [() => BACKUP_SCHEMA_VERSION, value => { BACKUP_SCHEMA_VERSION = value; }],
  MAX_IMPORT_BYTES: [() => MAX_IMPORT_BYTES, value => { MAX_IMPORT_BYTES = value; }],
  NAV_PAGES: [() => NAV_PAGES, value => { NAV_PAGES = value; }],
  DEMO_PREVIEW_SLUG: [() => DEMO_PREVIEW_SLUG, value => { DEMO_PREVIEW_SLUG = value; }],
  cloneData: [() => cloneData, value => { cloneData = value; }],
  createId: [() => createId, value => { createId = value; }],
  seed: [() => seed, value => { seed = value; }],
  STARTER_PACK_VERSION: [() => STARTER_PACK_VERSION, value => { STARTER_PACK_VERSION = value; }],
  coreStore: [() => coreStore, value => { coreStore = value; }],
  coreCloud: [() => coreCloud, value => { coreCloud = value; }],
  stateStorage: [() => stateStorage, value => { stateStorage = value; }],
  i18n: [() => i18n, value => { i18n = value; }],
  dailyQuoteLibrary: [() => dailyQuoteLibrary, value => { dailyQuoteLibrary = value; }],
  monthNames: [() => monthNames, value => { monthNames = value; }],
  supportedLanguages: [() => supportedLanguages, value => { supportedLanguages = value; }],
  requestedLanguage: [() => requestedLanguage, value => { requestedLanguage = value; }],
  currentLang: [() => currentLang, value => { currentLang = value; }],
  selectedDate: [() => selectedDate, value => { selectedDate = value; }],
  selectedPlanningDate: [() => selectedPlanningDate, value => { selectedPlanningDate = value; }],
  selectedReviewWeek: [() => selectedReviewWeek, value => { selectedReviewWeek = value; }],
  selectedFocusReviewMonth: [() => selectedFocusReviewMonth, value => { selectedFocusReviewMonth = value; }],
  selectedWorkspaceWeek: [() => selectedWorkspaceWeek, value => { selectedWorkspaceWeek = value; }],
  calendarViewMode: [() => calendarViewMode, value => { calendarViewMode = value; }],
  previewName: [() => previewName, value => { previewName = value; }],
  dayPlanPrototype: [() => dayPlanPrototype, value => { dayPlanPrototype = value; }],
  searchParams: [() => searchParams, value => { searchParams = value; }],
  requestedMode: [() => requestedMode, value => { requestedMode = value; }],
  desktopMode: [() => desktopMode, value => { desktopMode = value; }],
  cloudBaseConfigured: [() => cloudBaseConfigured, value => { cloudBaseConfigured = value; }],
  deploymentMode: [() => deploymentMode, value => { deploymentMode = value; }],
  hostedCloudMode: [() => hostedCloudMode, value => { hostedCloudMode = value; }],
  cloudProvider: [() => cloudProvider, value => { cloudProvider = value; }],
  photosEnabled: [() => photosEnabled, value => { photosEnabled = value; }],
  cloudMode: [() => cloudMode, value => { cloudMode = value; }],
  cloudBaseAdapter: [() => cloudBaseAdapter, value => { cloudBaseAdapter = value; }],
  desktopBridge: [() => desktopBridge, value => { desktopBridge = value; }],
  desktopNativeBackup: [() => desktopNativeBackup, value => { desktopNativeBackup = value; }],
  androidNativeBackup: [() => androidNativeBackup, value => { androidNativeBackup = value; }],
  themeChoice: [() => themeChoice, value => { themeChoice = value; }],
  reminderSettings: [() => reminderSettings, value => { reminderSettings = value; }],
  systemTheme: [() => systemTheme, value => { systemTheme = value; }],
  clearSyncConflictRecord: [() => clearSyncConflictRecord, value => { clearSyncConflictRecord = value; }],
  clearSyncConflictStorageBlock: [() => clearSyncConflictStorageBlock, value => { clearSyncConflictStorageBlock = value; }],
  conflictRecoveryDownloadName: [() => conflictRecoveryDownloadName, value => { conflictRecoveryDownloadName = value; }],
  conflictRecoveryStorageFallbackActive: [() => conflictRecoveryStorageFallbackActive, value => { conflictRecoveryStorageFallbackActive = value; }],
  readSyncConflictRecord: [() => readSyncConflictRecord, value => { readSyncConflictRecord = value; }],
  syncConflictRecordPendingRemote: [() => syncConflictRecordPendingRemote, value => { syncConflictRecordPendingRemote = value; }],
  cursor: [() => cursor, value => { cursor = value; }],
  editingHabitId: [() => editingHabitId, value => { editingHabitId = value; }],
  focusReviewScope: [() => focusReviewScope, value => { focusReviewScope = value; }],
  weekNavPulse: [() => weekNavPulse, value => { weekNavPulse = value; }],
  dayPlanRoutinesExpanded: [() => dayPlanRoutinesExpanded, value => { dayPlanRoutinesExpanded = value; }],
  selectedAnalyticsHabitIds: [() => selectedAnalyticsHabitIds, value => { selectedAnalyticsHabitIds = value; }],
  analyticsChartType: [() => analyticsChartType, value => { analyticsChartType = value; }],
  cloudBaseLoginState: [() => cloudBaseLoginState, value => { cloudBaseLoginState = value; }],
  deferredInstallPrompt: [() => deferredInstallPrompt, value => { deferredInstallPrompt = value; }],
  reminderTimer: [() => reminderTimer, value => { reminderTimer = value; }],
  voiceReflection: [() => voiceReflection, value => { voiceReflection = value; }],
  photoMemories: [() => photoMemories, value => { photoMemories = value; }],
  timelineCursor: [() => timelineCursor, value => { timelineCursor = value; }],
  timelineRenderVersion: [() => timelineRenderVersion, value => { timelineRenderVersion = value; }],
  googleCalendar: [() => googleCalendar, value => { googleCalendar = value; }],
  pendingImport: [() => pendingImport, value => { pendingImport = value; }],
  pendingMediaImport: [() => pendingMediaImport, value => { pendingMediaImport = value; }],
  backupImportView: [() => backupImportView, value => { backupImportView = value; }],
  backupRestoring: [() => backupRestoring, value => { backupRestoring = value; }],
  persistenceRequested: [() => persistenceRequested, value => { persistenceRequested = value; }],
  demoLanguageSynced: [() => demoLanguageSynced, value => { demoLanguageSynced = value; }]
};
