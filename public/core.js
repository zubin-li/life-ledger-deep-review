var LifeLedgerCore = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // core/index.js
  var index_exports = {};
  __export(index_exports, {
    backup: () => backup_exports,
    cloud: () => cloud_exports,
    config: () => config_exports,
    devicePrefs: () => device_prefs_exports,
    habits: () => habits_exports,
    healthStats: () => health_stats_exports,
    i18n: () => i18n_exports,
    insights: () => insights_exports,
    model: () => model_exports,
    navigation: () => navigation_exports,
    parts: () => parts_exports,
    preferences: () => preferences_exports,
    profile: () => profile_exports,
    reviews: () => reviews_exports,
    store: () => store_exports,
    sync: () => sync_exports
  });

  // core/config.js
  var config_exports = {};
  __export(config_exports, {
    BACKUP_FORMAT: () => BACKUP_FORMAT,
    BACKUP_SCHEMA_VERSION: () => BACKUP_SCHEMA_VERSION,
    CALENDAR_VIEW_KEY: () => CALENDAR_VIEW_KEY,
    CLOUD_API: () => CLOUD_API,
    CLOUD_PARTS: () => CLOUD_PARTS,
    CURRENT_STARTER_HABIT_IDS: () => CURRENT_STARTER_HABIT_IDS,
    DEMO_PREVIEW_SLUG: () => DEMO_PREVIEW_SLUG,
    FOCUS_ACTIVE_KEY: () => FOCUS_ACTIVE_KEY,
    KEEP_ON_CLEAR: () => KEEP_ON_CLEAR,
    LANGUAGE_KEY: () => LANGUAGE_KEY,
    LANGUAGE_PREFERENCE_KEY: () => LANGUAGE_PREFERENCE_KEY,
    LEGACY_STARTER_HABIT_IDS: () => LEGACY_STARTER_HABIT_IDS,
    LOCAL_BACKUP_KEY: () => LOCAL_BACKUP_KEY,
    LOCAL_EDITION: () => LOCAL_EDITION,
    LOCAL_EDITION_KEY: () => LOCAL_EDITION_KEY,
    MAX_IMPORT_BYTES: () => MAX_IMPORT_BYTES,
    NAV_PAGES: () => NAV_PAGES,
    REMINDER_KEY: () => REMINDER_KEY,
    RESTORE_SAFETY_KEY: () => RESTORE_SAFETY_KEY,
    SIDEBAR_KEY: () => SIDEBAR_KEY,
    STARTER_PACK_VERSION: () => STARTER_PACK_VERSION,
    STORAGE_KEY: () => STORAGE_KEY,
    THEME_KEY: () => THEME_KEY,
    cloneData: () => cloneData,
    cloudBaseConfigured: () => cloudBaseConfigured,
    cloudProvider: () => cloudProvider,
    createId: () => createId,
    deploymentMode: () => deploymentMode,
    desktopMode: () => desktopMode,
    hostedCloudMode: () => hostedCloudMode,
    photosEnabled: () => photosEnabled,
    requestedMode: () => requestedMode,
    seed: () => seed
  });
  var location = globalThis.location || { search: "" };
  var params = new URLSearchParams(location.search);
  var DEMO_PREVIEW_SLUG = params.get("local-preview");
  var STORAGE_KEY = DEMO_PREVIEW_SLUG === "demo-showcase-v1" ? "life-ledger-preview-demo-showcase-v1" : "life-ledger-v1";
  var LANGUAGE_KEY = "life-ledger-language";
  var LANGUAGE_PREFERENCE_KEY = "life-ledger-language-preference-set";
  var THEME_KEY = "life-ledger-theme";
  var SIDEBAR_KEY = "life-ledger-sidebar-collapsed";
  var CALENDAR_VIEW_KEY = "life-ledger-calendar-view";
  var REMINDER_KEY = "life-ledger-reminder";
  var RESTORE_SAFETY_KEY = "life-ledger-restore-safety-v1";
  var LOCAL_EDITION_KEY = "life-ledger-local-edition";
  var LOCAL_EDITION = "2026-10-sample-v6";
  var LOCAL_BACKUP_KEY = "life-ledger-earlier-records";
  var KEEP_ON_CLEAR = /* @__PURE__ */ new Set(["life-ledger-device-profile", "life-ledger-store-v1", THEME_KEY, "life-ledger-font", LANGUAGE_KEY, LANGUAGE_PREFERENCE_KEY, SIDEBAR_KEY, LOCAL_EDITION_KEY, LOCAL_BACKUP_KEY]);
  var FOCUS_ACTIVE_KEY = "life-ledger-focus-active";
  var BACKUP_FORMAT = "life-ledger-backup";
  var BACKUP_SCHEMA_VERSION = 4;
  var MAX_IMPORT_BYTES = 10 * 1024 * 1024;
  var CLOUD_API = "./api/state";
  var CLOUD_PARTS = ["ledger", "insights"];
  var NAV_PAGES = ["today", "week", "longrange", "timeline", "insights", "ledger", "review"];
  var cloneData = (value) => typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));
  var createId = () => globalThis.crypto?.randomUUID?.() || `ledger-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  var seedEffectiveDate = (() => {
    const date = /* @__PURE__ */ new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  })();
  var seed = {
    habits: [
      { id: "exercise", name: "Exercise", icon: "running", color: "coral", active: true, versions: [{ trackingMode: "measured", target: 30, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
      { id: "reading", name: "Reading", icon: "book", color: "amber", active: true, versions: [{ trackingMode: "measured", target: 20, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
      { id: "sleep2330", name: "Sleep before 23:30", icon: "bed", color: "blue", active: true, versions: [{ trackingMode: "check", target: 1, unit: "", frequency: "daily", scheduleTime: "23:30", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
      { id: "hydration", name: "Drink enough water", icon: "droplets", color: "cyan", active: true, versions: [{ trackingMode: "measured", target: 2, unit: "L", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
      { id: "meditation", name: "Meditation", icon: "brain", color: "violet", active: true, versions: [{ trackingMode: "measured", target: 10, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
      { id: "deepwork", name: "Deep work", icon: "timer", color: "sage", active: true, versions: [{ trackingMode: "measured", target: 60, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
      { id: "language", name: "Language learning", icon: "pen", color: "amber", active: true, versions: [{ trackingMode: "measured", target: 20, unit: "min", frequency: "daily", scheduleTime: "", periodTarget: null, countsTowardDaily: true, effectiveDate: seedEffectiveDate }] },
      { id: "strength", name: "Strength training", icon: "dumbbell", color: "coral", active: true, versions: [{ trackingMode: "measured", target: 30, unit: "min", frequency: "weekly", scheduleTime: "", periodTarget: 3, weeklyTarget: 3, countsTowardDaily: false, effectiveDate: seedEffectiveDate }] }
    ],
    logs: {},
    reviews: {},
    dailyGoals: {},
    weeklyGoals: {},
    longTermGoals: [],
    weeklyOutputs: {},
    weeklyReviews: {},
    focusSessions: [],
    focusSettings: { preset: "classic", focusMinutes: 25, breakMinutes: 5, defaultTopic: "", sound: true, notify: true, wakeLock: true }
  };
  var STARTER_PACK_VERSION = 2;
  var LEGACY_STARTER_HABIT_IDS = /* @__PURE__ */ new Set(["wake", "move", "protein", "strength"]);
  var CURRENT_STARTER_HABIT_IDS = new Set(seed.habits.map((habit) => habit.id));
  var requestedMode = params.get("mode");
  var desktopMode = params.get("desktop");
  var cloudBaseConfigured = Boolean(globalThis.LifeLedgerCloudBase?.deploymentConfig().configured);
  var deploymentMode = requestedMode === "local" || requestedMode === "cloudflare" ? requestedMode : globalThis.LIFE_LEDGER_DEPLOYMENT_MODE || "local";
  var hostedCloudMode = deploymentMode === "cloudflare";
  var cloudProvider = cloudBaseConfigured ? "cloudbase" : hostedCloudMode ? "cloudflare" : "local";
  var photosEnabled = hostedCloudMode || cloudProvider === "local";

  // core/store.js
  var store_exports = {};
  __export(store_exports, {
    connectSyncGate: () => connectSyncGate,
    getRevision: () => getRevision,
    getState: () => getState,
    loadState: () => loadState,
    migrateLocalStarterPack: () => migrateLocalStarterPack,
    notify: () => notify,
    onLocalSaveError: () => onLocalSaveError,
    replaceState: () => replaceState,
    save: () => save,
    stateStorage: () => stateStorage,
    subscribe: () => subscribe,
    update: () => update,
    writeLocal: () => writeLocal
  });
  var stateStorage = globalThis.LifeLedgerStateStore || globalThis.localStorage;
  function migrateLocalStarterPack(stored) {
    if (requestedMode === "cloudflare" || cloudBaseConfigured) return stored;
    if ((stored.meta?.starterPackVersion || 0) >= STARTER_PACK_VERSION) return stored;
    const habits = Array.isArray(stored.habits) ? stored.habits : [];
    const ids = new Set(habits.map((habit) => habit.id));
    const legacyCount = [...LEGACY_STARTER_HABIT_IDS].filter((id) => ids.has(id)).length;
    const alreadyCurrent = [...CURRENT_STARTER_HABIT_IDS].some((id) => id !== "strength" && ids.has(id));
    const meta = { ...stored.meta || {}, starterPackVersion: STARTER_PACK_VERSION };
    if (legacyCount < 3 || alreadyCurrent) return { ...stored, meta };
    const customHabits = habits.filter((habit) => !LEGACY_STARTER_HABIT_IDS.has(habit.id));
    return {
      ...stored,
      habits: [...cloneData(seed.habits), ...customHabits],
      meta: { ...meta, updatedAt: Date.now() }
    };
  }
  function loadState() {
    try {
      const stored = JSON.parse(stateStorage.getItem(STORAGE_KEY));
      if (!stored?.habits) return { ...cloneData(seed), meta: { updatedAt: 0, starterPackVersion: STARTER_PACK_VERSION } };
      const hydrated = { ...cloneData(seed), ...stored, dailyGoals: stored.dailyGoals || {}, weeklyGoals: stored.weeklyGoals || {}, longTermGoals: stored.longTermGoals || [], weeklyOutputs: stored.weeklyOutputs || {}, weeklyReviews: stored.weeklyReviews || {} };
      const migrated = migrateLocalStarterPack(hydrated);
      if (migrated !== hydrated) stateStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    } catch {
      return { ...cloneData(seed), meta: { updatedAt: 0, starterPackVersion: STARTER_PACK_VERSION } };
    }
  }
  var state = loadState();
  var revision = 0;
  var listeners = /* @__PURE__ */ new Set();
  var syncGate = { shouldTouchUpdatedAt: () => true, afterLocalSave() {
  } };
  var onSaveError = (error) => console.error("Life Ledger: saving on this device failed", error);
  function getState() {
    return state;
  }
  function getRevision() {
    return revision;
  }
  function replaceState(next) {
    state = next;
  }
  function writeLocal() {
    stateStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  function notify() {
    revision++;
    listeners.forEach((listener) => listener(state));
  }
  function connectSyncGate(gate) {
    syncGate = gate;
  }
  function onLocalSaveError(handler) {
    onSaveError = handler;
  }
  stateStorage.onError?.((error) => onSaveError(error));
  var persistenceRequested = false;
  async function requestPersistentStorage() {
    if (persistenceRequested || globalThis.location?.protocol === "file:" || !globalThis.navigator?.storage?.persist) return;
    persistenceRequested = true;
    try {
      if (!await navigator.storage.persisted?.()) await navigator.storage.persist();
    } catch (error) {
      console.warn("Persistent storage request was not granted", error);
    }
  }
  function save(options = {}) {
    globalThis.LifeLedgerLedger?.invalidateReadCache();
    const priorUpdatedAt = state.meta?.updatedAt || 0;
    const touchUpdatedAt = syncGate.shouldTouchUpdatedAt(options);
    state.meta = { ...state.meta || {}, updatedAt: touchUpdatedAt ? Date.now() : priorUpdatedAt };
    try {
      writeLocal();
    } catch (error) {
      onSaveError(error);
    }
    requestPersistentStorage();
    syncGate.afterLocalSave(options);
    notify();
  }
  function update(change, options) {
    const result = change(state);
    save(options);
    return result;
  }

  // core/sync.js
  var sync_exports = {};
  __export(sync_exports, {
    SYNC_CONFLICT_RECORD_VERSION: () => SYNC_CONFLICT_RECORD_VERSION,
    SYNC_CONFLICT_STORAGE_BLOCK_KEY: () => SYNC_CONFLICT_STORAGE_BLOCK_KEY,
    SYNC_CONFLICT_STORAGE_BLOCK_VERSION: () => SYNC_CONFLICT_STORAGE_BLOCK_VERSION,
    SYNC_CONFLICT_STORAGE_KEY: () => SYNC_CONFLICT_STORAGE_KEY,
    activateSyncConflictStorageBlock: () => activateSyncConflictStorageBlock,
    clearSyncConflictRecord: () => clearSyncConflictRecord,
    clearSyncConflictStorageBlock: () => clearSyncConflictStorageBlock,
    cloudStateRevision: () => cloudStateRevision,
    cloudSyncStorageBlockPaused: () => cloudSyncStorageBlockPaused,
    commitCloudConflictPlan: () => commitCloudConflictPlan,
    conflictRecoveryDownloadName: () => conflictRecoveryDownloadName,
    conflictRecoveryStorageFallbackActive: () => conflictRecoveryStorageFallbackActive,
    createCloudRevisionTracker: () => createCloudRevisionTracker,
    createCloudSyncRuntime: () => createCloudSyncRuntime,
    createConflictRecoveryPortableBackup: () => createConflictRecoveryPortableBackup,
    decodeSyncConflictRecord: () => decodeSyncConflictRecord,
    decodeSyncConflictStorageBlockMarker: () => decodeSyncConflictStorageBlockMarker,
    encodeSyncConflictRecord: () => encodeSyncConflictRecord,
    encodeSyncConflictStorageBlockMarker: () => encodeSyncConflictStorageBlockMarker,
    mergeCloudStates: () => mergeCloudStates,
    mergeRemoteCloudPayload: () => mergeRemoteCloudPayload,
    mergeSyncById: () => mergeSyncById,
    mergeSyncObject: () => mergeSyncObject,
    mergeSyncSet: () => mergeSyncSet,
    mergeSyncValue: () => mergeSyncValue,
    planCloudStateConflict: () => planCloudStateConflict,
    readSyncConflictRecord: () => readSyncConflictRecord,
    readSyncConflictStorageBlockFromStore: () => readSyncConflictStorageBlockFromStore,
    resolvePendingConflictOnRemoteGet: () => resolvePendingConflictOnRemoteGet,
    shouldBackfillCloudLedger: () => shouldBackfillCloudLedger,
    syncConflictRecordPendingRemote: () => syncConflictRecordPendingRemote,
    syncConflictStorageBlockActive: () => syncConflictStorageBlockActive,
    syncIsObject: () => syncIsObject,
    syncSame: () => syncSame,
    syncUnique: () => syncUnique,
    validCloudApplicationPayload: () => validCloudApplicationPayload,
    writeSyncConflictRecord: () => writeSyncConflictRecord
  });

  // core/preferences.js
  var preferences_exports = {};
  __export(preferences_exports, {
    BACKUP_PREFERENCES_MIN_SCHEMA: () => BACKUP_PREFERENCES_MIN_SCHEMA,
    BACKUP_PREFERENCES_VERSION: () => BACKUP_PREFERENCES_VERSION,
    BACKUP_PREFERENCE_FIELDS: () => BACKUP_PREFERENCE_FIELDS,
    BACKUP_PREF_CALENDAR_VIEWS: () => BACKUP_PREF_CALENDAR_VIEWS,
    BACKUP_PREF_CARD_SIZES: () => BACKUP_PREF_CARD_SIZES,
    BACKUP_PREF_FONTS: () => BACKUP_PREF_FONTS,
    BACKUP_PREF_LANGUAGES: () => BACKUP_PREF_LANGUAGES,
    BACKUP_PREF_PALETTES: () => BACKUP_PREF_PALETTES,
    BACKUP_PREF_THEMES: () => BACKUP_PREF_THEMES,
    BACKUP_PREF_WALL_FITS: () => BACKUP_PREF_WALL_FITS,
    BACKUP_PREF_WEEK_MODULES: () => BACKUP_PREF_WEEK_MODULES,
    RESTORE_SAFETY_VERSION: () => RESTORE_SAFETY_VERSION,
    applyBackupPreferences: () => applyBackupPreferences,
    backupPrefBoolean: () => backupPrefBoolean,
    backupPrefChoice: () => backupPrefChoice,
    backupPrefEffectiveReminder: () => backupPrefEffectiveReminder,
    backupPrefHabitId: () => backupPrefHabitId,
    backupPrefIsRecord: () => backupPrefIsRecord,
    backupPrefJson: () => backupPrefJson,
    backupPrefList: () => backupPrefList,
    backupPrefProfile: () => backupPrefProfile,
    backupPrefRawBoolean: () => backupPrefRawBoolean,
    backupPrefRawJson: () => backupPrefRawJson,
    backupPrefRawText: () => backupPrefRawText,
    backupPrefReminder: () => backupPrefReminder,
    backupPrefText: () => backupPrefText,
    backupPrefTodayCards: () => backupPrefTodayCards,
    backupPrefWallPrefs: () => backupPrefWallPrefs,
    backupPrefWeatherCity: () => backupPrefWeatherCity,
    backupPreferenceStorageKey: () => backupPreferenceStorageKey,
    backupPreferencesForScope: () => backupPreferencesForScope,
    createRestoreSafetySnapshot: () => createRestoreSafetySnapshot,
    decodeBackupPreferences: () => decodeBackupPreferences,
    encodeBackupPreferences: () => encodeBackupPreferences,
    importedBackupPreferences: () => importedBackupPreferences,
    profileFrame: () => profileFrame,
    restoreBackupPreferences: () => restoreBackupPreferences,
    validAvatar: () => validAvatar
  });
  function validAvatar(value) {
    return typeof value === "string" && value.length <= 4e5 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
  }
  function profileFrame(f) {
    const n = (v, lo, hi, d) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d;
    return { x: n(f?.x, 0, 100, 50), y: n(f?.y, 0, 100, 50), zoom: n(f?.zoom, 1, 3, 1) };
  }
  var BACKUP_PREFERENCES_VERSION = 1;
  var BACKUP_PREFERENCES_MIN_SCHEMA = 3;
  var BACKUP_PREF_LANGUAGES = Object.freeze(["en", "de", "zh"]);
  var BACKUP_PREF_THEMES = Object.freeze(["system", "light", "dark"]);
  var BACKUP_PREF_FONTS = Object.freeze(["system", "rounded", "serif"]);
  var BACKUP_PREF_CALENDAR_VIEWS = Object.freeze(["mood", "heatmap"]);
  var BACKUP_PREF_PALETTES = Object.freeze(["green", "blue", "spectrum"]);
  var BACKUP_PREF_WEEK_MODULES = Object.freeze(["review", "goals", "completed", "insights"]);
  var BACKUP_PREF_WALL_FITS = Object.freeze(["cover", "contain"]);
  var BACKUP_PREF_CARD_SIZES = Object.freeze({
    habits: ["L", "W", "X"],
    calendar: ["L", "X"],
    dayplan: ["L"],
    tools: ["L", "M", "X"],
    weather: ["L", "M", "S"],
    freq: ["L", "M"],
    rhythm: ["M", "S"],
    heatmap: ["S", "M", "L"],
    wall: ["L", "S", "M", "X"],
    wall2: ["L", "S", "M", "X"],
    wall3: ["L", "S", "M", "X"],
    photos: ["M", "L"],
    focus: ["S", "M"],
    spending: ["S", "M"],
    sleep: ["M", "S", "L"],
    steps: ["M", "S", "L"],
    vitals: ["M", "L"]
  });
  function backupPrefIsRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function backupPrefText(value, max) {
    if (typeof value !== "string") return "";
    return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
  }
  function backupPrefChoice(choices) {
    return (value) => typeof value === "string" && choices.includes(value) ? value : void 0;
  }
  function backupPrefBoolean(value) {
    return typeof value === "boolean" ? value : void 0;
  }
  function backupPrefList(allowed, { complete = false } = {}) {
    return (value) => {
      if (!Array.isArray(value)) return void 0;
      const picked = [...new Set(value.filter((item) => typeof item === "string" && allowed.includes(item)))];
      return complete ? [.../* @__PURE__ */ new Set([...picked, ...allowed])] : picked;
    };
  }
  function backupPrefRawText(raw) {
    return raw;
  }
  function backupPrefRawBoolean(raw) {
    return raw === "true" ? true : raw === "false" ? false : void 0;
  }
  function backupPrefRawJson(raw) {
    try {
      return JSON.parse(raw);
    } catch {
      return void 0;
    }
  }
  function backupPrefReminder(value) {
    if (!backupPrefIsRecord(value) || typeof value.enabled !== "boolean") return void 0;
    if (typeof value.time !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.time)) return void 0;
    return { enabled: value.enabled, time: value.time };
  }
  function backupPrefProfile(value) {
    if (!backupPrefIsRecord(value)) return void 0;
    const name = backupPrefText(value.name, 60);
    const avatar = validAvatar(value.avatar) ? value.avatar : "";
    if (!name && !avatar) return void 0;
    return { name, avatar, frame: profileFrame(value.frame) };
  }
  function backupPrefTodayCards(value) {
    if (!Array.isArray(value)) return void 0;
    const seen = /* @__PURE__ */ new Set();
    const rows = [];
    for (const row of value) {
      if (!backupPrefIsRecord(row) || typeof row.id !== "string" || !Object.hasOwn(BACKUP_PREF_CARD_SIZES, row.id) || seen.has(row.id)) continue;
      seen.add(row.id);
      const sizes = BACKUP_PREF_CARD_SIZES[row.id];
      rows.push({ id: row.id, size: sizes.includes(row.size) ? row.size : sizes[0], hidden: row.hidden === true });
    }
    return rows.length ? rows : void 0;
  }
  function backupPrefWeatherCity(value) {
    if (!backupPrefIsRecord(value)) return void 0;
    const name = backupPrefText(value.name, 80);
    const { latitude, longitude } = value;
    if (!name || typeof latitude !== "number" || typeof longitude !== "number") return void 0;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return void 0;
    return { name, latitude, longitude };
  }
  function backupPrefHabitId(value) {
    return typeof value === "string" && /^[A-Za-z0-9_.:-]{1,80}$/.test(value) ? value : void 0;
  }
  function backupPrefWallPrefs(value) {
    if (!backupPrefIsRecord(value)) return void 0;
    const result = {};
    if (typeof value.auto === "boolean") result.auto = value.auto;
    if (typeof value.fit === "string" && BACKUP_PREF_WALL_FITS.includes(value.fit)) result.fit = value.fit;
    return Object.keys(result).length ? result : void 0;
  }
  var backupPrefJson = (value) => JSON.stringify(value);
  var BACKUP_PREFERENCE_FIELDS = Object.freeze([
    { name: "language", key: "life-ledger-language", parse: backupPrefRawText, clean: backupPrefChoice(BACKUP_PREF_LANGUAGES), write: String },
    { name: "languageExplicit", key: "life-ledger-language-preference-set", parse: backupPrefRawBoolean, clean: backupPrefBoolean, write: String },
    { name: "theme", key: "life-ledger-theme", parse: backupPrefRawText, clean: backupPrefChoice(BACKUP_PREF_THEMES), write: String },
    { name: "font", key: "life-ledger-font", parse: backupPrefRawText, clean: backupPrefChoice(BACKUP_PREF_FONTS), write: String },
    { name: "sidebarCollapsed", key: "life-ledger-sidebar-collapsed", parse: backupPrefRawBoolean, clean: backupPrefBoolean, write: String },
    { name: "calendarView", key: "life-ledger-calendar-view", parse: backupPrefRawText, clean: backupPrefChoice(BACKUP_PREF_CALENDAR_VIEWS), write: String },
    { name: "reminder", key: "life-ledger-reminder", parse: backupPrefRawJson, clean: backupPrefReminder, write: backupPrefJson },
    { name: "deviceProfile", key: "life-ledger-device-profile", parse: backupPrefRawJson, clean: backupPrefProfile, write: backupPrefJson },
    { name: "navOrder", key: "life-ledger-nav-order", parse: backupPrefRawJson, clean: (value) => backupPrefList(NAV_PAGES, { complete: true })(value), write: backupPrefJson },
    { name: "todayCards", key: "life-ledger-web-today-cards-v4", suffixed: true, parse: backupPrefRawJson, clean: backupPrefTodayCards, write: backupPrefJson },
    { name: "weatherCity", key: "life-ledger-weather-city", suffixed: true, parse: backupPrefRawJson, clean: backupPrefWeatherCity, write: backupPrefJson },
    { name: "heatmapPalette", key: "life-ledger-heatmap-palette", suffixed: true, parse: backupPrefRawJson, clean: backupPrefChoice(BACKUP_PREF_PALETTES), write: backupPrefJson },
    { name: "frequencyHabit", key: "life-ledger-freq-habit", suffixed: true, parse: backupPrefRawJson, clean: backupPrefHabitId, write: backupPrefJson },
    { name: "weekCollapsed", key: "life-ledger-week-collapsed", parse: backupPrefRawJson, clean: backupPrefList(BACKUP_PREF_WEEK_MODULES), write: backupPrefJson },
    { name: "wallPrefs1", key: "life-ledger-wall-prefs", suffixed: true, parse: backupPrefRawJson, clean: backupPrefWallPrefs, write: backupPrefJson },
    { name: "wallPrefs2", key: "life-ledger-wall-prefs-2", suffixed: true, parse: backupPrefRawJson, clean: backupPrefWallPrefs, write: backupPrefJson },
    { name: "wallPrefs3", key: "life-ledger-wall-prefs-3", suffixed: true, parse: backupPrefRawJson, clean: backupPrefWallPrefs, write: backupPrefJson }
  ]);
  function backupPreferenceStorageKey(field, suffix = "") {
    return field.key + (field.suffixed ? suffix : "");
  }
  function backupPrefEffectiveReminder(value, permission) {
    const cleaned = backupPrefReminder(value);
    if (!cleaned) return void 0;
    const currentPermission = permission !== void 0 ? permission : typeof globalThis.reminderPermission === "function" ? globalThis.reminderPermission() : "Notification" in globalThis ? globalThis.Notification?.permission : "unsupported";
    return { enabled: Boolean(cleaned.enabled && currentPermission === "granted"), time: cleaned.time };
  }
  function encodeBackupPreferences(storage2, { suffix = "" } = {}) {
    const values2 = {};
    for (const field of BACKUP_PREFERENCE_FIELDS) {
      let raw = null;
      try {
        raw = storage2.getItem(backupPreferenceStorageKey(field, suffix));
      } catch {
        raw = null;
      }
      if (typeof raw !== "string") continue;
      const value = field.clean(field.parse(raw));
      if (value !== void 0) values2[field.name] = value;
    }
    return { version: BACKUP_PREFERENCES_VERSION, values: values2 };
  }
  function decodeBackupPreferences(envelope) {
    if (!backupPrefIsRecord(envelope) || envelope.version !== BACKUP_PREFERENCES_VERSION || !backupPrefIsRecord(envelope.values)) return null;
    const rawKeys = Object.keys(envelope.values);
    if (rawKeys.length === 0) return { version: BACKUP_PREFERENCES_VERSION, values: {} };
    const values2 = {};
    for (const field of BACKUP_PREFERENCE_FIELDS) {
      if (!Object.hasOwn(envelope.values, field.name)) continue;
      const value = field.clean(envelope.values[field.name]);
      if (value !== void 0) values2[field.name] = value;
    }
    return Object.keys(values2).length ? { version: BACKUP_PREFERENCES_VERSION, values: values2 } : null;
  }
  function backupPreferencesForScope(scope, storage2, options) {
    return scope === "all" ? encodeBackupPreferences(storage2, options) : null;
  }
  function importedBackupPreferences(raw) {
    if (raw?.format !== BACKUP_FORMAT || !(Number(raw.schemaVersion) >= BACKUP_PREFERENCES_MIN_SCHEMA) || raw.scope !== "all") return null;
    return decodeBackupPreferences(raw.preferences);
  }
  function applyBackupPreferences(storage2, envelope, { suffix = "", permission } = {}) {
    const decoded = decodeBackupPreferences(envelope);
    if (!decoded || !storage2 || typeof storage2.setItem !== "function") return false;
    for (const field of BACKUP_PREFERENCE_FIELDS) {
      const key = backupPreferenceStorageKey(field, suffix);
      if (Object.hasOwn(decoded.values, field.name)) {
        const value = field.name === "reminder" ? backupPrefEffectiveReminder(decoded.values[field.name], permission) : decoded.values[field.name];
        if (value === void 0) {
          try {
            storage2.removeItem?.(key);
          } catch {
          }
          continue;
        }
        try {
          storage2.setItem(key, field.write(value));
        } catch {
        }
      } else {
        try {
          storage2.removeItem?.(key);
        } catch {
        }
      }
    }
    return true;
  }
  function restoreBackupPreferences(storage2, snapshot, options = {}) {
    return applyBackupPreferences(storage2, snapshot, options);
  }
  var RESTORE_SAFETY_VERSION = 1;
  function createRestoreSafetySnapshot(currentState, storage2, { suffix = "" } = {}) {
    return {
      version: RESTORE_SAFETY_VERSION,
      savedAt: Date.now(),
      state: cloneData(currentState),
      preferences: encodeBackupPreferences(storage2, { suffix })
    };
  }

  // core/sync.js
  function createCloudSyncRuntime(deps) {
    const state2 = {
      syncReady: deps.initialSyncReady ?? false,
      dirty: false,
      pullInFlight: 0,
      hadSuccessfulPull: false
    };
    let pendingPushTimer = null;
    function clearPendingPushTimer() {
      if (pendingPushTimer != null) {
        clearTimeout(pendingPushTimer);
        pendingPushTimer = null;
      }
    }
    function beginPull() {
      clearPendingPushTimer();
      state2.pullInFlight++;
    }
    function endPull() {
      state2.pullInFlight = Math.max(0, state2.pullInFlight - 1);
    }
    function shouldTouchUpdatedAt(options = {}) {
      if (options.preserveUpdatedAt) return false;
      if (options.bumpUpdatedAt) return true;
      if (!deps.getCloudMode()) return true;
      if (!state2.syncReady) return false;
      return true;
    }
    function noteDirtyAfterSave(options = {}) {
      if (!deps.getCloudMode() || !state2.syncReady) return;
      const touch = shouldTouchUpdatedAt(options);
      if (touch && (!options.skipCloud || options.bumpUpdatedAt)) state2.dirty = true;
    }
    function scheduleDeferredPush() {
      if (!deps.getCloudMode() || !state2.syncReady || state2.pullInFlight > 0 || !state2.dirty) return false;
      if (deps.getAuthExpired()) return false;
      clearPendingPushTimer();
      pendingPushTimer = setTimeout(() => {
        pendingPushTimer = null;
        deps.onDeferredPush?.();
      }, deps.pushDelayMs ?? 500);
      return true;
    }
    function afterLocalSave(options = {}) {
      noteDirtyAfterSave(options);
      if (!options.skipCloud) scheduleDeferredPush();
    }
    function canPush(options = {}) {
      if (!deps.getCloudMode() || deps.getAuthExpired()) return false;
      if (state2.pullInFlight > 0 && !options.allowDuringPull) return false;
      if (options.force && options.allowDuringPull) return true;
      if (!state2.syncReady) return false;
      if (options.force) return true;
      return state2.dirty;
    }
    function onAuthFailure() {
      state2.syncReady = false;
      state2.dirty = false;
      clearPendingPushTimer();
    }
    function afterPushSuccess2() {
      state2.dirty = false;
    }
    function afterPushFailure() {
      state2.dirty = true;
      state2.syncReady = false;
      clearPendingPushTimer();
    }
    function shouldReconnectPush(pullOutcome) {
      if (pullOutcome === "auth" || pullOutcome === "failure") return false;
      if (pullOutcome === "missing") return false;
      return state2.dirty;
    }
    async function pullLifecycle({ performGet, performMissingInit }) {
      beginPull();
      try {
        const outcome = await performGet();
        if (outcome === "auth") {
          onAuthFailure();
          return { outcome: "auth" };
        }
        if (outcome === "failure") {
          state2.syncReady = false;
          return { outcome: "failure" };
        }
        if (outcome === "missing") {
          const initialized = await performMissingInit();
          if (!initialized) {
            state2.syncReady = false;
            return { outcome: "failure" };
          }
          state2.syncReady = true;
          state2.hadSuccessfulPull = true;
          return { outcome: "missing" };
        }
        if (outcome === "loaded") {
          state2.syncReady = true;
          state2.hadSuccessfulPull = true;
          return { outcome: "loaded" };
        }
        state2.syncReady = false;
        return { outcome: "failure" };
      } finally {
        endPull();
      }
    }
    async function reconnectLifecycle({ performGet, performMissingInit, performPush }) {
      const result = await pullLifecycle({ performGet, performMissingInit });
      if (!shouldReconnectPush(result.outcome)) return result;
      await performPush();
      return result;
    }
    return {
      state: state2,
      beginPull,
      endPull,
      shouldTouchUpdatedAt,
      afterLocalSave,
      canPush,
      onAuthFailure,
      afterPushSuccess: afterPushSuccess2,
      afterPushFailure,
      shouldReconnectPush,
      pullLifecycle,
      reconnectLifecycle,
      clearPendingPushTimer,
      scheduleDeferredPush
    };
  }
  var SYNC_CONFLICT_STORAGE_KEY = "life-ledger-sync-conflict-v1";
  var SYNC_CONFLICT_RECORD_VERSION = 1;
  function cloudStateRevision(value) {
    const revision2 = Number(value);
    return Number.isSafeInteger(revision2) && revision2 >= 0 ? revision2 : 0;
  }
  function validCloudApplicationPayload(payload) {
    return payload && Array.isArray(payload.habits) && payload.logs && typeof payload.logs === "object" && !Array.isArray(payload.logs);
  }
  function createCloudRevisionTracker(initialRevision = 0) {
    let revision2 = cloudStateRevision(initialRevision);
    return {
      getRevision() {
        return revision2;
      },
      reset() {
        revision2 = 0;
      },
      noteRemoteBody(body) {
        revision2 = cloudStateRevision(body?.revision);
      },
      notePutSuccess(body) {
        revision2 = cloudStateRevision(body?.revision);
      },
      baseRevisionForPut() {
        return revision2;
      }
    };
  }
  function mergeRemoteCloudPayload(remotePayload, seed2, cloneDataFn, localLedger) {
    if (!validCloudApplicationPayload(remotePayload)) return null;
    const merged = {
      ...cloneDataFn(seed2),
      ...remotePayload,
      dailyGoals: remotePayload.dailyGoals || {},
      weeklyGoals: remotePayload.weeklyGoals || {},
      longTermGoals: remotePayload.longTermGoals || [],
      weeklyOutputs: remotePayload.weeklyOutputs || {},
      weeklyReviews: remotePayload.weeklyReviews || {}
    };
    if (remotePayload.ledger !== void 0) {
      merged.ledger = cloneDataFn(globalThis.LifeLedgerLedger?.normalize(remotePayload.ledger) || remotePayload.ledger);
    } else if (localLedger !== void 0) {
      merged.ledger = cloneDataFn(localLedger);
    }
    return merged;
  }
  function shouldBackfillCloudLedger(remotePayload, localState) {
    if (!validCloudApplicationPayload(remotePayload)) return false;
    if (remotePayload.ledger !== void 0) return false;
    return (localState?.ledger?.transactions?.length ?? 0) > 0;
  }
  function syncSame(a, b) {
    return a === b || JSON.stringify(a) === JSON.stringify(b);
  }
  function syncIsObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }
  function syncUnique(list, keyOf) {
    return new Set(list.map(keyOf)).size === list.length;
  }
  function mergeSyncSet(base, local, remote) {
    const inBase = new Set(base), inLocal = new Set(local), inRemote = new Set(remote);
    const kept = local.filter((v) => !inBase.has(v) || inRemote.has(v));
    return [...kept, ...remote.filter((v) => !inBase.has(v) && !inLocal.has(v))];
  }
  function mergeSyncById(base, local, remote, localNewer) {
    const id = (v) => String(v.id);
    const [b, l, r] = [base, local, remote].map((list) => new Map(list.map((v) => [id(v), v])));
    const localKeptOrder = syncSame(local.map(id).filter((k) => b.has(k)), base.map(id).filter((k) => l.has(k)));
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const item of localKeptOrder ? [...remote, ...local] : [...local, ...remote]) {
      const key = id(item);
      if (seen.has(key)) continue;
      seen.add(key);
      const value = mergeSyncValue(b.get(key), l.get(key), r.get(key), localNewer);
      if (value !== void 0) out.push(value);
    }
    return out;
  }
  function mergeSyncObject(base, local, remote, localNewer) {
    const b = syncIsObject(base) ? base : {};
    const out = {};
    for (const key of /* @__PURE__ */ new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const value = mergeSyncValue(b[key], local[key], remote[key], localNewer);
      if (value !== void 0) out[key] = value;
    }
    return out;
  }
  function mergeSyncValue(base, local, remote, localNewer) {
    const [l, r, b] = [local, remote, base].map((v) => v && typeof v === "object" ? JSON.stringify(v) : v);
    if (l === r) return local;
    if (l === b) return remote;
    if (r === b) return local;
    if (local === void 0) return remote;
    if (remote === void 0) return local;
    if (syncIsObject(local) && syncIsObject(remote)) return mergeSyncObject(base, local, remote, localNewer);
    if (Array.isArray(local) && Array.isArray(remote)) {
      const lists = [Array.isArray(base) ? base : [], local, remote];
      if (lists.every((list) => list.every((v) => v === null || typeof v !== "object") && syncUnique(list, (v) => v))) {
        return mergeSyncSet(...lists);
      }
      if (lists.every((list) => list.every((v) => syncIsObject(v) && v.id != null && typeof v.id !== "object") && syncUnique(list, (v) => String(v.id)))) {
        return mergeSyncById(...lists, localNewer);
      }
    }
    return localNewer ? local : remote;
  }
  function mergeCloudStates(base, local, remote) {
    if (!syncIsObject(local)) return remote;
    if (!syncIsObject(remote)) return local;
    const [l, r] = [JSON.stringify(local), JSON.stringify(remote)];
    if (l === r) return local;
    const localAt = Number(local.meta?.updatedAt) || 0;
    const remoteAt = Number(remote.meta?.updatedAt) || 0;
    if (!syncIsObject(base)) return remoteAt > localAt ? remote : local;
    const b = JSON.stringify(base);
    if (l === b) return remote;
    if (r === b) return local;
    const merged = mergeSyncObject(base, local, remote, localAt >= remoteAt);
    for (const key of Object.keys(local)) if (!(key in remote) && !(key in merged)) merged[key] = local[key];
    merged.meta = { ...merged.meta || {}, updatedAt: Math.max(localAt, remoteAt) };
    return merged;
  }
  function createConflictRecoveryPortableBackup(currentState, storage2, {
    backupFormat,
    backupSchemaVersion,
    encodePreferences,
    cloneDataFn,
    suffix = ""
  } = {}) {
    const preferences = encodePreferences(storage2, { suffix });
    return {
      format: backupFormat,
      schemaVersion: backupSchemaVersion,
      app: "Life Ledger \xB7 Deep Review",
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      scope: "all",
      range: { scope: "all", start: "", end: "" },
      data: cloneDataFn(currentState),
      ...preferences ? { preferences } : {}
    };
  }
  function encodeSyncConflictRecord({
    backup,
    provider,
    baseRevision,
    remoteRevision,
    detectedAt = Date.now(),
    pendingRemoteResolution = false
  }) {
    return {
      version: SYNC_CONFLICT_RECORD_VERSION,
      detectedAt,
      provider,
      baseRevision: cloudStateRevision(baseRevision),
      remoteRevision: cloudStateRevision(remoteRevision),
      backup,
      ...pendingRemoteResolution ? { pendingRemoteResolution: true } : {}
    };
  }
  function decodeSyncConflictRecord(raw, { backupFormat, backupSchemaVersion } = {}) {
    if (!backupPrefIsRecord(raw) || raw.version !== SYNC_CONFLICT_RECORD_VERSION) return null;
    if (raw.pendingRemoteResolution !== void 0 && raw.pendingRemoteResolution !== true) return null;
    const backup = raw.backup;
    if (!backupPrefIsRecord(backup) || backup.format !== backupFormat || backup.scope !== "all") return null;
    if (!Number.isFinite(Number(backup.schemaVersion)) || Number(backup.schemaVersion) > backupSchemaVersion) return null;
    if (!validCloudApplicationPayload(backup.data)) return null;
    if (decodeBackupPreferences(backup.preferences) === null && backup.preferences != null) return null;
    const detectedAt = Number(raw.detectedAt);
    if (!Number.isFinite(detectedAt) || detectedAt <= 0) return null;
    return {
      version: SYNC_CONFLICT_RECORD_VERSION,
      detectedAt,
      provider: typeof raw.provider === "string" ? raw.provider : "",
      baseRevision: cloudStateRevision(raw.baseRevision),
      remoteRevision: cloudStateRevision(raw.remoteRevision),
      backup,
      pendingRemoteResolution: raw.pendingRemoteResolution === true
    };
  }
  function syncConflictRecordPendingRemote(record) {
    return record?.pendingRemoteResolution === true;
  }
  function readSyncConflictRecord(storage2, options) {
    if (!storage2 || typeof storage2.getItem !== "function") return null;
    let rawText = null;
    try {
      rawText = storage2.getItem(SYNC_CONFLICT_STORAGE_KEY);
    } catch {
      return null;
    }
    if (!rawText) return null;
    try {
      return decodeSyncConflictRecord(JSON.parse(rawText), options);
    } catch {
      return null;
    }
  }
  function writeSyncConflictRecord(storage2, record) {
    if (!storage2 || typeof storage2.setItem !== "function" || !record) return false;
    try {
      storage2.setItem(SYNC_CONFLICT_STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch {
      return false;
    }
  }
  function clearSyncConflictRecord(storage2) {
    if (!storage2 || typeof storage2.removeItem !== "function") return false;
    try {
      storage2.removeItem(SYNC_CONFLICT_STORAGE_KEY);
      return true;
    } catch {
      return false;
    }
  }
  function conflictRecoveryDownloadName(record) {
    const stamp = new Date(record.detectedAt);
    const y = stamp.getFullYear();
    const m = String(stamp.getMonth() + 1).padStart(2, "0");
    const d = String(stamp.getDate()).padStart(2, "0");
    return `life-ledger-conflict-backup-${y}-${m}-${d}.json`;
  }
  function planCloudStateConflict({
    losingState,
    storage: storage2,
    conflictBody,
    baseRevision,
    provider,
    backupFormat,
    backupSchemaVersion,
    encodePreferences,
    cloneDataFn,
    seed: seed2,
    base,
    suffix = ""
  }) {
    const backup = createConflictRecoveryPortableBackup(losingState, storage2, {
      backupFormat,
      backupSchemaVersion,
      encodePreferences,
      cloneDataFn,
      suffix
    });
    const record = encodeSyncConflictRecord({
      backup,
      provider,
      baseRevision,
      remoteRevision: conflictBody?.revision,
      detectedAt: Date.now()
    });
    const remoteState = mergeRemoteCloudPayload(conflictBody?.payload, seed2, cloneDataFn, losingState?.ledger);
    if (!remoteState) {
      return {
        kind: "malformed",
        record: encodeSyncConflictRecord({
          backup,
          provider,
          baseRevision,
          remoteRevision: conflictBody?.revision,
          detectedAt: record.detectedAt,
          pendingRemoteResolution: true
        })
      };
    }
    return {
      kind: "adopted",
      record,
      adoptedState: mergeCloudStates(base, cloneDataFn(losingState), remoteState),
      remoteState,
      remoteRevision: cloudStateRevision(conflictBody.revision)
    };
  }
  function commitCloudConflictPlan(plan, storage2, persist = writeSyncConflictRecord) {
    if (!persist(storage2, plan.record)) return { status: "storage_failed" };
    if (plan.kind === "adopted") return { status: "adopted", plan };
    return { status: "pending_remote" };
  }
  function resolvePendingConflictOnRemoteGet(remote, storage2, seed2, cloneDataFn, codecOptions, persist = writeSyncConflictRecord, { base, localState } = {}) {
    const pending = readSyncConflictRecord(storage2, codecOptions);
    if (!syncConflictRecordPendingRemote(pending)) return null;
    const local = localState || pending?.backup?.data;
    const remoteState = mergeRemoteCloudPayload(remote?.payload, seed2, cloneDataFn, local?.ledger);
    if (!remoteState) return null;
    const adoptedState = mergeCloudStates(base, cloneDataFn(local), remoteState);
    const cleared = encodeSyncConflictRecord({
      backup: pending.backup,
      provider: pending.provider,
      baseRevision: pending.baseRevision,
      remoteRevision: remote?.revision,
      detectedAt: pending.detectedAt
    });
    if (!persist(storage2, cleared)) return null;
    return {
      adoptedState,
      remoteState,
      remoteRevision: cloudStateRevision(remote?.revision),
      record: { ...cleared, pendingRemoteResolution: false }
    };
  }
  var SYNC_CONFLICT_STORAGE_BLOCK_KEY = "life-ledger-sync-conflict-storage-block-v1";
  var SYNC_CONFLICT_STORAGE_BLOCK_VERSION = 1;
  var cloudSyncConflictStorageBlockSession = false;
  function encodeSyncConflictStorageBlockMarker(detectedAt = Date.now()) {
    return JSON.stringify({ version: SYNC_CONFLICT_STORAGE_BLOCK_VERSION, detectedAt });
  }
  function decodeSyncConflictStorageBlockMarker(raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.version !== SYNC_CONFLICT_STORAGE_BLOCK_VERSION) return false;
      const detectedAt = Number(parsed.detectedAt);
      return Number.isFinite(detectedAt) && detectedAt > 0;
    } catch {
      return false;
    }
  }
  function readSyncConflictStorageBlockFromStore(store) {
    if (!store || typeof store.getItem !== "function") return false;
    try {
      const raw = store.getItem(SYNC_CONFLICT_STORAGE_BLOCK_KEY);
      return raw ? decodeSyncConflictStorageBlockMarker(raw) : false;
    } catch {
      return false;
    }
  }
  function activateSyncConflictStorageBlock(localStorageRef, sessionStorageRef) {
    cloudSyncConflictStorageBlockSession = true;
    const marker = encodeSyncConflictStorageBlockMarker();
    try {
      localStorageRef?.setItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY, marker);
    } catch {
    }
    try {
      sessionStorageRef?.setItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY, marker);
    } catch {
    }
  }
  function clearSyncConflictStorageBlock(localStorageRef, sessionStorageRef) {
    cloudSyncConflictStorageBlockSession = false;
    try {
      localStorageRef?.removeItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY);
    } catch {
    }
    try {
      sessionStorageRef?.removeItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY);
    } catch {
    }
  }
  function syncConflictStorageBlockActive(localStorageRef, sessionStorageRef) {
    if (cloudSyncConflictStorageBlockSession) return true;
    if (readSyncConflictStorageBlockFromStore(localStorageRef)) {
      cloudSyncConflictStorageBlockSession = true;
      return true;
    }
    if (readSyncConflictStorageBlockFromStore(sessionStorageRef)) {
      cloudSyncConflictStorageBlockSession = true;
      return true;
    }
    return false;
  }
  function cloudSyncStorageBlockPaused(provider, localStorageRef = globalThis.localStorage, sessionStorageRef = globalThis.sessionStorage) {
    return provider === "cloudflare" && syncConflictStorageBlockActive(localStorageRef, sessionStorageRef);
  }
  function conflictRecoveryStorageFallbackActive(record, provider, localStorageRef, sessionStorageRef) {
    return !record && cloudSyncStorageBlockPaused(provider, localStorageRef, sessionStorageRef);
  }

  // core/cloud.js
  var cloud_exports = {};
  __export(cloud_exports, {
    authExpired: () => authExpired,
    cloudBaseAdapter: () => cloudBaseAdapter,
    cloudMode: () => cloudMode,
    conflictBlocksAutoPush: () => conflictBlocksAutoPush,
    connect: () => connect,
    isAuthFailure: () => isAuthFailure,
    isCloudBaseAuthError: () => isCloudBaseAuthError,
    markAuthExpired: () => markAuthExpired,
    markSeedPending: () => markSeedPending,
    mergeRemoteIntoLocal: () => mergeRemoteIntoLocal,
    nextCloudRetryDelay: () => nextCloudRetryDelay,
    parts: () => parts,
    pull: () => pull,
    push: () => push,
    readSyncBase: () => readSyncBase,
    reconnect: () => reconnect,
    retryDelayMs: () => retryDelayMs,
    revisionTracker: () => revisionTracker,
    runtime: () => runtime,
    setAuthExpired: () => setAuthExpired,
    storageBlockPaused: () => storageBlockPaused,
    syncConflictRecordOptions: () => syncConflictRecordOptions,
    syncReady: () => syncReady,
    writeSyncBase: () => writeSyncBase
  });

  // core/parts.js
  var parts_exports = {};
  __export(parts_exports, {
    canonicalJson: () => canonicalJson,
    createPartCodec: () => createPartCodec
  });
  var canonicalJson = (value) => JSON.stringify(value, (_key, item) => item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]])) : item);
  function createPartCodec(options = {}) {
    const subtle = "subtle" in options ? options.subtle : globalThis.crypto?.subtle;
    let known = {};
    const hashCache = {};
    const codec = {
      get known() {
        return known;
      },
      set known(value) {
        known = value;
      },
      // The ledger/insights JSON of this moment (taken synchronously, before any await).
      texts(source) {
        const texts = {};
        for (const name of CLOUD_PARTS) if (source[name] !== void 0) texts[name] = JSON.stringify(source[name]);
        return texts;
      },
      async hashes(texts) {
        const hashes = {};
        if (!subtle) return hashes;
        for (const [name, text] of Object.entries(texts)) {
          const cached = hashCache[name];
          if (cached?.text === text) {
            hashes[name] = cached.hash;
            continue;
          }
          const digest = await subtle.digest("SHA-256", new TextEncoder().encode(canonicalJson(JSON.parse(text))));
          const hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
          hashCache[name] = { text, hash };
          hashes[name] = hash;
        }
        return hashes;
      },
      url(hashes) {
        const have = Object.entries(hashes).map(([name, hash]) => `${name}:${hash}`).join(",");
        return have ? `${CLOUD_API}?have=${have}` : CLOUD_API;
      },
      // What the cloud holds now; a reply without parts means it holds none, so older hashes are forgotten.
      remember(body) {
        if (!body || typeof body !== "object" || !("revision" in body)) return;
        known = body.parts && typeof body.parts === "object" ? { ...body.parts } : {};
      },
      // After a pull: a part this device took over from the cloud is the cloud's part, even when tidying it on
      // arrival (ledger normalize fills defaults) changed its text. Until this device edits it, only the reference is sent.
      noteUnchanged(remoteState, localState) {
        for (const name of CLOUD_PARTS) {
          const hash = known[name];
          if (typeof hash !== "string" || remoteState?.[name] === void 0) continue;
          const text = JSON.stringify(localState[name]);
          if (text === JSON.stringify(remoteState[name])) hashCache[name] = { text, hash };
        }
      },
      // The cloud left out the parts this device said it has: put this device's copy back.
      unpack(body, texts, hashes) {
        codec.remember(body);
        const payload = body?.payload;
        if (!payload || typeof payload !== "object") return body;
        for (const name of CLOUD_PARTS) {
          const ref = payload[name];
          if (!ref || typeof ref !== "object" || typeof ref.$part !== "string") continue;
          if (hashes[name] !== ref.$part) throw new Error(`Cloud left out ${name} this device does not have`);
          payload[name] = JSON.parse(texts[name]);
        }
        return body;
      },
      // Everything except ledger/insights, taken in the same instant as the part texts.
      core(source, texts) {
        return JSON.stringify(source, function(key, value) {
          return this === source && key in texts ? void 0 : value;
        });
      },
      // Whole state as JSON, with the parts the cloud already has replaced by their hash.
      pack(core, texts, hashes) {
        let out = core.slice(0, -1);
        for (const [name, text] of Object.entries(texts)) {
          const value = typeof hashes[name] === "string" && known[name] === hashes[name] ? JSON.stringify({ $part: hashes[name] }) : text;
          out += `${out.length > 1 ? "," : ""}${JSON.stringify(name)}:${value}`;
        }
        return `${out}}`;
      }
    };
    return codec;
  }

  // core/cloud.js
  var cloudMode = cloudProvider !== "local";
  var cloudBaseAdapter = cloudBaseConfigured ? globalThis.LifeLedgerCloudBase.createAdapter() : null;
  var hooks = {
    status(_mode, _key) {
    },
    toast(_key) {
    },
    remoteApplied() {
    },
    adoptRemote(_payload, _options) {
    },
    conflictChanged() {
    }
  };
  function connect(uiHooks) {
    Object.assign(hooks, uiHooks);
  }
  var authExpired = false;
  function setAuthExpired(value) {
    authExpired = value;
  }
  function syncConflictRecordOptions() {
    return { backupFormat: BACKUP_FORMAT, backupSchemaVersion: BACKUP_SCHEMA_VERSION };
  }
  function storageBlockPaused() {
    return cloudSyncStorageBlockPaused(cloudProvider);
  }
  function conflictBlocksAutoPush() {
    if (cloudProvider !== "cloudflare") return false;
    if (storageBlockPaused()) return true;
    return syncConflictRecordPendingRemote(readSyncConflictRecord(stateStorage, syncConflictRecordOptions()));
  }
  var revisionTracker = createCloudRevisionTracker();
  var runtime = createCloudSyncRuntime({
    initialSyncReady: !cloudMode,
    pushDelayMs: 500,
    getCloudMode: () => cloudMode,
    getAuthExpired: () => authExpired,
    onDeferredPush: () => {
      void push();
    }
  });
  var syncReady = () => runtime.state.syncReady;
  connectSyncGate(runtime);
  var SYNC_BASE_STORAGE_KEY = "life-ledger-sync-base-v1";
  var syncBaseText;
  function readSyncBase() {
    if (syncBaseText === void 0) {
      try {
        syncBaseText = stateStorage.getItem(SYNC_BASE_STORAGE_KEY) || "";
      } catch {
        syncBaseText = "";
      }
    }
    try {
      return syncBaseText ? JSON.parse(syncBaseText) : void 0;
    } catch {
      return void 0;
    }
  }
  function writeSyncBase(text) {
    if (text === syncBaseText) return;
    syncBaseText = text;
    try {
      stateStorage.setItem(SYNC_BASE_STORAGE_KEY, text);
    } catch (error) {
      console.warn("Sync base was not saved", error);
    }
  }
  function mergeRemoteIntoLocal(remoteState) {
    const state2 = getState();
    const merged = mergeCloudStates(readSyncBase(), state2, remoteState);
    const remoteText = JSON.stringify(remoteState);
    writeSyncBase(remoteText);
    if (merged !== state2) {
      replaceState(merged);
      writeLocal();
    }
    if (JSON.stringify(getState()) !== remoteText) runtime.state.dirty = true;
    return merged;
  }
  var seedPending = false;
  var ledgerBackfillPending = false;
  function markSeedPending() {
    seedPending = true;
  }
  function isAuthFailure(response) {
    return response.status === 401 || response.status === 403 || response.type === "opaqueredirect" || response.redirected && /cloudflareaccess\.com|\/cdn-cgi\/access\//.test(String(response.url));
  }
  var CLOUD_RETRY_MIN_MS = 4e3;
  var CLOUD_RETRY_MAX_MS = 5 * 60 * 1e3;
  function nextCloudRetryDelay(previous) {
    return previous ? Math.min(previous * 2, CLOUD_RETRY_MAX_MS) : CLOUD_RETRY_MIN_MS;
  }
  var retryDelay = 0;
  var retryDelayMs = () => retryDelay;
  var retryTimer = null;
  var pullPromise = null;
  var reconnectPromise = null;
  function markAuthExpired() {
    if (!authExpired) hooks.toast("save.authExpired");
    authExpired = true;
    runtime.onAuthFailure();
    clearTimeout(retryTimer);
    hooks.status("auth", "save.authExpired");
  }
  function isCloudBaseAuthError(error) {
    return error?.name === "CloudBaseAuthRequiredError" || /login|sign-in|credential|auth/i.test(String(error?.message || ""));
  }
  function scheduleRetry() {
    clearTimeout(retryTimer);
    retryDelay = nextCloudRetryDelay(retryDelay);
    retryTimer = setTimeout(() => {
      if (!authExpired && navigator.onLine) void reconnect();
    }, retryDelay);
  }
  async function reconnect() {
    if (!cloudMode || authExpired || !navigator.onLine) return;
    if (storageBlockPaused()) return;
    if (reconnectPromise) return reconnectPromise;
    reconnectPromise = (async () => {
      try {
        const result = await pull();
        if (result.outcome === "auth") markAuthExpired();
        if (runtime.shouldReconnectPush(result.outcome) && !conflictBlocksAutoPush()) await push();
      } catch (error) {
        console.warn("Cloud reconnect sync failed", error);
      }
    })().finally(() => {
      reconnectPromise = null;
    });
    return reconnectPromise;
  }
  var parts = createPartCodec();
  function afterPushSuccess(sentText) {
    retryDelay = 0;
    clearTimeout(retryTimer);
    runtime.afterPushSuccess();
    hooks.status("cloud", "save.cloudSaved");
    if (JSON.stringify(getState()) === sentText) return;
    runtime.state.dirty = true;
    runtime.scheduleDeferredPush();
  }
  async function push(options = {}) {
    if (cloudProvider === "cloudflare" && storageBlockPaused()) {
      hooks.status("", "save.conflictStorageFailed");
      return false;
    }
    if (!runtime.canPush(options)) return false;
    runtime.clearPendingPushTimer();
    hooks.status("syncing", "save.syncing");
    try {
      if (cloudProvider === "cloudbase") {
        const state2 = getState();
        const sentText2 = JSON.stringify(state2);
        await cloudBaseAdapter.putState(state2);
        writeSyncBase(sentText2);
        authExpired = false;
        afterPushSuccess(sentText2);
        return true;
      }
      const baseRevision = revisionTracker.baseRevisionForPut();
      const sentState = getState();
      const sentText = JSON.stringify(sentState);
      const texts = parts.texts(sentState);
      const core = parts.core(sentState, texts);
      const hashes = await parts.hashes(texts);
      const payloadText = parts.pack(core, texts, hashes);
      const response = await fetch(parts.url(hashes), {
        method: "PUT",
        redirect: "manual",
        headers: { "content-type": "application/json" },
        body: `{"payload":${payloadText},"baseRevision":${baseRevision}}`
      });
      if (isAuthFailure(response)) {
        markAuthExpired();
        return false;
      }
      if (response.status === 409) {
        let conflictBody = null;
        try {
          conflictBody = parts.unpack(await response.json(), texts, hashes);
        } catch {
          conflictBody = null;
        }
        const plan = planCloudStateConflict({
          losingState: getState(),
          storage: localStorage,
          conflictBody,
          baseRevision,
          provider: cloudProvider,
          backupFormat: BACKUP_FORMAT,
          backupSchemaVersion: BACKUP_SCHEMA_VERSION,
          encodePreferences: encodeBackupPreferences,
          cloneDataFn: cloneData,
          seed,
          base: readSyncBase(),
          suffix: globalThis.LifeLedgerStorageSuffix || ""
        });
        let commit = commitCloudConflictPlan(plan, stateStorage);
        if (commit.status !== "storage_failed" && await stateStorage.flush?.()) commit = { status: "storage_failed" };
        if (commit.status === "storage_failed") {
          activateSyncConflictStorageBlock(localStorage, sessionStorage);
          runtime.afterPushFailure();
          hooks.conflictChanged();
          hooks.status("", "save.conflictStorageFailed");
          return false;
        }
        hooks.conflictChanged();
        if (commit.status === "adopted") {
          const adoptedPlan = commit.plan;
          replaceState(adoptedPlan.adoptedState);
          writeLocal();
          writeSyncBase(JSON.stringify(adoptedPlan.remoteState));
          revisionTracker.noteRemoteBody({ revision: adoptedPlan.remoteRevision });
          hooks.adoptRemote(conflictBody?.payload, { full: true });
          hooks.remoteApplied();
          authExpired = false;
          runtime.afterPushSuccess();
          if (JSON.stringify(getState()) === JSON.stringify(adoptedPlan.remoteState)) {
            hooks.status("cloud", "save.cloudSaved");
            return true;
          }
          runtime.state.dirty = true;
          if ((options.mergeAttempt || 0) < 3) return push({ ...options, mergeAttempt: (options.mergeAttempt || 0) + 1 });
          runtime.afterPushFailure();
          hooks.status("", "save.networkRetry");
          scheduleRetry();
          return false;
        }
        runtime.afterPushFailure();
        hooks.status("", "save.conflictPendingResolution");
        return false;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json();
      parts.remember(body);
      revisionTracker.notePutSuccess(body);
      writeSyncBase(sentText);
      authExpired = false;
      afterPushSuccess(sentText);
      return true;
    } catch (error) {
      if (cloudProvider === "cloudbase" && isCloudBaseAuthError(error)) {
        markAuthExpired();
        return false;
      }
      console.warn("Cloud sync failed", error);
      runtime.afterPushFailure();
      hooks.status("", String(error?.message) === "HTTP 413" ? "save.cloudTooLarge" : "save.networkRetry");
      scheduleRetry();
      return false;
    }
  }
  async function pull() {
    if (cloudProvider === "cloudflare" && storageBlockPaused()) {
      hooks.status("", "save.conflictStorageFailed");
      return { outcome: "storage_blocked" };
    }
    if (pullPromise) return pullPromise;
    pullPromise = pullOnce().finally(() => {
      pullPromise = null;
    });
    return pullPromise;
  }
  async function fetchRemoteOutcome() {
    if (cloudProvider === "cloudbase") {
      const remote2 = await cloudBaseAdapter.getState();
      if (!remote2) {
        hooks.adoptRemote(null, { full: false });
        return "missing";
      }
      const remoteState2 = mergeRemoteCloudPayload(remote2?.payload, seed, cloneData, getState().ledger);
      if (remoteState2) {
        const before = getState();
        if (mergeRemoteIntoLocal(remoteState2) !== before) hooks.remoteApplied();
      }
      hooks.adoptRemote(remote2?.payload, { full: true });
      authExpired = false;
      if (shouldBackfillCloudLedger(remote2?.payload, getState())) ledgerBackfillPending = true;
      return "loaded";
    }
    const texts = parts.texts(getState());
    const hashes = await parts.hashes(texts);
    const response = await fetch(parts.url(hashes), { headers: { accept: "application/json" }, redirect: "manual" });
    if (isAuthFailure(response)) return "auth";
    if (response.status === 404) {
      authExpired = false;
      parts.known = {};
      revisionTracker.reset();
      hooks.adoptRemote(null, { full: false });
      return "missing";
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const remote = parts.unpack(await response.json(), texts, hashes);
    const pendingResolved = resolvePendingConflictOnRemoteGet(
      remote,
      stateStorage,
      seed,
      cloneData,
      syncConflictRecordOptions(),
      writeSyncConflictRecord,
      { base: readSyncBase(), localState: getState() }
    );
    if (pendingResolved) {
      replaceState(pendingResolved.adoptedState);
      writeLocal();
      const remoteText = JSON.stringify(pendingResolved.remoteState);
      writeSyncBase(remoteText);
      if (JSON.stringify(getState()) !== remoteText) runtime.state.dirty = true;
      revisionTracker.noteRemoteBody({ revision: pendingResolved.remoteRevision });
      parts.noteUnchanged(pendingResolved.remoteState, getState());
      hooks.adoptRemote(remote?.payload, { full: true });
      hooks.remoteApplied();
      hooks.conflictChanged();
      authExpired = false;
      return "loaded";
    }
    revisionTracker.noteRemoteBody(remote);
    const remoteState = mergeRemoteCloudPayload(remote?.payload, seed, cloneData, getState().ledger);
    if (remoteState) {
      const before = getState();
      if (mergeRemoteIntoLocal(remoteState) !== before) hooks.remoteApplied();
      parts.noteUnchanged(remoteState, getState());
    }
    hooks.adoptRemote(remote?.payload, { full: true });
    authExpired = false;
    if (shouldBackfillCloudLedger(remote?.payload, getState())) ledgerBackfillPending = true;
    return "loaded";
  }
  async function pullOnce() {
    hooks.status("syncing", "save.connecting");
    try {
      const result = await runtime.pullLifecycle({
        performGet: async () => {
          try {
            return await fetchRemoteOutcome();
          } catch (error) {
            if (cloudProvider === "cloudbase" && isCloudBaseAuthError(error)) return "auth";
            return "failure";
          }
        },
        performMissingInit: () => push({ force: true, allowDuringPull: true })
      });
      if (result.outcome === "auth") markAuthExpired();
      else if (result.outcome === "loaded" && seedPending && !conflictBlocksAutoPush()) {
        seedPending = false;
        hooks.status("cloud", "save.cloudSaved");
        save({ bumpUpdatedAt: true });
      } else if (result.outcome === "loaded") {
        if (!runtime.state.dirty) {
          retryDelay = 0;
          clearTimeout(retryTimer);
        }
        hooks.status("cloud", "save.cloudSaved");
        if (ledgerBackfillPending && !conflictBlocksAutoPush()) {
          ledgerBackfillPending = false;
          save({ bumpUpdatedAt: true });
        }
        if (!conflictBlocksAutoPush()) runtime.scheduleDeferredPush();
      } else if (result.outcome === "failure") {
        console.warn("Cloud pull failed");
        if (!authExpired) {
          hooks.status("", "save.networkRetry");
          scheduleRetry();
        }
      }
      return result;
    } catch (error) {
      if (cloudProvider === "cloudbase" && isCloudBaseAuthError(error)) {
        markAuthExpired();
        return { outcome: "auth" };
      }
      console.warn("Cloud pull failed", error);
      runtime.state.syncReady = false;
      if (!authExpired) {
        hooks.status("", "save.networkRetry");
        scheduleRetry();
      }
      return { outcome: "failure" };
    }
  }

  // core/i18n.js
  var i18n_exports = {};
  __export(i18n_exports, {
    dailyQuoteLibrary: () => dailyQuoteLibrary,
    i18n: () => i18n,
    initialLanguage: () => initialLanguage,
    monthNames: () => monthNames,
    pick: () => pick,
    supportedLanguages: () => supportedLanguages,
    translate: () => translate
  });
  var i18n = {
    zh: {
      locale: "zh-CN",
      title: "Life Ledger \xB7 \u6DF1\u5EA6\u590D\u76D8",
      metaDescription: "\u4E00\u5957\u4F1A\u968F\u7740\u4F60\u6210\u957F\u7684\u79C1\u4EBA\u4E60\u60EF\u4E0E\u6DF1\u5EA6\u590D\u76D8\u7CFB\u7EDF\u3002",
      brand: "Life Ledger",
      brandSmall: "\u6DF1\u5EA6\u590D\u76D8",
      nav: {
        today: "\u4ECA\u65E5",
        week: "\u672C\u5468",
        timeline: "\u65F6\u95F4\u8F74",
        insights: "\u6D1E\u89C1",
        review: "\u590D\u76D8",
        ledger: "\u8BB0\u8D26",
        habits: "\u4E60\u60EF\u8BBE\u7F6E",
        "longrange": "\u957F\u671F"
      },
      sidebarQuote: { text: "\u4E0D\u79EF\u8DEC\u6B65\uFF0C\n\u65E0\u4EE5\u81F3\u5343\u91CC\u3002", source: "\u300A\u8340\u5B50\xB7\u529D\u5B66\u300B" },
      profileName: "\u4E2A\u4EBA\u590D\u76D8\u7A7A\u95F4",
      exportTitle: "\u5BFC\u5165\u4E0E\u5BFC\u51FA",
      pwa: { install: "\u5B89\u88C5\u4E3A\u5E94\u7528", ready: "\u53EF\u5B89\u88C5", manual: "\u8BF7\u4F7F\u7528\u6D4F\u89C8\u5668\u83DC\u5355\u4E2D\u7684\u201C\u6DFB\u52A0\u5230\u4E3B\u5C4F\u5E55\u201D\u6216\u201C\u5B89\u88C5\u5E94\u7528\u201D\u3002", installed: "Life Ledger \u5DF2\u5B89\u88C5" },
      theme: { label: "\u5916\u89C2", system: "\u8DDF\u968F\u7CFB\u7EDF", light: "\u6D45\u8272\u6A21\u5F0F", dark: "\u6DF1\u8272\u6A21\u5F0F" },
      toolbar: { open: "\u5C55\u5F00\u5DE5\u5177", close: "\u6536\u8D77\u5DE5\u5177", short: "\u5DE5\u5177" },
      yearSuffix: "\u5E74",
      monthSuffix: "\u6708",
      todayButton: "\u56DE\u5230\u4ECA\u5929",
      save: {
        localPreview: "\u5DF2\u4FDD\u5B58\u5728\u672C\u673A",
        connecting: "\u6B63\u5728\u8FDE\u63A5",
        syncing: "\u6B63\u5728\u540C\u6B65",
        cloudSaved: "\u4E91\u7AEF\u5DF2\u4FDD\u5B58",
        networkRetry: "\u7F51\u7EDC\u5F02\u5E38 \xB7 \u81EA\u52A8\u91CD\u8BD5",
        cloudTooLarge: "\u4E91\u7AEF\u5B58\u50A8\u5DF2\u6EE1 \xB7 \u540C\u6B65\u5DF2\u6682\u505C\uFF0C\u8BF7\u8054\u7CFB\u7EF4\u62A4",
        conflictStorageFailed: "\u65E0\u6CD5\u4FDD\u5B58\u51B2\u7A81\u526F\u672C \xB7 \u540C\u6B65\u5DF2\u6682\u505C",
        localFailed: "\u672C\u673A\u4FDD\u5B58\u5931\u8D25 \xB7 \u521A\u624D\u7684\u6539\u52A8\u53EF\u80FD\u6CA1\u5B58\u4E0A",
        conflictPendingResolution: "\u51B2\u7A81\u526F\u672C\u5DF2\u4FDD\u5B58 \xB7 \u7B49\u5F85\u62C9\u53D6\u8F83\u65B0\u7684\u4E91\u7AEF\u526F\u672C",
        authExpired: "\u4E91\u540C\u6B65\u9700\u8981\u767B\u5F55 \xB7 \u70B9\u51FB\u7EE7\u7EED",
        profileCloud: "\u4E91\u7AEF\u540C\u6B65",
        profileCloudBase: "CloudBase \u4E91\u540C\u6B65",
        profileSyncing: "\u6B63\u5728\u8FDE\u63A5\u4E91\u7AEF",
        profileAuth: "\u4E91\u540C\u6B65\u5C1A\u672A\u8FDE\u63A5",
        profilePending: "\u4E91\u7AEF\u8FDE\u63A5\u5F85\u6062\u590D",
        profileLocal: "\u672C\u673A\u4FDD\u5B58 \xB7 \u53EF\u5BFC\u51FA\u5907\u4EFD",
        authTitle: "\u70B9\u51FB\u767B\u5F55\u6216\u914D\u7F6E Cloudflare Access"
      },
      cloudbase: {
        account: "\u4E91\u540C\u6B65\u8D26\u6237",
        kicker: "\u79C1\u6709\u540C\u6B65",
        title: "\u8FDE\u63A5\u817E\u8BAF\u4E91\u540C\u6B65",
        intro: "\u4F7F\u7528\u90AE\u7BB1\u9A8C\u8BC1\u7801\u767B\u5F55\u3002\u4F1A\u8BDD\u6709\u6548\u671F\u95F4\u65E0\u9700\u91CD\u590D\u9A8C\u8BC1\uFF0C\u6570\u636E\u53EA\u5199\u5165\u4F60\u81EA\u5DF1\u7684 CloudBase \u73AF\u5883\u3002",
        email: "\u90AE\u7BB1",
        code: "\u9A8C\u8BC1\u7801",
        codePlaceholder: "6\u4F4D\u9A8C\u8BC1\u7801",
        send: "\u53D1\u9001\u9A8C\u8BC1\u7801",
        sending: "\u6B63\u5728\u53D1\u9001\u2026",
        sent: "\u9A8C\u8BC1\u7801\u5DF2\u53D1\u9001\uFF0C\u8BF7\u67E5\u770B\u90AE\u7BB1\u3002",
        note: "\u9996\u6B21\u90E8\u7F72\u8005\u9700\u8981\u5728 CloudBase \u63A7\u5236\u53F0\u5F00\u542F\u201C\u90AE\u7BB1\u9A8C\u8BC1\u7801 \u2192 \u90AE\u4EF6\u4EE3\u53D1\u201D\u3002\u8FD9\u662F\u4E00\u6B21\u6027\u514D\u8D39\u8BBE\u7F6E\u3002",
        later: "\u7A0D\u540E",
        confirm: "\u767B\u5F55\u5E76\u540C\u6B65",
        signingIn: "\u6B63\u5728\u767B\u5F55\u2026",
        connected: "\u5DF2\u8FDE\u63A5 CloudBase\u3002",
        signOut: "\u9000\u51FA\u767B\u5F55",
        signedOut: "\u5DF2\u9000\u51FA\u4E91\u540C\u6B65\u3002",
        close: "\u5173\u95ED\u817E\u8BAF\u4E91\u767B\u5F55",
        error: "\u65E0\u6CD5\u8FDE\u63A5 CloudBase\uFF0C\u8BF7\u68C0\u67E5\u90AE\u7BB1\u9A8C\u8BC1\u7801\u548C\u90E8\u7F72\u8BBE\u7F6E\u3002"
      },
      viewTitles: {
        today: "\u4ECA\u65E5",
        week: "\u672C\u5468",
        timeline: "\u65F6\u95F4\u8F74",
        review: "\u6708\u5EA6\u590D\u76D8",
        habits: "\u4E60\u60EF",
        ledger: "\u8BB0\u8D26",
        "longrange": "\u957F\u671F",
        "insights": "\u6D1E\u89C1"
      },
      hero: {
        quote: "\u4E0D\u79EF\u5C0F\u6D41\uFF0C\n\u65E0\u4EE5\u6210\u6C5F\u6D77\u3002",
        source: "\u300A\u8340\u5B50\xB7\u529D\u5B66\u300B",
        progress: "\u4ECA\u65E5\u5B8C\u6210",
        selectedProgress: "\u5F53\u65E5\u5B8C\u6210",
        progressText: "{done} / {total} \u9879\u5B8C\u6210"
      },
      mood: {
        kicker: "\u5FC3\u60C5",
        title: "\u4ECA\u5929\u6574\u4F53\u611F\u89C9\u5982\u4F55\uFF1F",
        selectedTitle: "\u8FD9\u4E00\u5929\u6574\u4F53\u611F\u89C9\u5982\u4F55\uFF1F",
        values: { \u4F4E\u843D: "\u4F4E\u843D", \u5E73\u9759: "\u5E73\u9759", \u5F88\u597D: "\u5F88\u597D" },
        note: "\u4EBA\u6709\u60B2\u6B22\u79BB\u5408\uFF0C\u6708\u6709\u9634\u6674\u5706\u7F3A\u3002",
        source: "\u82CF\u8F7C\u300A\u6C34\u8C03\u6B4C\u5934\u300B",
        moodSpendReview: "\u590D\u76D8\u91CC\u770B\u5FC3\u60C5\u4E0E\u652F\u51FA \u2192"
      },
      moodReason: { kicker: "\u5FC3\u60C5\u672D\u8BB0", title: "\u4E3A\u4EC0\u4E48\u4ECA\u5929\u611F\u89C9{mood}\uFF1F", help: "\u8FD9\u5B8C\u5168\u662F\u53EF\u9009\u7684\u3002\u7559\u4E0B\u4E00\u53E5\u8BDD\uFF0C\u672A\u6765\u56DE\u770B\u65F6\u4F1A\u66F4\u5BB9\u6613\u7406\u89E3\u8FD9\u4E00\u5929\u3002", label: "\u4ECA\u5929\u4E3A\u4EC0\u4E48\u4F1A\u6709\u8FD9\u6837\u7684\u611F\u53D7\uFF1F", placeholder: "\u4F8B\u5982\uFF1A\u5B8C\u6210\u4E86\u4E00\u4EF6\u62D6\u4E86\u5F88\u4E45\u7684\u4E8B\u60C5\u2026\u2026", skip: "\u6682\u4E0D\u8BB0\u5F55", save: "\u4FDD\u5B58\u539F\u56E0", close: "\u5173\u95ED\u5FC3\u60C5\u539F\u56E0", summary: "\u539F\u56E0 \xB7 {reason}" },
      timeline: {
        kicker: "\u8BB0\u5FC6\u65F6\u95F4\u8F74",
        title: "\u65F6\u95F4\u8F74",
        description: "\u6CBF\u7740\u5FC3\u60C5\u4E0E\u7167\u7247\uFF0C\u91CD\u65B0\u770B\u89C1\u8D70\u8FC7\u7684\u65E5\u5B50\u3002",
        previous: "\u4E0A\u4E2A\u6708",
        next: "\u4E0B\u4E2A\u6708",
        loading: "\u6B63\u5728\u6574\u7406\u8FD9\u6BB5\u8BB0\u5FC6\u2026\u2026",
        summary: "{days} \u4E2A\u7559\u4E0B\u8BB0\u5F55\u7684\u65E5\u5B50 \xB7 {photos} \u5F20\u7167\u7247",
        summaryOnePhoto: "{days} \u4E2A\u7559\u4E0B\u8BB0\u5F55\u7684\u65E5\u5B50 \xB7 1 \u5F20\u7167\u7247",
        emptyTitle: "\u8FD9\u4E2A\u6708\u8FD8\u6CA1\u6709\u7559\u4E0B\u8BB0\u5FC6",
        emptyHelp: "\u5FC3\u60C5\u3001\u539F\u56E0\u6216\u7167\u7247\u4F1A\u6CBF\u7740\u65F6\u95F4\u8F74\u51FA\u73B0\u5728\u8FD9\u91CC\u3002",
        noMood: "\u4E00\u65E5\u8BB0\u5FC6",
        "habitsHeading": "\u5DF2\u5B8C\u6210\u4E60\u60EF",
        "noNote": "\u8FD9\u4E00\u5929\u6CA1\u6709\u7B14\u8BB0\u3002",
        "selectDay": "\u9009\u62E9\u4E00\u5929\u67E5\u770B\u8BE6\u60C5",
        "habitsCompleted": "{done} / {total} \u4E2A\u4E60\u60EF"
      },
      sidebarLongTerm: { title: "\u957F\u671F\u5F85\u529E", open: "\u67E5\u770B\u5168\u90E8\u957F\u671F\u5F85\u529E", empty: "\u8FD8\u6CA1\u6709\u8FDB\u884C\u4E2D\u7684\u957F\u671F\u4E8B\u9879\u3002" },
      todayGoals: {
        kicker: "\u65E5\u5386",
        title: "\u6BCF\u65E5\u65E5\u7A0B",
        desc: "\u67E5\u770B\u6240\u9009\u65E5\u671F\u7684\u65E5\u5386\u5B89\u6392\u3002",
        previous: "\u524D\u4E00\u5929",
        next: "\u540E\u4E00\u5929"
      },
      dayPlan: {
        schedule: "\u65E5\u7A0B\u5B89\u6392",
        open: "\u5C55\u5F00\u4E00\u5929",
        close: "\u5173\u95ED\u5B8C\u6574\u65E5\u7A0B",
        events: "{count} \u9879",
        noEvents: "\u8FD9\u4E00\u5929\u6CA1\u6709\u4E34\u65F6\u65E5\u7A0B\u3002",
        routinesHidden: "{count} \u9879\u56FA\u5B9A\u65E5\u7A0B\u5DF2\u6536\u8D77",
        routinesShown: "\u6536\u8D77\u56FA\u5B9A\u65E5\u7A0B",
        routine: "\u56FA\u5B9A",
        allDay: "\u5168\u5929",
        preview: "\u65E5\u5386\u8FDE\u63A5\u540E\u7684\u5C55\u793A\u9884\u89C8"
      },
      calendarSync: {
        kicker: "\u65E5\u5386\u8FDE\u63A5",
        title: "Google \u65E5\u5386",
        trigger: "\u8FDE\u63A5\u65E5\u5386",
        connectedTrigger: "\u65E5\u5386\u5DF2\u8FDE\u63A5",
        intro: "\u53EA\u8BFB\u8FDE\u63A5\u3002Life Ledger \u4EC5\u4FDD\u7559\u590D\u76D8\u6240\u9700\u7684\u65E5\u7A0B\u6807\u9898\u4E0E\u65F6\u95F4\u3002",
        connectTitle: "\u8BA9\u771F\u5B9E\u65E5\u7A0B\u81EA\u7136\u8FDB\u5165\u6BCF\u4E00\u5929\u3002",
        connectHelp: "\u9009\u62E9\u4F60\u60F3\u8BFB\u53D6\u7684\u65E5\u5386\u3002Life Ledger \u6C38\u8FDC\u4E0D\u4F1A\u4FEE\u6539\u6216\u5220\u9664 Google \u65E5\u5386\u4E8B\u4EF6\u3002",
        connect: "\u8FDE\u63A5 Google \u65E5\u5386",
        connecting: "\u6B63\u5728\u524D\u5F80 Google\u2026",
        connected: "\u5DF2\u8FDE\u63A5 {count} \u4E2A Google \u8D26\u53F7",
        lastSync: "\u4E0A\u6B21\u66F4\u65B0\uFF1A{time}",
        neverSynced: "\u5C1A\u672A\u8BFB\u53D6\u65E5\u7A0B",
        refresh: "\u5237\u65B0",
        refreshing: "\u6B63\u5728\u8BFB\u53D6\u65E5\u7A0B\u2026",
        choose: "\u9009\u62E9\u8981\u7EB3\u5165\u7684\u65E5\u5386",
        addAccount: "\uFF0B \u6DFB\u52A0\u53E6\u4E00\u4E2A Google \u8D26\u53F7",
        accountCalendars: "\u6B64\u8D26\u53F7\u7684\u65E5\u5386",
        accountLimit: "\u6700\u591A\u8FDE\u63A5\u4E24\u4E2A Google \u8D26\u53F7",
        disconnectAccount: "\u65AD\u5F00\u6B64\u8D26\u53F7",
        accountNeedsReconnect: "\u6B64\u8D26\u53F7\u9700\u8981\u91CD\u65B0\u8FDE\u63A5",
        hideRecurring: "\u9ED8\u8BA4\u6536\u8D77\u91CD\u590D\u65E5\u7A0B",
        hideRecurringHelp: "\u56FA\u5B9A\u65E5\u7A0B\u4ECD\u4F1A\u88AB\u8BB0\u5F55\uFF0C\u4F46\u4E0D\u4F1A\u5360\u6EE1\u6BCF\u65E5\u8BA1\u5212\u3002",
        save: "\u4FDD\u5B58\u9009\u62E9",
        saving: "\u6B63\u5728\u4FDD\u5B58\u2026",
        close: "\u5173\u95ED",
        disconnect: "\u65AD\u5F00\u8FDE\u63A5",
        disconnectConfirm: "\u65AD\u5F00\u540E\u5C06\u5220\u9664 Life Ledger \u4E2D\u7F13\u5B58\u7684\u65E5\u5386\u5185\u5BB9\u3002Google \u65E5\u5386\u672C\u8EAB\u4E0D\u4F1A\u53D7\u5230\u5F71\u54CD\u3002",
        saved: "\u65E5\u5386\u9009\u62E9\u5DF2\u4FDD\u5B58",
        disconnected: "Google \u65E5\u5386\u5DF2\u65AD\u5F00",
        stale: "\u6682\u65F6\u65E0\u6CD5\u8FDE\u63A5 Google\uFF0C\u6B63\u5728\u663E\u793A\u6700\u8FD1\u4E00\u6B21\u65E5\u7A0B\u3002",
        error: "\u65E5\u5386\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002",
        authExpired: "Google \u6388\u6743\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u8FDE\u63A5\u3002",
        noCalendars: "\u6CA1\u6709\u627E\u5230\u53EF\u8BFB\u53D6\u7684\u65E5\u5386\u3002",
        calendarEvents: "\u65E5\u7A0B"
      },
      journal: { kicker: "\u65E5\u8BB0\u4E0E\u4E8B\u4EF6", title: "\u6BCF\u65E5\u590D\u76D8", desc: "\u8BB0\u4E0B\u53D1\u751F\u4E86\u4EC0\u4E48\u3001\u63A8\u8FDB\u4E86\u4EC0\u4E48\uFF0C\u4EE5\u53CA\u503C\u5F97\u8BB0\u4F4F\u7684\u4E8B\u3002", placeholder: "\u4ECA\u5929\u53D1\u751F\u4E86\u4EC0\u4E48\uFF1F\u63A8\u8FDB\u4E86\u4EC0\u4E48\uFF1F\u6709\u4EC0\u4E48\u503C\u5F97\u8BB0\u4F4F\uFF1F", futureLocked: "\u590D\u76D8\u4F1A\u5728\u8FD9\u4E00\u5929\u5230\u6765\u540E\u5F00\u653E\u3002", autosaved: "\u25CF \u81EA\u52A8\u4FDD\u5B58", tabReflection: "\u590D\u76D8", tabFocus: "\u4E13\u6CE8", switchAria: "\u5207\u6362\u6BCF\u65E5\u590D\u76D8\u4E0E\u4E13\u6CE8\u8BA1\u65F6", showReflection: "\u663E\u793A\u6BCF\u65E5\u590D\u76D8", showFocus: "\u663E\u793A\u4E13\u6CE8\u8BA1\u65F6" },
      tomorrowGoals: {
        kicker: "TOMORROW'S PLAN",
        title: "\u660E\u65E5\u76EE\u6807",
        desc: "\u63D0\u524D\u4E3A\u660E\u5929\u7559\u4E0B\u4E00\u6761\u6E05\u6670\u3001\u4ECE\u5BB9\u7684\u8D77\u70B9\u3002",
        placeholder: "\u6DFB\u52A0\u660E\u5929\u8981\u5B8C\u6210\u7684\u4E8B\u60C5\u2026",
        addLabel: "\u6DFB\u52A0\u660E\u65E5\u76EE\u6807",
        empty: "\u660E\u5929\u8FD8\u6CA1\u6709\u5B89\u6392\u5177\u4F53\u76EE\u6807\u3002<br />\u63D0\u524D\u5199\u4E0B\u4E00\u4EF6\u6700\u91CD\u8981\u7684\u4E8B\u3002",
        added: "\u5DF2\u52A0\u5165\u660E\u65E5\u76EE\u6807"
      },
      reminder: {
        kicker: "\u6BCF\u65E5\u8282\u5F8B",
        title: "\u6BCF\u65E5\u590D\u76D8\u63D0\u9192",
        enable: "\u6BCF\u5929\u63D0\u9192\u6211",
        enableHelp: "\u5728\u4E00\u5929\u7ED3\u675F\u65F6\uFF0C\u5B89\u9759\u5730\u63D0\u9192\u4F60\u56DE\u6765\u590D\u76D8\u3002",
        time: "\u63D0\u9192\u65F6\u95F4",
        off: "\u901A\u77E5\u5C1A\u672A\u5F00\u542F",
        offHelp: "\u4FDD\u5B58\u540E\u624D\u4F1A\u8BF7\u6C42\u6D4F\u89C8\u5668\u901A\u77E5\u6743\u9650\u3002",
        ready: "\u63D0\u9192\u5DF2\u5F00\u542F",
        readyHelp: "\u672C\u5E94\u7528\u6253\u5F00\u65F6\u4F1A\u5728 {time} \u68C0\u67E5\u5E76\u53D1\u9001\u63D0\u9192\u3002",
        denied: "\u901A\u77E5\u6743\u9650\u5DF2\u88AB\u963B\u6B62",
        deniedHelp: "\u8BF7\u5728\u6D4F\u89C8\u5668\u6216\u7CFB\u7EDF\u8BBE\u7F6E\u4E2D\u5141\u8BB8 Life Ledger \u53D1\u9001\u901A\u77E5\u3002",
        unsupported: "\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u901A\u77E5",
        unsupportedHelp: "\u53EF\u4EE5\u7EE7\u7EED\u4F7F\u7528\u590D\u76D8\u529F\u80FD\uFF0C\u4F46\u65E0\u6CD5\u53D1\u9001\u7CFB\u7EDF\u901A\u77E5\u3002",
        caveat: "\u672C\u5730\u9884\u89C8\u4EC5\u80FD\u5728\u5E94\u7528\u6253\u5F00\u65F6\u63D0\u9192\u3002\u8981\u5728\u5B8C\u5168\u5173\u95ED\u540E\u7A33\u5B9A\u63D0\u9192\uFF0C\u9700\u8981\u5B89\u88C5 PWA \u5E76\u63A5\u5165\u4E91\u7AEF Push \u670D\u52A1\u3002",
        test: "\u53D1\u9001\u6D4B\u8BD5",
        cancel: "\u53D6\u6D88",
        save: "\u4FDD\u5B58\u63D0\u9192",
        saved: "\u63D0\u9192\u8BBE\u7F6E\u5DF2\u4FDD\u5B58",
        body: "\u82B1\u51E0\u5206\u949F\u5B8C\u6210\u4ECA\u5929\u7684\u6253\u5361\u3001\u5FC3\u60C5\u4E0E\u590D\u76D8\u3002",
        testBody: "\u901A\u77E5\u5DE5\u4F5C\u6B63\u5E38\u3002\u4ECA\u665A\u4E5F\u8BB0\u5F97\u56DE\u6765\u770B\u770B\u81EA\u5DF1\u7684\u811A\u6B65\u3002",
        close: "\u5173\u95ED\u6BCF\u65E5\u63D0\u9192\u8BBE\u7F6E",
        short: "\u63D0\u9192",
        cardOn: "\u5DF2\u5F00\u542F \xB7 {time}",
        cardOff: "\u5C1A\u672A\u5F00\u542F"
      },
      focus: {
        kicker: "\u4E13\u6CE8",
        overviewTitle: "\u4E13\u6CE8\u65F6\u95F4",
        overviewHint: "\u53EA\u9009\u4E00\u4EF6\u4E8B\uFF0C\u628A\u6CE8\u610F\u529B\u5B8C\u6574\u5730\u4EA4\u7ED9\u5B83\u3002",
        open: "\u5F00\u59CB\u4E13\u6CE8",
        openActive: "\u67E5\u770B\u8BA1\u65F6",
        settings: "\u8BBE\u7F6E",
        presetSummary: "{focus} \u5206\u949F\u4E13\u6CE8 \xB7 {break} \u5206\u949F\u4F11\u606F",
        readyShort: "\u51C6\u5907\u5F00\u59CB",
        todayMinutes: "\u4ECA\u65E5\u5206\u949F",
        sessions: "\u6B21\u4E13\u6CE8",
        weekMinutes: "\u672C\u5468\u5206\u949F",
        weekChart: "\u672C\u5468\u4E13\u6CE8\u65F6\u95F4",
        dialogKicker: "\u4E13\u6CE8\u8BA1\u65F6",
        dialogTitle: "\u628A\u8FD9\u4E00\u6BB5\u65F6\u95F4\uFF0C\u7528\u5728\u91CD\u8981\u7684\u4E8B\u4E0A\u3002",
        phaseFocus: "\u4E13\u6CE8",
        phaseBreak: "\u4F11\u606F",
        ready: "\u51C6\u5907\u597D\u5C31\u5F00\u59CB",
        chooseGoal: "\u9009\u62E9\u4E00\u4E2A\u6BCF\u65E5\u76EE\u6807",
        goalLabel: "\u4E13\u6CE8\u4E8E",
        customLabel: "\u9ED8\u8BA4\u4E13\u6CE8\u4E3B\u9898",
        customPlaceholder: "\u4F8B\u5982\uFF1A\u6570\u636E\u5206\u6790\u3001\u5199\u4F5C\u2026",
        custom: "\u81EA\u5B9A\u4E49",
        focusMinutes: "\u4E13\u6CE8\u5206\u949F",
        breakMinutes: "\u4F11\u606F\u5206\u949F",
        sound: "\u58F0\u97F3",
        notify: "\u901A\u77E5",
        wakeLock: "\u4FDD\u6301\u5C4F\u5E55\u5E38\u4EAE",
        start: "\u5F00\u59CB\u4E13\u6CE8",
        pause: "\u6682\u505C",
        resume: "\u7EE7\u7EED",
        startBreak: "\u5F00\u59CB\u4F11\u606F",
        finish: "\u63D0\u524D\u5B8C\u6210",
        interrupt: "\u7ED3\u675F\u672C\u6B21",
        skipBreak: "\u8DF3\u8FC7\u4F11\u606F",
        close: "\u5173\u95ED\u4E13\u6CE8\u8BA1\u65F6",
        caveat: "\u5207\u6362\u5230\u540E\u53F0\u540E\u8BA1\u65F6\u4ECD\u4F1A\u6309\u771F\u5B9E\u65F6\u95F4\u6821\u51C6\uFF1B\u4E13\u6CE8\u65F6\u957F\u4F1A\u8FDB\u5165\u4F60\u7684\u590D\u76D8\u3002",
        goalAction: "\u4E13\u6CE8\u6B64\u76EE\u6807",
        untitled: "\u81EA\u7531\u4E13\u6CE8",
        completed: "\u4E13\u6CE8\u5B8C\u6210",
        interrupted: "\u5DF2\u8BB0\u5F55\u672C\u6B21\u4E13\u6CE8",
        breakReady: "\u4E13\u6CE8\u5B8C\u6210\uFF0C\u4F11\u606F\u4E00\u4E0B\u5427\u3002",
        breakDone: "\u4F11\u606F\u7ED3\u675F\uFF0C\u53EF\u4EE5\u91CD\u65B0\u51FA\u53D1\u4E86\u3002",
        notificationBody: "{label} \xB7 \u5DF2\u5B8C\u6210 {minutes} \u5206\u949F",
        confirmEnd: "\u73B0\u5728\u7ED3\u675F\u8FD9\u6B21\u4E13\u6CE8\u5417\uFF1F\u5DF2\u6295\u5165\u7684\u65F6\u95F4\u4ECD\u4F1A\u8BB0\u5F55\u3002",
        todaySummary: "\u4ECA\u65E5\u4E13\u6CE8 {minutes} \u5206\u949F",
        reviewKicker: "\u4E13\u6CE8\u590D\u76D8",
        reviewTitle: "\u4E13\u6CE8\u65F6\u957F",
        reviewScope: "\u9009\u62E9\u4E13\u6CE8\u590D\u76D8\u5468\u671F",
        scopeWeek: "\u5468",
        scopeMonth: "\u6708",
        reviewWeek: "\u9009\u62E9\u4E00\u5468",
        reviewMonth: "\u9009\u62E9\u6708\u4EFD",
        reviewUnit: "\u5206\u949F",
        reviewChart: "\u6BCF\u65E5\u4E13\u6CE8\u5206\u949F",
        noFocus: "\u8FD9\u4E2A\u5468\u671F\u8FD8\u6CA1\u6709\u4E13\u6CE8\u8BB0\u5F55\u3002",
        moreThanPrevious: "\u6BD4\u524D\u4E00\u5468\u591A {minutes} \u5206\u949F",
        lessThanPrevious: "\u6BD4\u524D\u4E00\u5468\u5C11 {minutes} \u5206\u949F",
        sameAsPrevious: "\u4E0E\u524D\u4E00\u5468\u76F8\u540C",
        moreThanPreviousMonth: "\u6BD4\u4E0A\u4E2A\u6708\u591A {minutes} \u5206\u949F",
        lessThanPreviousMonth: "\u6BD4\u4E0A\u4E2A\u6708\u5C11 {minutes} \u5206\u949F",
        sameAsPreviousMonth: "\u4E0E\u4E0A\u4E2A\u6708\u76F8\u540C",
        monthTotal: "{month} \xB7 \u5171 {minutes} \u5206\u949F",
        monthActivity: "{days} \u5929\u6709\u4E13\u6CE8\u8BB0\u5F55 \xB7 \u65E5\u5747 {average} \u5206\u949F"
      },
      foundations: { kicker: "FOUNDATIONS", title: "\u4ECA\u65E5\u57FA\u7840\u76EE\u6807", selectedTitle: "\u5F53\u65E5\u57FA\u7840\u76EE\u6807", adjust: "\u8C03\u6574\u76EE\u6807", periodNote: "\u5468\u671F\u76EE\u6807 \xB7 \u4E0D\u8BA1\u5165\u4ECA\u65E5\u5B8C\u6210\u5EA6", carousel: "\u4ECA\u65E5\u4E60\u60EF\u5206\u7EC4", previousPage: "\u4E0A\u4E00\u7EC4\u4E60\u60EF", nextPage: "\u4E0B\u4E00\u7EC4\u4E60\u60EF", page: "\u7B2C {page} \u7EC4\uFF0C\u5171 {total} \u7EC4", habitSpendReview: "\u590D\u76D8\u91CC\u770B\u652F\u51FA\u5173\u8054 \u2192" },
      calendar: {
        kicker: "\u672C\u6708",
        title: "{year}\u5E74 {month}\u6708",
        desc: "\u70B9\u5F00\u4EFB\u610F\u4E00\u5929\uFF0C\u5B8C\u6210\u6253\u5361\u6216\u8865\u4E0A\u4E00\u6BB5\u8BB0\u5F55\u3002",
        prev: "\u4E0A\u4E2A\u6708",
        next: "\u4E0B\u4E2A\u6708",
        weekdays: ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u65E5"],
        monthCompletion: "\u672C\u6708\u5B8C\u6210\u5EA6",
        viewMode: "\u65E5\u5386\u663E\u793A\u65B9\u5F0F",
        viewMood: "\u5FC3\u60C5",
        viewHeatmap: "\u70ED\u529B\u56FE",
        moodLow: "\u4F4E\u843D",
        moodCalm: "\u5E73\u9759",
        moodGood: "\u5F88\u597D",
        heatNone: "\u672A\u5B8C\u6210",
        heatLow: "\u8F83\u5C11",
        heatMedium: "\u8FC7\u534A",
        heatHigh: "\u63A5\u8FD1\u5B8C\u6210",
        complete: "\u5168\u90E8\u5B8C\u6210",
        partial: "\u90E8\u5206\u5B8C\u6210",
        empty: "\u5C1A\u672A\u8BB0\u5F55",
        dayTitle: "{month}\u6708{day}\u65E5",
        dayPercent: "{day}\u65E5 \xB7 {percent}%",
        "monthInView": "\u6708\u5386\u6982\u89C8",
        "nextMonth": "\u4E0B\u4E2A\u6708",
        "prevMonth": "\u4E0A\u4E2A\u6708",
        "todayButton": "\u56DE\u5230\u4ECA\u5929"
      },
      week: {
        kicker: "THIS WEEK",
        title: "\u672C\u5468\u8BA1\u5212",
        source: "\u9676\u6E0A\u660E\u300A\u6742\u8BD7\u300B",
        previous: "\u4E0A\u4E00\u5468",
        next: "\u4E0B\u4E00\u5468",
        currentTitle: "\u5F53\u524D\u6B63\u5728\u7F16\u8F91\u672C\u5468",
        returnCurrent: "\u70B9\u51FB\u56DE\u5230\u672C\u5468",
        relativeCurrent: "\u672C\u5468",
        relativeNext: "\u4E0B\u5468",
        relativePrevious: "\u4E0A\u5468",
        relativeFuture: "{n} \u5468\u540E",
        relativePast: "{n} \u5468\u524D",
        range: "{range}",
        rangeDate: "{year}\u5E74{m1}\u6708{d1}\u65E5 \u2014 {m2}\u6708{d2}\u65E5",
        checklist: "CHECKLIST",
        goalsTitle: "\u672C\u5468\u76EE\u6807",
        goalPlaceholder: "\u6DFB\u52A0\u8FD9\u4E00\u5468\u5FC5\u987B\u5B8C\u6210\u7684\u4E8B\u60C5\u2026",
        emptyGoals: "\u8FD9\u4E00\u5468\u8FD8\u6CA1\u6709\u5199\u4E0B\u5FC5\u987B\u5B8C\u6210\u7684\u4E8B\u60C5\u3002<br />\u5148\u653E\u4E00\u4EF6\u771F\u6B63\u91CD\u8981\u7684\u8FDB\u6765\u3002",
        imageCaption: "THE DISCIPLINE OF A WEEK",
        outputKicker: "WEEKLY OUTPUT",
        outputTitle: "\u672C\u5468\u8F93\u51FA\u4E0E\u611F\u60F3",
        outputQuote: "\u76DB\u5E74\u4E0D\u91CD\u6765\uFF0C\u4E00\u65E5\u96BE\u518D\u6668\u3002",
        autosave: "\u25CF \u81EA\u52A8\u4FDD\u5B58",
        weekNumber: "{range}",
        outputPlaceholder: "\u8FD9\u4E00\u5468\uFF0C\u6211\u8F93\u51FA\u4E86\u4EC0\u4E48\uFF1F\n\n\u5B8C\u6210\u7684\u4F5C\u54C1\u3001\u63A8\u8FDB\u7684\u9879\u76EE\u3001\u4E00\u6B21\u91CD\u8981\u8868\u8FBE\uFF0C\u6216\u8005\u4E00\u6BB5\u771F\u6B63\u60F3\u6E05\u695A\u7684\u601D\u8003\u2026\u2026",
        outputEmpty: "\u5C1A\u672A\u5F00\u59CB",
        outputStatus: "{count} \u5B57 \xB7 \u6301\u7EED\u7F16\u8F91\u4E2D",
        savedToWeek: "\u6587\u5B57\u4F1A\u6301\u7EED\u4FDD\u5B58\u5728\u5F53\u524D\u5468",
        added: "\u5DF2\u52A0\u5165\u672C\u5468\u76EE\u6807",
        "openDay": "\u6253\u5F00\u4ECA\u65E5",
        "agendaLabel": "\u672C\u5468\u65E5\u7A0B",
        "noEntry": "\u65E0\u8BB0\u5F55",
        "focusTime": "\u4E13\u6CE8\u65F6\u957F",
        "streak": "\u6D3B\u8DC3\u8FDE\u7EED",
        "bestDay": "\u6700\u4F73\u4E00\u5929",
        "completionRate": "\u5B8C\u6210\u7387",
        "spending": "\u672C\u5468\u652F\u51FA",
        "openMoney": "\u6253\u5F00\u8BB0\u8D26\uFF0C\u67E5\u770B\u672C\u5468\u6240\u5728\u6708\u4EFD",
        "spendingSamePeriod": "\u4E0E\u4E0A\u5468\u540C\u671F\u76F8\u8FD1",
        "spendingMorePeriod": "\u8F83\u4E0A\u5468\u540C\u671F +{pct}%",
        "spendingMorePeriodAmount": "\u8F83\u4E0A\u5468\u540C\u671F\u591A {amount}",
        "spendingLessPeriod": "\u8F83\u4E0A\u5468\u540C\u671F \u2212{pct}%",
        "spendingNewPeriod": "\u8F83\u4E0A\u5468\u540C\u671F\u6709\u65B0\u589E\u652F\u51FA",
        "journalDaysOne": "1 \u5929\u5199\u4E86\u65E5\u8BB0\u6216\u4E8B\u4EF6",
        "journalDaysMany": "{n} \u5929\u5199\u4E86\u65E5\u8BB0\u6216\u4E8B\u4EF6",
        "journalSamePeriod": "\u4E0E\u4E0A\u5468\u540C\u671F\u76F8\u540C",
        "journalMorePeriod": "\u8F83\u4E0A\u5468\u540C\u671F +{n} \u5929",
        "journalLessPeriod": "\u8F83\u4E0A\u5468\u540C\u671F \u2212{n} \u5929",
        "completionSamePeriod": "\u4E0E\u4E0A\u5468\u540C\u671F\u76F8\u540C",
        "completionMorePeriod": "\u8F83\u4E0A\u5468\u540C\u671F +{n} \u4E2A\u767E\u5206\u70B9",
        "completionLessPeriod": "\u8F83\u4E0A\u5468\u540C\u671F \u2212{n} \u4E2A\u767E\u5206\u70B9",
        "habitsProgress": "{done}/{total} \u4E2A\u4E60\u60EF",
        "goalsTitleProgress": "\u672C\u5468\u76EE\u6807 \xB7 {done} / {total}"
      },
      longTerm: {
        tabWeek: "\u672C\u5468\u76EE\u6807",
        tabLong: "\u957F\u671F\u76EE\u6807",
        kicker: "\u957F\u671F",
        title: "\u957F\u671F\u76EE\u6807",
        description: "\u4FDD\u7559\u65B9\u5411\uFF0C\u4E0D\u5FC5\u5F3A\u585E\u8FDB\u8FD9\u4E00\u5468\u3002",
        activeCount: "{count} \u4E2A\u6D3B\u8DC3",
        empty: "\u8FD8\u6CA1\u6709\u957F\u671F\u76EE\u6807\u3002<br />\u5199\u4E0B\u4E00\u4E2A\u503C\u5F97\u6301\u7EED\u63A8\u8FDB\u7684\u65B9\u5411\u3002",
        add: "\u6DFB\u52A0\u957F\u671F\u76EE\u6807",
        dialogKicker: "\u957F\u671F\u76EE\u6807",
        addTitle: "\u6DFB\u52A0\u4E00\u4E2A\u65B9\u5411",
        editTitle: "\u7F16\u8F91\u957F\u671F\u76EE\u6807",
        name: "\u76EE\u6807",
        next: "\u4E0B\u4E00\u6B65",
        review: "\u56DE\u987E\u65E5\u671F",
        status: "\u72B6\u6001",
        active: "\u6D3B\u8DC3",
        paused: "\u6682\u505C",
        completed: "\u5B8C\u6210",
        noNext: "\u8FD8\u6CA1\u6709\u5199\u4E0B\u4E00\u6B65",
        noReview: "\u6682\u672A\u8BBE\u7F6E\u56DE\u987E\u65E5\u671F",
        reviewOn: "{date} \u56DE\u987E",
        delete: "\u5220\u9664",
        cancel: "\u53D6\u6D88",
        save: "\u4FDD\u5B58",
        added: "\u957F\u671F\u76EE\u6807\u5DF2\u6DFB\u52A0",
        updated: "\u957F\u671F\u76EE\u6807\u5DF2\u66F4\u65B0",
        removed: "\u957F\u671F\u76EE\u6807\u5DF2\u5220\u9664"
      },
      review: {
        kicker: "MONTHLY REVIEW",
        title: "{year}\u5E74{month}\u6708",
        quote: "\u541B\u5B50\u535A\u5B66\u800C\u65E5\u53C2\u7701\u4E4E\u5DF1\u3002",
        source: "\u300A\u8340\u5B50\xB7\u529D\u5B66\u300B",
        generate: "\u5F00\u59CB\u5F15\u5BFC\u590D\u76D8",
        rhythm: "\u6BCF\u65E5\u5B8C\u6210\u8282\u594F",
        byDate: "\u6309\u65E5\u671F",
        periodTargets: "\u5468\u671F\u76EE\u6807\u8FBE\u6807",
        byPeriod: "\u6309\u5468 / \u6309\u6708",
        reflection: "\u6708\u5EA6\u611F\u60F3",
        placeholder: "\u8FD9\u4E2A\u6708\u53D1\u751F\u4E86\u4EC0\u4E48\u53D8\u5316\uFF1F\u54EA\u4E9B\u503C\u5F97\u5EF6\u7EED\uFF0C\u4E0B\u4E2A\u6708\u53C8\u9700\u8981\u6539\u53D8\u4EC0\u4E48\uFF1F",
        archive: "\u672C\u6708\u5404\u5468",
        selectWeek: "\u9009\u62E9\u590D\u76D8\u5468",
        tasks: "\u76EE\u6807\u5B8C\u6210\u60C5\u51B5",
        output: "\u672C\u5468\u8F93\u51FA",
        weekLabel: "\u7B2C {week} \u5468",
        noWeekGoals: "\u8FD9\u4E00\u5468\u6CA1\u6709\u8BBE\u5B9A\u76EE\u6807\u3002",
        noWeekOutput: "\u8FD9\u4E00\u5468\u8FD8\u6CA1\u6709\u7559\u4E0B\u8F93\u51FA\u3002",
        noPeriodic: "\u6682\u65F6\u6CA1\u6709\u6309\u5468\u6216\u6309\u6708\u7EDF\u8BA1\u7684\u76EE\u6807\u3002",
        totalDays: "\u672C\u6708\u5171 {days} \u5929",
        times: "\u6B21",
        monthlyRow: "{month}\u6708",
        generated: "\u5F15\u5BFC\u63D0\u7EB2\u5DF2\u751F\u6210",
        weeksTitle: "\u6BCF\u5468\u8BB0\u5F55",
        goalsTitle: "\u672C\u5468\u76EE\u6807",
        notesTitle: "\u8F93\u51FA\u4E0E\u611F\u60F3",
        targetLabel: "\u76EE\u6807",
        countView: "\u6B21\u6570",
        rateView: "\u8FBE\u6807\u7387",
        addTarget: "\uFF0B \u6DFB\u52A0\u76EE\u6807",
        totalChecks: "\u672C\u6708\u5B8C\u6210",
        periodsMet: "\u5468\u671F\u8FBE\u6807",
        bestPeriod: "\u6700\u4F73\u5468\u671F",
        noPeriodicHelp: "\u6DFB\u52A0\u4E00\u4E2A\u6309\u5468\u6216\u6309\u6708\u8BA1\u7B97\u7684\u76EE\u6807\u540E\uFF0C\u8FD9\u91CC\u4F1A\u663E\u793A\u8D8B\u52BF\u3002",
        chartCount: "\u5B8C\u6210\u6B21\u6570",
        chartRate: "\u76EE\u6807\u5B8C\u6210\u7387",
        chartMetric: "\u56FE\u8868\u6307\u6807",
        analyticsTitle: "\u4E60\u60EF\u8D8B\u52BF\u5BF9\u6BD4",
        analyticsKicker: "\u6307\u6807\u8D8B\u52BF",
        selectMetrics: "\u6700\u591A\u9009\u62E9 2 \u9879",
        lineView: "\u6298\u7EBF",
        barView: "\u67F1\u72B6",
        addMetric: "\uFF0B \u6DFB\u52A0\u6307\u6807",
        monthlyAverage: "\u6708\u5185\u5E73\u5747",
        totalCheckins: "\u5B8C\u6210\u8BB0\u5F55",
        weeklyAdherence: "\u5468\u8FBE\u6210\u7387",
        chartType: "\u56FE\u8868\u7C7B\u578B",
        weekSelectLabel: "\u9009\u62E9\u5468",
        periodSummary: "{met}/{periods} \u4E2A\u5468\u671F\u8FBE\u6807",
        noDataYet: "\u8FD9\u4E2A\u6708\u4EFD\u8FD8\u6CA1\u6709\u53EF\u6BD4\u8F83\u7684\u6570\u636E\u3002",
        draft: {
          title: "# {year}\u5E74{month}\u6708\u590D\u76D8",
          foundations: "## \u57FA\u7840\u76EE\u6807",
          line: "- {habit}\uFF1A\u5B8C\u6210 {count} \u6B21\uFF0C\u6708\u5EA6\u8986\u76D6\u7387 {rate}%\u3002",
          status: "## \u72B6\u6001\u4E0E\u7ECF\u5386",
          mood: "\u672C\u6708\u8BB0\u5F55\u6700\u591A\u7684\u60C5\u7EEA\u662F\u201C{mood}\u201D\uFF08{days}\u5929\uFF09\u3002\u5171\u7559\u4E0B {notes} \u7BC7\u65E5\u8BB0\u6216\u4E8B\u4EF6\u8BB0\u5F55\u3002",
          noNotes: "- \u672C\u6708\u8FD8\u6CA1\u6709\u7559\u4E0B\u6587\u5B57\u8BB0\u5F55\u3002",
          understanding: "## \u6211\u7684\u7406\u89E3\n\u8FD9\u4E2A\u6708\u54EA\u4E9B\u505A\u6CD5\u503C\u5F97\u4FDD\u7559\uFF1F\u54EA\u4E9B\u76EE\u6807\u9700\u8981\u8C03\u6574\uFF1F",
          next: "## \u4E0B\u4E2A\u6708\u7684\u4E00\u4E2A\u5173\u952E\u6539\u53D8"
        },
        "focusByTopic": "\u6309\u4E3B\u9898\u4E13\u6CE8",
        "trendTitle": "\u6BCF\u65E5\u5B8C\u6210\u5EA6",
        "trendEmpty": "\u6682\u65E0\u8D8B\u52BF\u6570\u636E",
        "focusMonth": "\u672C\u6708\u4E13\u6CE8 {minutes} \u5206\u949F",
        "habitColRate": "\u5B8C\u6210\u7387",
        "autosaved": "\u5DF2\u81EA\u52A8\u4FDD\u5B58",
        "narrativeTitle": "\u6708\u5EA6\u611F\u60F3",
        "systemLanguage": "\u8DDF\u968F\u7CFB\u7EDF",
        "datePopoverToday": "\u4ECA\u5929",
        "datePopoverLabel": "\u9009\u62E9\u65E5\u671F",
        "trendSummary": "{start} \u81F3 {end}\uFF0C\u5B8C\u6210 {completed}/{eligible}\u3002",
        "insufficient": "\u8FD9\u4E2A\u533A\u95F4\u8FD8\u6CA1\u6709\u53EF\u8BA1\u5165\u7684\u5B8C\u6210\u8BB0\u5F55\u3002",
        "focusWindow": "\u672C\u533A\u95F4\u4E13\u6CE8 {minutes} \u5206\u949F",
        "valuesSummary": "\u6570\u503C\u8868",
        "heatmapTitle": "\u4E00\u81F4\u6027",
        "habitCompare": "\u5404\u4E60\u60EF",
        "weekdayTitle": "\u661F\u671F\u89C4\u5F8B",
        "bestStreakLabel": "\u6700\u957F\u8FDE\u7EED",
        "streakLabel": "\u5F53\u524D\u8FDE\u7EED",
        "samePrevious": "\u4E0E\u4E0A\u4E00\u533A\u95F4\u76F8\u540C",
        "vsPreviousDown": "\u6BD4\u4E0A\u4E00\u533A\u95F4 {delta}",
        "vsPreviousUp": "\u6BD4\u4E0A\u4E00\u533A\u95F4 +{delta}",
        "viewTable": "\u8868\u683C",
        "viewHabits": "\u4E60\u60EF",
        "viewCalendar": "\u65E5\u5386",
        "viewTrend": "\u8D8B\u52BF",
        "perDay": "\u6BCF\u5929 {count} \u6B21",
        "forPeriod": "\u672C\u533A\u95F4",
        "rangeTo": "\u81F3",
        "rateLabel": "\u5B8C\u6210\u7387",
        "windowAria": "\u7EDF\u8BA1\u533A\u95F4",
        "window90": "90 \u5929",
        "window30": "30 \u5929",
        "window7": "7 \u5929",
        "timePlural": "\u6B21",
        "timeSingular": "\u6B21",
        "insightDeltaDown": "{delta} \u70B9",
        "insightDeltaUp": "+{delta} \u70B9",
        "insightDelta": "\u8F83\u4E0A\u6708 {delta}",
        "insightFocus": "\u4E13\u6CE8\u65F6\u957F",
        "insightBest": "\u6700\u4F73\u4E60\u60EF",
        "insightAvg": "\u5E73\u5747\u5B8C\u6210\u5EA6",
        "insightsEmpty": "\u672C\u6708\u6570\u636E\u5C1A\u4E0D\u8DB3\u4EE5\u751F\u6210\u6458\u8981\u3002",
        "detailedSummary": "\u8BE6\u7EC6\u6307\u6807",
        "spendingSameMonth": "\u4E0E\u4E0A\u6708\u540C\u671F\u76F8\u8FD1",
        "spendingMoreMonth": "\u8F83\u4E0A\u6708\u540C\u671F +{pct}%",
        "spendingMoreMonthAmount": "\u8F83\u4E0A\u6708\u540C\u671F\u591A {amount}",
        "spendingLessMonth": "\u8F83\u4E0A\u6708\u540C\u671F \u2212{pct}%",
        "spendingNewMonth": "\u8F83\u4E0A\u6708\u540C\u671F\u6709\u65B0\u589E\u652F\u51FA"
      },
      habits: {
        kicker: "HABIT SYSTEM",
        title: "\u82DF\u65E5\u65B0\uFF0C\u65E5\u65E5\u65B0\uFF0C\u53C8\u65E5\u65B0\u3002",
        source: "\u300A\u5927\u5B66\u300B",
        desc: "\u8C03\u6574\u76EE\u6807\u4F1A\u521B\u5EFA\u65B0\u7248\u672C\uFF0C\u5E76\u4ECE\u6307\u5B9A\u65E5\u671F\u5F00\u59CB\u751F\u6548\uFF1B\u5F80\u65E5\u6807\u51C6\u4ECD\u6309\u5F53\u65F6\u7248\u672C\u8BA1\u7B97\u3002",
        add: "\uFF0B \u65B0\u589E\u4E60\u60EF",
        summary: "{count} \u4E2A\u751F\u6548\u4E60\u60EF",
        versions: "{count} \u4E2A\u76EE\u6807\u7248\u672C",
        currentStandard: "\u5F53\u524D\u6807\u51C6",
        inDaily: "\u8BA1\u5165\u4ECA\u65E5",
        periodOnly: "\u4EC5\u5468\u671F\u7EDF\u8BA1",
        active: "\u751F\u6548\u4E2D",
        inactive: "\u5DF2\u505C\u7528",
        editLabel: "\u7F16\u8F91{habit}",
        reorder: "\u62D6\u52A8\u8C03\u6574{habit}\u7684\u987A\u5E8F",
        moveUp: "\u4E0A\u79FB{habit}",
        moveDown: "\u4E0B\u79FB{habit}",
        moved: "\u4E60\u60EF\u987A\u5E8F\u5DF2\u4FDD\u5B58",
        daily: "\u6BCF\u65E5",
        weekly: "\u6BCF\u5468 {target} \u6B21",
        monthly: "\u6BCF\u6708 {target} \u6B21",
        deleteConfirm: "\u786E\u5B9A\u5220\u9664\u201C{habit}\u201D\u5417\uFF1F\u76F8\u5173\u5386\u53F2\u6253\u5361\u4E5F\u4F1A\u4E00\u5E76\u79FB\u9664\u3002",
        updated: "\u76EE\u6807\u7248\u672C\u5DF2\u66F4\u65B0",
        added: "\u65B0\u4E60\u60EF\u5DF2\u6DFB\u52A0",
        deleted: "\u5DF2\u5220\u9664\u201C{habit}\u201D",
        "colActive": "\u542F\u7528",
        "colTarget": "\u76EE\u6807",
        "colSchedule": "\u5468\u671F",
        "colName": "\u540D\u79F0",
        "weeklyHint": "\u6BCF\u5468",
        "resumed": "\u5DF2\u542F\u7528 {habit}",
        "paused": "\u5DF2\u505C\u7528 {habit}",
        "emptyHelp": "\u4ECE\u4E00\u4E2A\u5C0F\u800C\u7A33\u5B9A\u7684\u52A8\u4F5C\u5F00\u59CB\u3002",
        "emptyTitle": "\u8FD8\u6CA1\u6709\u4E60\u60EF",
        "summaryAll": "{count} \u4E2A\u4E60\u60EF \xB7 {active} \u4E2A\u751F\u6548"
      },
      drawer: {
        close: "\u5173\u95ED",
        goalTitle: "\u4E60\u60EF\u6253\u5361",
        moodTitle: "\u4ECA\u65E5\u5FC3\u60C5",
        noteTitle: "\u65E5\u8BB0\u4E0E\u4E8B\u4EF6",
        markdown: "Markdown",
        notePlaceholder: "\u4ECA\u5929\u53D1\u751F\u4E86\u4EC0\u4E48\uFF1F\u63A8\u8FDB\u4E86\u4EC0\u4E48\uFF1F\u6709\u4EC0\u4E48\u503C\u5F97\u8BB0\u4F4F\uFF1F",
        saveIdle: "\u4FEE\u6539\u5C06\u81EA\u52A8\u4FDD\u5B58",
        saved: "\u5DF2\u81EA\u52A8\u4FDD\u5B58",
        complete: "\u5B8C\u6210\u8BB0\u5F55",
        completeToast: "\u4ECA\u65E5\u8BB0\u5F55\u5DF2\u6536\u597D",
        periodWeekly: "\u4EC5\u8BA1\u5165\u5468\u5EA6\u76EE\u6807",
        periodMonthly: "\u4EC5\u8BA1\u5165\u6708\u5EA6\u76EE\u6807",
        markComplete: "\u6807\u8BB0\u5B8C\u6210",
        undoComplete: "\u53D6\u6D88\u5B8C\u6210",
        futureLocked: "\u672A\u6765\u65E5\u671F\u53EA\u7528\u4E8E\u89C4\u5212\u76EE\u6807\uFF0C\u4E60\u60EF\u3001\u5FC3\u60C5\u4E0E\u590D\u76D8\u5C06\u5728\u5F53\u5929\u5F00\u653E\u3002",
        memoryEdit: "\u7167\u7247\u4E0E\u539F\u56E0",
        photoCount: "{count} \u5F20\u7167\u7247",
        "photos": "\u7167\u7247\u8BB0\u5FC6"
      },
      dialog: {
        kicker: "\u4E60\u60EF",
        addTitle: "\u65B0\u589E\u4E60\u60EF",
        editTitle: "\u8C03\u6574 \xB7 {habit}",
        close: "\u53D6\u6D88\u5E76\u5173\u95ED",
        name: "\u4E60\u60EF\u540D\u79F0",
        namePlaceholder: "\u4F8B\u5982\uFF1A\u9605\u8BFB",
        note: "\u5907\u6CE8\uFF08\u53EF\u9009\uFF09",
        notePlaceholder: "\u8FD9\u9879\u4E60\u60EF\u5177\u4F53\u610F\u5473\u7740\u4EC0\u4E48\uFF1F",
        trackingMode: "\u6253\u5361\u65B9\u5F0F",
        trackingCheck: "\u7B80\u5355\u6253\u5361",
        trackingCheckHelp: "\u5B8C\u6210\u6216\u672A\u5B8C\u6210\uFF0C\u4E0D\u9700\u8981\u6570\u503C\u3002",
        trackingMeasured: "\u5E26\u76EE\u6807\u503C",
        trackingMeasuredHelp: "\u663E\u793A\u76EE\u6807\u6570\u503C\u4E0E\u5355\u4F4D\u3002",
        icon: "\u56FE\u6807",
        color: "\u5F3A\u8C03\u8272",
        colors: { sage: "\u9F20\u5C3E\u8349\u7EFF", amber: "\u7425\u73C0\u9EC4", coral: "\u73CA\u745A\u7EA2", blue: "\u96FE\u973E\u84DD", violet: "\u7D2B\u7F57\u5170", cyan: "\u5929\u7A7A\u84DD" },
        target: "\u76EE\u6807\u503C",
        unit: "\u5355\u4F4D",
        frequency: "\u7EDF\u8BA1\u5468\u671F",
        schedule: "\u5177\u4F53\u65F6\u95F4\uFF08\u53EF\u9009\uFF09",
        periodTarget: "\u5468\u671F\u5185\u76EE\u6807\u6B21\u6570",
        dailyScore: "\u8BA1\u5165\u5F53\u5929\u5B8C\u6210\u5EA6",
        dailyScoreHelp: "\u5173\u95ED\u540E\u4ECD\u53EF\u6BCF\u5929\u6253\u5361\uFF0C\u4F46\u53EA\u5F71\u54CD\u6BCF\u5468\u6216\u6BCF\u6708\u7684\u5468\u671F\u8FBE\u6807\u3002",
        effectiveDate: "\u751F\u6548\u65E5\u671F",
        hint: "\u4FEE\u6539\u5C06\u4ECE\u6240\u9009\u65E5\u671F\u751F\u6548\u3002",
        preview: "\u5373\u65F6\u9884\u89C8",
        previewName: "\u65B0\u4E60\u60EF",
        delete: "\u5220\u9664\u4E60\u60EF",
        cancel: "\u53D6\u6D88",
        save: "\u4FDD\u5B58"
      },
      toast: {
        saved: "\u5DF2\u4FDD\u5B58",
        habitOn: "\u5B8C\u6210\u4E00\u9879\u7EA6\u5B9A",
        habitOff: "\u5DF2\u53D6\u6D88\u6253\u5361",
        mood: "\u5FC3\u60C5\u5DF2\u8BB0\u5F55",
        moodReason: "\u5FC3\u60C5\u539F\u56E0\u5DF2\u4FDD\u5B58",
        exported: "\u5907\u4EFD\u5DF2\u5BFC\u51FA",
        restored: "\u5907\u4EFD\u5DF2\u6062\u590D",
        restoreUndone: "\u5DF2\u64A4\u9500\u4E0A\u4E00\u6B21\u6062\u590D"
      },
      celebration: "\u4ECA\u5929\u8BA1\u5165\u5B8C\u6210\u5EA6\u7684\u76EE\u6807\u5168\u90E8\u5B8C\u6210\u4E86\u3002",
      export: { title: "\u5BFC\u5165\u4E0E\u5BFC\u51FA", all: "\u5168\u90E8\u5386\u53F2", allHelp: "\u6240\u6709\u4E60\u60EF\u3001\u5FC3\u60C5\u3001\u8BB0\u5F55\u3001\u76EE\u6807\u548C\u590D\u76D8", month: "\u6307\u5B9A\u6708\u4EFD", monthHelp: "\u5BFC\u51FA\u4E00\u4E2A\u81EA\u7136\u6708", week: "\u6307\u5B9A\u4E00\u5468", weekHelp: "\u8F93\u5165\u8BE5\u5468\u4E2D\u7684\u4EFB\u610F\u65E5\u671F", day: "\u6307\u5B9A\u4E00\u5929", dayHelp: "\u4EC5\u5BFC\u51FA\u5F53\u5929\u5185\u5BB9", cancel: "\u5B8C\u6210", confirm: "\u5BFC\u51FA\u5907\u4EFD" },
      backup: {
        kicker: "\u4F60\u7684\u6570\u636E",
        short: "\u6570\u636E",
        tabsAria: "\u9009\u62E9\u5BFC\u5165\u6216\u5BFC\u51FA",
        tabExport: "\u5BFC\u51FA",
        tabImport: "\u5BFC\u5165",
        introTitle: "\u8BB0\u5F55\u4FDD\u5B58\u5728\u8FD9\u53F0\u8BBE\u5907",
        introHelp: "\u5B9A\u671F\u5BFC\u51FA\u5B8C\u6574\u5907\u4EFD\uFF0C\u5373\u53EF\u5728\u6362\u8BBE\u5907\u6216\u6362\u6D4F\u89C8\u5668\u540E\u6062\u590D\u3002",
        exportTitle: "\u5BFC\u51FA\u5907\u4EFD",
        exportHelp: "JSON \u6587\u4EF6\u53EA\u5728\u4F60\u9009\u62E9\u7684\u4F4D\u7F6E\u4FDD\u5B58\u3002",
        restoreTitle: "\u4ECE\u5907\u4EFD\u6062\u590D",
        restoreHelp: "\u652F\u6301\u65B0\u7248\u5907\u4EFD\u548C\u65E9\u671F\u5BFC\u51FA\u7684 JSON\u3002",
        chooseTitle: "\u9009\u62E9\u5907\u4EFD\u6587\u4EF6",
        chooseHelp: "\u6587\u4EF6\u4F1A\u5148\u5728\u672C\u673A\u68C0\u67E5\uFF0C\u4E0D\u4F1A\u4E0A\u4F20\u3002",
        reselect: "\u91CD\u65B0\u9009\u62E9",
        restore: "\u6062\u590D\u6B64\u5907\u4EFD",
        undo: "\u64A4\u9500\u4E0A\u4E00\u6B21\u6062\u590D",
        safety: "\u6062\u590D\u524D\u4F1A\u5728\u672C\u673A\u4FDD\u7559\u4E00\u4EFD\u5B89\u5168\u526F\u672C\u3002\u5B8C\u6574\u5907\u4EFD\u5C06\u66FF\u6362\u5F53\u524D\u8BB0\u5F55\uFF0C\u90E8\u5206\u5907\u4EFD\u5C06\u5408\u5E76\u5230\u73B0\u6709\u8BB0\u5F55\u3002",
        invalid: "\u65E0\u6CD5\u8BFB\u53D6\u8FD9\u4E2A\u5907\u4EFD\u3002\u8BF7\u9009\u62E9 Life Ledger \u5BFC\u51FA\u7684 JSON \u6587\u4EF6\u3002",
        tooLarge: "\u5907\u4EFD\u6587\u4EF6\u8FC7\u5927\uFF0C\u65E0\u6CD5\u5B89\u5168\u5BFC\u5165\u3002",
        confirmFull: "\u8FD9\u4F1A\u7528\u5907\u4EFD\u66FF\u6362\u5F53\u524D\u8BB0\u5F55\u3002\u662F\u5426\u7EE7\u7EED\uFF1F",
        confirmPartial: "\u8FD9\u4F1A\u628A\u5907\u4EFD\u5185\u5BB9\u5408\u5E76\u5230\u5F53\u524D\u8BB0\u5F55\u3002\u662F\u5426\u7EE7\u7EED\uFF1F",
        cloudWarning: "\u6062\u590D\u540E\u7684\u5185\u5BB9\u4E5F\u4F1A\u540C\u6B65\u5230\u4F60\u7684\u4E91\u7AEF\u7A7A\u95F4\u3002",
        mediaTitle: "\u5305\u542B\u7167\u7247",
        mediaHelp: "\u6309\u6708\u4EFD\u751F\u6210\u4E00\u4E2A\u53EF\u8FC1\u79FB\u7684\u7167\u7247\u5907\u4EFD\u6587\u4EF6\u3002",
        mediaOnlyMonth: "\u7167\u7247\u5907\u4EFD\u4EC5\u652F\u6301\u6307\u5B9A\u6708\u4EFD\u3002",
        mediaExporting: "\u6B63\u5728\u6574\u7406\u7167\u7247\u5907\u4EFD\u2026\u2026",
        mediaRestoring: "\u6B63\u5728\u6062\u590D\u7167\u7247\u2026\u2026",
        mediaInvalid: "\u65E0\u6CD5\u8BFB\u53D6\u8FD9\u4E2A\u7167\u7247\u5907\u4EFD\u3002\u8BF7\u9009\u62E9 Life Ledger \u5BFC\u51FA\u7684 .llmedia \u6587\u4EF6\u3002",
        summary: "{scope} \xB7 {habits} \u4E2A\u4E60\u60EF \xB7 {days} \u5929\u8BB0\u5F55 \xB7 \u5BFC\u51FA\u4E8E {date}",
        scopeAll: "\u5B8C\u6574\u5907\u4EFD",
        scopePartial: "\u90E8\u5206\u5907\u4EFD",
        legacy: "\u65E9\u671F\u7248\u672C\u5907\u4EFD",
        conflictTitle: "\u540C\u6B65\u51B2\u7A81\u540E\u5DF2\u4FDD\u7559\u672C\u673A\u526F\u672C",
        conflictHelp: "\u540C\u6B65\u51B2\u7A81\u540E\u4FDD\u7559\u4E86\u8FD9\u53F0\u8BBE\u5907\u7684\u526F\u672C\uFF1B\u51B3\u5B9A\u662F\u5426\u6062\u590D\u524D\u8BF7\u5148\u4E0B\u8F7D\u3002",
        conflictDownload: "\u4E0B\u8F7D\u4FDD\u7559\u526F\u672C",
        conflictDismiss: "\u79FB\u9664\u4FDD\u7559\u526F\u672C",
        conflictDismissConfirm: "\u79FB\u9664\u540E\u65E0\u6CD5\u518D\u4ECE\u8FD9\u91CC\u4E0B\u8F7D\u8FD9\u4EFD\u526F\u672C\uFF0C\u5F53\u524D\u8BB0\u5F55\u4E0D\u4F1A\u6539\u52A8\u3002\u662F\u5426\u7EE7\u7EED\uFF1F",
        conflictDownloaded: "\u51B2\u7A81\u526F\u672C\u5DF2\u4E0B\u8F7D\uFF0C\u8BB0\u5F55\u4ECD\u4FDD\u7559\u5728\u5BFC\u5165\u4E0E\u5BFC\u51FA\u91CC\uFF0C\u76F4\u5230\u4F60\u4E3B\u52A8\u79FB\u9664\u3002"
      },
      defaultHabits: {
        wake: "\u65E9\u8D77",
        move: "\u6BCF\u65E5\u57FA\u7840\u8FD0\u52A8\u91CF",
        protein: "\u86CB\u767D\u8D28\u6444\u5165",
        strength: "\u529B\u91CF\u8BAD\u7EC3",
        exercise: "\u8FD0\u52A8",
        reading: "\u9605\u8BFB",
        sleep2330: "23:30 \u524D\u7761",
        hydration: "\u996E\u6C34",
        meditation: "\u51A5\u60F3",
        deepwork: "\u6DF1\u5EA6\u5DE5\u4F5C",
        language: "\u8BED\u8A00\u5B66\u4E60"
      },
      units: { "\u5206\u949F": "\u5206\u949F", "\u514B": "\u514B", min: "\u5206\u949F", L: "\u5347", "05:00\u201306:00": "05:00\u201306:00" },
      weekdayNames: ["\u661F\u671F\u65E5", "\u661F\u671F\u4E00", "\u661F\u671F\u4E8C", "\u661F\u671F\u4E09", "\u661F\u671F\u56DB", "\u661F\u671F\u4E94", "\u661F\u671F\u516D"],
      dateChip: "{year}\u5E74{month}\u6708{day}\u65E5 \xB7 {weekday}",
      "modules": {
        editLayout: "\u7F16\u8F91\u5361\u7247",
        doneEditing: "\u5B8C\u6210",
        resetLayout: "\u91CD\u7F6E\u5E03\u5C40",
        resetConfirm: "\u786E\u5B9A\u91CD\u7F6E\u6A21\u5757\u5E03\u5C40\u5417\uFF1F",
        summary: "\u4ECA\u65E5\u6982\u89C8",
        habits: "\u4E60\u60EF\u6253\u5361",
        calendar: "\u6708\u5386\u6982\u89C8",
        focus: "\u4E13\u6CE8\u8BA1\u65F6",
        photos: "\u7167\u7247\u8BB0\u5FC6",
        reflection: "\u6BCF\u65E5\u590D\u76D8",
        context: "7\u65E5\u8282\u5F8B",
        completed: "\u672C\u5468\u65E5\u7A0B",
        insights: "\u672C\u5468\u6D1E\u5BDF",
        goals: "\u672C\u5468\u76EE\u6807",
        review: "\u6DF1\u5EA6\u590D\u76D8",
        names: {
          summary: "\u4ECA\u65E5\u6982\u89C8",
          mood: "\u5FC3\u60C5",
          heatmap: "\u4E60\u60EF\u70ED\u529B\u56FE",
          wall: "\u7167\u7247\u5899",
          weather: "\u5929\u6C14",
          habits: "\u4E60\u60EF\u6253\u5361",
          calendar: "\u6708\u5386\u6982\u89C8",
          focus: "\u4E13\u6CE8\u8BA1\u65F6",
          photos: "\u7167\u7247\u8BB0\u5FC6",
          reflection: "\u6BCF\u65E5\u590D\u76D8",
          context: "7\u65E5\u8282\u5F8B",
          dayplan: "\u6BCF\u65E5\u65E5\u7A0B",
          completed: "\u672C\u5468\u65E5\u7A0B",
          insights: "\u672C\u5468\u6D1E\u5BDF",
          goals: "\u672C\u5468\u76EE\u6807",
          review: "\u6DF1\u5EA6\u590D\u76D8"
        },
        startFocus: "\u5F00\u59CB\u4E13\u6CE8",
        startFocusShort: "\u5F00\u59CB",
        undo: "\u64A4\u9500",
        undoAria: "\u64A4\u9500\u5E03\u5C40\u66F4\u6539",
        undoTitle: "\u64A4\u9500\u5E03\u5C40\uFF08\u2318Z\uFF09",
        sizeSmall: "\u5C0F",
        sizeMedium: "\u4E2D",
        sizeLarge: "\u5927\u53F7 \xB7 \u6A2A\u5411",
        sizeSquare: "\u5927\u53F7 \xB7 \u65B9\u5F62",
        sizeSelector: "\u5361\u7247\u5C3A\u5BF8",
        sizeAria: "\u8BBE\u7F6E\u5C3A\u5BF8\u4E3A {size}",
        dragAria: "\u62D6\u52A8\u79FB\u52A8 {name}",
        dragHint: "\u62D6\u52A8\u6216\u6309\u65B9\u5411\u952E\u79FB\u52A8\u5361\u7247",
        cancel: "\u53D6\u6D88",
        actionShow: "\u663E\u793A",
        actionHide: "\u9690\u85CF",
        show: "\u663E\u793A {name}",
        hide: "\u9690\u85CF {name}",
        timerSettings: "\u8BA1\u65F6\u8BBE\u7F6E",
        timerShort: "\u8BA1\u65F6",
        writeReview: "\u5199\u590D\u76D8",
        collapse: "\u6536\u8D77\u6A21\u5757",
        expand: "\u5C55\u5F00\u6A21\u5757",
        editHint: "\u62D6\u52A8\u628A\u624B\u6216\u6309 Alt+\u4E0A\u4E0B\u7BAD\u5934 \u8C03\u6574\u987A\u5E8F",
        up: "\u4E0A\u79FB",
        down: "\u4E0B\u79FB",
        movedDelta: "\u5DF2\u5411{direction}\u79FB\u52A8{step}\u4F4D\uFF0C\u5F53\u524D\u7B2C{pos}\u4F4D\uFF08\u5171{total}\u4E2A\uFF09",
        moved: "\u5DF2\u79FB\u81F3\u7B2C{pos}\u4F4D\uFF08\u5171{total}\u4E2A\uFF09",
        dragHandle: "{name} \u62D6\u62FD\u624B\u67C4",
        dragHint: "\u6309 Alt+\u4E0A\u4E0B\u7BAD\u5934 \u6216\u62D6\u52A8\u8C03\u6574\u987A\u5E8F",
        moveUp: "\u4E0A\u79FB\u6A21\u5757",
        moveDown: "\u4E0B\u79FB\u6A21\u5757",
        show: "\u663E\u793A\u6A21\u5757",
        hide: "\u9690\u85CF\u6A21\u5757",
        actionShow: "\u663E\u793A",
        actionHide: "\u9690\u85CF",
        hidden: "\u5DF2\u9690\u85CF {name}",
        visible: "\u5DF2\u663E\u793A {name}",
        hintTitle: "\u81EA\u5B9A\u4E49\u4F60\u7684\u770B\u677F",
        hintDesc: "\u62D6\u52A8\u628A\u624B\u6216\u4F7F\u7528 Alt+\u4E0A\u4E0B\u65B9\u5411\u952E\u8C03\u6574\u6A21\u5757\u987A\u5E8F\u3002\u70B9\u51FB\u53F3\u4FA7\u5B8C\u6210\u4FDD\u5B58\u3002",
        dismissHint: "\u77E5\u9053\u4E86",
        editEnabled: "\u5DF2\u8FDB\u5165\u6A21\u5757\u7F16\u8F91\u6A21\u5F0F",
        editDisabled: "\u5DF2\u9000\u51FA\u6A21\u5757\u7F16\u8F91\u6A21\u5F0F"
      },
      "submit": {
        saved: "\u5DF2\u4FDD\u5B58",
        exported: "\u5DF2\u5BFC\u51FA",
        saving: "\u4FDD\u5B58\u4E2D",
        exporting: "\u5BFC\u51FA\u4E2D",
        error: "\u672A\u80FD\u5B8C\u6210\uFF0C\u8BF7\u91CD\u8BD5"
      },
      "create": {
        label: "\u65B0\u5EFA",
        habit: "\u65B0\u4E60\u60EF",
        journal: "\u65E5\u5FD7\u6761\u76EE",
        weeklyGoal: "\u6DFB\u52A0\u672C\u5468\u76EE\u6807",
        focus: "\u5F00\u59CB\u4E13\u6CE8"
      },
      "settings": {
        title: "\u8BBE\u7F6E",
        general: "\u901A\u7528",
        data: "\u6570\u636E",
        cloud: "\u4E91\u7AEF\u4E0E\u540C\u6B65",
        calendar: "\u65E5\u5386",
        habits: "\u4E60\u60EF",
        workspaceSwitch: "\u5207\u6362\u5DE5\u4F5C\u533A",
        inspector: "\u68C0\u67E5\u5668",
        motion: "\u52A8\u6548",
        motionFull: "\u5B8C\u6574",
        motionReduced: "\u51CF\u5C11",
        motionOff: "\u5173\u95ED",
        saved: "\u5DF2\u4FDD\u5B58"
      },
      "today": {
        summary: "{done} / {total} \u9879\u5B8C\u6210",
        completed: "\u5DF2\u5B8C\u6210\uFF08{count}\uFF09",
        streak: "{count} \u5929\u8FDE\u7EED",
        last7: "\u6700\u8FD1 7 \u5929",
        notScheduled: "\u672A\u6392\u7A0B",
        notToday: "\u975E\u4ECA\u65E5\u8BA1\u5206",
        noHabits: "\u4ECA\u5929\u6CA1\u6709\u9700\u8981\u5B8C\u6210\u7684\u4E60\u60EF",
        noSearch: "\u6CA1\u6709\u5339\u914D\u7684\u4E60\u60EF",
        noSearchHelp: "\u6362\u4E00\u4E2A\u8BCD\uFF0C\u6216\u6E05\u7A7A\u641C\u7D22\u3002",
        futureLocked: "\u672A\u6765\u7684\u65E5\u5B50\u8FD8\u4E0D\u80FD\u52FE\u9009",
        morning: "\u65E9\u4E0A\u597D",
        evening: "\u665A\u4E0A\u597D",
        doneKicker: "\u4ECA\u5929\u5B8C\u6210\u4E86",
        allDone: "\u4ECA\u5929\u7684\u4E60\u60EF\u90FD\u5B8C\u6210\u4E86",
        allDoneHelp: "\u53EF\u4EE5\u56DE\u987E\u4ECA\u5929\uFF0C\u6216\u4E3A\u81EA\u5DF1\u7559\u4E00\u70B9\u7A7A\u767D\u3002",
        open: "\u5F85\u5B8C\u6210",
        scheduled: "\u5DF2\u6392\u7A0B",
        reflect: "\u56DE\u987E\u4ECA\u5929",
        tomorrow: "\u660E\u5929",
        tomorrowCount: "\u660E\u5929\u6709 {count} \u9879",
        reflectionLabel: "\u56DE\u987E",
        habits: "\u4E60\u60EF",
        reflection: "\u56DE\u987E",
        noReflection: "\u8FD8\u6CA1\u6709\u56DE\u987E",
        showAllHabits: "\u67E5\u770B\u5168\u90E8 {count} \u9879",
        contextConsistency: "\u8FD1 7 \u65E5\u5B8C\u6210\u7387",
        eventsCount: "{count} \u4E2A\u65E5\u7A0B",
        sidebarMore: "\u8FD8\u6709 {count} \u9879"
      },
      "widgets": {
        a11y: {
          summary: "{date}\uFF1A\u5B8C\u6210 {done}/{total}",
          habits: "\u5DF2\u5B8C\u6210 {completed}\uFF0C\u5F85\u5B8C\u6210 {open}"
        }
      },
      "widget": {
        title: "\u684C\u9762\u5C0F\u7EC4\u4EF6",
        desc: "\u5728 Mac \u684C\u9762\u4E0A\u67E5\u770B\u4ECA\u65E5\u4E60\u60EF\u4E0E\u5B8C\u6210\u5EA6\uFF0C\u5E76\u53EF\u76F4\u63A5\u52FE\u9009\u5B8C\u6210\u2014\u2014\u65E0\u9700\u6253\u5F00\u5E94\u7528\u3002\u5C0F\u7EC4\u4EF6\u4E0D\u4F1A\u663E\u793A\u65E5\u8BB0\u3001\u5FC3\u60C5\u539F\u56E0\u7B49\u79C1\u5BC6\u5185\u5BB9\u3002\u6DFB\u52A0\u65B9\u6CD5\uFF1A\u53F3\u952E\u70B9\u51FB\u684C\u9762\uFF0C\u9009\u62E9\u201C\u7F16\u8F91\u5C0F\u7EC4\u4EF6\u201D\uFF0C\u641C\u7D22\u201CLife Ledger\u201D\u3002",
        connected: "\u5DF2\u8FDE\u63A5 \xB7 \u4E0A\u6B21\u540C\u6B65 {time}",
        idle: "\u5C1A\u672A\u540C\u6B65",
        error: "\u540C\u6B65\u5931\u8D25\uFF0C\u5C06\u81EA\u52A8\u91CD\u8BD5",
        justNow: "\u521A\u521A",
        minutesAgo: "{minutes} \u5206\u949F\u524D"
      },
      "desktop": { statusLocal: "\u672C\u5730 Mac", statusCloud: "\u5DF2\u8FDE\u63A5\u4E91\u7AEF" }
    },
    en: {
      locale: "en",
      title: "Life Ledger \xB7 Deep Review",
      metaDescription: "A private habit and deep-review system that grows with you.",
      brand: "Life Ledger",
      brandSmall: "DEEP REVIEW",
      nav: {
        today: "Today",
        week: "Week",
        timeline: "Timeline",
        insights: "Insights",
        review: "Review",
        ledger: "Money",
        habits: "Habits",
        "longrange": "Horizon"
      },
      sidebarQuote: { text: "Well done is\nbetter than well said.", source: "Benjamin Franklin, Poor Richard's Almanack" },
      profileName: "Personal Ledger",
      exportTitle: "Import & export",
      pwa: { install: "Install app", ready: "Ready to install", manual: "Use your browser menu and choose Add to Home Screen or Install app.", installed: "Life Ledger installed" },
      theme: { label: "Appearance", system: "Follow system", light: "Light mode", dark: "Dark mode" },
      toolbar: { open: "Show tools", close: "Hide tools", short: "Tools" },
      yearSuffix: "",
      monthSuffix: "",
      todayButton: "Today",
      save: {
        localPreview: "Saved on this device",
        connecting: "Connecting",
        syncing: "Syncing",
        cloudSaved: "Saved to cloud",
        networkRetry: "Network issue \xB7 retrying",
        cloudTooLarge: "Cloud storage full \xB7 sync paused, needs maintenance",
        conflictStorageFailed: "Could not save conflict copy \xB7 sync paused",
        localFailed: "Could not save on this device \xB7 recent changes may be lost",
        conflictPendingResolution: "Conflict copy saved \xB7 waiting to pull the newer cloud copy",
        authExpired: "Cloud sync needs sign-in \xB7 click to continue",
        profileCloud: "Cloud sync",
        profileCloudBase: "CloudBase sync",
        profileSyncing: "Connecting to cloud",
        profileAuth: "Cloud sync is not connected",
        profilePending: "Cloud pending",
        profileLocal: "Local storage \xB7 exportable",
        authTitle: "Click to sign in or configure Cloudflare Access"
      },
      cloudbase: {
        account: "Cloud sync account",
        kicker: "PRIVATE SYNC",
        title: "Connect Tencent CloudBase",
        intro: "Sign in with an email code. You stay signed in while the session remains valid, and data is written only to your own CloudBase environment.",
        email: "Email",
        code: "Verification code",
        codePlaceholder: "6-digit code",
        send: "Send code",
        sending: "Sending\u2026",
        sent: "Code sent. Check your email.",
        note: "The deployer must enable Email verification \u2192 Built-in email service once in the CloudBase console. This setup is free.",
        later: "Later",
        confirm: "Sign in and sync",
        signingIn: "Signing in\u2026",
        connected: "Connected to CloudBase.",
        signOut: "Sign out",
        signedOut: "Cloud sync signed out.",
        close: "Close CloudBase sign-in",
        error: "CloudBase could not connect. Check the email code and deployment setup."
      },
      viewTitles: {
        today: "Today",
        week: "Week",
        timeline: "Timeline",
        review: "Monthly Review",
        habits: "Habits",
        ledger: "Money",
        "longrange": "Horizon",
        "insights": "Insights"
      },
      hero: {
        quote: "The secret of getting ahead\nis getting started.",
        source: "Mark Twain",
        progress: "Completed today",
        selectedProgress: "Completed that day",
        progressText: "{done} / {total} done"
      },
      mood: {
        kicker: "MOOD",
        title: "How do you feel today?",
        selectedTitle: "How did this day feel?",
        values: { \u4F4E\u843D: "Low", \u5E73\u9759: "Calm", \u5F88\u597D: "Good" },
        note: "The mind is everything. What you think you become.",
        source: "Attributed to the Buddha",
        moodSpendReview: "See mood vs spending in Review \u2192"
      },
      moodReason: { kicker: "MOOD NOTE", title: "What made today feel {mood}?", help: "This is completely optional. One sentence can make this day easier to understand when you look back.", label: "What shaped this feeling today?", placeholder: "For example: I finally finished something I had postponed\u2026", skip: "Not now", save: "Save reason", close: "Close mood reason", summary: "Reason \xB7 {reason}" },
      timeline: {
        kicker: "MEMORY LINE",
        title: "Timeline",
        description: "Follow your moods and photos back through the days you lived.",
        previous: "Previous month",
        next: "Next month",
        loading: "Gathering this month\u2019s memories\u2026",
        summary: "{days} recorded days \xB7 {photos} photos",
        summaryOnePhoto: "{days} recorded days \xB7 1 photo",
        emptyTitle: "No memories here yet",
        emptyHelp: "Moods, reasons, and photos will appear here as the month unfolds.",
        noMood: "Daily memory",
        "habitsHeading": "Habits completed",
        "noNote": "No note for this day.",
        "selectDay": "Select a day to view details",
        "habitsCompleted": "{done} of {total} habits"
      },
      sidebarLongTerm: { title: "Long-term list", open: "View all long-term items", empty: "No active long-term items yet." },
      todayGoals: {
        kicker: "CALENDAR",
        title: "Daily Calendar",
        desc: "Calendar events for the selected day.",
        previous: "Previous day",
        next: "Next day"
      },
      dayPlan: {
        schedule: "Schedule",
        open: "Open day",
        close: "Close full day",
        events: "{count} events",
        noEvents: "No one-off events for this day.",
        routinesHidden: "{count} routines hidden",
        routinesShown: "Hide routines",
        routine: "Routine",
        allDay: "All day",
        preview: "Preview of the connected calendar experience"
      },
      calendarSync: {
        kicker: "CALENDAR CONNECTION",
        title: "Google Calendar",
        trigger: "Connect calendar",
        connectedTrigger: "Calendar connected",
        intro: "Read-only access. Life Ledger only keeps the event title and time needed for your review.",
        connectTitle: "Bring your real schedule into each day.",
        connectHelp: "Choose the calendars you want to read. Life Ledger never edits or deletes Google Calendar events.",
        connect: "Connect Google Calendar",
        connecting: "Opening Google\u2026",
        connected: "{count} Google accounts connected",
        lastSync: "Last updated: {time}",
        neverSynced: "No events loaded yet",
        refresh: "Refresh",
        refreshing: "Reading events\u2026",
        choose: "Calendars to include",
        addAccount: "\uFF0B Add another Google account",
        accountCalendars: "Calendars from this account",
        accountLimit: "You can connect up to two Google accounts",
        disconnectAccount: "Disconnect this account",
        accountNeedsReconnect: "This account needs to reconnect",
        hideRecurring: "Collapse recurring routines",
        hideRecurringHelp: "Routine events remain available without taking over the day.",
        save: "Save selection",
        saving: "Saving\u2026",
        close: "Close",
        disconnect: "Disconnect",
        disconnectConfirm: "Disconnecting removes cached calendar details from Life Ledger. Your Google Calendar will not be changed.",
        saved: "Calendar selection saved",
        disconnected: "Google Calendar disconnected",
        stale: "Google is unavailable, so the latest cached schedule is shown.",
        error: "Calendar could not be read. Please try again.",
        authExpired: "Google access expired. Please reconnect.",
        noCalendars: "No readable calendars were found.",
        calendarEvents: "Calendar events"
      },
      journal: { kicker: "JOURNAL & EVENTS", title: "Daily Reflection", desc: "Capture what happened, what moved, and what matters.", placeholder: "What happened today? What moved forward? What is worth remembering?", futureLocked: "Reflection opens when this day arrives.", autosaved: "\u25CF autosaved", tabReflection: "Reflection", tabFocus: "Focus", switchAria: "Switch between daily reflection and focus timer", showReflection: "Show daily reflection", showFocus: "Show focus timer" },
      tomorrowGoals: {
        kicker: "TOMORROW'S PLAN",
        title: "Tomorrow's Goals",
        desc: "Give tomorrow a clear and gentle starting point.",
        placeholder: "Add something for tomorrow\u2026",
        addLabel: "Add tomorrow's goal",
        empty: "Nothing planned for tomorrow yet.<br />Give it one meaningful starting point.",
        added: "Added to tomorrow's goals"
      },
      reminder: {
        kicker: "DAILY RHYTHM",
        title: "Daily review reminder",
        enable: "Remind me every day",
        enableHelp: "A quiet prompt to close the day with intention.",
        time: "Reminder time",
        off: "Notifications are not enabled",
        offHelp: "Permission will only be requested after you save.",
        ready: "Reminder is enabled",
        readyHelp: "While the app is open, it will check for your {time} reminder.",
        denied: "Notifications are blocked",
        deniedHelp: "Allow notifications for Life Ledger in your browser or system settings.",
        unsupported: "Notifications are not supported",
        unsupportedHelp: "You can keep using reviews, but this browser cannot send system notifications.",
        caveat: "Local preview can remind you while the app is open. Reliable reminders after the app is closed require the installed PWA and a cloud push service.",
        test: "Send test",
        cancel: "Cancel",
        save: "Save reminder",
        saved: "Reminder settings saved",
        body: "Take a few minutes to complete today's habits, mood, and reflection.",
        testBody: "Notifications are working. Come back tonight and review the path you made.",
        close: "Close daily reminder settings",
        short: "Reminder",
        cardOn: "On \xB7 {time}",
        cardOff: "Not enabled"
      },
      focus: {
        kicker: "FOCUS",
        overviewTitle: "Focus Time",
        overviewHint: "Choose one thing. Give it your full attention.",
        open: "Start focus",
        openActive: "View timer",
        settings: "Settings",
        presetSummary: "{focus} min focus \xB7 {break} min break",
        readyShort: "Ready",
        todayMinutes: "min today",
        sessions: "sessions",
        weekMinutes: "min this week",
        weekChart: "Focus time this week",
        dialogKicker: "FOCUS TIMER",
        dialogTitle: "Make this time count.",
        phaseFocus: "Focus",
        phaseBreak: "Break",
        ready: "Ready when you are",
        chooseGoal: "Choose a daily goal",
        goalLabel: "Focus on",
        customLabel: "Default focus topic",
        customPlaceholder: "e.g. Data analysis, writing\u2026",
        custom: "Custom",
        focusMinutes: "Focus minutes",
        breakMinutes: "Break minutes",
        sound: "Sound",
        notify: "Notification",
        wakeLock: "Keep screen awake",
        start: "Start focus",
        pause: "Pause",
        resume: "Resume",
        startBreak: "Start break",
        finish: "Finish now",
        interrupt: "End session",
        skipBreak: "Skip break",
        close: "Close focus timer",
        caveat: "The timer stays accurate in the background. Focused minutes become part of your review.",
        goalAction: "Focus on this goal",
        untitled: "Open focus",
        completed: "Focus complete",
        interrupted: "Focus time recorded",
        breakReady: "Focus complete. Take a quiet break.",
        breakDone: "Break complete. You are ready again.",
        notificationBody: "{label} \xB7 {minutes} focused minutes",
        confirmEnd: "End this focus now? The time you invested will still be recorded.",
        todaySummary: "{minutes} min focused today",
        reviewKicker: "FOCUS REVIEW",
        reviewTitle: "Focused time",
        reviewScope: "Choose focus review period",
        scopeWeek: "Week",
        scopeMonth: "Month",
        reviewWeek: "Choose week",
        reviewMonth: "Choose month",
        reviewUnit: "min",
        reviewChart: "Focused minutes by day",
        noFocus: "No focused time recorded in this period.",
        moreThanPrevious: "{minutes} min more than the previous week",
        lessThanPrevious: "{minutes} min less than the previous week",
        sameAsPrevious: "Same as the previous week",
        moreThanPreviousMonth: "{minutes} min more than last month",
        lessThanPreviousMonth: "{minutes} min less than last month",
        sameAsPreviousMonth: "Same as last month",
        monthTotal: "{month} \xB7 {minutes} min total",
        monthActivity: "{days} focused days \xB7 {average} min daily average"
      },
      foundations: { kicker: "FOUNDATIONS", title: "Daily Foundations", selectedTitle: "Foundations for This Day", adjust: "Adjust goals", periodNote: "Period target \xB7 excluded from daily score", carousel: "Today's habit groups", previousPage: "Previous habit group", nextPage: "Next habit group", page: "Group {page} of {total}", habitSpendReview: "See spending links in Review \u2192" },
      calendar: {
        kicker: "MONTH IN VIEW",
        title: "{monthName} {year}",
        desc: "Open any day to check habits or leave a short note.",
        prev: "Previous month",
        next: "Next month",
        weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        monthCompletion: "month completion",
        viewMode: "Calendar display",
        viewMood: "Mood",
        viewHeatmap: "Heatmap",
        moodLow: "Low",
        moodCalm: "Calm",
        moodGood: "Good",
        heatNone: "None",
        heatLow: "A little",
        heatMedium: "More than half",
        heatHigh: "Nearly complete",
        complete: "All done",
        partial: "Partial",
        empty: "No record",
        dayTitle: "{monthName} {day}",
        dayPercent: "{month}/{day} \xB7 {percent}%",
        "monthInView": "Month in view",
        "nextMonth": "Next month",
        "prevMonth": "Previous month",
        "todayButton": "Today"
      },
      week: {
        kicker: "THIS WEEK",
        title: "Weekly Plan",
        source: "Mahatma Gandhi",
        previous: "Previous week",
        next: "Next week",
        currentTitle: "Editing this week",
        returnCurrent: "Return to this week",
        relativeCurrent: "This week",
        relativeNext: "Next week",
        relativePrevious: "Last week",
        relativeFuture: "In {n} weeks",
        relativePast: "{n} weeks ago",
        range: "{range}",
        rangeDate: "{month1} {d1} \u2014 {month2} {d2}, {year}",
        checklist: "CHECKLIST",
        goalsTitle: "Weekly Goals",
        goalPlaceholder: "Add a must-finish task for these dates\u2026",
        emptyGoals: "No must-finish tasks for this week yet.<br />Put one important thing here.",
        imageCaption: "THE DISCIPLINE OF A WEEK",
        outputKicker: "WEEKLY OUTPUT",
        outputTitle: "Weekly Output & Reflections",
        outputQuote: "Lost time is never found again.",
        autosave: "\u25CF autosaved",
        weekNumber: "{range}",
        outputPlaceholder: "What did I produce this week?\n\nA finished piece, a project moved forward, a meaningful conversation, or one thought I finally understood\u2026",
        outputEmpty: "Not started",
        outputStatus: "{count} chars \xB7 editing",
        savedToWeek: "Text is saved to the selected week",
        added: "Added to weekly goals",
        "openDay": "Open Today",
        "agendaLabel": "Week agenda",
        "noEntry": "No entry",
        "focusTime": "Focus Time",
        "streak": "Active Streak",
        "bestDay": "Best Day",
        "completionRate": "Completion Rate",
        "spending": "Week spending",
        "openMoney": "Open Money for this week\u2019s month",
        "spendingSamePeriod": "About the same as last week (same days)",
        "spendingMorePeriod": "+{pct}% vs same days last week",
        "spendingMorePeriodAmount": "+{amount} vs same days last week",
        "spendingLessPeriod": "\u2212{pct}% vs same days last week",
        "spendingNewPeriod": "New spend vs same days last week",
        "journalDaysOne": "1 day with journal or events",
        "journalDaysMany": "{n} days with journal or events",
        "journalSamePeriod": "Same as same days last week",
        "journalMorePeriod": "+{n} days vs same days last week",
        "journalLessPeriod": "\u2212{n} days vs same days last week",
        "completionSamePeriod": "Same as same days last week",
        "completionMorePeriod": "+{n} pp vs same days last week",
        "completionLessPeriod": "\u2212{n} pp vs same days last week",
        "habitsProgress": "{done}/{total} habits",
        "goalsTitleProgress": "Weekly goals \xB7 {done} of {total}"
      },
      longTerm: {
        tabWeek: "This week",
        tabLong: "Longer term",
        kicker: "HORIZON",
        title: "Long-term goals",
        description: "Keep the direction visible without forcing it into this week.",
        activeCount: "{count} active",
        empty: "No long-term goals yet.<br />Add one direction worth carrying forward.",
        add: "Add a long-term goal",
        dialogKicker: "LONG-TERM GOAL",
        addTitle: "Add direction",
        editTitle: "Edit long-term goal",
        name: "Goal",
        next: "Next step",
        review: "Review date",
        status: "Status",
        active: "Active",
        paused: "Paused",
        completed: "Completed",
        noNext: "No next step yet",
        noReview: "No review date",
        reviewOn: "Review {date}",
        delete: "Delete",
        cancel: "Cancel",
        save: "Save",
        added: "Long-term goal added",
        updated: "Long-term goal updated",
        removed: "Long-term goal deleted"
      },
      review: {
        kicker: "MONTHLY REVIEW",
        title: "{monthName} {year}",
        quote: "Life can only be understood backwards; but it must be lived forwards.",
        source: "S\xF8ren Kierkegaard, Journals",
        generate: "Start guided review",
        rhythm: "Daily rhythm",
        byDate: "by date",
        periodTargets: "Period targets",
        byPeriod: "weekly / monthly",
        reflection: "General Reflection",
        placeholder: "What changed this month? What deserves to continue, and what should change next month?",
        archive: "Weeks in this month",
        selectWeek: "Select review week",
        tasks: "Goal status",
        output: "Weekly output",
        weekLabel: "Week {week}",
        noWeekGoals: "No goals were set for this week.",
        noWeekOutput: "No output has been written for this week.",
        noPeriodic: "No weekly or monthly targets yet.",
        totalDays: "{days} days this month",
        times: "times",
        monthlyRow: "{monthName}",
        generated: "Guided outline generated",
        weeksTitle: "Weekly Notes",
        goalsTitle: "Weekly Goals",
        notesTitle: "Output & Reflection",
        targetLabel: "Target",
        countView: "Count",
        rateView: "Rate",
        addTarget: "\uFF0B Add target",
        totalChecks: "This month",
        periodsMet: "Periods met",
        bestPeriod: "Best period",
        noPeriodicHelp: "Add a weekly or monthly target to see its trend here.",
        chartCount: "Completions",
        chartRate: "Target completion",
        chartMetric: "Chart metric",
        analyticsTitle: "Habit comparison",
        analyticsKicker: "METRIC TRENDS",
        selectMetrics: "Choose up to 2",
        lineView: "Line",
        barView: "Bars",
        addMetric: "\uFF0B Add metric",
        monthlyAverage: "Monthly average",
        totalCheckins: "Check-ins",
        weeklyAdherence: "Weekly adherence",
        chartType: "Chart type",
        weekSelectLabel: "Choose week",
        periodSummary: "{met}/{periods} periods met",
        noDataYet: "There is no comparable data for this month yet.",
        draft: {
          title: "# {monthName} {year} Review",
          foundations: "## Foundations",
          line: "- {habit}: completed {count} times, monthly coverage {rate}%.",
          status: "## State & Events",
          mood: "The most recorded mood this month was \u201C{mood}\u201D ({days} days). You left {notes} journal/event notes.",
          noNotes: "- No written notes yet this month.",
          understanding: "## My Understanding\nWhat should I keep? Which goals need to evolve?",
          next: "## One key change for next month"
        },
        "focusByTopic": "Focus by topic",
        "trendTitle": "Daily completion",
        "trendEmpty": "No trend data yet",
        "focusMonth": "{minutes} min focused this month",
        "habitColRate": "Rate",
        "autosaved": "Autosaved",
        "narrativeTitle": "Monthly reflection",
        "systemLanguage": "System default",
        "datePopoverToday": "Today",
        "datePopoverLabel": "Choose date",
        "trendSummary": "{start} to {end}, {completed}/{eligible} complete.",
        "insufficient": "This window has no eligible completions yet.",
        "focusWindow": "{minutes} focused minutes in this window",
        "valuesSummary": "Values",
        "heatmapTitle": "Consistency",
        "habitCompare": "By habit",
        "weekdayTitle": "Weekday pattern",
        "bestStreakLabel": "Best streak",
        "streakLabel": "Current streak",
        "samePrevious": "Same as the previous window",
        "vsPreviousDown": "{delta} vs previous",
        "vsPreviousUp": "+{delta} vs previous",
        "viewTable": "Table",
        "viewHabits": "Habits",
        "viewCalendar": "Calendar",
        "viewTrend": "Trend",
        "perDay": "{count} per day",
        "forPeriod": "For this window",
        "rangeTo": "to",
        "rateLabel": "Completion",
        "windowAria": "Statistics window",
        "window90": "90 days",
        "window30": "30 days",
        "window7": "7 days",
        "timePlural": "times",
        "timeSingular": "time",
        "insightDeltaDown": "{delta} pts",
        "insightDeltaUp": "+{delta} pts",
        "insightDelta": "{delta} vs previous month",
        "insightFocus": "focused time",
        "insightBest": "best habit",
        "insightAvg": "average completion",
        "insightsEmpty": "Not enough data yet for a summary.",
        "detailedSummary": "Detailed metrics",
        "spendingSameMonth": "About the same vs last month (same days)",
        "spendingMoreMonth": "+{pct}% vs same days last month",
        "spendingMoreMonthAmount": "+{amount} vs same days last month",
        "spendingLessMonth": "\u2212{pct}% vs same days last month",
        "spendingNewMonth": "New spending vs same days last month"
      },
      habits: {
        kicker: "HABIT SYSTEM",
        title: "Excellence is an art won by training and habituation.",
        source: "Will Durant, The Story of Philosophy",
        desc: "Changing a goal creates a new version from the effective date; older records keep their original standard.",
        add: "\uFF0B Add habit",
        summary: "{count} active habits",
        versions: "{count} versions",
        currentStandard: "current standard",
        inDaily: "in daily score",
        periodOnly: "period only",
        active: "Active",
        inactive: "Inactive",
        editLabel: "Edit {habit}",
        reorder: "Drag to reorder {habit}",
        moveUp: "Move {habit} up",
        moveDown: "Move {habit} down",
        moved: "Habit order saved",
        daily: "Daily",
        weekly: "{target}\xD7 / week",
        monthly: "{target}\xD7 / month",
        deleteConfirm: "Delete \u201C{habit}\u201D? Related historical check-ins will also be removed.",
        updated: "Goal version updated",
        added: "New habit added",
        deleted: "Deleted \u201C{habit}\u201D",
        "colActive": "Active",
        "colTarget": "Target",
        "colSchedule": "Schedule",
        "colName": "Name",
        "weeklyHint": "weekly",
        "resumed": "{habit} active",
        "paused": "{habit} paused",
        "emptyHelp": "Start with one small, steady action.",
        "emptyTitle": "No habits yet",
        "summaryAll": "{count} habits \xB7 {active} active"
      },
      drawer: {
        close: "Close",
        goalTitle: "Habit check-ins",
        moodTitle: "Mood",
        noteTitle: "Journal & events",
        markdown: "Markdown",
        notePlaceholder: "What happened today? What moved forward? What is worth remembering?",
        saveIdle: "Changes autosave",
        saved: "Autosaved",
        complete: "Done",
        completeToast: "Today's record is saved",
        periodWeekly: "Counts toward weekly target only",
        periodMonthly: "Counts toward monthly target only",
        markComplete: "Mark complete",
        undoComplete: "Undo completion",
        futureLocked: "Future dates are for planning only. Habits, mood and reflection open on the day.",
        memoryEdit: "Photos & reason",
        photoCount: "{count} photos",
        "photos": "Photo memories"
      },
      dialog: {
        kicker: "HABIT",
        addTitle: "Add habit",
        editTitle: "Adjust \xB7 {habit}",
        close: "Cancel and close",
        name: "Habit name",
        namePlaceholder: "e.g. Reading",
        note: "Note (optional)",
        notePlaceholder: "What does this habit mean in practice?",
        trackingMode: "Tracking style",
        trackingCheck: "Simple check-in",
        trackingCheckHelp: "Done or not done, with no number required.",
        trackingMeasured: "Measured target",
        trackingMeasuredHelp: "Show a target value and unit.",
        icon: "Icon",
        color: "Accent color",
        colors: { sage: "Sage", amber: "Amber", coral: "Coral", blue: "Blue grey", violet: "Violet", cyan: "Sky blue" },
        target: "Target",
        unit: "Unit",
        frequency: "Frequency",
        schedule: "Specific time (optional)",
        periodTarget: "Target count per period",
        dailyScore: "Count toward daily score",
        dailyScoreHelp: "If off, it can still be checked daily but only affects weekly or monthly targets.",
        effectiveDate: "Effective date",
        hint: "Changes apply from the selected date.",
        preview: "Live preview",
        previewName: "New habit",
        delete: "Delete habit",
        cancel: "Cancel",
        save: "Save"
      },
      toast: {
        saved: "Saved",
        habitOn: "One promise kept",
        habitOff: "Check-in removed",
        mood: "Mood recorded",
        moodReason: "Mood reason saved",
        exported: "Backup exported",
        restored: "Backup restored",
        restoreUndone: "Last restore undone"
      },
      celebration: "Every goal counted for today is complete.",
      export: { title: "Import & export", all: "All history", allHelp: "All habits, moods, notes, goals and reviews", month: "One month", monthHelp: "Export one calendar month", week: "One week", weekHelp: "Choose any date in that week", day: "One day", dayHelp: "Export that day only", cancel: "Done", confirm: "Export backup" },
      backup: {
        kicker: "YOUR DATA",
        short: "Data",
        tabsAria: "Choose import or export",
        tabExport: "Export",
        tabImport: "Import",
        introTitle: "Your records stay on this device",
        introHelp: "Export a complete backup occasionally, then restore it after changing devices or browsers.",
        exportTitle: "Export a backup",
        exportHelp: "The JSON file is saved only where you choose.",
        restoreTitle: "Restore from a backup",
        restoreHelp: "Supports current backups and earlier Life Ledger JSON exports.",
        chooseTitle: "Choose backup file",
        chooseHelp: "It is checked on this device and never uploaded.",
        reselect: "Choose another",
        restore: "Restore this backup",
        undo: "Undo last restore",
        safety: "A safety copy stays on this device before restoration. Complete backups replace current records; partial backups merge with them.",
        invalid: "This backup could not be read. Choose a JSON file exported by Life Ledger.",
        tooLarge: "This backup is too large to import safely.",
        confirmFull: "This will replace the records currently on this device. Continue?",
        confirmPartial: "This will merge the backup into the records on this device. Continue?",
        cloudWarning: "The restored records will also sync to your cloud space.",
        mediaTitle: "Include photos",
        mediaHelp: "Create one portable photo backup for the selected month.",
        mediaOnlyMonth: "Photo backups are available for one selected month at a time.",
        mediaExporting: "Preparing photo backup\u2026",
        mediaRestoring: "Restoring photos\u2026",
        mediaInvalid: "This photo backup could not be read. Choose a .llmedia file exported by Life Ledger.",
        summary: "{scope} \xB7 {habits} habits \xB7 {days} recorded days \xB7 exported {date}",
        scopeAll: "Complete backup",
        scopePartial: "Partial backup",
        legacy: "Earlier backup format",
        conflictTitle: "Device copy preserved after a sync conflict",
        conflictHelp: "A copy from this device was kept after a sync conflict. Download it before you decide whether to restore it.",
        conflictDownload: "Download preserved copy",
        conflictDismiss: "Dismiss saved copy",
        conflictDismissConfirm: "You will no longer be able to download this copy from here. Your current records will not change. Continue?",
        conflictDownloaded: "Conflict copy downloaded. It stays in Import & export until you dismiss it."
      },
      defaultHabits: {
        wake: "Wake early",
        move: "Daily baseline movement",
        protein: "Protein intake",
        strength: "Strength training",
        exercise: "Exercise",
        reading: "Reading",
        sleep2330: "Sleep before 23:30",
        hydration: "Drink enough water",
        meditation: "Meditation",
        deepwork: "Deep work",
        language: "Language learning"
      },
      units: { "\u5206\u949F": "min", "\u514B": "g", min: " min", L: " L", "05:00\u201306:00": "05:00\u201306:00" },
      weekdayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      dateChip: "{monthName} {day}, {year} \xB7 {weekday}",
      "modules": {
        editLayout: "Edit cards",
        doneEditing: "Done",
        resetLayout: "Reset layout",
        resetConfirm: "Reset module layout for this view?",
        summary: "Summary",
        habits: "Daily Habits",
        calendar: "Month in View",
        focus: "Focus",
        photos: "Photos",
        reflection: "Reflection",
        context: "7-Day Rhythm",
        completed: "Completed Days",
        insights: "Weekly Insights",
        goals: "Weekly Goals",
        review: "Weekly Review",
        names: {
          summary: "Summary",
          mood: "Mood",
          heatmap: "Habit rhythm",
          wall: "Photo wall",
          weather: "Weather",
          habits: "Daily Habits",
          calendar: "Month in View",
          focus: "Focus",
          photos: "Photos",
          reflection: "Reflection",
          context: "7-Day Rhythm",
          dayplan: "Daily calendar",
          completed: "Completed Days",
          insights: "Weekly Insights",
          goals: "Weekly Goals",
          review: "Weekly Review"
        },
        startFocus: "Start focus",
        startFocusShort: "Start",
        undo: "Undo",
        undoAria: "Undo layout change",
        undoTitle: "Undo layout (\u2318Z)",
        sizeSmall: "Small",
        sizeMedium: "Medium",
        sizeLarge: "Large \xB7 wide",
        sizeSquare: "Large square",
        sizeSelector: "Widget size",
        sizeAria: "Set size to {size}",
        dragAria: "Drag to move {name}",
        dragHint: "Drag or Arrow keys to move",
        cancel: "Cancel",
        actionShow: "Show",
        actionHide: "Hide",
        show: "Show {name}",
        hide: "Hide {name}",
        timerSettings: "Timer settings",
        timerShort: "Timer",
        writeReview: "Write review",
        collapse: "Collapse module",
        expand: "Expand module",
        editHint: "Drag handles or use Alt+Up/Down to reorder",
        up: "up",
        down: "down",
        movedDelta: "Moved {direction} by {step} to position {pos} of {total}",
        moved: "Moved to position {pos} of {total}",
        dragHandle: "{name} drag handle",
        dragHint: "Press Alt+Up/Down arrow or drag to reorder",
        moveUp: "Move module up",
        moveDown: "Move module down",
        show: "Show module",
        hide: "Hide module",
        actionShow: "Show",
        actionHide: "Hide",
        hidden: "Hidden {name}",
        visible: "Showing {name}",
        hintTitle: "Customise your board",
        hintDesc: "Drag handles or use Alt+Up/Down to reorder cards. Click Done when finished.",
        dismissHint: "Got it",
        editEnabled: "Layout edit mode enabled",
        editDisabled: "Layout edit mode finished"
      },
      "submit": {
        saved: "Saved",
        exported: "Exported",
        saving: "Saving",
        exporting: "Exporting",
        error: "Could not finish. Try again."
      },
      "create": {
        label: "Create",
        habit: "New habit",
        journal: "Journal entry",
        weeklyGoal: "Add weekly goal",
        focus: "Start focus"
      },
      "settings": {
        title: "Settings",
        general: "General",
        data: "Data",
        cloud: "Cloud & Sync",
        calendar: "Calendar",
        habits: "Habits",
        workspaceSwitch: "Switch workspace",
        inspector: "Inspector",
        motion: "Motion",
        motionFull: "Full",
        motionReduced: "Reduced",
        motionOff: "Off",
        saved: "Saved"
      },
      "today": {
        summary: "{done} of {total} done",
        completed: "Completed ({count})",
        streak: "{count}-day streak",
        last7: "Last 7 days",
        notScheduled: "Not scheduled",
        notToday: "Not in today's score",
        noHabits: "No habits scheduled for today",
        noSearch: "No habits match this search",
        noSearchHelp: "Try another word, or clear the search.",
        futureLocked: "Future days cannot be checked yet",
        morning: "Good morning",
        evening: "Good evening",
        doneKicker: "Today is complete",
        allDone: "All of today's habits are done",
        allDoneHelp: "Reflect on the day or leave a little space.",
        open: "Open",
        scheduled: "Scheduled",
        reflect: "Reflect on today",
        tomorrow: "Tomorrow",
        tomorrowCount: "{count} habits tomorrow",
        reflectionLabel: "Reflection",
        habits: "Habits",
        reflection: "Reflection",
        noReflection: "No reflection yet",
        showAllHabits: "Show all {count}",
        contextConsistency: "7-day completion",
        eventsCount: "{count} events",
        sidebarMore: "+{count} more"
      },
      "widgets": {
        a11y: {
          summary: "{date}: {done} of {total}",
          habits: "{completed} completed, {open} open"
        }
      },
      "widget": {
        title: "Desktop widget",
        desc: "See today's habits and progress on your Mac desktop, and check one off directly \u2014 no need to open the app. The widget never shows journal notes or mood reasons. To add it: right-click your Desktop, choose \u201CEdit Widgets\u201D, and search for \u201CLife Ledger\u201D.",
        connected: "Connected \xB7 last synced {time}",
        idle: "Not synced yet",
        error: "Sync failed, retrying automatically",
        justNow: "just now",
        minutesAgo: "{minutes} min ago"
      },
      "desktop": { statusLocal: "Local Mac", statusCloud: "Connected Cloud" }
    },
    de: {
      locale: "de",
      title: "Life Ledger \xB7 Tiefe Reflexion",
      metaDescription: "Ein privates System f\xFCr Gewohnheiten und tiefgehende R\xFCckblicke, das mit dir w\xE4chst.",
      brand: "Life Ledger",
      brandSmall: "TIEFE REFLEXION",
      nav: {
        today: "Heute",
        week: "Woche",
        timeline: "Zeitleiste",
        insights: "Einblicke",
        review: "R\xFCckblick",
        ledger: "Finanzen",
        habits: "Gewohnheiten",
        "longrange": "Horizont"
      },
      sidebarQuote: { text: "Auch aus Steinen,\ndie dir in den Weg gelegt werden,\nkannst du etwas Sch\xF6nes bauen.", source: "Johann Wolfgang von Goethe" },
      profileName: "Pers\xF6nliches Journal",
      exportTitle: "Import & Export",
      pwa: { install: "App installieren", ready: "Installationsbereit", manual: "W\xE4hle im Browsermen\xFC \u201EZum Home-Bildschirm\u201C oder \u201EApp installieren\u201C.", installed: "Life Ledger wurde installiert" },
      theme: { label: "Darstellung", system: "Systemeinstellung", light: "Heller Modus", dark: "Dunkler Modus" },
      toolbar: { open: "Werkzeuge anzeigen", close: "Werkzeuge ausblenden", short: "Werkzeuge" },
      yearSuffix: "",
      monthSuffix: "",
      todayButton: "Heute",
      save: {
        localPreview: "Auf diesem Ger\xE4t gespeichert",
        connecting: "Verbinden",
        syncing: "Synchronisieren",
        cloudSaved: "In der Cloud gespeichert",
        networkRetry: "Netzwerkproblem \xB7 neuer Versuch",
        cloudTooLarge: "Cloud-Speicher voll \xB7 Sync pausiert, Wartung n\xF6tig",
        conflictStorageFailed: "Konfliktkopie konnte nicht gespeichert werden \xB7 Sync pausiert",
        localFailed: "Speichern auf diesem Ger\xE4t fehlgeschlagen \xB7 letzte \xC4nderungen evtl. verloren",
        conflictPendingResolution: "Konfliktkopie gespeichert \xB7 neuere Cloud-Kopie wird abgerufen",
        authExpired: "Cloud-Sync ben\xF6tigt Anmeldung \xB7 klicken",
        profileCloud: "Cloud-Sync",
        profileCloudBase: "CloudBase-Sync",
        profileSyncing: "Cloud wird verbunden",
        profileAuth: "Cloud-Sync ist nicht verbunden",
        profilePending: "Cloud wartet",
        profileLocal: "Lokal gespeichert \xB7 exportierbar",
        authTitle: "Anmelden oder Cloudflare Access einrichten"
      },
      cloudbase: {
        account: "Cloud-Sync-Konto",
        kicker: "PRIVATER SYNC",
        title: "Tencent CloudBase verbinden",
        intro: "Melde dich per E-Mail-Code an. Solange die Sitzung g\xFCltig ist, bleibt das Ger\xE4t angemeldet; Daten werden nur in deiner CloudBase-Umgebung gespeichert.",
        email: "E-Mail",
        code: "Best\xE4tigungscode",
        codePlaceholder: "6-stelliger Code",
        send: "Code senden",
        sending: "Wird gesendet\u2026",
        sent: "Code gesendet. Pr\xFCfe dein Postfach.",
        note: "Der Betreiber muss einmalig E-Mail-Best\xE4tigung \u2192 integrierten Mailversand in CloudBase aktivieren. Diese Einrichtung ist kostenlos.",
        later: "Sp\xE4ter",
        confirm: "Anmelden und synchronisieren",
        signingIn: "Anmeldung\u2026",
        connected: "Mit CloudBase verbunden.",
        signOut: "Abmelden",
        signedOut: "Cloud-Sync abgemeldet.",
        close: "CloudBase-Anmeldung schlie\xDFen",
        error: "CloudBase konnte nicht verbunden werden. Pr\xFCfe Code und Bereitstellung."
      },
      viewTitles: {
        today: "Heute",
        week: "Woche",
        timeline: "Zeitleiste",
        review: "Monatsr\xFCckblick",
        habits: "Gewohnheiten",
        ledger: "Finanzen",
        "longrange": "Horizont",
        "insights": "Einblicke"
      },
      hero: {
        quote: "Es ist nicht genug zu wollen,\nman muss auch tun.",
        source: "Johann Wolfgang von Goethe, Wilhelm Meisters Wanderjahre",
        progress: "Heute erledigt",
        selectedProgress: "An diesem Tag erledigt",
        progressText: "{done} / {total} erledigt"
      },
      mood: {
        kicker: "STIMMUNG",
        title: "Wie f\xFChlst du dich heute?",
        selectedTitle: "Wie hat sich dieser Tag angef\xFChlt?",
        values: { \u4F4E\u843D: "Schwer", \u5E73\u9759: "Ruhig", \u5F88\u597D: "Gut" },
        note: "Das Gl\xFCck ist das einzige, das sich verdoppelt, wenn man es teilt.",
        source: "Albert Schweitzer",
        moodSpendReview: "Stimmung und Ausgaben im R\xFCckblick \u2192"
      },
      moodReason: { kicker: "STIMMUNGSNOTIZ", title: "Warum f\xFChlte sich heute {mood} an?", help: "Das ist v\xF6llig freiwillig. Ein Satz kann helfen, diesen Tag sp\xE4ter besser zu verstehen.", label: "Was hat dieses Gef\xFChl heute gepr\xE4gt?", placeholder: "Zum Beispiel: Ich habe endlich etwas lange Aufgeschobenes beendet\u2026", skip: "Nicht jetzt", save: "Grund speichern", close: "Stimmungsgrund schlie\xDFen", summary: "Grund \xB7 {reason}" },
      timeline: {
        kicker: "ERINNERUNGSLINIE",
        title: "Zeitleiste",
        description: "Folge deinen Stimmungen und Fotos zur\xFCck durch die gelebten Tage.",
        previous: "Vormonat",
        next: "N\xE4chster Monat",
        loading: "Erinnerungen dieses Monats werden gesammelt \u2026",
        summary: "{days} festgehaltene Tage \xB7 {photos} Fotos",
        summaryOnePhoto: "{days} festgehaltene Tage \xB7 1 Foto",
        emptyTitle: "Noch keine Erinnerungen in diesem Monat",
        emptyHelp: "Stimmungen, Gr\xFCnde und Fotos erscheinen hier im Lauf des Monats.",
        noMood: "Tageserinnerung",
        "habitsHeading": "Erledigte Gewohnheiten",
        "noNote": "Keine Notiz f\xFCr diesen Tag.",
        "selectDay": "W\xE4hle einen Tag f\xFCr Details",
        "habitsCompleted": "{done} von {total} Gewohnheiten"
      },
      sidebarLongTerm: { title: "Langfristig", open: "Alle langfristigen Punkte anzeigen", empty: "Noch keine aktiven langfristigen Punkte." },
      todayGoals: {
        kicker: "KALENDER",
        title: "Tageskalender",
        desc: "Kalendertermine f\xFCr den ausgew\xE4hlten Tag.",
        previous: "Voriger Tag",
        next: "N\xE4chster Tag"
      },
      dayPlan: {
        schedule: "Termine",
        open: "Tag \xF6ffnen",
        close: "Tagesansicht schlie\xDFen",
        events: "{count} Termine",
        noEvents: "Keine einmaligen Termine an diesem Tag.",
        routinesHidden: "{count} Routinen ausgeblendet",
        routinesShown: "Routinen ausblenden",
        routine: "Routine",
        allDay: "Ganzt\xE4gig",
        preview: "Vorschau der verbundenen Kalenderansicht"
      },
      calendarSync: {
        kicker: "KALENDERVERBINDUNG",
        title: "Google Kalender",
        trigger: "Kalender verbinden",
        connectedTrigger: "Kalender verbunden",
        intro: "Nur Lesezugriff. Life Ledger speichert nur Titel und Zeit, die f\xFCr deine R\xFCckschau n\xF6tig sind.",
        connectTitle: "Bringe deinen echten Tagesplan in jeden Tag.",
        connectHelp: "W\xE4hle die Kalender, die du lesen m\xF6chtest. Life Ledger \xE4ndert oder l\xF6scht niemals Google-Kalendertermine.",
        connect: "Google Kalender verbinden",
        connecting: "Google wird ge\xF6ffnet\u2026",
        connected: "{count} Google-Konten verbunden",
        lastSync: "Zuletzt aktualisiert: {time}",
        neverSynced: "Noch keine Termine geladen",
        refresh: "Aktualisieren",
        refreshing: "Termine werden gelesen\u2026",
        choose: "Einbezogene Kalender",
        addAccount: "\uFF0B Weiteres Google-Konto hinzuf\xFCgen",
        accountCalendars: "Kalender dieses Kontos",
        accountLimit: "Du kannst bis zu zwei Google-Konten verbinden",
        disconnectAccount: "Dieses Konto trennen",
        accountNeedsReconnect: "Dieses Konto muss erneut verbunden werden",
        hideRecurring: "Wiederkehrende Routinen einklappen",
        hideRecurringHelp: "Routinen bleiben verf\xFCgbar, ohne den Tagesplan zu \xFCberladen.",
        save: "Auswahl speichern",
        saving: "Wird gespeichert\u2026",
        close: "Schlie\xDFen",
        disconnect: "Trennen",
        disconnectConfirm: "Beim Trennen werden zwischengespeicherte Kalenderdaten aus Life Ledger entfernt. Dein Google Kalender bleibt unver\xE4ndert.",
        saved: "Kalenderauswahl gespeichert",
        disconnected: "Google Kalender getrennt",
        stale: "Google ist nicht erreichbar; der zuletzt geladene Tagesplan wird angezeigt.",
        error: "Der Kalender konnte nicht gelesen werden. Bitte versuche es erneut.",
        authExpired: "Der Google-Zugriff ist abgelaufen. Bitte erneut verbinden.",
        noCalendars: "Keine lesbaren Kalender gefunden.",
        calendarEvents: "Kalendertermine"
      },
      journal: { kicker: "TAGEBUCH & EREIGNISSE", title: "Tagesreflexion", desc: "Halte fest, was geschah, was voranging und was wichtig bleibt.", placeholder: "Was ist heute passiert? Was ging voran? Was ist erinnernswert?", futureLocked: "Die Reflexion \xF6ffnet sich, sobald dieser Tag erreicht ist.", autosaved: "\u25CF automatisch gespeichert", tabReflection: "Reflexion", tabFocus: "Fokus", switchAria: "Zwischen Tagesreflexion und Fokus-Timer wechseln", showReflection: "Tagesreflexion anzeigen", showFocus: "Fokus-Timer anzeigen" },
      tomorrowGoals: {
        kicker: "PLAN F\xDCR MORGEN",
        title: "Ziele f\xFCr morgen",
        desc: "Gib dem morgigen Tag einen klaren und ruhigen Anfang.",
        placeholder: "Ein Ziel f\xFCr morgen hinzuf\xFCgen\u2026",
        addLabel: "Ziel f\xFCr morgen hinzuf\xFCgen",
        empty: "F\xFCr morgen ist noch nichts geplant.<br />Setze einen sinnvollen Anfangspunkt.",
        added: "Zu den Zielen f\xFCr morgen hinzugef\xFCgt"
      },
      reminder: {
        kicker: "TAGESRHYTHMUS",
        title: "T\xE4gliche Reflexionserinnerung",
        enable: "Jeden Tag erinnern",
        enableHelp: "Ein ruhiger Hinweis, um den Tag bewusst abzuschlie\xDFen.",
        time: "Uhrzeit",
        off: "Mitteilungen sind nicht aktiviert",
        offHelp: "Die Berechtigung wird erst beim Speichern angefragt.",
        ready: "Erinnerung ist aktiviert",
        readyHelp: "Solange die App ge\xF6ffnet ist, pr\xFCft sie die Erinnerung um {time}.",
        denied: "Mitteilungen sind blockiert",
        deniedHelp: "Erlaube Life Ledger Mitteilungen in den Browser- oder Systemeinstellungen.",
        unsupported: "Mitteilungen werden nicht unterst\xFCtzt",
        unsupportedHelp: "Reflexionen funktionieren weiterhin, aber dieser Browser kann keine Systemmitteilungen senden.",
        caveat: "Die lokale Vorschau erinnert nur bei ge\xF6ffneter App. Zuverl\xE4ssige Erinnerungen nach dem Schlie\xDFen ben\xF6tigen die installierte PWA und einen Cloud-Push-Dienst.",
        test: "Test senden",
        cancel: "Abbrechen",
        save: "Erinnerung speichern",
        saved: "Erinnerung gespeichert",
        body: "Nimm dir ein paar Minuten f\xFCr Gewohnheiten, Stimmung und Tagesreflexion.",
        testBody: "Mitteilungen funktionieren. Kehre heute Abend zur\xFCck und betrachte deinen Weg.",
        close: "Einstellungen f\xFCr t\xE4gliche Erinnerung schlie\xDFen",
        short: "Erinnerung",
        cardOn: "Aktiv \xB7 {time}",
        cardOff: "Nicht aktiviert"
      },
      focus: {
        kicker: "FOKUS",
        overviewTitle: "Fokuszeit",
        overviewHint: "W\xE4hle eine Sache und schenke ihr deine volle Aufmerksamkeit.",
        open: "Fokus starten",
        openActive: "Timer \xF6ffnen",
        settings: "Einstellungen",
        presetSummary: "{focus} Min. Fokus \xB7 {break} Min. Pause",
        readyShort: "Bereit",
        todayMinutes: "Min. heute",
        sessions: "Einheiten",
        weekMinutes: "Min. diese Woche",
        weekChart: "Fokuszeit dieser Woche",
        dialogKicker: "FOKUS-TIMER",
        dialogTitle: "Nutze diese Zeit f\xFCr das Wesentliche.",
        phaseFocus: "Fokus",
        phaseBreak: "Pause",
        ready: "Bereit, wenn du es bist",
        chooseGoal: "Tagesziel w\xE4hlen",
        goalLabel: "Fokus auf",
        customLabel: "Standard-Fokusthema",
        customPlaceholder: "z. B. Datenanalyse, Schreiben\u2026",
        custom: "Eigene",
        focusMinutes: "Fokusminuten",
        breakMinutes: "Pausenminuten",
        sound: "Ton",
        notify: "Mitteilung",
        wakeLock: "Bildschirm aktiv halten",
        start: "Fokus starten",
        pause: "Pause",
        resume: "Fortsetzen",
        startBreak: "Pause starten",
        finish: "Jetzt abschlie\xDFen",
        interrupt: "Einheit beenden",
        skipBreak: "Pause \xFCberspringen",
        close: "Fokus-Timer schlie\xDFen",
        caveat: "Der Timer bleibt im Hintergrund zeitgenau. Fokusminuten flie\xDFen in deine R\xFCckschau ein.",
        goalAction: "Dieses Ziel fokussieren",
        untitled: "Freier Fokus",
        completed: "Fokus abgeschlossen",
        interrupted: "Fokuszeit gespeichert",
        breakReady: "Fokus abgeschlossen. Zeit f\xFCr eine ruhige Pause.",
        breakDone: "Pause beendet. Du kannst neu starten.",
        notificationBody: "{label} \xB7 {minutes} Fokusminuten",
        confirmEnd: "Diesen Fokus jetzt beenden? Die investierte Zeit wird trotzdem gespeichert.",
        todaySummary: "Heute {minutes} Fokusminuten",
        reviewKicker: "FOKUS-R\xDCCKBLICK",
        reviewTitle: "Fokuszeit",
        reviewScope: "Zeitraum f\xFCr Fokusr\xFCckblick w\xE4hlen",
        scopeWeek: "Woche",
        scopeMonth: "Monat",
        reviewWeek: "Woche w\xE4hlen",
        reviewMonth: "Monat w\xE4hlen",
        reviewUnit: "Min.",
        reviewChart: "Fokusminuten pro Tag",
        noFocus: "F\xFCr diesen Zeitraum gibt es noch keine Fokuszeit.",
        moreThanPrevious: "{minutes} Min. mehr als in der Vorwoche",
        lessThanPrevious: "{minutes} Min. weniger als in der Vorwoche",
        sameAsPrevious: "Wie in der Vorwoche",
        moreThanPreviousMonth: "{minutes} Min. mehr als im Vormonat",
        lessThanPreviousMonth: "{minutes} Min. weniger als im Vormonat",
        sameAsPreviousMonth: "Wie im Vormonat",
        monthTotal: "{month} \xB7 insgesamt {minutes} Min.",
        monthActivity: "{days} Fokustage \xB7 \xD8 {average} Min. pro Tag"
      },
      foundations: { kicker: "BASIS", title: "T\xE4gliche Basisziele", selectedTitle: "Basisziele dieses Tages", adjust: "Ziele anpassen", periodNote: "Periodenziel \xB7 nicht im Tagesscore", carousel: "Heutige Gewohnheitsgruppen", previousPage: "Vorige Gewohnheitsgruppe", nextPage: "N\xE4chste Gewohnheitsgruppe", page: "Gruppe {page} von {total}", habitSpendReview: "Ausgaben-Zusammenh\xE4nge im R\xFCckblick \u2192" },
      calendar: {
        kicker: "MONATSANSICHT",
        title: "{monthName} {year}",
        desc: "\xD6ffne einen Tag, um Gewohnheiten abzuhaken oder eine kurze Notiz zu erg\xE4nzen.",
        prev: "Voriger Monat",
        next: "N\xE4chster Monat",
        weekdays: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
        monthCompletion: "Monatsfortschritt",
        viewMode: "Kalenderdarstellung",
        viewMood: "Stimmung",
        viewHeatmap: "Heatmap",
        moodLow: "Schwer",
        moodCalm: "Ruhig",
        moodGood: "Gut",
        heatNone: "Nichts",
        heatLow: "Wenig",
        heatMedium: "Mehr als die H\xE4lfte",
        heatHigh: "Fast vollst\xE4ndig",
        complete: "Alles erledigt",
        partial: "Teilweise",
        empty: "Kein Eintrag",
        dayTitle: "{day}. {monthName}",
        dayPercent: "{day}.{month}. \xB7 {percent}%",
        "monthInView": "Monats\xFCbersicht",
        "nextMonth": "N\xE4chster Monat",
        "prevMonth": "Vorheriger Monat",
        "todayButton": "Heute"
      },
      week: {
        kicker: "DIESE WOCHE",
        title: "Wochenplan",
        source: "Johann Wolfgang von Goethe, Wilhelm Meisters Wanderjahre",
        previous: "Vorige Woche",
        next: "N\xE4chste Woche",
        currentTitle: "Diese Woche bearbeiten",
        returnCurrent: "Zur aktuellen Woche",
        relativeCurrent: "Diese Woche",
        relativeNext: "N\xE4chste Woche",
        relativePrevious: "Letzte Woche",
        relativeFuture: "In {n} Wochen",
        relativePast: "Vor {n} Wochen",
        range: "{range}",
        rangeDate: "{d1}. {month1} \u2014 {d2}. {month2} {year}",
        checklist: "CHECKLISTE",
        goalsTitle: "Wochenziele",
        goalPlaceholder: "Wichtiges Ziel f\xFCr diesen Zeitraum hinzuf\xFCgen\u2026",
        emptyGoals: "F\xFCr diese Woche gibt es noch keine Pflichtziele.<br />Lege eine wirklich wichtige Sache hinein.",
        imageCaption: "DIE DISZIPLIN EINER WOCHE",
        outputKicker: "WOCHENOUTPUT",
        outputTitle: "Wochenoutput & Gedanken",
        outputQuote: "Verweile nicht in der Vergangenheit, tr\xE4ume nicht von der Zukunft.",
        autosave: "\u25CF automatisch gespeichert",
        weekNumber: "{range}",
        outputPlaceholder: "Was habe ich diese Woche hervorgebracht?\n\nEin fertiges Werk, ein vorangebrachtes Projekt, ein wichtiges Gespr\xE4ch oder ein Gedanke, der endlich klar wurde\u2026",
        outputEmpty: "Noch nicht begonnen",
        outputStatus: "{count} Zeichen \xB7 in Bearbeitung",
        savedToWeek: "Text wird in der ausgew\xE4hlten Woche gespeichert",
        added: "Zum Wochenplan hinzugef\xFCgt",
        "openDay": "Heute \xF6ffnen",
        "agendaLabel": "Wochenagenda",
        "noEntry": "Kein Eintrag",
        "focusTime": "Fokuszeit",
        "streak": "Aktive Serie",
        "bestDay": "Bester Tag",
        "completionRate": "Abschlussrate",
        "spending": "Ausgaben diese Woche",
        "openMoney": "Finanzen f\xFCr den Monat dieser Woche \xF6ffnen",
        "spendingSamePeriod": "Wie in der Vorwoche (gleicher Zeitraum)",
        "spendingMorePeriod": "+{pct} % gg. Vorwoche (gleicher Zeitraum)",
        "spendingMorePeriodAmount": "+{amount} gg. Vorwoche (gleicher Zeitraum)",
        "spendingLessPeriod": "\u2212{pct} % gg. Vorwoche (gleicher Zeitraum)",
        "spendingNewPeriod": "Neue Ausgaben gg. Vorwoche (gleicher Zeitraum)",
        "journalDaysOne": "1 Tag mit Tagebuch oder Ereignissen",
        "journalDaysMany": "{n} Tage mit Tagebuch oder Ereignissen",
        "journalSamePeriod": "Wie Vorwoche (gleicher Zeitraum)",
        "journalMorePeriod": "+{n} Tage gg. Vorwoche (gleicher Zeitraum)",
        "journalLessPeriod": "\u2212{n} Tage gg. Vorwoche (gleicher Zeitraum)",
        "completionSamePeriod": "Wie Vorwoche (gleicher Zeitraum)",
        "completionMorePeriod": "+{n} Pp. gg. Vorwoche (gleicher Zeitraum)",
        "completionLessPeriod": "\u2212{n} Pp. gg. Vorwoche (gleicher Zeitraum)",
        "habitsProgress": "{done}/{total} Gewohnheiten",
        "goalsTitleProgress": "Wochenziele \xB7 {done} von {total}"
      },
      longTerm: {
        tabWeek: "Diese Woche",
        tabLong: "Langfristig",
        kicker: "HORIZONT",
        title: "Langfristige Ziele",
        description: "Die Richtung bleibt sichtbar, ohne sie in diese Woche zu zwingen.",
        activeCount: "{count} aktiv",
        empty: "Noch keine langfristigen Ziele.<br />Lege eine Richtung fest, die du weiterverfolgen m\xF6chtest.",
        add: "Langfristiges Ziel hinzuf\xFCgen",
        dialogKicker: "LANGFRISTIGES ZIEL",
        addTitle: "Richtung hinzuf\xFCgen",
        editTitle: "Langfristiges Ziel bearbeiten",
        name: "Ziel",
        next: "N\xE4chster Schritt",
        review: "R\xFCckblick am",
        status: "Status",
        active: "Aktiv",
        paused: "Pausiert",
        completed: "Abgeschlossen",
        noNext: "Noch kein n\xE4chster Schritt",
        noReview: "Kein R\xFCckblickdatum",
        reviewOn: "R\xFCckblick am {date}",
        delete: "L\xF6schen",
        cancel: "Abbrechen",
        save: "Speichern",
        added: "Langfristiges Ziel hinzugef\xFCgt",
        updated: "Langfristiges Ziel aktualisiert",
        removed: "Langfristiges Ziel gel\xF6scht"
      },
      review: {
        kicker: "MONATSR\xDCCKBLICK",
        title: "{monthName} {year}",
        quote: "Wer sichere Schritte tun will, muss sie langsam tun.",
        source: "Johann Wolfgang von Goethe, Maximen und Reflexionen",
        generate: "Gef\xFChrten R\xFCckblick starten",
        rhythm: "T\xE4glicher Rhythmus",
        byDate: "nach Datum",
        periodTargets: "Periodenziele",
        byPeriod: "w\xF6chentlich / monatlich",
        reflection: "Allgemeine Reflexion",
        placeholder: "Was hat sich diesen Monat ver\xE4ndert? Was soll bleiben, und was soll sich n\xE4chsten Monat \xE4ndern?",
        archive: "Wochen dieses Monats",
        selectWeek: "R\xFCckblickswoche ausw\xE4hlen",
        tasks: "Zielstatus",
        output: "Wochenoutput",
        weekLabel: "Woche {week}",
        noWeekGoals: "F\xFCr diese Woche wurden keine Ziele gesetzt.",
        noWeekOutput: "F\xFCr diese Woche wurde noch kein Output notiert.",
        noPeriodic: "Noch keine Wochen- oder Monatsziele.",
        totalDays: "{days} Tage in diesem Monat",
        times: "Mal",
        monthlyRow: "{monthName}",
        generated: "Leitfaden erstellt",
        weeksTitle: "Wochennotizen",
        goalsTitle: "Wochenziele",
        notesTitle: "Output & Reflexion",
        targetLabel: "Ziel",
        countView: "Anzahl",
        rateView: "Quote",
        addTarget: "\uFF0B Ziel hinzuf\xFCgen",
        totalChecks: "Diesen Monat",
        periodsMet: "Perioden erreicht",
        bestPeriod: "Beste Periode",
        noPeriodicHelp: "F\xFCge ein Wochen- oder Monatsziel hinzu, um hier den Verlauf zu sehen.",
        chartCount: "Erledigungen",
        chartRate: "Zielerreichung",
        chartMetric: "Diagrammkennzahl",
        analyticsTitle: "Gewohnheiten vergleichen",
        analyticsKicker: "METRIK-TRENDS",
        selectMetrics: "Bis zu 2 ausw\xE4hlen",
        lineView: "Linie",
        barView: "Balken",
        addMetric: "\uFF0B Metrik hinzuf\xFCgen",
        monthlyAverage: "Monatsdurchschnitt",
        totalCheckins: "Eintr\xE4ge",
        weeklyAdherence: "W\xF6chentliche Erf\xFCllung",
        chartType: "Diagrammtyp",
        weekSelectLabel: "Woche ausw\xE4hlen",
        periodSummary: "{met}/{periods} Perioden erreicht",
        noDataYet: "F\xFCr diesen Monat gibt es noch keine vergleichbaren Daten.",
        draft: {
          title: "# R\xFCckblick {monthName} {year}",
          foundations: "## Basisziele",
          line: "- {habit}: {count} Mal erf\xFCllt, Monatsabdeckung {rate}%.",
          status: "## Zustand & Ereignisse",
          mood: "Die h\xE4ufigste notierte Stimmung war \u201E{mood}\u201C ({days} Tage). Du hast {notes} Tagebuch-/Ereignisnotizen hinterlassen.",
          noNotes: "- In diesem Monat gibt es noch keine Textnotizen.",
          understanding: "## Meine Einordnung\nWas sollte bleiben? Welche Ziele d\xFCrfen wachsen?",
          next: "## Eine zentrale Ver\xE4nderung f\xFCr den n\xE4chsten Monat"
        },
        "focusByTopic": "Fokus nach Thema",
        "trendTitle": "T\xE4gliche Erledigung",
        "trendEmpty": "Noch keine Trenddaten",
        "focusMonth": "{minutes} Fokusmin. diesen Monat",
        "habitColRate": "Quote",
        "autosaved": "Automatisch gespeichert",
        "narrativeTitle": "Monatsreflexion",
        "systemLanguage": "Systemstandard",
        "datePopoverToday": "Heute",
        "datePopoverLabel": "Datum w\xE4hlen",
        "trendSummary": "{start} bis {end}, {completed}/{eligible} erledigt.",
        "insufficient": "In diesem Zeitraum gibt es noch keine anrechenbaren Erledigungen.",
        "focusWindow": "{minutes} Fokusminuten in diesem Zeitraum",
        "valuesSummary": "Werte",
        "heatmapTitle": "Regelm\xE4\xDFigkeit",
        "habitCompare": "Nach Gewohnheit",
        "weekdayTitle": "Wochentage",
        "bestStreakLabel": "L\xE4ngste Serie",
        "streakLabel": "Aktuelle Serie",
        "samePrevious": "Wie im vorherigen Zeitraum",
        "vsPreviousDown": "{delta} zum vorherigen Zeitraum",
        "vsPreviousUp": "+{delta} zum vorherigen Zeitraum",
        "viewTable": "Tabelle",
        "viewHabits": "Gewohnheiten",
        "viewCalendar": "Kalender",
        "viewTrend": "Verlauf",
        "perDay": "{count} pro Tag",
        "forPeriod": "In diesem Zeitraum",
        "rangeTo": "bis",
        "rateLabel": "Erledigung",
        "windowAria": "Statistikzeitraum",
        "window90": "90 Tage",
        "window30": "30 Tage",
        "window7": "7 Tage",
        "timePlural": "Mal",
        "timeSingular": "Mal",
        "insightDeltaDown": "{delta} Pkt.",
        "insightDeltaUp": "+{delta} Pkt.",
        "insightDelta": "{delta} vs. Vormonat",
        "insightFocus": "Fokuszeit",
        "insightBest": "beste Gewohnheit",
        "insightAvg": "durchschnittliche Erledigung",
        "insightsEmpty": "Noch nicht genug Daten f\xFCr eine Zusammenfassung.",
        "detailedSummary": "Detaillierte Kennzahlen",
        "spendingSameMonth": "Ungef\xE4hr wie im Vormonat (gleicher Zeitraum)",
        "spendingMoreMonth": "+{pct} % gg. Vormonat (gleicher Zeitraum)",
        "spendingMoreMonthAmount": "+{amount} gg. Vormonat (gleicher Zeitraum)",
        "spendingLessMonth": "\u2212{pct} % gg. Vormonat (gleicher Zeitraum)",
        "spendingNewMonth": "Neue Ausgaben gg. Vormonat (gleicher Zeitraum)"
      },
      habits: {
        kicker: "GEWOHNHEITSSYSTEM",
        title: "Es ist nicht genug zu wollen, man muss auch tun.",
        source: "Johann Wolfgang von Goethe",
        desc: "Eine Ziel\xE4nderung erstellt ab dem Startdatum eine neue Version; alte Eintr\xE4ge behalten ihren damaligen Standard.",
        add: "\uFF0B Gewohnheit hinzuf\xFCgen",
        summary: "{count} aktive Gewohnheiten",
        versions: "{count} Versionen",
        currentStandard: "aktueller Standard",
        inDaily: "im Tagesscore",
        periodOnly: "nur Periode",
        active: "Aktiv",
        inactive: "Inaktiv",
        editLabel: "{habit} bearbeiten",
        reorder: "{habit} ziehen und neu anordnen",
        moveUp: "{habit} nach oben verschieben",
        moveDown: "{habit} nach unten verschieben",
        moved: "Reihenfolge gespeichert",
        daily: "T\xE4glich",
        weekly: "{target}\xD7 / Woche",
        monthly: "{target}\xD7 / Monat",
        deleteConfirm: "\u201E{habit}\u201C l\xF6schen? Zugeh\xF6rige historische Check-ins werden ebenfalls entfernt.",
        updated: "Zielversion aktualisiert",
        added: "Neue Gewohnheit hinzugef\xFCgt",
        deleted: "\u201E{habit}\u201C gel\xF6scht",
        "colActive": "Aktiv",
        "colTarget": "Ziel",
        "colSchedule": "Rhythmus",
        "colName": "Name",
        "weeklyHint": "w\xF6chentlich",
        "resumed": "{habit} aktiv",
        "paused": "{habit} pausiert",
        "emptyHelp": "Beginne mit einer kleinen, stabilen Gewohnheit.",
        "emptyTitle": "Noch keine Gewohnheiten",
        "summaryAll": "{count} Gewohnheiten \xB7 {active} aktiv"
      },
      drawer: {
        close: "Schlie\xDFen",
        goalTitle: "Gewohnheiten",
        moodTitle: "Stimmung",
        noteTitle: "Tagebuch & Ereignisse",
        markdown: "Markdown",
        notePlaceholder: "Was ist heute passiert? Was ging voran? Was ist erinnernswert?",
        saveIdle: "\xC4nderungen speichern automatisch",
        saved: "Automatisch gespeichert",
        complete: "Fertig",
        completeToast: "Tagesnotiz gespeichert",
        periodWeekly: "Z\xE4hlt nur f\xFCr das Wochenziel",
        periodMonthly: "Z\xE4hlt nur f\xFCr das Monatsziel",
        markComplete: "Als erledigt markieren",
        undoComplete: "Erledigung zur\xFCcknehmen",
        futureLocked: "Zuk\xFCnftige Tage dienen nur der Planung. Gewohnheiten, Stimmung und Reflexion \xF6ffnen am jeweiligen Tag.",
        memoryEdit: "Fotos & Grund",
        photoCount: "{count} Fotos",
        "photos": "Fotoerinnerungen"
      },
      dialog: {
        kicker: "GEWOHNHEIT",
        addTitle: "Gewohnheit hinzuf\xFCgen",
        editTitle: "Anpassen \xB7 {habit}",
        close: "Abbrechen und schlie\xDFen",
        name: "Name der Gewohnheit",
        namePlaceholder: "z. B. Lesen",
        note: "Notiz (optional)",
        notePlaceholder: "Was bedeutet diese Gewohnheit konkret?",
        trackingMode: "Art der Erfassung",
        trackingCheck: "Einfach abhaken",
        trackingCheckHelp: "Erledigt oder nicht erledigt, ohne Zahlenwert.",
        trackingMeasured: "Messbares Ziel",
        trackingMeasuredHelp: "Zielwert und Einheit anzeigen.",
        icon: "Icon",
        color: "Akzentfarbe",
        colors: { sage: "Salbeigr\xFCn", amber: "Bernstein", coral: "Koralle", blue: "Blaugrau", violet: "Violett", cyan: "Himmelblau" },
        target: "Zielwert",
        unit: "Einheit",
        frequency: "Rhythmus",
        schedule: "Uhrzeit (optional)",
        periodTarget: "Zielanzahl je Periode",
        dailyScore: "In Tagesscore z\xE4hlen",
        dailyScoreHelp: "Ausgeschaltet kann es t\xE4glich abgehakt werden, z\xE4hlt aber nur f\xFCr Wochen- oder Monatsziele.",
        effectiveDate: "Startdatum",
        hint: "\xC4nderungen gelten ab dem gew\xE4hlten Datum.",
        preview: "Live-Vorschau",
        previewName: "Neue Gewohnheit",
        delete: "Gewohnheit l\xF6schen",
        cancel: "Abbrechen",
        save: "Speichern"
      },
      toast: {
        saved: "Gespeichert",
        habitOn: "Ein Versprechen gehalten",
        habitOff: "Check-in entfernt",
        mood: "Stimmung gespeichert",
        moodReason: "Stimmungsgrund gespeichert",
        exported: "Sicherung exportiert",
        restored: "Sicherung wiederhergestellt",
        restoreUndone: "Letzte Wiederherstellung r\xFCckg\xE4ngig gemacht"
      },
      celebration: "Alle Ziele, die heute z\xE4hlen, sind erledigt.",
      export: { title: "Import & Export", all: "Gesamter Verlauf", allHelp: "Alle Gewohnheiten, Stimmungen, Notizen, Ziele und R\xFCckblicke", month: "Ein Monat", monthHelp: "Einen Kalendermonat exportieren", week: "Eine Woche", weekHelp: "Ein beliebiges Datum dieser Woche w\xE4hlen", day: "Ein Tag", dayHelp: "Nur diesen Tag exportieren", cancel: "Fertig", confirm: "Sicherung exportieren" },
      backup: {
        kicker: "DEINE DATEN",
        short: "Daten",
        tabsAria: "Import oder Export w\xE4hlen",
        tabExport: "Export",
        tabImport: "Import",
        introTitle: "Deine Eintr\xE4ge bleiben auf diesem Ger\xE4t",
        introHelp: "Exportiere gelegentlich eine vollst\xE4ndige Sicherung und stelle sie nach einem Ger\xE4te- oder Browserwechsel wieder her.",
        exportTitle: "Sicherung exportieren",
        exportHelp: "Die JSON-Datei wird nur am gew\xE4hlten Ort gespeichert.",
        restoreTitle: "Aus Sicherung wiederherstellen",
        restoreHelp: "Unterst\xFCtzt aktuelle Sicherungen und fr\xFChere Life-Ledger-JSON-Exporte.",
        chooseTitle: "Sicherungsdatei w\xE4hlen",
        chooseHelp: "Sie wird nur auf diesem Ger\xE4t gepr\xFCft und nicht hochgeladen.",
        reselect: "Andere w\xE4hlen",
        restore: "Diese Sicherung wiederherstellen",
        undo: "Letzte Wiederherstellung r\xFCckg\xE4ngig",
        safety: "Vorher bleibt eine Sicherheitskopie auf diesem Ger\xE4t. Vollst\xE4ndige Sicherungen ersetzen bestehende Eintr\xE4ge; Teilsicherungen werden zusammengef\xFChrt.",
        invalid: "Diese Sicherung konnte nicht gelesen werden. W\xE4hle eine von Life Ledger exportierte JSON-Datei.",
        tooLarge: "Diese Sicherung ist zu gro\xDF f\xFCr einen sicheren Import.",
        confirmFull: "Die aktuellen Eintr\xE4ge auf diesem Ger\xE4t werden ersetzt. Fortfahren?",
        confirmPartial: "Die Sicherung wird mit den Eintr\xE4gen auf diesem Ger\xE4t zusammengef\xFChrt. Fortfahren?",
        cloudWarning: "Die wiederhergestellten Eintr\xE4ge werden auch mit deinem Cloud-Speicher synchronisiert.",
        mediaTitle: "Fotos einschlie\xDFen",
        mediaHelp: "Erstellt eine \xFCbertragbare Fotosicherung f\xFCr den gew\xE4hlten Monat.",
        mediaOnlyMonth: "Fotosicherungen sind jeweils f\xFCr einen ausgew\xE4hlten Monat verf\xFCgbar.",
        mediaExporting: "Fotosicherung wird vorbereitet \u2026",
        mediaRestoring: "Fotos werden wiederhergestellt \u2026",
        mediaInvalid: "Diese Fotosicherung konnte nicht gelesen werden. W\xE4hle eine von Life Ledger exportierte .llmedia-Datei.",
        summary: "{scope} \xB7 {habits} Gewohnheiten \xB7 {days} Tage mit Eintr\xE4gen \xB7 exportiert {date}",
        scopeAll: "Vollst\xE4ndige Sicherung",
        scopePartial: "Teilsicherung",
        legacy: "Fr\xFCheres Sicherungsformat",
        conflictTitle: "Ger\xE4tekopie nach Sync-Konflikt aufbewahrt",
        conflictHelp: "Nach einem Sync-Konflikt wurde eine Kopie von diesem Ger\xE4t aufbewahrt. Lade sie herunter, bevor du entscheidest, ob du sie wiederherstellen willst.",
        conflictDownload: "Aufbewahrte Kopie herunterladen",
        conflictDismiss: "Aufbewahrte Kopie entfernen",
        conflictDismissConfirm: "Danach kannst du diese Kopie hier nicht mehr herunterladen. Deine aktuellen Eintr\xE4ge bleiben unver\xE4ndert. Fortfahren?",
        conflictDownloaded: "Konfliktkopie heruntergeladen. Sie bleibt unter Import & Export, bis du sie entfernst."
      },
      defaultHabits: {
        wake: "Fr\xFCh aufstehen",
        move: "T\xE4gliche Grundbewegung",
        protein: "Proteinzufuhr",
        strength: "Krafttraining",
        exercise: "Bewegung",
        reading: "Lesen",
        sleep2330: "Vor 23:30 Uhr schlafen",
        hydration: "Genug Wasser trinken",
        meditation: "Meditation",
        deepwork: "Deep Work",
        language: "Sprachen lernen"
      },
      units: { "\u5206\u949F": "Min.", "\u514B": "g", min: " Min.", L: " L", "05:00\u201306:00": "05:00\u201306:00" },
      weekdayNames: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"],
      dateChip: "{day}. {monthName} {year} \xB7 {weekday}",
      "modules": {
        editLayout: "Karten bearbeiten",
        doneEditing: "Fertig",
        resetLayout: "Layout zur\xFCcksetzen",
        resetConfirm: "Modullayout f\xFCr diese Ansicht zur\xFCcksetzen?",
        summary: "Tages\xFCbersicht",
        habits: "Gewohnheiten",
        calendar: "Monats\xFCbersicht",
        focus: "Fokuszeit",
        photos: "Fotoerinnerungen",
        reflection: "Tagesreflexion",
        context: "7-Tage-Rhythmus",
        completed: "Erledigte Tage",
        insights: "Wochen-Einblicke",
        goals: "Wochenziele",
        review: "Wochenr\xFCckblick",
        names: {
          summary: "Tages\xFCbersicht",
          mood: "Stimmung",
          heatmap: "Gewohnheitsrhythmus",
          wall: "Fotowand",
          weather: "Wetter",
          habits: "Gewohnheiten",
          calendar: "Monats\xFCbersicht",
          focus: "Fokuszeit",
          photos: "Fotoerinnerungen",
          reflection: "Tagesreflexion",
          context: "7-Tage-Rhythmus",
          dayplan: "Tagesplan",
          completed: "Erledigte Tage",
          insights: "Wochen-Einblicke",
          goals: "Wochenziele",
          review: "Wochenr\xFCckblick"
        },
        startFocus: "Fokus starten",
        startFocusShort: "Start",
        undo: "R\xFCckg\xE4ngig",
        undoAria: "Layout\xE4nderung r\xFCckg\xE4ngig machen",
        undoTitle: "Layout r\xFCckg\xE4ngig (\u2318Z)",
        sizeSmall: "Klein",
        sizeMedium: "Mittel",
        sizeLarge: "Gro\xDF \xB7 breit",
        sizeSquare: "Gro\xDF \xB7 quadratisch",
        sizeSelector: "Modulgr\xF6\xDFe",
        sizeAria: "Gr\xF6\xDFe auf {size} festlegen",
        dragAria: "{name} durch Ziehen verschieben",
        dragHint: "Ziehen oder Pfeiltasten zum Verschieben",
        cancel: "Abbrechen",
        actionShow: "Einblenden",
        actionHide: "Ausblenden",
        show: "{name} einblenden",
        hide: "{name} ausblenden",
        timerSettings: "Timer-Einstellungen",
        timerShort: "Timer",
        writeReview: "R\xFCckblick schreiben",
        collapse: "Modul einklappen",
        expand: "Modul ausklappen",
        editHint: "Ziehgriffe ziehen oder Alt+Auf/Ab dr\xFCcken",
        up: "oben",
        down: "unten",
        movedDelta: "Um {step} nach {direction} verschoben, jetzt Position {pos} von {total}",
        moved: "An Position {pos} von {total} verschoben",
        dragHandle: "Ziehgriff f\xFCr {name}",
        dragHint: "Mit Alt+Auf/Ab oder Ziehen neu anordnen",
        moveUp: "Modul nach oben verschieben",
        moveDown: "Modul nach unten verschieben",
        show: "Modul einblenden",
        hide: "Modul ausblenden",
        actionShow: "Einblenden",
        actionHide: "Ausblenden",
        hidden: "{name} ausgeblendet",
        visible: "{name} eingeblendet",
        hintTitle: "Board anpassen",
        hintDesc: "Ziehgriffe ziehen oder Alt+Auf/Ab nutzen, um Karten neu anzuordnen. Fertig zum Speichern anklicken.",
        dismissHint: "Verstanden",
        editEnabled: "Layout-Bearbeitungsmodus aktiviert",
        editDisabled: "Layout-Bearbeitungsmodus beendet"
      },
      "submit": {
        saved: "Gespeichert",
        exported: "Exportiert",
        saving: "Speichert",
        exporting: "Exportiert",
        error: "Konnte nicht abgeschlossen werden."
      },
      "create": {
        label: "Neu",
        habit: "Neue Gewohnheit",
        journal: "Journal-Eintrag",
        weeklyGoal: "Wochenziel hinzuf\xFCgen",
        focus: "Fokus starten"
      },
      "settings": {
        title: "Einstellungen",
        general: "Allgemein",
        data: "Daten",
        cloud: "Cloud & Sync",
        calendar: "Kalender",
        habits: "Gewohnheiten",
        workspaceSwitch: "Arbeitsbereich wechseln",
        inspector: "Inspektor",
        motion: "Bewegung",
        motionFull: "Voll",
        motionReduced: "Reduziert",
        motionOff: "Aus",
        saved: "Gespeichert"
      },
      "today": {
        summary: "{done} von {total} erledigt",
        completed: "Erledigt ({count})",
        streak: "{count} Tage in Folge",
        notScheduled: "Nicht geplant",
        notToday: "Nicht im Tagesscore",
        noHabits: "Heute keine Gewohnheiten",
        noSearch: "Keine passende Gewohnheit",
        noSearchHelp: "Anderes Wort versuchen oder die Suche leeren.",
        futureLocked: "K\xFCnftige Tage lassen sich noch nicht abhaken",
        morning: "Guten Morgen",
        evening: "Guten Abend",
        doneKicker: "Heute ist erledigt",
        allDone: "Alle Gewohnheiten f\xFCr heute erledigt",
        allDoneHelp: "Reflektiere den Tag oder lass etwas Raum.",
        last7: "Letzte 7 Tage",
        open: "Offen",
        scheduled: "Geplant",
        reflect: "Heute reflektieren",
        tomorrow: "Morgen",
        tomorrowCount: "{count} Gewohnheiten morgen",
        reflectionLabel: "Reflexion",
        habits: "Gewohnheiten",
        reflection: "Reflexion",
        noReflection: "Noch keine Reflexion",
        showAllHabits: "Alle {count} anzeigen",
        contextConsistency: "7-Tage-Erf\xFCllung",
        eventsCount: "{count} Termine",
        sidebarMore: "+{count} weitere"
      },
      "widgets": {
        a11y: {
          summary: "{date}: {done} von {total}",
          habits: "{completed} erledigt, {open} offen"
        }
      },
      "widget": {
        title: "Desktop-Widget",
        desc: "Zeigt die heutigen Gewohnheiten und den Fortschritt auf dem Mac-Schreibtisch und l\xE4sst dich eine direkt abhaken \u2013 ganz ohne die App zu \xF6ffnen. Das Widget zeigt niemals Tagebuchnotizen oder Stimmungsgr\xFCnde. Hinzuf\xFCgen: Rechtsklick auf den Schreibtisch, \u201EWidgets bearbeiten\u201C w\xE4hlen und nach \u201ELife Ledger\u201C suchen.",
        connected: "Verbunden \xB7 zuletzt synchronisiert {time}",
        idle: "Noch nicht synchronisiert",
        error: "Synchronisierung fehlgeschlagen, wird automatisch wiederholt",
        justNow: "gerade eben",
        minutesAgo: "vor {minutes} Min."
      },
      "desktop": { statusLocal: "Lokaler Mac", statusCloud: "Verbundene Cloud" }
    }
  };
  var dailyQuoteLibrary = {
    zh: [
      { text: "\u4E0D\u79EF\u8DEC\u6B65\uFF0C\u65E0\u4EE5\u81F3\u5343\u91CC\u3002", source: "\u300A\u8340\u5B50\xB7\u529D\u5B66\u300B" },
      { text: "\u5343\u91CC\u4E4B\u884C\uFF0C\u59CB\u4E8E\u8DB3\u4E0B\u3002", source: "\u300A\u9053\u5FB7\u7ECF\u300B\u7B2C\u516D\u5341\u56DB\u7AE0" },
      { text: "\u543E\u65E5\u4E09\u7701\u543E\u8EAB\u3002", source: "\u300A\u8BBA\u8BED\xB7\u5B66\u800C\u300B" },
      { text: "\u884C\u8FDC\u81EA\u8FE9\uFF0C\u767B\u9AD8\u81EA\u5351\u3002", source: "\u300A\u793C\u8BB0\xB7\u4E2D\u5EB8\u300B" },
      { text: "\u614E\u7EC8\u5982\u59CB\uFF0C\u5219\u65E0\u8D25\u4E8B\u3002", source: "\u300A\u9053\u5FB7\u7ECF\u300B\u7B2C\u516D\u5341\u56DB\u7AE0" },
      { text: "\u53CA\u65F6\u5F53\u52C9\u52B1\uFF0C\u5C81\u6708\u4E0D\u5F85\u4EBA\u3002", source: "\u9676\u6E0A\u660E\u300A\u6742\u8BD7\u300B" },
      { text: "\u609F\u5DF2\u5F80\u4E4B\u4E0D\u8C0F\uFF0C\u77E5\u6765\u8005\u4E4B\u53EF\u8FFD\u3002", source: "\u9676\u6E0A\u660E\u300A\u5F52\u53BB\u6765\u516E\u8F9E\u300B" }
    ],
    en: [
      { text: "Well done is better than well said.", source: "Benjamin Franklin, Poor Richard's Almanack" },
      { text: "Lost time is never found again.", source: "Benjamin Franklin, Poor Richard's Almanack" },
      { text: "No man is free who is not master of himself.", source: "Epictetus, Discourses" },
      { text: "Begin at once to live, and count each separate day as a separate life.", source: "Seneca, Letters to Lucilius" },
      { text: "The impediment to action advances action. What stands in the way becomes the way.", source: "Marcus Aurelius, Meditations 5.20" },
      { text: "Great things are done by a series of small things brought together.", source: "Vincent van Gogh, letter to Theo van Gogh" },
      { text: "Nothing is worth more than this day.", source: "Johann Wolfgang von Goethe, Maxims and Reflections" }
    ],
    de: [
      { text: "Es ist nicht genug zu wissen, man muss auch anwenden; es ist nicht genug zu wollen, man muss auch tun.", source: "Johann Wolfgang von Goethe, Wilhelm Meisters Wanderjahre" },
      { text: "Es irrt der Mensch, solang er strebt.", source: "Johann Wolfgang von Goethe, Faust I" },
      { text: "Habe Mut, dich deines eigenen Verstandes zu bedienen.", source: "Immanuel Kant, Beantwortung der Frage: Was ist Aufkl\xE4rung?" },
      { text: "Was mich nicht umbringt, macht mich st\xE4rker.", source: "Friedrich Nietzsche, G\xF6tzen-D\xE4mmerung" },
      { text: "Der Mensch ist nur da ganz Mensch, wo er spielt.", source: "Friedrich Schiller, \xDCber die \xE4sthetische Erziehung des Menschen" },
      { text: "Du musst dein Leben \xE4ndern.", source: "Rainer Maria Rilke, Archaischer Torso Apollos" },
      { text: "Man muss noch Chaos in sich haben, um einen tanzenden Stern geb\xE4ren zu k\xF6nnen.", source: "Friedrich Nietzsche, Also sprach Zarathustra" }
    ]
  };
  var monthNames = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    de: ["Januar", "Februar", "M\xE4rz", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"]
  };
  var supportedLanguages = ["en", "de", "zh"];
  function translate(lang, path, vars = {}) {
    const lookup = (table) => path.split(".").reduce((node, key) => node?.[key], table);
    const value = lookup(i18n[lang]) ?? lookup(i18n.zh) ?? path;
    return typeof value === "string" ? value.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "") : value;
  }
  function pick(lang, zh, en, de) {
    return lang === "zh" ? zh : lang === "de" ? de : en;
  }
  function initialLanguage({ search = "", stored = null, explicit = null } = {}) {
    const requested = new URLSearchParams(search).get("lang");
    if (supportedLanguages.includes(requested)) return requested;
    return explicit !== "false" && supportedLanguages.includes(stored) ? stored : "en";
  }

  // core/navigation.js
  var navigation_exports = {};
  __export(navigation_exports, {
    NAV_ORDER_KEY: () => NAV_ORDER_KEY,
    PHONE_DEFAULT_TABS: () => PHONE_DEFAULT_TABS,
    move: () => move,
    navOrder: () => navOrder,
    phoneTabs: () => phoneTabs,
    readSavedOrder: () => readSavedOrder
  });
  var NAV_ORDER_KEY = "life-ledger-nav-order";
  var PHONE_DEFAULT_TABS = ["today", "week", "timeline", "ledger"];
  function readSavedOrder(storage2) {
    try {
      const saved = JSON.parse(storage2.getItem(NAV_ORDER_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }
  function navOrder(saved, pages, hosted) {
    let order = saved.filter((id) => pages.includes(id));
    if (!order.length) order = [...pages];
    if (!order.includes("ledger")) {
      const timeline = order.indexOf("timeline");
      order.splice(timeline >= 0 ? timeline + 1 : order.length, 0, "ledger");
    }
    if (!order.includes("insights")) {
      const ledger = order.indexOf("ledger"), timeline = order.indexOf("timeline");
      order.splice(ledger >= 0 ? ledger : timeline >= 0 ? timeline + 1 : order.length, 0, "insights");
    }
    for (const id of pages) if (!order.includes(id)) order.push(id);
    return hosted ? order : order.filter((id) => id !== "insights");
  }
  function phoneTabs(saved, order) {
    return (saved.length ? order : PHONE_DEFAULT_TABS).filter((id) => order.includes(id)).slice(0, 4);
  }
  function move(order, id, step) {
    const from = order.indexOf(id), to = from + step;
    if (from < 0 || to < 0 || to >= order.length) return order;
    const next = [...order];
    next.splice(to, 0, next.splice(from, 1)[0]);
    return next;
  }

  // core/backup.js
  var backup_exports = {};
  __export(backup_exports, {
    androidReadSource: () => androidReadSource,
    androidWriteSink: () => androidWriteSink,
    base64ToBytes: () => base64ToBytes,
    bytesToBase64: () => bytesToBase64,
    createBackup: () => createBackup,
    decodeNativeOpenBackupPayload: () => decodeNativeOpenBackupPayload,
    exportRange: () => exportRange,
    importDayCount: () => importDayCount,
    importedPayload: () => importedPayload,
    isRecord: () => isRecord,
    mergeBackupData: () => mergeBackupData,
    readTextSource: () => readTextSource,
    scopedState: () => scopedState,
    weekBounds: () => weekBounds,
    withinRange: () => withinRange
  });

  // core/insights.js
  var insights_exports = {};
  __export(insights_exports, {
    cleanItem: () => cleanItem,
    data: () => data,
    empty: () => empty,
    importInto: () => importInto,
    keep: () => keep,
    live: () => live,
    merge: () => merge,
    parse: () => parse,
    remove: () => remove,
    restore: () => restore,
    top: () => top,
    weekRange: () => weekRange,
    weeksBetween: () => weeksBetween
  });
  var empty = () => ({ weeks: {}, marks: {}, deleted: {} });
  var str = (v, max) => typeof v === "string" ? v.slice(0, max) : "";
  var MEDIA_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function cleanImages(list) {
    return (Array.isArray(list) ? list : []).filter((x) => x && MEDIA_ID.test(x.id)).slice(0, 12).map((x) => ({ id: x.id.toLowerCase(), type: str(x.type, 20) || "image/jpeg", size: Number(x.size) || 0, w: Number(x.w) || 0, h: Number(x.h) || 0, thumb: MEDIA_ID.test(x.thumb || "") ? x.thumb.toLowerCase() : "", shrunk: x.shrunk === true, original: Number(x.original) || 0 }));
  }
  function cleanItem(raw, week, images) {
    if (!raw || typeof raw !== "object" || !str(raw.id, 80) || !str(raw.title, 300)) return null;
    const r = raw.review && typeof raw.review === "object" ? raw.review : null, f = raw.fact_check && typeof raw.fact_check === "object" ? raw.fact_check : null;
    const url = str(f?.url, 500), id = `${week}:${str(raw.id, 80)}`, cap = str(raw.capturedAt, 10);
    return {
      id,
      title: str(raw.title, 300),
      core: str(raw.core, 2e3),
      category: str(raw.category, 40),
      credibility: str(raw.credibility, 40),
      top: raw.top === true,
      quote: str(raw.quote, 400),
      relevance: str(raw.relevance, 1e3),
      capturedAt: /^\d{4}-\d{2}-\d{2}$/.test(cap) ? cap : "",
      review: r ? {
        verdict: str(r.verdict, 20),
        flaws: Array.isArray(r.flaws) ? r.flaws.filter((x) => typeof x === "string").slice(0, 5).map((x) => x.slice(0, 20)) : [],
        generalisation: str(r.generalisation, 1e3),
        boundary: str(r.boundary, 1e3),
        meaning: str(r.meaning, 1500)
      } : null,
      fact: f ? { status: str(f.status, 20), note: str(f.note, 1e3), url: /^https?:\/\//.test(url) ? url : "" } : null,
      images: cleanImages(images?.[id])
    };
  }
  function parse(json, images) {
    const week = str(json?.week, 10);
    if (json?.format !== "life-ledger-insights" || !/^\d{4}-W\d{2}$/.test(week) || !Array.isArray(json.items)) throw new Error("invalid-insights");
    const items = json.items.map((i) => cleanItem(i, week, images)).filter(Boolean);
    if (!items.length) throw new Error("invalid-insights");
    return { week, items };
  }
  function data(state2) {
    const d = state2.insights;
    if (!(d && typeof d === "object" && d.weeks && d.marks)) return empty();
    if (!d.deleted || typeof d.deleted !== "object") d.deleted = {};
    return d;
  }
  var live = (d, w) => (d.weeks[w]?.items || []).filter((i) => !d.deleted[i.id]);
  function merge(a, b) {
    a = a && a.weeks ? a : empty();
    b = b && b.weeks ? b : empty();
    const weeks = { ...a.weeks };
    Object.entries(b.weeks).forEach(([k, w]) => {
      if (!weeks[k] || Number(w.importedAt || 0) >= Number(weeks[k].importedAt || 0)) weeks[k] = w;
    });
    const marks = { ...a.marks };
    Object.entries(b.marks).forEach(([k, m]) => {
      if (!marks[k] || Number(m.updatedAt || 0) >= Number(marks[k].updatedAt || 0)) marks[k] = m;
    });
    const deleted = { ...a.deleted || {}, ...b.deleted || {} };
    return { weeks, marks, deleted };
  }
  function importInto(state2, json, now = Date.now(), images) {
    const { week, items } = parse(json, images), d = data(state2);
    state2.insights = { weeks: { ...d.weeks, [week]: { importedAt: now, items } }, marks: { ...d.marks }, deleted: { ...d.deleted } };
    return { week, count: items.length };
  }
  var top = (state2, week) => live(data(state2), week).filter((i) => i.top).slice(0, 3);
  function remove(state2, id, now = Date.now()) {
    const d = data(state2);
    state2.insights = { weeks: d.weeks, marks: d.marks, deleted: { ...d.deleted, [id]: now } };
  }
  function restore(state2, id) {
    const d = data(state2), deleted = { ...d.deleted };
    delete deleted[id];
    state2.insights = { weeks: d.weeks, marks: d.marks, deleted };
  }
  function weekRange(key) {
    const [y, w] = key.split("-W").map(Number), jan4 = new Date(y, 0, 4, 12), mon = new Date(jan4);
    mon.setDate(jan4.getDate() - (jan4.getDay() + 6) % 7 + (w - 1) * 7);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return [mon, sun];
  }
  var weeksBetween = (a, b) => Math.round((weekRange(a)[0] - weekRange(b)[0]) / (7 * 864e5));
  function keep(state2, id, now = Date.now()) {
    const d = data(state2);
    state2.insights = { weeks: d.weeks, marks: { ...d.marks, [id]: { ...d.marks[id] || { mark: "" }, kept: true, updatedAt: now } }, deleted: d.deleted };
  }

  // core/backup.js
  var pad = (value) => String(value).padStart(2, "0");
  var dayKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  var noon = (key) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d, 12);
  };
  function weekBounds(key) {
    const [yearText, weekText] = key.split("-W");
    const jan4 = new Date(+yearText, 0, 4, 12);
    const monday = new Date(jan4);
    monday.setDate(jan4.getDate() - (jan4.getDay() + 6) % 7 + (+weekText - 1) * 7);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return { monday, sunday };
  }
  function mondayOf(date) {
    const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
    monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
    return monday;
  }
  function exportRange(scope, { month, date } = {}) {
    const now = /* @__PURE__ */ new Date();
    const selected = date || dayKey(now);
    let start = null, end = null;
    if (scope === "month") {
      const value = month || `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
      const [year, m] = value.split("-").map(Number);
      start = `${value}-01`;
      end = dayKey(new Date(year, m, 0, 12));
    } else if (scope === "week") {
      const monday = mondayOf(noon(selected));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      start = dayKey(monday);
      end = dayKey(sunday);
    } else if (scope === "day") {
      start = end = selected;
    }
    return { scope, start, end };
  }
  function withinRange(date, range) {
    return range.scope === "all" || date >= range.start && date <= range.end;
  }
  function scopedState(state2, range, lang) {
    const result = { habits: cloneData(state2.habits), logs: {}, reviews: {}, dailyGoals: {}, weeklyGoals: {}, longTermGoals: cloneData(state2.longTermGoals || []), weeklyOutputs: {}, weeklyReviews: {}, focusSessions: [], focusSettings: cloneData(state2.focusSettings || seed.focusSettings), quoteSettings: cloneData(state2.quoteSettings || { mode: "auto", items: [] }), ...range.scope === "all" && state2.insights ? { insights: cloneData(state2.insights) } : {}, ...range.scope === "all" && state2.health ? { health: cloneData(state2.health) } : {}, exportMeta: { ...range, exportedAt: (/* @__PURE__ */ new Date()).toISOString() } };
    const weekOverlaps = (key) => {
      if (range.scope === "all") return true;
      const { monday, sunday } = weekBounds(key);
      return dayKey(sunday) >= range.start && dayKey(monday) <= range.end;
    };
    Object.entries(state2.logs || {}).forEach(([key, value]) => {
      if (withinRange(key, range)) result.logs[key] = value;
    });
    Object.entries(state2.dailyGoals || {}).forEach(([key, value]) => {
      if (withinRange(key, range)) result.dailyGoals[key] = value;
    });
    Object.entries(state2.reviews || {}).forEach(([key, value]) => {
      if (range.scope === "all" || range.start.slice(0, 7) <= key && key <= range.end.slice(0, 7)) result.reviews[key] = value;
    });
    for (const part of ["weeklyGoals", "weeklyOutputs", "weeklyReviews"]) {
      Object.entries(state2[part] || {}).forEach(([key, value]) => {
        if (weekOverlaps(key)) result[part][key] = value;
      });
    }
    result.focusSessions = (state2.focusSessions || []).filter((session) => withinRange(session.date, range)).map(cloneData);
    const ledger = globalThis.LifeLedgerLedger;
    if (state2.ledger && ledger?.scopeLedgerForBackup) {
      result.ledger = ledger.scopeLedgerForBackup(
        state2.ledger,
        (date) => withinRange(date, range),
        { lang }
      );
    } else if (state2.ledger) {
      result.ledger = cloneData(state2.ledger);
    }
    return result;
  }
  function createBackup(scope, options = {}) {
    const range = exportRange(scope, options);
    const storage2 = options.storage || globalThis.localStorage;
    const suffix = options.suffix ?? (globalThis.window?.LifeLedgerStorageSuffix || "");
    const preferences = backupPreferencesForScope(scope, storage2, { suffix });
    return {
      format: BACKUP_FORMAT,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      app: "Life Ledger \xB7 Deep Review",
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      scope,
      range,
      data: scopedState(options.state, range, options.lang),
      ...preferences ? { preferences } : {}
    };
  }
  function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function importedPayload(raw) {
    const modern = raw?.format === BACKUP_FORMAT && isRecord(raw.data);
    if (modern && Number(raw.schemaVersion) > BACKUP_SCHEMA_VERSION) throw new Error("unsupported-backup-version");
    const payload = modern ? raw.data : raw;
    if (!isRecord(payload) || !Array.isArray(payload.habits) || !isRecord(payload.logs)) throw new Error("invalid-backup");
    if (payload.habits.some((habit) => !isRecord(habit) || typeof habit.id !== "string" || !Array.isArray(habit.versions))) throw new Error("invalid-habits");
    for (const key of ["reviews", "dailyGoals", "weeklyGoals", "weeklyOutputs", "weeklyReviews"]) {
      if (payload[key] !== void 0 && !isRecord(payload[key])) throw new Error(`invalid-${key}`);
    }
    if (payload.focusSessions !== void 0 && !Array.isArray(payload.focusSessions)) throw new Error("invalid-focusSessions");
    if (payload.longTermGoals !== void 0 && !Array.isArray(payload.longTermGoals)) throw new Error("invalid-longTermGoals");
    if (payload.focusSettings !== void 0 && !isRecord(payload.focusSettings)) throw new Error("invalid-focusSettings");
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
        ...isRecord(payload.quoteSettings) ? { quoteSettings: cloneData(payload.quoteSettings) } : {},
        ...isRecord(payload.ledger) ? { ledger: cloneData(payload.ledger) } : {},
        ...isRecord(payload.insights) && isRecord(payload.insights.weeks) && isRecord(payload.insights.marks) ? { insights: cloneData(payload.insights) } : {},
        ...isRecord(payload.health) && (isRecord(payload.health.sleep) || isRecord(payload.health.steps) || isRecord(payload.health.vitals)) ? { health: cloneData(payload.health) } : {}
      }
    };
  }
  function importDayCount(candidate) {
    return (/* @__PURE__ */ new Set([...Object.keys(candidate.data.logs || {}), ...Object.keys(candidate.data.dailyGoals || {})])).size;
  }
  function mergeBackupData(current, incoming, lang) {
    const habits = new Map((current.habits || []).map((habit) => [habit.id, cloneData(habit)]));
    (incoming.habits || []).forEach((habit) => {
      const existing = habits.get(habit.id);
      if (!existing) {
        habits.set(habit.id, cloneData(habit));
        return;
      }
      const versions = new Map((habit.versions || []).map((version) => [version.effectiveDate || JSON.stringify(version), cloneData(version)]));
      (existing.versions || []).forEach((version) => versions.set(version.effectiveDate || JSON.stringify(version), cloneData(version)));
      habits.set(habit.id, { ...cloneData(habit), ...cloneData(existing), versions: [...versions.values()].sort((a, b) => String(a.effectiveDate).localeCompare(String(b.effectiveDate))) });
    });
    const focusSessions = new Map((current.focusSessions || []).map((session) => [session.id, cloneData(session)]));
    (incoming.focusSessions || []).forEach((session) => focusSessions.set(session.id, cloneData(session)));
    const ledger = globalThis.LifeLedgerLedger?.mergeLedgerForBackup ? globalThis.LifeLedgerLedger.mergeLedgerForBackup(current.ledger, incoming.ledger, { lang }) : incoming.ledger ? cloneData(incoming.ledger) : current.ledger ? cloneData(current.ledger) : void 0;
    return {
      ...cloneData(current),
      habits: [...habits.values()],
      logs: { ...current.logs || {}, ...incoming.logs || {} },
      reviews: { ...current.reviews || {}, ...incoming.reviews || {} },
      dailyGoals: { ...current.dailyGoals || {}, ...incoming.dailyGoals || {} },
      weeklyGoals: { ...current.weeklyGoals || {}, ...incoming.weeklyGoals || {} },
      longTermGoals: [...new Map([...current.longTermGoals || [], ...incoming.longTermGoals || []].map((goal) => [goal.id, cloneData(goal)])).values()],
      weeklyOutputs: { ...current.weeklyOutputs || {}, ...incoming.weeklyOutputs || {} },
      weeklyReviews: { ...current.weeklyReviews || {}, ...incoming.weeklyReviews || {} },
      focusSessions: [...focusSessions.values()].sort((a, b) => Number(a.startedAt || 0) - Number(b.startedAt || 0)),
      focusSettings: { ...current.focusSettings || seed.focusSettings },
      ...ledger ? { ledger } : {},
      ...current.insights || incoming.insights ? { insights: merge(current.insights, incoming.insights) } : {}
    };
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
  function decodeNativeOpenBackupPayload(buffer) {
    const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(buffer);
    if (bytes.length < 3 || bytes[0] !== 1) throw new Error("invalid-bridge-frame");
    const nameLength = bytes[1] | bytes[2] << 8;
    const nameStart = 3;
    const nameEnd = nameStart + nameLength;
    if (nameLength < 1 || nameEnd > bytes.length) throw new Error("invalid-bridge-frame");
    const name = new TextDecoder().decode(bytes.subarray(nameStart, nameEnd));
    const data2 = bytes.subarray(nameEnd);
    const type = name.endsWith(".llmedia") ? "application/x-life-ledger-media" : "application/json";
    return { name, file: new File([data2], name, { type }) };
  }
  async function androidWriteSink(bridge, uri, chunkSize) {
    const { handle } = await bridge.openWrite(uri);
    let closed = false;
    return {
      async write(chunk) {
        let offset = 0;
        while (offset < chunk.byteLength) {
          const slice = chunk.subarray(offset, offset + chunkSize);
          await bridge.writeChunk(handle, bytesToBase64(slice));
          offset += slice.byteLength;
        }
      },
      async close() {
        if (closed) return;
        closed = true;
        await bridge.closeWrite(handle);
      }
    };
  }
  async function androidReadSource(bridge, uri) {
    const { length } = await bridge.documentLength(uri);
    const { handle } = await bridge.openRead(uri);
    let pending = new Uint8Array(0);
    let closed = false;
    return {
      length,
      async read(maxLength) {
        while (pending.byteLength < maxLength) {
          const chunk = await bridge.readChunk(handle, maxLength);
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
        await bridge.closeRead(handle);
      }
    };
  }
  async function readTextSource(source) {
    const chunks = [];
    let total = 0;
    while (true) {
      const part = await source.read(65536);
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

  // core/profile.js
  var profile_exports = {};
  __export(profile_exports, {
    CLOUD_URL_KEY: () => CLOUD_URL_KEY,
    PROFILE_KEY: () => PROFILE_KEY,
    SYNCED_PREF_KEYS: () => SYNCED_PREF_KEYS,
    cloudEditionUrl: () => cloudEditionUrl,
    profileUpdatedAt: () => profileUpdatedAt,
    readProfile: () => readProfile,
    shouldAdoptCloudProfile: () => shouldAdoptCloudProfile
  });
  var PROFILE_KEY = "life-ledger-device-profile";
  var CLOUD_URL_KEY = "life-ledger-cloud-url";
  function profileUpdatedAt(value) {
    const updatedAt = Number(value);
    return Number.isSafeInteger(updatedAt) && updatedAt >= 0 ? updatedAt : 0;
  }
  function readProfile(raw) {
    let p;
    try {
      p = (typeof raw === "string" ? JSON.parse(raw) : raw) || {};
    } catch {
      p = {};
    }
    return {
      name: String(p.name || "").trim().slice(0, 60),
      avatar: validAvatar(p.avatar) ? p.avatar : "",
      updatedAt: profileUpdatedAt(p.updatedAt),
      frame: profileFrame(p.frame)
    };
  }
  function shouldAdoptCloudProfile(remoteProfile, localProfile) {
    if (!remoteProfile) return false;
    const remoteUpdatedAt = profileUpdatedAt(remoteProfile.updatedAt);
    const localUpdatedAt = profileUpdatedAt(localProfile?.updatedAt);
    return !localProfile || remoteUpdatedAt > localUpdatedAt || remoteUpdatedAt === 0 && localUpdatedAt === 0;
  }
  var SYNCED_PREF_KEYS = [
    "life-ledger-web-today-cards-v4",
    "life-ledger-weather-city",
    "life-ledger-heatmap-palette",
    "life-ledger-freq-habit",
    "life-ledger-nav-order",
    "life-ledger-calendar-view",
    "life-ledger-wall-prefs",
    "life-ledger-wall-prefs-2",
    "life-ledger-wall-prefs-3",
    "life-ledger-photo-frames"
  ];
  function cloudEditionUrl(text) {
    let url;
    try {
      url = new URL(String(text || "").trim());
    } catch {
      return null;
    }
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    if (!(url.protocol === "https:" || local) || url.username || url.password) return null;
    return url;
  }

  // core/habits.js
  var habits_exports = {};
  __export(habits_exports, {
    deletionSnapshot: () => deletionSnapshot,
    moveHabit: () => moveHabit,
    removeHabit: () => removeHabit,
    restoreHabit: () => restoreHabit
  });
  function deletionSnapshot(state2, habitId) {
    const index = state2.habits.findIndex((item) => item.id === habitId);
    if (index < 0) return null;
    const habit = structuredClone(state2.habits[index]);
    const logs = Object.entries(state2.logs || {}).filter(([, log]) => Array.isArray(log?.completed) && log.completed.includes(habitId)).map(([date, log]) => ({ date, completed: [...log.completed] }));
    return { habit, index, logs };
  }
  function removeHabit(state2, habitId) {
    state2.habits = state2.habits.filter((item) => item.id !== habitId);
    for (const log of Object.values(state2.logs || {})) {
      if (Array.isArray(log?.completed)) log.completed = log.completed.filter((id) => id !== habitId);
    }
  }
  function restoreHabit(state2, snapshot) {
    const habit = structuredClone(snapshot.habit);
    const existing = state2.habits.findIndex((item) => item.id === habit.id);
    if (existing >= 0) state2.habits.splice(existing, 1);
    state2.habits.splice(Math.max(0, Math.min(snapshot.index, state2.habits.length)), 0, habit);
    if (!state2.logs || typeof state2.logs !== "object") state2.logs = {};
    for (const { date, completed } of snapshot.logs || []) {
      const log = state2.logs[date];
      if (log && typeof log === "object") log.completed = [...completed];
      else state2.logs[date] = { completed: [...completed], mood: null, note: "" };
    }
    return habit;
  }
  function moveHabit(state2, habitId, direction) {
    const index = state2.habits.findIndex((habit2) => habit2.id === habitId);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= state2.habits.length) return false;
    const [habit] = state2.habits.splice(index, 1);
    state2.habits.splice(next, 0, habit);
    return true;
  }

  // core/device-prefs.js
  var device_prefs_exports = {};
  __export(device_prefs_exports, {
    adoptRemotePrefs: () => adoptRemotePrefs,
    notePrefChange: () => notePrefChange,
    setPref: () => setPref,
    sharedPrefs: () => sharedPrefs
  });
  var storage = () => globalThis.localStorage;
  function sharedPrefs({ seed: seed2 = false, defaultLayout = false } = {}) {
    const prefs = {};
    for (const key of SYNCED_PREF_KEYS) {
      const value = storage().getItem(key);
      if (value == null) continue;
      if (seed2 && key === "life-ledger-web-today-cards-v4" && defaultLayout) continue;
      prefs[key] = value;
    }
    return prefs;
  }
  function notePrefChange() {
    if (!cloudMode || !getState()) return;
    update((state2) => {
      state2.prefs = sharedPrefs();
    });
  }
  function setPref(key, value) {
    try {
      if (value == null) storage().removeItem(key);
      else storage().setItem(key, String(value));
    } catch {
      return false;
    }
    if (SYNCED_PREF_KEYS.includes(key)) notePrefChange();
    return true;
  }
  function adoptRemotePrefs(remote) {
    if (!remote || typeof remote !== "object") return false;
    let changed = false;
    for (const key of SYNCED_PREF_KEYS) {
      if (typeof remote[key] === "string" && storage().getItem(key) !== remote[key]) {
        try {
          storage().setItem(key, remote[key]);
          changed = true;
        } catch {
        }
      }
    }
    return changed;
  }

  // core/reviews.js
  var reviews_exports = {};
  __export(reviews_exports, {
    writtenReview: () => writtenReview
  });
  var GENERATED_REVIEW_TAILS = [
    "## My perspective\n- What deserves to continue?\n- What is draining energy?\n- What is the most important next step?",
    "## \u6211\u7684\u7406\u89E3\n\u8FD9\u4E2A\u6708\u54EA\u4E9B\u505A\u6CD5\u503C\u5F97\u4FDD\u7559\uFF1F\u54EA\u4E9B\u76EE\u6807\u9700\u8981\u8C03\u6574\uFF1F\n\n## \u4E0B\u4E2A\u6708\u7684\u4E00\u4E2A\u5173\u952E\u6539\u53D8",
    "## My Understanding\nWhat should I keep? Which goals need to evolve?\n\n## One key change for next month",
    "## Meine Einordnung\nWas sollte bleiben? Welche Ziele d\xFCrfen wachsen?\n\n## Eine zentrale Ver\xE4nderung f\xFCr den n\xE4chsten Monat"
  ];
  function writtenReview(text) {
    const value = String(text || "");
    const trimmed = value.trim();
    return GENERATED_REVIEW_TAILS.some((tail) => trimmed.endsWith(tail)) && /^# .+\n\n## /.test(trimmed) ? "" : value;
  }

  // core/model.js
  var model_exports = {};
  __export(model_exports, {
    activeHabitsOn: () => activeHabitsOn,
    completionOn: () => completionOn,
    countsTowardDaily: () => countsTowardDaily,
    dailyHabitsOn: () => dailyHabitsOn,
    focusSessionMinutes: () => focusSessionMinutes,
    focusSessionsIn: () => focusSessionsIn,
    isoDate: () => isoDate,
    isoWeekKey: () => isoWeekKey,
    isoWeekYear: () => isoWeekYear,
    logOn: () => logOn,
    monthKey: () => monthKey,
    parseDate: () => parseDate,
    periodTargetFor: () => periodTargetFor,
    scheduleLabel: () => scheduleLabel,
    shiftWeekKey: () => shiftWeekKey,
    trackingModeFor: () => trackingModeFor,
    unitIsSchedule: () => unitIsSchedule,
    versionFor: () => versionFor,
    weekDatesFromKey: () => weekDatesFromKey,
    weekDistance: () => weekDistance,
    weekNumber: () => weekNumber
  });
  function isoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function parseDate(value) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d, 12);
  }
  function monthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  }
  function weekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil(((d - yearStart) / 864e5 + 1) / 7);
  }
  function isoWeekYear(date) {
    const thursday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 3 - (date.getDay() + 6) % 7, 12);
    return thursday.getFullYear();
  }
  function isoWeekKey(date) {
    return `${isoWeekYear(date)}-W${String(weekNumber(date)).padStart(2, "0")}`;
  }
  function weekDatesFromKey(key) {
    const [yearText, weekText] = key.split("-W");
    const year = +yearText, week = +weekText;
    const jan4 = new Date(year, 0, 4, 12);
    const monday = new Date(jan4);
    monday.setDate(jan4.getDate() - (jan4.getDay() + 6) % 7 + (week - 1) * 7);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return { monday, sunday };
  }
  function shiftWeekKey(key, amount) {
    const { monday } = weekDatesFromKey(key);
    monday.setDate(monday.getDate() + amount * 7);
    return isoWeekKey(monday);
  }
  function weekDistance(fromKey, toKey) {
    return Math.round((weekDatesFromKey(toKey).monday - weekDatesFromKey(fromKey).monday) / 6048e5);
  }
  var EMPTY_LOG = () => ({ completed: [], mood: "", moodReason: "", note: "" });
  function logOn(data2, date) {
    return data2.logs[date] || EMPTY_LOG();
  }
  function activeHabitsOn(data2, date) {
    return data2.habits.filter((h) => h.active && h.versions.some((v) => v.effectiveDate <= date));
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
  function dailyHabitsOn(data2, date) {
    return activeHabitsOn(data2, date).filter((habit) => countsTowardDaily(habit, date));
  }
  function completionOn(data2, date) {
    const habits = dailyHabitsOn(data2, date);
    const log = logOn(data2, date);
    return habits.length ? Math.round(log.completed.filter((id) => habits.some((h) => h.id === id)).length / habits.length * 100) : 0;
  }
  function periodTargetFor(version) {
    return version?.periodTarget ?? version?.weeklyTarget ?? 1;
  }
  var TIME_UNIT = /^\d{1,2}:\d{2}(?:\s*[–—-]\s*\d{1,2}:\d{2})?$/;
  var unitIsSchedule = (unit) => TIME_UNIT.test(String(unit || "").trim());
  function scheduleLabel(version) {
    const explicit = String(version?.scheduleTime || "").trim();
    if (explicit) return explicit;
    const legacyUnit = String(version?.unit || "").trim();
    return unitIsSchedule(legacyUnit) ? legacyUnit : "";
  }
  function trackingModeFor(version) {
    if (version?.trackingMode === "check" || version?.trackingMode === "measured") return version.trackingMode;
    return unitIsSchedule(version?.unit) ? "check" : "measured";
  }
  function focusSessionMinutes(session) {
    return Math.max(0, Number(session?.actualMinutes) || 0);
  }
  function focusSessionsIn(data2, start, end) {
    return (data2.focusSessions || []).filter((session) => session.date >= start && session.date <= end);
  }

  // core/health-stats.js
  var health_stats_exports = {};
  __export(health_stats_exports, {
    clock: () => clock,
    clockStats: () => clockStats,
    compare: () => compare,
    dates: () => dates,
    duration: () => duration,
    iso: () => iso,
    lastYear: () => lastYear,
    mean: () => mean,
    sd: () => sd,
    shift: () => shift,
    sleepStats: () => sleepStats,
    time: () => time,
    values: () => values,
    windowMean: () => windowMean
  });
  var iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  var shift = (day, n) => {
    const d = /* @__PURE__ */ new Date(`${day}T12:00:00`);
    d.setDate(d.getDate() + n);
    return iso(d);
  };
  var dates = (end, n) => Array.from({ length: n }, (_, i) => shift(end, i - n + 1));
  var values = (data2, end, n, from = 0, pick2 = (v) => v) => dates(shift(end, -from), n).map((d) => data2?.[d] == null ? null : pick2(data2[d])).filter((v) => Number.isFinite(v) && v > 0);
  var mean = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  var sd = (xs) => xs.length > 1 ? Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2))) : 0;
  var windowMean = (data2, end, n, from = 0, pick2 = (v) => v) => mean(values(data2, end, n, from, pick2));
  var clock = (s) => /^\d{2}:\d{2}$/.test(s || "") && +s.slice(0, 2) < 24 && +s.slice(3) < 60 ? +s.slice(0, 2) * 60 + +s.slice(3) : null;
  function clockStats(times) {
    const xs = times.map(clock).filter((x) => x !== null);
    if (!xs.length) return { count: 0, mean: null, sd: 0, spread: 0 };
    const angle = Math.atan2(mean(xs.map((x) => Math.sin(x * Math.PI / 720))), mean(xs.map((x) => Math.cos(x * Math.PI / 720))));
    const center = (angle * 720 / Math.PI + 1440) % 1440;
    const unwrapped = xs.map((x) => center + ((x - center + 2160) % 1440 - 720));
    return { count: xs.length, mean: (mean(unwrapped) + 1440) % 1440, sd: sd(unwrapped), spread: Math.max(...unwrapped) - Math.min(...unwrapped) };
  }
  var time = (m) => m == null ? "\u2014" : `${String(Math.floor((Math.round(m) + 1440) % 1440 / 60)).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;
  var duration = (m) => !Number.isFinite(m) ? "\u2014" : `${Math.floor(Math.round(m) / 60)}h ${Math.round(m) % 60}m`;
  function compare(data2, end, n, otherEnd, pick2 = (v) => v) {
    const a = values(data2, end, n, 0, pick2), b = values(data2, otherEnd, n, 0, pick2);
    return a.length >= 7 && b.length >= 7 ? { delta: mean(a) - mean(b), percent: (mean(a) / mean(b) - 1) * 100 } : null;
  }
  function lastYear(day) {
    const d = /* @__PURE__ */ new Date(`${day}T12:00:00`), month = d.getMonth();
    d.setFullYear(d.getFullYear() - 1);
    if (d.getMonth() !== month) d.setDate(0);
    return iso(d);
  }
  function sleepStats(data2, end, n) {
    const rows = dates(end, n).filter((d) => data2?.[d]?.asleep > 0).map((d) => ({ day: d, ...data2[d] }));
    const beds = clockStats(rows.map((x) => x.bed)), wakes = clockStats(rows.map((x) => x.wake));
    const group = (weekend2) => clockStats(rows.filter((x) => [0, 6].includes((/* @__PURE__ */ new Date(`${x.day}T12:00:00`)).getDay()) === weekend2).map((x) => x.bed));
    const weekday = group(false), weekend = group(true);
    const jetlag = weekday.count >= 2 && weekend.count >= 2 ? (weekend.mean - weekday.mean + 2160) % 1440 - 720 : null;
    return { count: rows.length, duration: mean(rows.map((x) => x.asleep)), deep: mean(rows.filter((x) => x.deep > 0).map((x) => x.deep)), rem: mean(rows.filter((x) => x.rem > 0).map((x) => x.rem)), beds, wakes, jetlag };
  }
  return __toCommonJS(index_exports);
})();
