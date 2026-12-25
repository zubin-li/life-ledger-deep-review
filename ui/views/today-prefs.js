// Device choices of the Today cards in localStorage; the demo preview workspace keeps its own copies (suffix).
// Shared choices (profile.SYNCED_PREF_KEYS) travel with the records in the cloud edition (core/device-prefs.js).
export const NS = () => { const preview = new URLSearchParams(globalThis.location?.search).get("local-preview"); return preview ? `-preview-${preview}` : ""; };
export const readPref = key => { try { return JSON.parse(localStorage.getItem(key + NS())); } catch { return null; } };
export const savePref = (key, value) => globalThis.LifeLedgerCore.devicePrefs.setPref(key + NS(), JSON.stringify(value));
