// The times are an extra: on CloudBase, which takes a limited number of characters, they never keep the records from
// being uploaded. The real adapter with a made-up database; records are fictional.
import test from "node:test";
import assert from "node:assert/strict";

const values = new Map();
globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.location = { search: "" };
globalThis._tcbEnv = { LIFE_LEDGER_SYNC_PROVIDER: "cloudbase", TCB_ENV_ID: "example-env", TCB_ACCESS_KEY: "public-key" };
let held = null, uploads = 0;
const collection = {
  where: () => ({ limit: () => ({ get: async () => ({ data: held ? [clone(held)] : [] }) }) }),
  doc: () => ({ update: async next => { uploads += 1; held = { ...held, ...clone(next) }; } }),
  add: async next => { uploads += 1; held = { _id: "1", ...clone(next) }; return { id: "1" }; },
};
const session = { user: { id: "user" }, session: { access_token: "example" } };
globalThis.cloudbase = { init: () => ({ auth: { getSession: async () => ({ data: session, error: null }) }, database: () => ({ collection: () => collection }) }) };
let minute = 1;
Date.now = () => minute * 60_000;
const clone = value => JSON.parse(JSON.stringify(value));

await import("../public/cloudbase-sync.js");
await import("../core/ledger-core.js");
const store = await import("../core/store.js");
const cloud = await import("../core/cloud.js");
const { timeOf } = await import("../core/times.js");
const { cloudProvider, seed } = await import("../core/config.js");
const D = "2026-12-31", NOTE = ["logs", "2026-12", "-31", "note"], MAX = 2_000_000;
const said = [];
cloud.connect({ status: (_mode, key) => said.push(key) });
const edit = (when, change) => { minute = when; store.update(change); cloud.runtime.clearPendingPushTimer(); };
const pull = async () => { assert.equal((await cloud.pull()).outcome, "loaded"); cloud.runtime.clearPendingPushTimer(); };
const length = records => JSON.stringify(records).length;
// A device whose records, with their times, are `over` characters longer than CloudBase takes.
async function device(over) {
  held = null;
  cloud.writeSyncBase("");
  store.replaceState({ ...clone(seed), logs: { [D]: { completed: [], note: "first" } }, meta: { updatedAt: 1 } });
  await cloud.pull(); // nothing there yet: the first upload
  cloud.runtime.clearPendingPushTimer();
  edit(600, s => { s.logs[D] = { ...s.logs[D], note: "n" }; s.reviews[2026] = "r"; });
  edit(610, s => { s.reviews[2026] = "r".repeat(MAX + over - length(s) - 50); });
  const { meta } = store.getState(); // has no times, so this does not change their length
  meta.filler = "";
  meta.filler = "x".repeat(MAX + over - length(store.getState()));
  assert.equal(length(store.getState()), MAX + over);
  uploads = 0;
  said.length = 0;
}

test("records that are too long only with their times go up without them, once, and this device keeps them", async () => {
  assert.equal(cloudProvider, "cloudbase");
  await device(1);
  assert.equal(await cloud.push(), true);
  assert.equal(said.at(-1), "save.cloudSaved");
  assert.equal(held.payload.times, undefined);
  assert.equal(held.payload.logs[D].note, "n");
  for (let round = 0; round < 3; round++) {
    await pull();
    assert.equal(cloud.runtime.state.dirty, false, "nothing is left to upload");
  }
  assert.equal(uploads, 1);
  assert.equal(timeOf(store.getState(), NOTE), 600);

  // Another device: what it holds the same keeps its own time, what it takes over has none.
  const here = clone(store.getState());
  const other = { ...clone(here), logs: { [D]: { completed: [], note: "older" } } };
  for (const [records, time] of [[here, 600], [other, undefined]]) {
    cloud.writeSyncBase(JSON.stringify(records));
    store.replaceState(clone(records));
    await pull();
    assert.equal(store.getState().logs[D].note, "n");
    assert.equal(timeOf(store.getState(), NOTE), time);
  }
  // Shorter again: the times travel along with the next edit.
  edit(700, s => { s.reviews[2026] = "short"; });
  assert.equal(await cloud.push(), true);
  assert.equal(timeOf(held.payload, ["reviews", "2026"]), 700);
});

test("records that just fit take their times along; too long without them as well is still an error", async () => {
  await device(0);
  assert.equal(await cloud.push(), true);
  assert.equal(timeOf(held.payload, NOTE), 600);
  await device(1000);
  const warn = console.warn;
  console.warn = () => {};
  try { assert.equal(await cloud.push(), false); } finally { console.warn = warn; }
  assert.equal(said.at(-1), "save.networkRetry");
  assert.equal(uploads, 0);
  cloud.runtime.clearPendingPushTimer();
});

test.after(() => setImmediate(() => process.exit()));
