// Page runtime set-up: the values the page reads from the data core once at start (storage keys, the cloud
// adapter, the deployment), the local-wipe helpers, the icon tables and the photo/calendar caches. The values
// live in pageState (ui/page.js); initRuntime() fills them before the page runtime's other modules start.
import { pageState } from "./page.js";
import { isoDate, isoWeekKey, monthKey } from "../core/model.js";

// Saves reach IndexedDB in the background; let them land before the page goes away.
export function reloadAfterSave() {
  Promise.resolve(pageState.stateStorage.flush?.()).finally(() => location.reload());
}
export function lifeLedgerStorageKeys() {
  return [...new Set([...Object.keys(localStorage), ...(pageState.stateStorage.keys?.() || [])])];
}
// Removes every local record (logs, goals, photos, widget state, sample flags); keeps appearance + language.
export function wipeLocalRecords() {
  lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !pageState.KEEP_ON_CLEAR.has(key)).forEach(key => pageState.stateStorage.removeItem(key));
  // The photo walls are the only IndexedDB stores. Runs at boot, before the walls open them, so the
  // delete is never blocked by an open connection (a blocked delete would stall every later one).
  ["", "-2", "-3"].forEach(suffix => indexedDB.deleteDatabase(`life-ledger-wall${suffix}`));
  indexedDB.deleteDatabase(`life-ledger-photos${window.LifeLedgerStorageSuffix || ""}`); // day photos of the local edition
  indexedDB.deleteDatabase(`life-ledger-insights${window.LifeLedgerStorageSuffix || ""}`); // insight originals of the local edition
}
// Mac app: the sample only ever replaces localStorage records; the user's own photo walls (IndexedDB) stay.
export function removeLocalKeys() {
  lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !pageState.KEEP_ON_CLEAR.has(key)).forEach(key => pageState.stateStorage.removeItem(key));
}
// Storage that does not answer must not hold up everything that waits for it.
const answered = (otherwise, work) => Promise.race([work, new Promise(done => setTimeout(() => done(otherwise), 5000))]);
// Photos and insight originals of the user's own on this device (the sample's wall photos are "demo-*"). They are
// not part of the records. Anything that cannot be read counts as "yes".
export async function hasOwnMedia() {
  if (pageState.cloudMode) return true; // Cloudflare or CloudBase: its photos are not listed here
  const ns = window.LifeLedgerStorageSuffix || "";
  const names = ["life-ledger-photos", "life-ledger-insights", "life-ledger-wall", "life-ledger-wall-2", "life-ledger-wall-3"];
  const found = await answered([true], Promise.all(names.map(name => new Promise(done => {
    let missing = false;
    const request = indexedDB.open(name + ns);
    request.onupgradeneeded = () => { missing = true; request.transaction.abort(); }; // no such database: do not create it
    request.onerror = event => { event.preventDefault(); done(!missing); };
    request.onsuccess = () => {
      const db = request.result, finish = value => { db.close(); done(value); };
      try {
        const keys = db.transaction(db.objectStoreNames[0]).objectStore(db.objectStoreNames[0]).getAllKeys();
        keys.onsuccess = () => finish(keys.result.some(key => !String(key).startsWith("demo-")));
        keys.onerror = () => finish(true);
      } catch { finish(true); }
    };
  })))).catch(() => [true]);
  return found.includes(true);
}
export function removeDemoWallPhotos() {
  const ns = window.LifeLedgerStorageSuffix || "";
  return answered([], Promise.all(["", "-2", "-3"].map(suffix => new Promise(done => {
    const request = indexedDB.open(`life-ledger-wall${suffix}${ns}`, 1);
    request.onupgradeneeded = () => request.transaction.abort(); // no such wall: do not create it
    request.onerror = event => { event.preventDefault(); done(); };
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction("photos", "readwrite"), store = tx.objectStore("photos");
      const keys = store.getAllKeys();
      keys.onsuccess = () => keys.result.filter(key => String(key).startsWith("demo-")).forEach(key => store.delete(key));
      tx.oncomplete = tx.onerror = tx.onabort = () => { db.close(); done(); };
    };
  })))).catch(() => {});
}
export const colors = {
  sage: { solid: "#6f8f7d", soft: "#dbe6dc" },
  amber: { solid: "#d7a84c", soft: "#f3e5bf" },
  coral: { solid: "#d97861", soft: "#f4d8d0" },
  blue: { solid: "#6e8c98", soft: "#d9e4e7" },
  violet: { solid: "#8b79c6", soft: "#e7e0f4" },
  cyan: { solid: "#4d9db3", soft: "#d9eef3" },
};

export const moodCalendarIcons = {
  低落: '<path d="M4 12a8 8 0 0 1 16 0H4Z"/><path d="M12 4v13a3 3 0 0 0 6 0"/>',
  平静: '<path d="M20 4C10.4 4.5 4.3 9.8 4 19c7.1.8 14.7-3.1 16-15Z"/><path d="M4 21c3.4-7.5 8-11.8 14.4-16"/>',
  很好: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
};

export const iconCatalog = {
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

export const defaultHabitIcons = {
  wake: "sunrise", move: "footprints", protein: "apple", strength: "dumbbell",
  exercise: "running", reading: "book", sleep2330: "bed", hydration: "droplets",
  meditation: "brain", deepwork: "timer", language: "pen",
};

export const iconLabels = {
  zh: { target: "目标", footprints: "步行", sunrise: "早起", alarm: "闹钟", dumbbell: "力量", running: "跑步", bike: "骑行", heart: "健康", bed: "睡眠", apple: "营养", droplets: "饮水", book: "阅读", brain: "冥想", pen: "日记", timer: "专注", moon: "休息" },
  en: { target: "Target", footprints: "Walking", sunrise: "Wake early", alarm: "Alarm", dumbbell: "Strength", running: "Running", bike: "Cycling", heart: "Health", bed: "Sleep", apple: "Nutrition", droplets: "Hydration", book: "Reading", brain: "Mindfulness", pen: "Journal", timer: "Focus", moon: "Rest" },
  de: { target: "Ziel", footprints: "Gehen", sunrise: "Früh aufstehen", alarm: "Wecker", dumbbell: "Kraft", running: "Laufen", bike: "Radfahren", heart: "Gesundheit", bed: "Schlaf", apple: "Ernährung", droplets: "Trinken", book: "Lesen", brain: "Achtsamkeit", pen: "Tagebuch", timer: "Fokus", moon: "Erholung" },
};

export const calendarPhotosByDate = new Map();
export const calendarPhotoLoadedMonths = new Set();
export const calendarPhotoLoadingMonths = new Set();
export const googleCalendarEvents = new Map();
export const googleCalendarLoadedMonths = new Set();
export const googleCalendarLoadingMonths = new Set();
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const pick = (source, names) => Object.fromEntries(names.map(name => [name, source[name]]));

export function initRuntime() {
  const core = globalThis.LifeLedgerCore;
  const config = core.config;
  Object.assign(pageState, pick(config, ["STORAGE_KEY", "LANGUAGE_KEY", "LANGUAGE_PREFERENCE_KEY", "THEME_KEY", "SIDEBAR_KEY",
    "CALENDAR_VIEW_KEY", "REMINDER_KEY", "RESTORE_SAFETY_KEY", "LOCAL_EDITION_KEY", "LOCAL_EDITION", "LOCAL_BACKUP_KEY",
    "KEEP_ON_CLEAR", "FOCUS_ACTIVE_KEY", "MAX_IMPORT_BYTES", "NAV_PAGES", "cloneData", "createId", "seed", "STARTER_PACK_VERSION",
    "desktopMode", "cloudBaseConfigured", "deploymentMode", "hostedCloudMode", "cloudProvider", "photosEnabled"]));
  pageState.coreStore = core.store;
  pageState.coreCloud = core.cloud;
  pageState.stateStorage = core.store.stateStorage;
  Object.assign(pageState, pick(core.i18n, ["i18n", "dailyQuoteLibrary", "monthNames", "supportedLanguages"]));
  pageState.requestedLanguage = new URLSearchParams(location.search).get("lang");
  pageState.currentLang = core.i18n.initialLanguage({
    search: location.search, stored: localStorage.getItem(config.LANGUAGE_KEY), explicit: localStorage.getItem(config.LANGUAGE_PREFERENCE_KEY),
  });
  pageState.cursor.setHours(12, 0, 0, 0);
  pageState.selectedDate = isoDate(pageState.cursor);
  pageState.selectedPlanningDate = isoDate(pageState.cursor);
  pageState.selectedReviewWeek = isoWeekKey(new Date());
  pageState.selectedFocusReviewMonth = monthKey(new Date());
  pageState.selectedWorkspaceWeek = isoWeekKey(new Date());
  // The month card shows moods only (heatmap is its own Today card, user 10/18): an old saved "heatmap" becomes "mood".
  pageState.calendarViewMode = "mood";
  if (localStorage.getItem(config.CALENDAR_VIEW_KEY) === "heatmap") globalThis.LifeLedgerCore.devicePrefs.setPref(config.CALENDAR_VIEW_KEY, "mood");
  pageState.previewName = config.DEMO_PREVIEW_SLUG;
  pageState.dayPlanPrototype = pageState.previewName === "day-plan-calendar-v1";
  pageState.searchParams = new URLSearchParams(location.search);
  pageState.cloudMode = core.cloud.cloudMode;
  pageState.cloudBaseAdapter = core.cloud.cloudBaseAdapter;
  const desktopBridge = config.desktopMode === "tauri-local" ? window.LifeLedgerDesktopBridge : null;
  pageState.desktopBridge = desktopBridge;
  // Confirmation / notice: the Mac app injects native sheets (window.appConfirm/appAlert) before this runs;
  // the browser keeps its own dialogs.
  window.appConfirm ||= message => Promise.resolve(window.confirm(message));
  window.appAlert ||= message => Promise.resolve(window.alert(message));
  pageState.desktopNativeBackup = Boolean(
    desktopBridge?.saveBackupJson
    && desktopBridge?.openBackupJson
    && desktopBridge?.saveBackupBinary
    && desktopBridge?.openBackupFile,
  );
  pageState.androidNativeBackup = Boolean(
    !desktopBridge
    && window.LifeLedgerAndroidBackup?.pickImport
    && window.LifeLedgerAndroidBackup?.pickExport
    && window.__TAURI__?.core?.invoke,
  );
  const storedTheme = localStorage.getItem(config.THEME_KEY);
  pageState.themeChoice = ["system", "light", "dark"].includes(storedTheme) ? storedTheme : "system";
  pageState.timelineCursor.setDate(1);
  pageState.timelineCursor.setHours(12, 0, 0, 0);
  pageState.systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  Object.assign(pageState, pick(core.sync, ["clearSyncConflictRecord", "clearSyncConflictStorageBlock", "conflictRecoveryDownloadName",
    "conflictRecoveryStorageFallbackActive", "readSyncConflictRecord"]));
}
