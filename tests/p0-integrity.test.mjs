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
  const context = { location: { search: "?mode=cloudflare&local-preview=demo-showcase-v1" }, URLSearchParams,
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
    window: { LifeLedgerViews: { render() {} } }, console: { warn() {} },
    showToast: () => { toasted = true; },
  };
  vm.createContext(context); vm.runInContext(fn, context);
  await context.undoLastRestore();
  assert.deepEqual(JSON.parse(storage.getItem("safety")), previous);
  assert.equal(JSON.parse(storage.getItem("safety-history"))[0].state.logs.b.note, "written after restore");
  assert.equal(toasted, false);
});
