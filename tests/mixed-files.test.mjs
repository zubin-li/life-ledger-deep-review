// Page code of 2.3.10 and earlier, served from a cache next to this core, still finds what it calls (core/store.js, end).
// Goes with those functions in the release after the first one that has ui/replace-records.js.
import test from "node:test";
import assert from "node:assert/strict";

const values = new Map();
globalThis.LifeLedgerStateStore = { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, String(value)); }, removeItem: key => { values.delete(key); }, flush: async () => null };
globalThis.localStorage = globalThis.LifeLedgerStateStore;
const [store, preferences, { i18n }] = await Promise.all(["store", "preferences", "i18n"].map(name => import(`../core/${name}.js`)));
const RECORD = "life-ledger-v1", UNDO = "life-ledger-restore-safety-v1", EARLIER = "life-ledger-earlier-records";

test("earlier records: the current ones are kept for undo, and an undo copy that waits is not replaced", async () => {
  const keys = { [RECORD]: '{"habits":[],"logs":{"2026-01-01":{"note":"earlier"}}}' };
  values.set(EARLIER, "bag");
  await store.restoreEarlierRecords({ backupKey: EARLIER, safetyKey: UNDO, keys });
  assert.deepEqual([values.get(RECORD), values.has(EARLIER), JSON.parse(values.get(UNDO)).habits.length > 0], [keys[RECORD], false, true]);
  await assert.rejects(store.restoreEarlierRecords({ backupKey: EARLIER, safetyKey: UNDO, keys }), /already-exists/);
  store.removeRestoreSafety(UNDO);
  assert.equal(values.has(UNDO), false);
});

test("the settings of an undo copy come back, and those it lacks go", () => {
  values.clear();
  values.set("life-ledger-font", "serif");
  assert.equal(preferences.restoreBackupPreferences(localStorage, { version: 1, values: { theme: "dark" } }), true);
  assert.deepEqual([...values], [["life-ledger-theme", "dark"]]);
});

test("the text on the restore button is there in all three languages", () => {
  for (const lang of ["zh", "en", "de"]) assert.equal(typeof i18n[lang].backup.mediaRestoring, "string", lang);
});
