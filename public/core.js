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
    cloud: () => cloud_exports,
    config: () => config_exports,
    parts: () => parts_exports,
    preferences: () => preferences_exports,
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
  function encodeBackupPreferences(storage, { suffix = "" } = {}) {
    const values = {};
    for (const field of BACKUP_PREFERENCE_FIELDS) {
      let raw = null;
      try {
        raw = storage.getItem(backupPreferenceStorageKey(field, suffix));
      } catch {
        raw = null;
      }
      if (typeof raw !== "string") continue;
      const value = field.clean(field.parse(raw));
      if (value !== void 0) values[field.name] = value;
    }
    return { version: BACKUP_PREFERENCES_VERSION, values };
  }
  function decodeBackupPreferences(envelope) {
    if (!backupPrefIsRecord(envelope) || envelope.version !== BACKUP_PREFERENCES_VERSION || !backupPrefIsRecord(envelope.values)) return null;
    const rawKeys = Object.keys(envelope.values);
    if (rawKeys.length === 0) return { version: BACKUP_PREFERENCES_VERSION, values: {} };
    const values = {};
    for (const field of BACKUP_PREFERENCE_FIELDS) {
      if (!Object.hasOwn(envelope.values, field.name)) continue;
      const value = field.clean(envelope.values[field.name]);
      if (value !== void 0) values[field.name] = value;
    }
    return Object.keys(values).length ? { version: BACKUP_PREFERENCES_VERSION, values } : null;
  }
  function backupPreferencesForScope(scope, storage, options) {
    return scope === "all" ? encodeBackupPreferences(storage, options) : null;
  }
  function importedBackupPreferences(raw) {
    if (raw?.format !== BACKUP_FORMAT || !(Number(raw.schemaVersion) >= BACKUP_PREFERENCES_MIN_SCHEMA) || raw.scope !== "all") return null;
    return decodeBackupPreferences(raw.preferences);
  }
  function applyBackupPreferences(storage, envelope, { suffix = "", permission } = {}) {
    const decoded = decodeBackupPreferences(envelope);
    if (!decoded || !storage || typeof storage.setItem !== "function") return false;
    for (const field of BACKUP_PREFERENCE_FIELDS) {
      const key = backupPreferenceStorageKey(field, suffix);
      if (Object.hasOwn(decoded.values, field.name)) {
        const value = field.name === "reminder" ? backupPrefEffectiveReminder(decoded.values[field.name], permission) : decoded.values[field.name];
        if (value === void 0) {
          try {
            storage.removeItem?.(key);
          } catch {
          }
          continue;
        }
        try {
          storage.setItem(key, field.write(value));
        } catch {
        }
      } else {
        try {
          storage.removeItem?.(key);
        } catch {
        }
      }
    }
    return true;
  }
  function restoreBackupPreferences(storage, snapshot, options = {}) {
    return applyBackupPreferences(storage, snapshot, options);
  }
  var RESTORE_SAFETY_VERSION = 1;
  function createRestoreSafetySnapshot(currentState, storage, { suffix = "" } = {}) {
    return {
      version: RESTORE_SAFETY_VERSION,
      savedAt: Date.now(),
      state: cloneData(currentState),
      preferences: encodeBackupPreferences(storage, { suffix })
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
  function createConflictRecoveryPortableBackup(currentState, storage, {
    backupFormat,
    backupSchemaVersion,
    encodePreferences,
    cloneDataFn,
    suffix = ""
  } = {}) {
    const preferences = encodePreferences(storage, { suffix });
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
  function readSyncConflictRecord(storage, options) {
    if (!storage || typeof storage.getItem !== "function") return null;
    let rawText = null;
    try {
      rawText = storage.getItem(SYNC_CONFLICT_STORAGE_KEY);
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
  function writeSyncConflictRecord(storage, record) {
    if (!storage || typeof storage.setItem !== "function" || !record) return false;
    try {
      storage.setItem(SYNC_CONFLICT_STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch {
      return false;
    }
  }
  function clearSyncConflictRecord(storage) {
    if (!storage || typeof storage.removeItem !== "function") return false;
    try {
      storage.removeItem(SYNC_CONFLICT_STORAGE_KEY);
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
    storage,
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
    const backup = createConflictRecoveryPortableBackup(losingState, storage, {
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
  function commitCloudConflictPlan(plan, storage, persist = writeSyncConflictRecord) {
    if (!persist(storage, plan.record)) return { status: "storage_failed" };
    if (plan.kind === "adopted") return { status: "adopted", plan };
    return { status: "pending_remote" };
  }
  function resolvePendingConflictOnRemoteGet(remote, storage, seed2, cloneDataFn, codecOptions, persist = writeSyncConflictRecord, { base, localState } = {}) {
    const pending = readSyncConflictRecord(storage, codecOptions);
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
    if (!persist(storage, cleared)) return null;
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
  return __toCommonJS(index_exports);
})();
