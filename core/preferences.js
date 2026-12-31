// User-facing settings codec (backup schema v3+), profile validation and the restore safety snapshot.
import { BACKUP_FORMAT, NAV_PAGES, cloneData } from "./config.js";

export function validAvatar(value) { return typeof value === "string" && value.length <= 400000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value); }
export function profileFrame(f) { const n = (v, lo, hi, d) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d; return { x: n(f?.x, 0, 100, 50), y: n(f?.y, 0, 100, 50), zoom: n(f?.zoom, 1, 3, 1) }; }
/* life-ledger-backup-preferences-start */
// Backup schema v3: a small, explicit codec for user-facing settings. Full backups carry them in a separate
// `preferences: { version, values }` envelope; partial backups never do. Every field below is parsed from its
// stored string, validated and normalised; anything invalid is dropped. There is deliberately no way to walk
// "all life-ledger keys": cloud URL, auth/session, calendar credentials, notification permission, weather cache,
// the running focus timer, restore safety and demo/migration/earlier-records keys have no entry here.
export const BACKUP_PREFERENCES_VERSION = 1;
export const BACKUP_PREFERENCES_MIN_SCHEMA = 3;
export const BACKUP_PREF_LANGUAGES = Object.freeze(["en", "de", "zh"]);
export const BACKUP_PREF_THEMES = Object.freeze(["system", "light", "dark"]);
export const BACKUP_PREF_FONTS = Object.freeze(["system", "rounded", "serif"]);
export const BACKUP_PREF_CALENDAR_VIEWS = Object.freeze(["mood", "heatmap"]);
export const BACKUP_PREF_PALETTES = Object.freeze(["green", "blue", "spectrum"]);
export const BACKUP_PREF_WEEK_MODULES = Object.freeze(["review", "goals", "completed", "insights"]);
export const BACKUP_PREF_WALL_FITS = Object.freeze(["cover", "contain"]);
// Same card ids and sizes as today-cards.js / today-widgets.js (a test keeps them in step).
export const BACKUP_PREF_CARD_SIZES = Object.freeze({
  habits: ["L", "W", "X"], calendar: ["L", "X"], dayplan: ["L"], tools: ["L", "M", "X"],
  weather: ["L", "M", "S"], freq: ["L", "M"], rhythm: ["M", "S"], heatmap: ["S", "M", "L"],
  wall: ["L", "S", "M", "X"], wall2: ["L", "S", "M", "X"], wall3: ["L", "S", "M", "X"],
  photos: ["M", "L"], focus: ["S", "M"], spending: ["S", "M"], sleep: ["M", "S", "L"], steps: ["M", "S", "L"], vitals: ["M", "L"],
});
export function backupPrefIsRecord(value) { return value !== null && typeof value === "object" && !Array.isArray(value); }
export function backupPrefText(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
}
export function backupPrefChoice(choices) { return value => (typeof value === "string" && choices.includes(value) ? value : undefined); }
export function backupPrefBoolean(value) { return typeof value === "boolean" ? value : undefined; }
export function backupPrefList(allowed, { complete = false } = {}) {
  return value => {
    if (!Array.isArray(value)) return undefined;
    const picked = [...new Set(value.filter(item => typeof item === "string" && allowed.includes(item)))];
    return complete ? [...new Set([...picked, ...allowed])] : picked;
  };
}
export function backupPrefRawText(raw) { return raw; }
export function backupPrefRawBoolean(raw) { return raw === "true" ? true : raw === "false" ? false : undefined; }
export function backupPrefRawJson(raw) { try { return JSON.parse(raw); } catch { return undefined; } }
export function backupPrefReminder(value) {
  if (!backupPrefIsRecord(value) || typeof value.enabled !== "boolean") return undefined;
  if (typeof value.time !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.time)) return undefined;
  return { enabled: value.enabled, time: value.time };
}
export function backupPrefProfile(value) {
  if (!backupPrefIsRecord(value)) return undefined;
  const name = backupPrefText(value.name, 60);
  const avatar = validAvatar(value.avatar) ? value.avatar : "";
  if (!name && !avatar) return undefined;
  return { name, avatar, frame: profileFrame(value.frame) };
}
export function backupPrefTodayCards(value) {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set();
  const rows = [];
  for (const row of value) {
    if (!backupPrefIsRecord(row) || typeof row.id !== "string" || !Object.hasOwn(BACKUP_PREF_CARD_SIZES, row.id) || seen.has(row.id)) continue;
    seen.add(row.id);
    const sizes = BACKUP_PREF_CARD_SIZES[row.id];
    rows.push({ id: row.id, size: sizes.includes(row.size) ? row.size : sizes[0], hidden: row.hidden === true });
  }
  return rows.length ? rows : undefined;
}
export function backupPrefWeatherCity(value) {
  if (!backupPrefIsRecord(value)) return undefined;
  const name = backupPrefText(value.name, 80);
  const { latitude, longitude } = value;
  if (!name || typeof latitude !== "number" || typeof longitude !== "number") return undefined;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
  return { name, latitude, longitude };
}
export function backupPrefHabitId(value) { return typeof value === "string" && /^[A-Za-z0-9_.:-]{1,80}$/.test(value) ? value : undefined; }
export function backupPrefWallPrefs(value) {
  if (!backupPrefIsRecord(value)) return undefined;
  const result = {};
  if (typeof value.auto === "boolean") result.auto = value.auto;
  if (typeof value.fit === "string" && BACKUP_PREF_WALL_FITS.includes(value.fit)) result.fit = value.fit;
  return Object.keys(result).length ? result : undefined;
}
// Photo framing per photo id: { x, y } percent and "cover"/"contain" (ARCH-1: was synced but not in backups).
export function backupPrefPhotoFrames(value) {
  if (!backupPrefIsRecord(value)) return undefined;
  const result = {};
  for (const [id, f] of Object.entries(value).slice(0, 5000)) {
    if (typeof id !== "string" || id.length > 120 || !backupPrefIsRecord(f)) continue;
    const x = Number(f.x), y = Number(f.y);
    if (!(x >= 0 && x <= 100 && y >= 0 && y <= 100)) continue;
    result[id] = { x, y, fit: f.fit === "contain" ? "contain" : "cover" };
  }
  return Object.keys(result).length ? result : undefined;
}
// name: key inside the envelope · key: localStorage key · suffixed: key carries the preview-workspace suffix ·
// parse: stored string → candidate · clean: candidate → normalised value or undefined · write: value → stored string
export const backupPrefJson = value => JSON.stringify(value);
export const BACKUP_PREFERENCE_FIELDS = Object.freeze([
  { name: "language", key: "life-ledger-language", parse: backupPrefRawText, clean: backupPrefChoice(BACKUP_PREF_LANGUAGES), write: String },
  { name: "languageExplicit", key: "life-ledger-language-preference-set", parse: backupPrefRawBoolean, clean: backupPrefBoolean, write: String },
  { name: "theme", key: "life-ledger-theme", parse: backupPrefRawText, clean: backupPrefChoice(BACKUP_PREF_THEMES), write: String },
  { name: "font", key: "life-ledger-font", parse: backupPrefRawText, clean: backupPrefChoice(BACKUP_PREF_FONTS), write: String },
  { name: "sidebarCollapsed", key: "life-ledger-sidebar-collapsed", parse: backupPrefRawBoolean, clean: backupPrefBoolean, write: String },
  { name: "calendarView", key: "life-ledger-calendar-view", parse: backupPrefRawText, clean: backupPrefChoice(BACKUP_PREF_CALENDAR_VIEWS), write: String },
  { name: "reminder", key: "life-ledger-reminder", parse: backupPrefRawJson, clean: backupPrefReminder, write: backupPrefJson },
  { name: "deviceProfile", key: "life-ledger-device-profile", parse: backupPrefRawJson, clean: backupPrefProfile, write: backupPrefJson },
  { name: "navOrder", key: "life-ledger-nav-order", parse: backupPrefRawJson, clean: value => backupPrefList(NAV_PAGES, { complete: true })(value), write: backupPrefJson },
  { name: "todayCards", key: "life-ledger-web-today-cards-v4", suffixed: true, parse: backupPrefRawJson, clean: backupPrefTodayCards, write: backupPrefJson },
  { name: "weatherCity", key: "life-ledger-weather-city", suffixed: true, parse: backupPrefRawJson, clean: backupPrefWeatherCity, write: backupPrefJson },
  { name: "heatmapPalette", key: "life-ledger-heatmap-palette", suffixed: true, parse: backupPrefRawJson, clean: backupPrefChoice(BACKUP_PREF_PALETTES), write: backupPrefJson },
  { name: "frequencyHabit", key: "life-ledger-freq-habit", suffixed: true, parse: backupPrefRawJson, clean: backupPrefHabitId, write: backupPrefJson },
  { name: "weekCollapsed", key: "life-ledger-week-collapsed", parse: backupPrefRawJson, clean: backupPrefList(BACKUP_PREF_WEEK_MODULES), write: backupPrefJson },
  { name: "wallPrefs1", key: "life-ledger-wall-prefs", suffixed: true, parse: backupPrefRawJson, clean: backupPrefWallPrefs, write: backupPrefJson },
  { name: "wallPrefs2", key: "life-ledger-wall-prefs-2", suffixed: true, parse: backupPrefRawJson, clean: backupPrefWallPrefs, write: backupPrefJson },
  { name: "wallPrefs3", key: "life-ledger-wall-prefs-3", suffixed: true, parse: backupPrefRawJson, clean: backupPrefWallPrefs, write: backupPrefJson },
  { name: "photoFrames", key: "life-ledger-photo-frames", parse: backupPrefRawJson, clean: backupPrefPhotoFrames, write: backupPrefJson },
]);
export function backupPreferenceStorageKey(field, suffix = "") {
  return field.key + (field.suffixed ? suffix : "");
}
export function backupPrefEffectiveReminder(value, permission) {
  const cleaned = backupPrefReminder(value);
  if (!cleaned) return undefined;
  const currentPermission = permission !== undefined
    ? permission
    : typeof globalThis.reminderPermission === "function"
      ? globalThis.reminderPermission()
      : "Notification" in globalThis
        ? globalThis.Notification?.permission
        : "unsupported";
  return { enabled: Boolean(cleaned.enabled && currentPermission === "granted"), time: cleaned.time };
}
// Reads only the fields listed above from a storage-like object ({ getItem }) and returns the v1 envelope.
export function encodeBackupPreferences(storage, { suffix = "" } = {}) {
  const values = {};
  for (const field of BACKUP_PREFERENCE_FIELDS) {
    let raw = null;
    try { raw = storage.getItem(backupPreferenceStorageKey(field, suffix)); } catch { raw = null; }
    if (typeof raw !== "string") continue;
    const value = field.clean(field.parse(raw));
    if (value !== undefined) values[field.name] = value;
  }
  return { version: BACKUP_PREFERENCES_VERSION, values };
}
// Returns a sanitised `{ version, values }` (including `{ version: 1, values: {} }` for a valid empty envelope)
// or null when the envelope is absent, malformed, or contains only invalid entries.
export function decodeBackupPreferences(envelope) {
  if (!backupPrefIsRecord(envelope) || envelope.version !== BACKUP_PREFERENCES_VERSION || !backupPrefIsRecord(envelope.values)) return null;
  const rawKeys = Object.keys(envelope.values);
  if (rawKeys.length === 0) return { version: BACKUP_PREFERENCES_VERSION, values: {} };
  const values = {};
  for (const field of BACKUP_PREFERENCE_FIELDS) {
    if (!Object.hasOwn(envelope.values, field.name)) continue;
    const value = field.clean(envelope.values[field.name]);
    if (value !== undefined) values[field.name] = value;
  }
  return Object.keys(values).length ? { version: BACKUP_PREFERENCES_VERSION, values } : null;
}
// Only a full (scope "all") backup carries preferences.
export function backupPreferencesForScope(scope, storage, options) {
  return scope === "all" ? encodeBackupPreferences(storage, options) : null;
}
// Only a full backup with schema 3 or newer yields preferences; v1/v2/legacy and partial backups yield null.
export function importedBackupPreferences(raw) {
  if (raw?.format !== BACKUP_FORMAT || !(Number(raw.schemaVersion) >= BACKUP_PREFERENCES_MIN_SCHEMA) || raw.scope !== "all") return null;
  return decodeBackupPreferences(raw.preferences);
}
// Replaces the allowlisted preference keys in `storage` with the valid decoded `envelope` values,
// clearing any allowlisted key omitted from `envelope.values` (unless keepMissing) and clamping reminder.enabled unless permission is granted.
export function applyBackupPreferences(storage, envelope, { suffix = "", permission, keepMissing = false } = {}) {
  const decoded = decodeBackupPreferences(envelope);
  if (!decoded || !storage || typeof storage.setItem !== "function") return false;
  for (const field of BACKUP_PREFERENCE_FIELDS) {
    const key = backupPreferenceStorageKey(field, suffix);
    if (Object.hasOwn(decoded.values, field.name)) {
      const value = field.name === "reminder"
        ? backupPrefEffectiveReminder(decoded.values[field.name], permission)
        : decoded.values[field.name];
      if (value === undefined) {
        try { storage.removeItem?.(key); } catch { /* storage unavailable */ }
        continue;
      }
      try { storage.setItem(key, field.write(value)); } catch { /* storage unavailable */ }
    } else if (!keepMissing) {
      try { storage.removeItem?.(key); } catch { /* storage unavailable */ }
    }
  }
  return true;
}
// For older page code from a cache, see the end of store.js.
export function restoreBackupPreferences(storage, snapshot, options = {}) {
  return applyBackupPreferences(storage, snapshot, options);
}
export const RESTORE_SAFETY_VERSION = 1;
export function createRestoreSafetySnapshot(currentState, storage, { suffix = "" } = {}) {
  return {
    version: RESTORE_SAFETY_VERSION,
    savedAt: Date.now(),
    state: cloneData(currentState),
    preferences: encodeBackupPreferences(storage, { suffix }),
  };
}
/* life-ledger-backup-preferences-end */
