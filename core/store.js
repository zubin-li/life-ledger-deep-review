// The one owner of the application state. Every view reads it here and changes it through update()/save();
// a save writes this device's copy, queues the cloud upload (core/cloud.js) and notifies every subscriber.
import {
  STORAGE_KEY, STARTER_PACK_VERSION, LEGACY_STARTER_HABIT_IDS, CURRENT_STARTER_HABIT_IDS,
  cloneData, seed, requestedMode, cloudBaseConfigured,
} from "./config.js";
import { snapshot, joined, stamp, withOwnTimes } from "./times.js";

// The state and other full-copy keys live in IndexedDB via state-store.js (no ~5 MB cap); small prefs stay in localStorage.
export const stateStorage = globalThis.LifeLedgerStateStore || globalThis.localStorage;

export function migrateLocalStarterPack(stored) {
  if (requestedMode === "cloudflare" || cloudBaseConfigured) return stored;
  if ((stored.meta?.starterPackVersion || 0) >= STARTER_PACK_VERSION) return stored;

  const habits = Array.isArray(stored.habits) ? stored.habits : [];
  const ids = new Set(habits.map(habit => habit.id));
  const legacyCount = [...LEGACY_STARTER_HABIT_IDS].filter(id => ids.has(id)).length;
  const alreadyCurrent = [...CURRENT_STARTER_HABIT_IDS].some(id => id !== "strength" && ids.has(id));
  const meta = { ...(stored.meta || {}), starterPackVersion: STARTER_PACK_VERSION };

  // Starter habits with check-ins are the user's own history, never a set to swap (#112).
  const used = Object.values(stored.logs || {}).some(log => Array.isArray(log?.completed) && log.completed.some(id => LEGACY_STARTER_HABIT_IDS.has(id)));

  if (legacyCount < 3 || alreadyCurrent || used) return { ...stored, meta };

  const customHabits = habits.filter(habit => !LEGACY_STARTER_HABIT_IDS.has(habit.id));
  return {
    ...stored,
    habits: [...cloneData(seed.habits), ...customHabits],
    meta: { ...meta, updatedAt: Date.now() },
  };
}

export function loadState() {
  try {
    const stored = JSON.parse(stateStorage.getItem(STORAGE_KEY));
    if (!stored?.habits) return { ...cloneData(seed), meta: { updatedAt: 0, starterPackVersion: STARTER_PACK_VERSION } };
    const hydrated = { ...cloneData(seed), ...stored, dailyGoals: stored.dailyGoals || {}, weeklyGoals: stored.weeklyGoals || {}, longTermGoals: stored.longTermGoals || [], weeklyOutputs: stored.weeklyOutputs || {}, weeklyReviews: stored.weeklyReviews || {} };
    const migrated = migrateLocalStarterPack(hydrated);
    // A failed write-back (storage full) must not throw away what was just read: the app would open empty and
    // the next successful save would replace the real data with that empty state (M2-13).
    if (migrated !== hydrated) {
      try { stateStorage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch { /* written by the next save */ }
    }
    return migrated;
  } catch {
    return { ...cloneData(seed), meta: { updatedAt: 0, starterPackVersion: STARTER_PACK_VERSION } };
  }
}

let state = withOwnTimes(loadState());
// The records as of the last save, in pieces: what the next save is compared with (core/times.js).
let seen = snapshot(state);
let revision = 0;
const listeners = new Set();
// Set by core/cloud.js: decides whether a save counts as a new edit and queues the upload.
let syncGate = { shouldTouchUpdatedAt: () => true, afterLocalSave() {} };
let onSaveError = error => console.error("Life Ledger: saving on this device failed", error);

export function getState() { return state; }
export function getRevision() { return revision; }
// Replaces the whole state without saving (loading, merging a cloud copy, restoring a backup).
export function replaceState(next) { state = withOwnTimes(next); seen = snapshot(state); }
// The app tidying one part of the records in memory is no edit of the user's: nothing is saved, and a time
// stays only with a record that merely got missing fields. `change` puts a new value in state[part]; it must not edit
// the old one in place.
export function tidy(part, change) {
  const was = state[part];
  change(state);
  // Money tidies at every drawing and mostly changes nothing: comparing costs a fraction of noting.
  if (sameData(was, state[part])) return;
  // Only the tidied part: a change of anything else that is not saved yet is still noted by its save.
  try { seen = stamp(state, seen, null, part); }
  catch (error) { console.warn("Life Ledger: change times were not noted", error); }
}
const sameData = (a, b) => a === b || (a !== null && b !== null && typeof a === "object" && typeof b === "object"
  && Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length
  && Object.keys(a).every(key => Object.hasOwn(b, key) && sameData(a[key], b[key])));
// The times are an extra: where the storage has no room for them, the records are written without.
function write(text) {
  try { stateStorage.setItem(STORAGE_KEY, text); }
  catch (error) {
    if (state.times === undefined) throw error;
    writeLocal({ times: false });
  }
}
export function writeLocal({ times = true } = {}) {
  if (times) return write(JSON.stringify(state));
  const { times: _, ...rest } = state;
  stateStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
}
// A save: notes when the records changed (minute; null: the changes are not the user's) and writes the same text
// as writeLocal(), put together from the pieces that noting already made.
function writeNoted(minute) {
  let text;
  try {
    seen = stamp(state, seen, minute);
    text = joined(seen);
  } catch (error) {
    // Noting must never keep the records from being saved: they are written without it, and the next save is
    // compared with them.
    console.warn("Life Ledger: change times were not noted", error);
    text = JSON.stringify(state);
    seen = snapshot(state);
  }
  write(text);
}
export function subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
export function notify() { revision++; listeners.forEach(listener => listener(state)); }
export function connectSyncGate(gate) { syncGate = gate; }
export function onLocalSaveError(handler) { onSaveError = handler; }
stateStorage.onError?.(error => onSaveError(error));

let persistenceRequested = false;
async function requestPersistentStorage() {
  if (persistenceRequested || globalThis.location?.protocol === "file:" || !globalThis.navigator?.storage?.persist) return;
  persistenceRequested = true;
  try {
    if (!await navigator.storage.persisted?.()) await navigator.storage.persist();
  } catch (error) {
    console.warn("Persistent storage request was not granted", error);
  }
}

// options: skipCloud (do not upload), preserveUpdatedAt / bumpUpdatedAt (see createCloudSyncRuntime).
let lastSaveOk = true;
// False after a save this device could not write (storage full): callers must not report "saved" (M4-13).
export function lastSaveSucceeded() { return lastSaveOk; }

export function save(options = {}) {
  globalThis.LifeLedgerLedger?.invalidateReadCache();
  const priorUpdatedAt = state.meta?.updatedAt || 0;
  const touchUpdatedAt = syncGate.shouldTouchUpdatedAt(options);
  state.meta = { ...(state.meta || {}), updatedAt: touchUpdatedAt ? Date.now() : priorUpdatedAt };
  lastSaveOk = true;
  try { writeNoted(options.preserveUpdatedAt ? null : Math.floor(Date.now() / 60_000)); }
  catch (error) { lastSaveOk = false; onSaveError(error); }
  requestPersistentStorage();
  syncGate.afterLocalSave(options);
  notify();
  return lastSaveOk;
}

// The write path for views: change the state inside `change`, then it is saved, synced and broadcast.
export function update(change, options) {
  const result = change(state);
  save(options);
  return result;
}

// ---- For page code of 2.3.10 and earlier that a cache still serves next to this file. Nothing here calls it: whole
// records are replaced by ui/replace-records.js. Delete it, with restoreBackupPreferences in preferences.js and the
// text backup.mediaRestoring in i18n.js, in the release after the first one that has ui/replace-records.js.
export async function restoreEarlierRecords({ backupKey, safetyKey, keys }) {
  if (stateStorage.getItem(safetyKey)) throw new Error("restore-safety-already-exists");
  stateStorage.setItem(safetyKey, JSON.stringify(state));
  const error = await stateStorage.flush?.();
  if (error) throw error;
  for (const [key, value] of Object.entries(keys)) stateStorage.setItem(key, value);
  const writeError = await stateStorage.flush?.();
  if (writeError) throw writeError;
  stateStorage.removeItem(backupKey);
}

export function removeRestoreSafety(key) { stateStorage.removeItem(key); }
