// onClear() in ui/replace-records.js: how a feature with a store of its own is emptied after "Clear this device".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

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

// #139: "Clear this device" names every key that can hold records, also those another window wrote after this one
// started; the store then refuses the write instead of leaving them behind. Keys from the real public/state-store.js.
test("clearing this device names every record key, not only those this window has seen", async () => {
  const realm = { localStorage: settings, document: { readyState: "complete", getElementById: () => null }, console: { warn() {} } };
  realm.window = realm;
  vm.runInNewContext(readFileSync(new URL("../public/state-store.js", import.meta.url), "utf8"), realm);
  const recordKeys = realm.LifeLedgerStateStore.recordKeys;
  assert.ok(recordKeys?.includes("life-ledger-preview-demo-showcase-v1"), "the store names its record keys");
  let written = null;
  const { pageState } = await import("../ui/page.js");
  Object.assign(pageState, {
    STORAGE_KEY: "life-ledger-v1", RESTORE_SAFETY_KEY: "life-ledger-restore-safety-v1", LOCAL_BACKUP_KEY: "life-ledger-earlier-records",
    previewName: "", cloudMode: false, coreCloud: { pause: async () => true, resume() {} },
    // This window started before the sample was opened in another one: it only knows its own records.
    stateStorage: { backend: "indexeddb", keys: () => ["life-ledger-v1"], recordKeys, replaceAll: async build => { written = build(); return false; } },
  });
  Object.assign(globalThis.LifeLedgerCore, { restore: { droppedWithSample() {} } });
  globalThis.document = { querySelectorAll: () => [], body: {}, createElement: () => ({ setAttribute() {}, remove() {} }), documentElement: { append() {} } };
  globalThis.addEventListener = globalThis.removeEventListener = () => {};
  const { clearDevice } = await import("../ui/replace-records.js");
  await clearDevice();
  for (const key of recordKeys.filter(key => key !== MARK)) assert.equal(written[key], null, key);
  assert.equal(written[MARK], "1");
  assert.ok(!Object.keys(written).some(key => key.startsWith("life-ledger-wall") || key.startsWith("life-ledger-photos")), "photos are not records");
});
