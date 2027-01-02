// The sync baseline (the cloud copy a device last agreed with) where a browser has little room: two devices run the
// shipped data core (public/core.js) against the real cloud storage code, one of them with a localStorage that takes a
// limited number of characters and no IndexedDB. Every limit at which something fits or does not is tried. Fictional.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";
import { parseHaveParts, readStateRow, writeStateRow } from "../src/state-store.js";

const read = name => fs.readFileSync(new URL(name, import.meta.url), "utf8"), plain = value => JSON.parse(JSON.stringify(value));
const CORE = new vm.Script(read("../public/core.js"));
const RECORDS = "life-ledger-v1", BASE = "life-ledger-sync-base-v1", DAY = "2026-12-31", OTHER = "2026-12-30", LONG = "Written on A. ".repeat(20);

function cloudflare() {
  const raw = new DatabaseSync(":memory:");
  raw.exec(read("./fakecloud/fakecloud-stub/schema-qa.sql"));
  const db = { prepare: sql => ({ bind: (...args) => ({ first: async () => raw.prepare(sql).get(...args) ?? null, run: async () => raw.prepare(sql).run(...args) }) }) };
  return async (url, options = {}) => {
    const have = parseHaveParts(new URL(url, "http://cloud.test/").searchParams.get("have"));
    const result = options.method === "PUT" ? await writeStateRow(db, "k", JSON.parse(options.body), have) : await readStateRow(db, "k", have);
    return { status: result.status, ok: result.status === 200, json: async () => plain(result.body) };
  };
}

let clock = Date.UTC(2026, 11, 1);
function device(cloud, more = {}, values = new Map()) {
  const length = key => (values.has(key) ? key.length + values.get(key).length : 0);
  const d = { limit: Infinity, online: true, values, used: () => [...values.keys()].reduce((sum, key) => sum + length(key), 0) };
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    removeItem: key => { values.delete(key); },
    setItem(key, value) {
      if (d.used() - length(key) + key.length + String(value).length > d.limit) throw new Error("QuotaExceededError");
      values.set(key, String(value));
    },
  };
  // A page load: everything in memory is new, the storage stays. Timers never fire: each sync is a step of the test.
  d.load = () => {
    const realm = vm.createContext({ ...more, localStorage, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: "?mode=cloudflare" }, navigator: { onLine: true },
      fetch: (...args) => (d.online ? cloud(...args) : Promise.reject(new Error("offline"))), URL, URLSearchParams, TextEncoder, crypto: globalThis.crypto,
      console: { ...console, warn() {} }, setTimeout: () => 0, clearTimeout() {}, now: () => (clock += 60_000) });
    vm.runInContext("globalThis.window = globalThis; Date.now = now", realm);
    CORE.runInContext(realm);
    d.core = realm.LifeLedgerCore;
    d.core.store.onLocalSaveError(() => {});
    d.core.cloud.connect({ status: (_mode, key) => { d.said = key; } });
  };
  d.note = (day = DAY) => d.core.store.getState().logs[day]?.note;
  d.write = (note, day = DAY) => { d.core.store.update(data => { data.logs[day] = { ...data.logs[day], completed: [], note }; }); return d.core.store.lastSaveSucceeded(); };
  d.sync = () => d.core.cloud.reconnect();
  d.load();
  return d;
}
const times = d => JSON.stringify(d.core.store.getState().times ?? {}).length + 9; // with their name
async function synced() {
  const cloud = cloudflare(), a = device(cloud), b = device(cloud);
  a.write("");
  a.write("x".repeat(3000), "2026-11-01");
  for (const d of [a, a, b]) await d.sync();
  return [a, b];
}
// From too little room for the records alone to enough for everything.
async function limits() {
  const [a] = await synced(), before = a.values.get(BASE).length;
  a.write(LONG);
  const all = a.used();
  const found = [];
  for (let limit = all - times(a) - 60; limit <= all + LONG.length + 60; limit += 40) found.push(limit);
  assert.ok(before > 3000 && found.length > 10);
  return found;
}

const CASES = {
  "the other device clears the text": { there: "", then() {} },
  "the other device rewrites it": { there: "Rewritten on B.", then() {} },
  "the other device rewrites it, and this one changes something else before it downloads": { there: "Rewritten on B.", async then(a) {
    a.online = false;
    assert.equal(a.write("Also on A.", OTHER), true);
    await a.sync();
    a.online = true;
  } },
};
for (const [name, { there, then }] of Object.entries(CASES)) {
  test(`a text uploaded while there is hardly any room, then closed; ${name}: what was written last stays`, async () => {
    let saved = 0;
    for (const limit of await limits()) {
      const [a, b] = await synced();
      a.limit = limit;
      if (!a.write(LONG)) continue; // said to be not saved
      saved += 1;
      await a.sync();
      assert.equal(a.said, "save.cloudSaved", `limit ${limit}`);
      await b.sync();
      b.write(there);
      await b.sync();
      a.load();
      a.limit += 200; // the other day's note is not what this is about
      await then(a);
      for (const d of [a, a, b]) await d.sync();
      assert.deepEqual([a.note(), b.note()], [there, there], `limit ${limit}`);
      if (name.includes("something else")) assert.deepEqual([a.note(OTHER), b.note(OTHER)], ["Also on A.", "Also on A."], `limit ${limit}`);
    }
    assert.ok(saved > 10);
  });
}

test("where a baseline does not fit, no older one is left, and one that fits again is stored as before", async () => {
  const [a] = await synced();
  const before = a.values.get(BASE);
  assert.equal(a.write("y".repeat(60)), true);
  a.limit = a.used() - times(a) + 10;
  await a.sync();
  assert.notEqual(a.values.get(BASE), before);
  assert.ok((a.values.get(BASE) ?? "").length < 60, "a mark, not a second copy");
  a.limit = Infinity;
  a.write("z");
  await a.sync();
  assert.equal(JSON.parse(a.values.get(BASE)).logs[DAY].note, "z");
  // A mark that does not fit the records says nothing: they are merged as on a first sync.
  a.values.set(BASE, "=1:1");
  a.load();
  assert.equal(a.core.cloud.readSyncBase(), undefined);
});

test("another window's change, saved while this one uploads, is not written over to make room", async () => {
  for (const limit of await limits()) {
    const cloud = cloudflare();
    let during = null;
    const one = device(async (url, options) => { const answer = await cloud(url, options); if (options?.method === "PUT") { during?.(); during = null; } return answer; });
    one.write("");
    one.write("x".repeat(3000), "2026-11-01");
    await one.sync();
    await one.sync();
    const two = device(cloud, {}, one.values); // the same storage
    let kept = false;
    one.limit = limit + 200;
    two.limit = limit + 200;
    if (!one.write(LONG)) continue;
    two.load();
    during = () => { kept = two.write("From the other window.", OTHER); };
    await one.sync();
    if (kept) assert.equal(JSON.parse(one.values.get(RECORDS)).logs[OTHER].note, "From the other window.", `limit ${limit}`);
  }
});

test("where not even the mark fits it is not called saved, and is stored once there is room", async () => {
  const a = device(cloudflare());
  a.write("first");
  a.limit = a.used() - times(a) + 20;
  await a.sync();
  assert.equal(a.said, "save.localFailed");
  assert.equal(a.values.get(BASE), undefined);
  a.limit = Infinity;
  await a.sync();
  assert.equal(a.said, "save.cloudSaved");
  assert.equal(JSON.parse(a.values.get(BASE)).logs[DAY].note, "first");
});

test("with IndexedDB and no room for a second copy, the mark is stored instead, and the older baseline is gone", async () => {
  const cloud = cloudflare(), disk = new Map();
  let room = true, refused = 0, waiting = new Map();
  const store = { getItem: key => waiting.get(key) ?? disk.get(key) ?? null, setItem: (key, value) => { waiting.set(key, value); }, removeItem: key => { waiting.set(key, null); },
    async flush() {
      for (const [key, value] of waiting) {
        if (!room && key === BASE && value?.length > 100) { refused += 1; return new Error("QuotaExceededError"); }
        if (value === null) disk.delete(key); else disk.set(key, value);
        waiting.delete(key);
      }
      return null;
    } };
  const a = device(cloud, { LifeLedgerStateStore: store }), b = device(cloud);
  a.write("");
  for (const d of [a, a, b]) await d.sync();
  room = false;
  a.write(LONG);
  await a.sync();
  assert.equal(a.said, "save.cloudSaved");
  assert.match(disk.get(BASE), /^=/);
  const before = refused;
  for (let round = 0; round < 3; round++) await a.sync();
  assert.deepEqual([refused, a.said], [before, "save.cloudSaved"], "not tried, and said to fail, again and again");
  await b.sync();
  b.write("");
  await b.sync();
  waiting = new Map();
  a.load();
  a.write("Also on A.", OTHER);
  for (const d of [a, a, b]) await d.sync();
  assert.deepEqual([a.note(), b.note(), b.note(OTHER)], ["", "", "Also on A."]);
});

test("with IndexedDB, a baseline that did not reach the disk is not called saved, and is tried again", async () => {
  let error = null;
  const cloud = cloudflare(), memory = new Map();
  const a = device(cloud, { LifeLedgerStateStore: { getItem: key => memory.get(key) ?? null, setItem: (key, value) => { memory.set(key, value); }, removeItem: key => { memory.delete(key); }, flush: async () => error } });
  a.write("first");
  await a.sync();
  await a.sync();
  assert.equal(a.said, "save.cloudSaved");
  a.write("second");
  error = new Error("QuotaExceededError");
  assert.equal(await a.core.cloud.push(), false);
  assert.equal(a.said, "save.localFailed");
  await a.sync();
  assert.equal(a.said, "save.localFailed", "nor after a download");
  error = null;
  await a.sync();
  assert.equal(a.said, "save.cloudSaved");
});
