import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import * as sync from "../core/sync.js";

const source = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const plain = value => JSON.parse(JSON.stringify(value));
function memory() { const values = new Map(); return { getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }; }
function cloudHarness(storage = memory()) {
  let state = { habits: [], logs: {}, meta: { updatedAt: 1 } };
  const context = {
    ...sync, stateStorage: storage, localStorage: memory(), sessionStorage: memory(),
    getState: () => state, replaceState: value => { state = value; },
    writeLocal: () => storage.setItem("records", JSON.stringify(state)), save() {}, connectSyncGate() {},
    BACKUP_FORMAT: "life-ledger-backup", BACKUP_SCHEMA_VERSION: 4, seed: { habits: [], logs: {} },
    cloneData: structuredClone, encodeBackupPreferences: () => undefined,
    cloudProvider: "cloudflare", cloudBaseConfigured: false, navigator: { onLine: true },
    setTimeout, clearTimeout, console,
    createPartCodec: () => ({ texts: () => ({}), core: value => value, hashes: async () => ({}),
      pack: value => JSON.stringify(value), url: () => "/api/state", unpack: value => value, remember() {}, noteUnchanged() {} }),
  };
  vm.createContext(context);
  vm.runInContext(source("core/cloud.js").replace(/^import[\s\S]*?;\n/gm, "").replace(/^export /gm, "")
    + "\nglobalThis.api = { mergeRemoteIntoLocal, readSyncBase, writeSyncBase, push, runtime };", context);
  return { context, api: context.api, get: () => state, set: value => { state = value; } };
}

test("P0 M2-3: first merge retains local and remote additions without a baseline", () => {
  const local = { habits: [], logs: { a: { note: "offline" } }, meta: { updatedAt: 1 } };
  const remote = { habits: [], logs: { b: { note: "cloud" } }, meta: { updatedAt: 999 } };
  assert.deepEqual(sync.mergeCloudStates(undefined, local, remote).logs, { a: { note: "offline" }, b: { note: "cloud" } });
});

test("P0 M2-6: failed record flush never advances the persisted merge baseline", async () => {
  const storage = memory(), h = cloudHarness(storage);
  const base = h.get();
  h.api.writeSyncBase(JSON.stringify(base));
  const failure = new Error("disk full");
  storage.flush = async () => failure;
  await assert.rejects(h.api.mergeRemoteIntoLocal({ ...base, logs: { b: { note: "remote" } } }), /disk full/);
  assert.deepEqual(plain(h.api.readSyncBase()), base);
  assert.deepEqual(JSON.parse(storage.getItem("records")).logs, { b: { note: "remote" } });
});

test("P0 M2-5: edits during conflict-copy flush survive adoption and retry", async () => {
  const storage = memory(), h = cloudHarness(storage);
  const base = structuredClone(h.get());
  h.api.writeSyncBase(JSON.stringify(base));
  h.set({ ...base, logs: { a: { note: "local" } }, meta: { updatedAt: 2 } });
  h.api.runtime.state.syncReady = true;
  let release, flushing;
  const began = new Promise(resolve => { flushing = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  let first = true;
  storage.flush = async () => { if (first) { first = false; flushing(); await gate; } return null; };
  let calls = 0;
  h.context.fetch = async () => ++calls === 1
    ? { status: 409, json: async () => ({ revision: 1, payload: { ...base, logs: { a: { note: "remote replacement" }, b: { note: "remote" } }, meta: { updatedAt: 999 } } }) }
    : { status: 200, ok: true, json: async () => ({ revision: 2 }) };
  const pushing = h.api.push({ force: true });
  await began;
  h.get().logs.c = { note: "typed while flushing" };
  h.get().logs.a.note = "local typed later";
  h.get().meta.updatedAt = 4;
  release();
  assert.equal(await pushing, true);
  assert.deepEqual(plain(h.get().logs), { a: { note: "local typed later" }, b: { note: "remote" }, c: { note: "typed while flushing" } });
  h.api.runtime.clearPendingPushTimer();
});

test("P0 M2-2: cloud-hosted demo uses local transport and separate recovery/focus keys", () => {
  const context = { location: { search: "?local-preview=demo-showcase-v1" }, URLSearchParams,
    LIFE_LEDGER_DEPLOYMENT_MODE: "cloudflare", LifeLedgerCloudBase: { deploymentConfig() { throw new Error("demo must not contact adapter"); } } };
  vm.createContext(context);
  vm.runInContext(source("core/config.js").replace(/^export /gm, "")
    + "\nglobalThis.result = { cloudProvider, hostedCloudMode, STORAGE_KEY, RESTORE_SAFETY_KEY, FOCUS_ACTIVE_KEY };", context);
  assert.equal(context.result.cloudProvider, "local");
  assert.equal(context.result.hostedCloudMode, false);
  assert.match(context.result.STORAGE_KEY, /preview/);
  assert.match(context.result.RESTORE_SAFETY_KEY, /demo-showcase-v1$/);
  assert.match(context.result.FOCUS_ACTIVE_KEY, /demo-showcase-v1$/);
});

test("P0 M7-1: Android close failure rejects export without success toast", async () => {
  const text = source("ui/backup.js");
  const fn = text.slice(text.indexOf("export async function exportAndroidJsonBackup"), text.indexOf("export async function exportAndroidMediaBackup")).replace(/^export /, "");
  const events = [];
  const context = { TextEncoder, tr: key => key, showToast: () => events.push("toast"),
    window: { LifeLedgerAndroidBackup: { pickExport: async () => ({ uri: "mock" }) } },
    androidWriteSink: async () => ({ write: async () => events.push("write"), close: async () => { events.push("close"); throw new Error("close failed"); } }) };
  vm.createContext(context); vm.runInContext(fn, context);
  await assert.rejects(context.exportAndroidJsonBackup({}, "backup.json"), /close failed/);
  assert.equal(events.includes("write"), true);
  assert.equal(events.includes("toast"), false);
});

test("P0 M1-2: static assets route the deployment mode script through the Worker", () => {
  const routes = JSON.parse(source("wrangler.jsonc")).assets.run_worker_first;
  assert.equal(routes.includes("/deployment-mode.js"), true);
  assert.equal(routes.includes("/api/*"), true);
});

test("P0 M6-23/M5-32: stale editors keep remote changes and new input", async () => {
  const { reconcileTextEdit: edit } = await import("../core/text-edit.js");
  assert.equal(edit("before", "before!", "before from phone"), "before from phone!");
  assert.equal(edit("before", "local replacement", "remote replacement"), "remote replacement\n\nlocal replacement");
  assert.equal(edit("before", "", "remote replacement"), "remote replacement");
  assert.equal(edit("before", "changed", "before"), "changed");
  // The owner's browser case: typing "Typing now", a sync replaces it, then "!" — keep both, typed text intact.
  assert.equal(edit("Typing now", "Typing now!", "Remote copy"), "Remote copy\n\nTyping now!");
  // A sync echo of this editor's own earlier save is not a remote edit: nothing duplicated, nothing deleted.
  assert.equal(edit("Typing now", "Typing now!", "Typing no", ["Typing n", "Typing no", "Typing now"]), "Typing now!");
  // Phone appended a sentence to the same note while the Mac kept typing at the end.
  assert.equal(edit("Day", "Day, Mac", "Day. Phone"), "Day. Phone, Mac");
  assert.equal(edit("Day.", "Day. Mac", "Day. Phone"), "Day. Phone Mac");
  assert.equal(edit("", "Mac", "Phone"), "Phone\n\nMac");
});

test("P0 M5-32: every diary editor shares one echo-aware input step", async () => {
  const { syncEditorInput } = await import("../core/text-edit.js");
  const field = { value: "Typing", dataset: { baseline: "" }, selectionStart: 6, selectionEnd: 6, setSelectionRange() {} };
  assert.equal(syncEditorInput(field, ""), "Typing");
  field.value = "Typing now";
  assert.equal(syncEditorInput(field, "Typing"), "Typing now");
  field.value = "Typing now!";
  assert.equal(syncEditorInput(field, "Typing"), "Typing now!", "a late echo of an own older save is not a remote edit");
  field.value = "Typing now!?";
  assert.equal(syncEditorInput(field, "Remote copy"), "Remote copy\n\nTyping now!?");
  assert.equal(field.value, "Remote copy\n\nTyping now!?");
  for (const file of ["ui/views/DayDrawer.jsx", "ui/views/TimelineDay.jsx", "ui/views/DailyToolCard.jsx"]) {
    assert.match(source(file), /syncEditorInput\(field, getLog\(date\)\.note\)/, file);
  }
});

test("P0 M2-10: failed undo preserves safety copy and archives post-restore edits", async () => {
  const text = source("ui/backup.js");
  const start = text.indexOf("export async function undoLastRestore");
  const end = text.indexOf("\nexport ", start + 1);
  const fn = text.slice(start, end < 0 ? text.indexOf("\n\n", text.indexOf("\n}\n", start)) : end).replace(/^export /, "");
  const storage = memory();
  const previous = { habits: [], logs: { a: { note: "before" } } };
  storage.setItem("safety", JSON.stringify(previous));
  storage.flush = async () => null;
  let current = { habits: [], logs: { b: { note: "written after restore" } } }, toasted = false;
  const context = {
    pageState: { RESTORE_SAFETY_KEY: "safety", stateStorage: storage, coreStore: {
      replaceState: value => { current = value; }, save() {}, writeLocal() { throw new Error("disk full"); },
    } },
    readData: () => current, localStorage: memory(), isRecord: value => value && typeof value === "object" && !Array.isArray(value),
    importedPayload: data => ({ data }), keepCloudWallMedia: data => data,
    createRestoreSafetySnapshot: state => ({ state: structuredClone(state) }),
    languageText: (zh, en) => en, inTurn: step => step(), isDemoWorkspaceActive: () => false,
    window: { LifeLedgerViews: { render() {} } }, console: { warn() {} },
    showToast: () => { toasted = true; },
  };
  vm.createContext(context); vm.runInContext(fn, context);
  await context.undoLastRestore();
  assert.deepEqual(JSON.parse(storage.getItem("safety")), previous);
  assert.equal(JSON.parse(storage.getItem("safety-history"))[0].state.logs.b.note, "written after restore");
  assert.equal(toasted, true, "failed undo is visible");
});

test("P0 review: fresh starter habits do not resurrect cloud deletions", async () => {
  const h = cloudHarness();
  h.context.seed.habits = [{ id: "starter", versions: [] }];
  h.set({ habits: structuredClone(h.context.seed.habits), logs: { a: { note: "offline note" } }, meta: { updatedAt: 0 } });
  await h.api.mergeRemoteIntoLocal({ habits: [], logs: { b: { note: "cloud note" } }, meta: { updatedAt: 10 } });
  assert.deepEqual(plain(h.get().habits), []);
  assert.deepEqual(plain(h.get().logs), { a: { note: "offline note" }, b: { note: "cloud note" } });
  // A diary entry written before the first sync must not make untouched starter habits authoritative.
  const used = cloudHarness();
  used.context.seed.habits = [{ id: "starter", versions: [] }];
  used.set({ habits: structuredClone(used.context.seed.habits), logs: { a: { note: "offline note" } }, meta: { updatedAt: 5 } });
  await used.api.mergeRemoteIntoLocal({ habits: [], logs: {}, meta: { updatedAt: 10 } });
  assert.deepEqual(plain(used.get().habits), []);
});

test("P0 review: ordinary typing never reassigns the DOM value or moves its caret", async () => {
  const { setEditorText } = await import("../core/text-edit.js");
  let value = "a1b", writes = 0, selection;
  const field = { get value() { return value; }, set value(text) { writes++; value = text; },
    selectionStart: 2, selectionEnd: 2, selectionDirection: "none", setSelectionRange(...args) { selection = args; } };
  field.ownerDocument = { activeElement: null };
  setEditorText(field, "a2b");
  assert.equal(selection, undefined, "an unfocused field never gets a caret (Safari would focus it)");
  value = "a1b"; writes = 0;
  field.ownerDocument.activeElement = field;
  setEditorText(field, "a1b");
  assert.equal(writes, 0);
  assert.equal(selection, undefined);
  setEditorText(field, "remote a1b");
  assert.deepEqual(selection, [9, 9, "none"]);
});

test("P0 M2-34: clearing records preserves wall databases and never schedules a media wipe", async () => {
  const text = source("ui/profile-settings.js");
  const start = text.indexOf("export async function clearLocalRecords");
  const fn = text.slice(start, text.indexOf("\nexport ", start + 1)).replace(/^export /, "");
  const storage = memory(), preferences = new Map();
  storage.setItem("life-ledger-v1", "fictional-records");
  let removedDatabases = 0, confirmation = "";
  const context = {
    pageState: { stateStorage: storage, KEEP_ON_CLEAR: new Set(), LOCAL_EDITION_KEY: "edition" },
    languageText: (zh, en) => en, window: { appConfirm: async message => { confirmation = message; return true; } },
    lifeLedgerStorageKeys: () => ["life-ledger-v1"], setPref: (key, value) => preferences.set(key, value),
    demoDismissedStorageKey: () => "dismissed", reloadAfterSave() {}, isDemoWorkspaceActive: () => false, async endSample() {},
    indexedDB: { deleteDatabase() { removedDatabases++; } },
  };
  vm.createContext(context); vm.runInContext(fn, context);
  await context.clearLocalRecords();
  assert.equal(storage.getItem("life-ledger-v1"), null);
  assert.equal(removedDatabases, 0);
  assert.equal(preferences.get("edition"), "records-cleared");
  assert.match(confirmation, /not included in backups/);
});

test("P0 review: actual edit handler uses stored FX and rejects missing-rate amount edits", () => {
  const text = source("ui/views/MoneySheets.jsx");
  const edit = text.slice(text.indexOf("export function EditSheet"));
  const start = edit.indexOf("  const save = e => {");
  assert.ok(start >= 0);
  const fn = edit.slice(start, edit.indexOf("\n  const remove", start)).replace("const save =", "globalThis.editSave =");
  const root = {};
  vm.runInNewContext(source("core/ledger-core.js"), { globalThis: root });
  let patch, error = "";
  const ledger = { categories: [{ id: "expense", kind: "expense" }] };
  const context = {
    tx: { id: "small", amountMinor: 0, originalAmountMinor: -1, originalCurrency: "JPY", fxRate: 0.006, categoryId: "expense", date: "2026-10-01" },
    category: "expense", core: () => ({ parseAmountToken: root.LifeLedgerLedger.parseAmountToken,
      updateTransaction: (_ledger, _id, next) => { patch = next; return { ledger }; } }),
    ledgerState: () => ledger, setError: text => { error = text; }, t: (zh, en) => en,
    ctx: {}, commit() {}, closeSheet() {}, render() {},
  };
  vm.createContext(context); vm.runInContext(fn, context);
  const form = amount => ({ elements: { amount: { value: amount }, date: { value: "2026-10-01" }, note: { value: "note only" }, merchantName: { value: "Cafe", defaultValue: "Cafe" } } });
  context.editSave({ preventDefault() {}, currentTarget: form("0.01") });
  assert.equal(patch.amountMinor, 0, "unchanged original preserves the exact booked zero");
  context.editSave({ preventDefault() {}, currentTarget: form("100.00") });
  assert.equal(patch.amountMinor, -60, "uses stored rate rather than a zero rounded ratio");
  patch = undefined; context.tx.fxRate = 0;
  context.editSave({ preventDefault() {}, currentTarget: form("100.00") });
  assert.equal(patch, undefined);
  assert.match(error, /no reliable exchange rate/);
});
