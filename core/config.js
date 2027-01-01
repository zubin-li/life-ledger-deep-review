// Life Ledger data core: constants, the starter workspace and where this copy runs (web/cloud/Mac/Android).
// Framework-free; the web app, the Mac app (Tauri) and Android all load the same module.
const location = globalThis.location || { search: "" };
const params = new URLSearchParams(location.search);

export const DEMO_PREVIEW_SLUG = params.get("local-preview");
export const STORAGE_KEY = DEMO_PREVIEW_SLUG === "demo-showcase-v1"
  ? "life-ledger-preview-demo-showcase-v1"
  : "life-ledger-v1";
const workspaceSuffix = DEMO_PREVIEW_SLUG === "demo-showcase-v1" ? "-demo-showcase-v1" : "";
export const LANGUAGE_KEY = "life-ledger-language";
export const LANGUAGE_PREFERENCE_KEY = "life-ledger-language-preference-set";
export const THEME_KEY = "life-ledger-theme";
export const SIDEBAR_KEY = "life-ledger-sidebar-collapsed";
export const CALENDAR_VIEW_KEY = "life-ledger-calendar-view";
export const REMINDER_KEY = "life-ledger-reminder";
export const RESTORE_SAFETY_KEY = "life-ledger-restore-safety-v1" + workspaceSuffix;
export const LOCAL_EDITION_KEY = "life-ledger-local-edition", LOCAL_EDITION = "2026-10-sample-v6";
export const LOCAL_BACKUP_KEY = "life-ledger-earlier-records"; // records found before the sample was shown, restorable in Settings
export const KEEP_ON_CLEAR = new Set(["life-ledger-device-profile", "life-ledger-store-v1", THEME_KEY, "life-ledger-font", LANGUAGE_KEY, LANGUAGE_PREFERENCE_KEY, SIDEBAR_KEY, LOCAL_EDITION_KEY, LOCAL_BACKUP_KEY]);
export const FOCUS_ACTIVE_KEY = "life-ledger-focus-active" + workspaceSuffix;
export const BACKUP_FORMAT = "life-ledger-backup";
export const BACKUP_SCHEMA_VERSION = 4;
// Same ceiling as the Mac app and above any realistic JSON export, so every backup the app writes can be read back (ARCH-7).
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;
export const CLOUD_API = "./api/state";
// Ledger and insights are big and change rarely (monthly import, nightly import). The cloud keeps
// them by content hash; a device sends or downloads one only when its hash differs (src/state-store.js).
export const CLOUD_PARTS = ["ledger", "insights"];
export const NAV_PAGES = ["today", "week", "longrange", "timeline", "insights", "ledger", "review"];

export const cloneData = value => typeof structuredClone === "function"
  ? structuredClone(value)
  : value === undefined ? undefined : JSON.parse(JSON.stringify(value));
export const createId = () => globalThis.crypto?.randomUUID?.()
  || `ledger-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

const seedEffectiveDate = (() => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
})();

export const seed = {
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

export const STARTER_PACK_VERSION = 2;
export const LEGACY_STARTER_HABIT_IDS = new Set(["wake", "move", "protein", "strength"]);
export const CURRENT_STARTER_HABIT_IDS = new Set(seed.habits.map(habit => habit.id));

// Where this copy runs. deployment-mode.js and cloudbase-sync.js load before the core.
export const requestedMode = params.get("mode");
export const desktopMode = params.get("desktop");
export const cloudBaseConfigured = !workspaceSuffix && Boolean(globalThis.LifeLedgerCloudBase?.deploymentConfig().configured);
// The sample preview never inherits the site's cloud mode (M2-2: it would overwrite real records);
// only an explicit ?mode= (fakecloud tests, deliberate dev runs) connects it.
export const deploymentMode = requestedMode === "local" || requestedMode === "cloudflare"
  ? requestedMode
  : workspaceSuffix ? "local" : globalThis.LIFE_LEDGER_DEPLOYMENT_MODE || "local";
export const hostedCloudMode = deploymentMode === "cloudflare";
export const cloudProvider = cloudBaseConfigured ? "cloudbase" : hostedCloudMode ? "cloudflare" : "local";
// Photos: cloud edition → private R2 storage; local web edition + Mac app → this device's IndexedDB (user 10/27).
export const photosEnabled = hostedCloudMode || cloudProvider === "local";
