const cloneData = value => typeof structuredClone === "function"
  ? structuredClone(value)
  : JSON.parse(JSON.stringify(value));
const createId = () => globalThis.crypto?.randomUUID?.()
  || `ledger-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
const tr = (path, vars = {}) => {
  const value = path.split(".").reduce((node, key) => node?.[key], i18n[currentLang]) ?? path.split(".").reduce((node, key) => node?.[key], i18n.zh) ?? path;
  return typeof value === "string" ? value.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "") : value;
};

const seedEffectiveDate = (() => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
})();

const seed = {
  habits: [
    { id: "exercise", name: "Exercise", icon: "running", color: "coral", active: true, versions: [{ trackingMode: "measured", target: 30, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
    { id: "reading", name: "Reading", icon: "book", color: "amber", active: true, versions: [{ trackingMode: "measured", target: 20, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
    { id: "sleep2330", name: "Sleep before 23:30", icon: "bed", color: "blue", active: true, versions: [{ trackingMode: "check", target: 1, unit: "", frequency: "daily", scheduleTime: "23:30", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
    { id: "hydration", name: "Drink enough water", icon: "droplets", color: "cyan", active: true, versions: [{ trackingMode: "measured", target: 2, unit: "L", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
    { id: "meditation", name: "Meditation", icon: "brain", color: "violet", active: true, versions: [{ trackingMode: "measured", target: 10, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
    { id: "deepwork", name: "Deep work", icon: "timer", color: "sage", active: true, versions: [{ trackingMode: "measured", target: 60, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
    { id: "language", name: "Language learning", icon: "pen", color: "amber", active: true, versions: [{ trackingMode: "measured", target: 20, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
    { id: "strength", name: "Strength training", icon: "dumbbell", color: "coral", active: true, versions: [{ trackingMode: "measured", target: 30, unit: "min", frequency: "weekly", scheduleTime: "", periodTarget: 3, weeklyTarget: 3, countsTowardDaily: false, effectiveDate: seedEffectiveDate }] },
  ],
  logs: {},
  reviews: {},
  dailyGoals: {},
  weeklyGoals: {},
  longTermGoals: [],
  weeklyOutputs: {},
  weeklyReviews: {},
  focusSessions: [],
  focusSettings: { preset: "classic", focusMinutes: 25, breakMinutes: 5, defaultTopic: "", sound: true, notify: true, wakeLock: true },
};

const STARTER_PACK_VERSION = 2;
const LEGACY_STARTER_HABIT_IDS = new Set(["wake", "move", "protein", "strength"]);
const CURRENT_STARTER_HABIT_IDS = new Set(seed.habits.map(habit => habit.id));

let state = loadState();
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
let goalHorizon = "week";
let editingLongTermGoalId = null;
let dayPlanRoutinesExpanded = false;
let selectedAnalyticsHabitIds = [];
let analyticsChartType = "line";
let calendarViewMode = localStorage.getItem(CALENDAR_VIEW_KEY) === "heatmap" ? "heatmap" : "mood";
const cloudBaseConfigured = Boolean(window.LifeLedgerCloudBase?.deploymentConfig().configured);
const previewName = DEMO_PREVIEW_SLUG;
const dayPlanPrototype = previewName === "day-plan-calendar-v1";
const searchParams = new URLSearchParams(location.search);
const requestedMode = searchParams.get("mode");
const desktopMode = searchParams.get("desktop");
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
const deploymentMode = requestedMode === "local" || requestedMode === "cloudflare"
  ? requestedMode
  : window.LIFE_LEDGER_DEPLOYMENT_MODE || "local";
const hostedCloudMode = deploymentMode === "cloudflare";
const cloudProvider = cloudBaseConfigured ? "cloudbase" : hostedCloudMode ? "cloudflare" : "local";
// Photos: cloud edition → private R2 storage; local web edition + Mac app → this device's IndexedDB (user 10/27).
const photosEnabled = hostedCloudMode || cloudProvider === "local";
let cloudMode = cloudProvider !== "local";
let cloudBaseAdapter = cloudBaseConfigured ? window.LifeLedgerCloudBase.createAdapter() : null;
let cloudRetryTimer = null;
let cloudPullPromise = null;
let cloudReconnectPromise = null;
let authExpired = false;
let cloudBaseLoginState = null;
let deferredInstallPrompt = null;
let themeChoice = ["system", "light", "dark"].includes(localStorage.getItem(THEME_KEY)) ? localStorage.getItem(THEME_KEY) : "system";
let sidebarCollapsed = localStorage.getItem(SIDEBAR_KEY) === "true";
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
let mobileToolbarOpen = false;
let demoLanguageSynced = null; // reconcile once on boot too (a stale stored tag stranded old-language text)
let dailyToolPage = "journal";
let dailyToolScrollFrame = 0;
let habitDrag = null;
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
