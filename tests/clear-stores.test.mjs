// onClear() in ui/replace-records.js: how a feature with a store of its own is emptied after "Clear this device".
import test from "node:test";
import assert from "node:assert/strict";

const values = new Map();
// Like the browser's: its keys are its own properties.
const settings = globalThis.localStorage = Object.create({ getItem(key) { return this[key] ?? null; }, setItem(key, value) { this[key] = value; }, removeItem(key) { delete this[key]; } });
globalThis.window = globalThis;
globalThis.LifeLedgerCore = {
  store: { stateStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key), flush: async () => null } },
  config: { KEEP_ON_CLEAR: new Set(["life-ledger-theme"]), LOCAL_BACKUP_KEY: "life-ledger-earlier-records" },
  profile: { PROFILE_KEY: "life-ledger-device-profile" },
  devicePrefs: { setPref: (key, value) => settings.setItem(key, value) },
};
const { clearPending, finishClear, onClear } = await import("../ui/replace-records.js");
const MARK = "life-ledger-clearing", SAMPLE_MARK = "life-ledger-clearing-demo-showcase-v1";
const calls = [];
let fails = false;
onClear(async () => { calls.push("drafts"); if (fails) throw new Error("blocked"); });

test("without a clear nothing is emptied", () => {
  assert.equal(clearPending(), false);
  assert.deepEqual(calls, []);
});

test("a store that could not be emptied is tried again at the next start", async () => {
  fails = true;
  values.set(MARK, "1");
  assert.equal(clearPending(), true);
  settings.setItem("life-ledger-week-collapsed", "[]");
  assert.equal(await finishClear(), true, "settings went: the page is loaded once more");
  assert.deepEqual([calls.length, values.get(MARK), "life-ledger-week-collapsed" in settings], [1, "2", false]);
  fails = false;
  assert.equal(await finishClear(), false, "and not again");
  assert.deepEqual([calls.length, values.has(MARK)], [2, false]);
});

test("clearing the sample does not touch the stores of the real workspace", async () => {
  values.set(SAMPLE_MARK, "1");
  await finishClear();
  assert.deepEqual([calls.length, values.size], [2, 0]);
});
