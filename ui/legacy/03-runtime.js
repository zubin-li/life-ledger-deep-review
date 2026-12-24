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
let backupImportView = null; // { name, badge, summary } or { error } for the backup dialog
let backupRestoring = ""; // progress label while a restore copies photos
let pendingMoodDate = null;
let pendingMood = "";
let persistenceRequested = false;
let demoLanguageSynced = null; // reconcile once on boot too (a stale stored tag stranded old-language text)
let dailyToolPage = "journal";
let dailyToolScrollFrame = 0;
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
