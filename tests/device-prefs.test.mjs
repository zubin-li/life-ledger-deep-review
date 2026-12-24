// Device choices (core/device-prefs.js): written through one function, shared ones adopted after a pull.
// This runs as the local edition (no cloud address), where prefs never go into the records.
import test from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: key => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: key => store.delete(key),
};
const { setPref, sharedPrefs, adoptRemotePrefs } = await import("../core/device-prefs.js");
const { SYNCED_PREF_KEYS } = await import("../core/profile.js");

test("setPref stores and removes a choice; sharedPrefs lists only the shared keys that are set", () => {
  setPref("life-ledger-calendar-view", "heatmap");
  setPref("life-ledger-theme", "dark");
  assert.equal(localStorage.getItem("life-ledger-calendar-view"), "heatmap");
  assert.deepEqual(sharedPrefs(), { "life-ledger-calendar-view": "heatmap" });
  setPref("life-ledger-calendar-view", null);
  assert.equal(localStorage.getItem("life-ledger-calendar-view"), null);
  assert.deepEqual(sharedPrefs(), {});
});

test("the first upload leaves out an untouched default Today layout", () => {
  setPref("life-ledger-web-today-cards-v4", "[]");
  assert.deepEqual(sharedPrefs({ seed: true, defaultLayout: true }), {});
  assert.deepEqual(sharedPrefs({ seed: true, defaultLayout: false }), { "life-ledger-web-today-cards-v4": "[]" });
  setPref("life-ledger-web-today-cards-v4", null);
});

test("adoptRemotePrefs copies only shared string choices and reports a change once", () => {
  assert.ok(SYNCED_PREF_KEYS.includes("life-ledger-weather-city"));
  const remote = { "life-ledger-weather-city": "Berlin", "life-ledger-theme": "dark", "life-ledger-nav-order": 3 };
  store.delete("life-ledger-theme");
  assert.equal(adoptRemotePrefs(remote), true);
  assert.equal(localStorage.getItem("life-ledger-weather-city"), "Berlin");
  assert.equal(localStorage.getItem("life-ledger-theme"), null, "theme stays per device");
  assert.equal(localStorage.getItem("life-ledger-nav-order"), null, "non-strings are ignored");
  assert.equal(adoptRemotePrefs(remote), false);
  assert.equal(adoptRemotePrefs(null), false);
});
