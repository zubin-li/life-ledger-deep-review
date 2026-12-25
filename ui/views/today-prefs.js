// Device choices of the Today cards in localStorage; the demo preview workspace keeps its own copies (suffix).
// Shared choices (profile.SYNCED_PREF_KEYS) travel with the records in the cloud edition (core/device-prefs.js).
export const NS = () => { const preview = new URLSearchParams(globalThis.location?.search).get("local-preview"); return preview ? `-preview-${preview}` : ""; };
export const readPref = key => { try { return JSON.parse(localStorage.getItem(key + NS())); } catch { return null; } };
// Choices listed in LifeLedgerPrefs (layout, city, palette, habit shown) are pushed to the cloud right away.
export function savePref(key, value) {
  globalThis.LifeLedgerCore.devicePrefs.setPref(key + NS(), JSON.stringify(value));
  if (!NS() && globalThis.LifeLedgerPrefs?.keys().includes(key)) globalThis.LifeLedgerPrefs.changed();
}
// The demo preview keeps its own media and settings; other page code (backups, photo stores) reads the suffix here.
globalThis.LifeLedgerStorageSuffix = NS();
