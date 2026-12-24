// Life Ledger data core: device choices kept in localStorage (theme, language, calendar view, Today layout …).
// In the cloud edition the shared ones (profile.SYNCED_PREF_KEYS) also travel with the records under
// state.prefs as the raw stored strings, so every device looks the same (user 10/28); theme, font and
// language stay per device. The local edition never writes prefs into the records.
import { SYNCED_PREF_KEYS } from "./profile.js";
import { cloudMode } from "./cloud.js";
import { getState, update } from "./store.js";

const storage = () => globalThis.localStorage;

// The shared choices as stored on this device. seed: the first upload — an untouched default Today layout is
// not a choice, so it is left out (defaultLayout: the layout is still the default).
export function sharedPrefs({ seed = false, defaultLayout = false } = {}) {
  const prefs = {};
  for (const key of SYNCED_PREF_KEYS) {
    const value = storage().getItem(key);
    if (value == null) continue;
    if (seed && key === "life-ledger-web-today-cards-v4" && defaultLayout) continue;
    prefs[key] = value;
  }
  return prefs;
}

export function notePrefChange() {
  if (!cloudMode || !getState()) return;
  update(state => { state.prefs = sharedPrefs(); });
}

// Write one choice (null removes it); shared ones are saved into the records right away. False when the device
// refused the write (storage full or blocked): the choice then lasts this session only.
export function setPref(key, value) {
  try {
    if (value == null) storage().removeItem(key);
    else storage().setItem(key, String(value));
  } catch { return false; }
  if (SYNCED_PREF_KEYS.includes(key)) notePrefChange();
  return true;
}

// After a pull: copy the record's shared choices onto this device. Returns whether anything changed.
export function adoptRemotePrefs(remote) {
  if (!remote || typeof remote !== "object") return false;
  let changed = false;
  for (const key of SYNCED_PREF_KEYS) {
    if (typeof remote[key] === "string" && storage().getItem(key) !== remote[key]) {
      try { storage().setItem(key, remote[key]); changed = true; } catch { /* keep the local value */ }
    }
  }
  return changed;
}
