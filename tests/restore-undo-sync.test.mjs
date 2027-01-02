// A partial restore is undone, and both changes reach another device (#134). Two devices run the shipped data core
// (public/core.js: store, sync, restore), each in its own realm, against the real cloud code: src/state-store.js on
// SQLite for Cloudflare, the CloudBase adapter on an in-memory collection. Only the page is left out: a restore or an
// undo writes the records and the copy and loads again, as ui/restore-records.js does. Everything is fictional.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";
import { parseHaveParts, readStateRow, writeStateRow } from "../src/state-store.js";

const source = name => fs.readFileSync(new URL(`../public/${name}`, import.meta.url), "utf8");
const CORE = new vm.Script(source("core.js")), CLOUDBASE = new vm.Script(source("cloudbase-sync.js"));
const RECORD = "life-ledger-v1", UNDO = "life-ledger-restore-safety-v1";
const plain = value => JSON.parse(JSON.stringify(value));

function cloudflare() {
  const raw = new DatabaseSync(":memory:");
  raw.exec(fs.readFileSync(new URL("./fakecloud/fakecloud-stub/schema-qa.sql", import.meta.url), "utf8"));
  const db = { prepare: sql => ({ bind: (...args) => ({
    first: async () => raw.prepare(sql).get(...args) ?? null,
    run: async () => raw.prepare(sql).run(...args),
  }) }) };
  const fetch = async (url, options = {}) => {
    const have = parseHaveParts(new URL(url, "http://cloud.test/").searchParams.get("have"));
    const result = options.method === "PUT"
      ? await writeStateRow(db, "k", JSON.parse(options.body), have)
      : await readStateRow(db, "k", have);
    return { status: result.status, ok: result.status === 200, json: async () => plain(result.body) };
  };
  return { globals: { fetch }, search: "?mode=cloudflare", stored: async () => (await readStateRow(db, "k")).body.payload };
}

function cloudbase() {
  let document = null;
  const collection = {
    where: () => ({ limit: () => ({ get: async () => ({ data: document ? [plain(document)] : [] }) }) }),
    doc: () => ({ update: async update => { document = { ...document, ...plain(update) }; } }),
    add: async added => { document = { _id: "1", ...plain(added) }; return { id: "1" }; },
  };
  const sdk = { init: () => ({ auth: { getSession: async () => ({ data: { user: { id: "u" } } }) }, database: () => ({ collection: () => collection }) }) };
  return { globals: {}, search: "", sdk, stored: async () => document.payload };
}

let clock = Date.UTC(2026, 11, 1);
function device(cloud) {
  const values = new Map();
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, String(value)); },
    removeItem: key => { values.delete(key); },
  };
  const d = {
    // A page load: everything in memory is new, the storage stays. Timers never fire: each sync is a step of the test.
    load() {
      const realm = vm.createContext({
        ...cloud.globals, localStorage, sessionStorage: localStorage, location: { search: cloud.search }, navigator: { onLine: true },
        URL, URLSearchParams, TextEncoder, crypto: globalThis.crypto, console, setTimeout: () => 0, clearTimeout: () => {},
        now: () => ++clock,
      });
      vm.runInContext("globalThis.window = globalThis; Date.now = now", realm);
      if (cloud.sdk) {
        CLOUDBASE.runInContext(realm);
        const api = realm.LifeLedgerCloudBase, config = { configured: true };
        realm.LifeLedgerCloudBase = { deploymentConfig: () => config, createAdapter: () => api.createAdapter({ config, sdkLoader: async () => cloud.sdk }) };
      }
      CORE.runInContext(realm);
      d.core = realm.LifeLedgerCore;
    },
    read: () => plain(d.core.store.getState()),
    edit: change => d.core.store.update(change),
    async sync() {
      await d.core.cloud.reconnect();
      assert.equal(d.core.cloud.runtime.state.dirty, false, "everything is uploaded");
    },
    async replace(build) {
      assert.equal(await d.core.cloud.pause(), true);
      const place = { current: d.core.store.getState(), storage: localStorage, cloud: true, now: ++clock };
      const next = build(place);
      for (const [key, value] of Object.entries(next)) value === null ? values.delete(key) : values.set(key, value);
      d.load();
    },
    restore: file => d.replace(place => {
      const next = d.core.restore.restoredRecords({ ...place, picked: d.core.backup.importedPayload(file), lang: "en", blank: { habits: [], logs: {} } });
      return { [UNDO]: JSON.stringify(next.undoCopy), [RECORD]: JSON.stringify(next.records) };
    }),
    undo: () => d.replace(place => {
      const next = d.core.restore.undoneRecords({ ...place, copy: d.core.restore.readUndoCopy(values.get(UNDO)) });
      return { [RECORD]: JSON.stringify(next.records), [UNDO]: null };
    }),
  };
  d.load();
  return d;
}

const goal = (id, text, done = false) => ({ id, text, done });
// What the file adds to: a text or list this device has, and one it does not have yet.
const MINE = {
  habits: [{ id: "h", name: "Walk", versions: [{ effectiveDate: "2026-01-01" }] }],
  logs: { "2026-03-02": { completed: [], note: "my day" } },
  reviews: { 2026: "my year", "2026-03": "my month" },
  weeklyOutputs: { "2026-W10": "my week" },
  weeklyReviews: { "2026-W10": "my old week" },
  weeklyGoals: { "2026-W10": [goal("w1", "mine", true)] },
  dailyGoals: { "2026-03-02": [goal("d1", "mine")] },
  longTermGoals: [goal("l1", "mine")],
};
const THEIRS = {
  habits: MINE.habits,
  logs: { "2026-03-02": { completed: [], note: "file day" }, "2026-03-20": { completed: [], note: "file only day" } },
  reviews: { 2026: "file year", "2026-03": "file month" },
  weeklyOutputs: { "2026-W10": "file week", "2026-W11": "file only week" },
  weeklyReviews: { "2026-W10": "file old week", "2026-W11": "file only old week" },
  weeklyGoals: { "2026-W10": [goal("w1", "file"), goal("w2", "file")], "2026-W11": [goal("w3", "file only")] },
  dailyGoals: { "2026-03-02": [goal("d2", "file")], "2026-03-20": [goal("d3", "file only")] },
  // A month export of today carries none; very early files do.
  longTermGoals: [goal("l2", "file")],
};
// Both together: what the restore must have brought to every copy before the undo is worth a test.
const BOTH = {
  logs: { "2026-03-02": { completed: [], moodReason: "", note: "my day\n\nfile day" }, "2026-03-20": THEIRS.logs["2026-03-20"] },
  reviews: { 2026: "my year\n\nfile year", "2026-03": "my month\n\nfile month" },
  weeklyOutputs: { "2026-W10": "my week\n\nfile week", "2026-W11": "file only week" },
  weeklyReviews: { "2026-W10": "my old week\n\nfile old week", "2026-W11": "file only old week" },
  weeklyGoals: { "2026-W10": [goal("w1", "mine", true), goal("w2", "file")], "2026-W11": [goal("w3", "file only")] },
  dailyGoals: { "2026-03-02": [goal("d1", "mine"), goal("d2", "file")], "2026-03-20": [goal("d3", "file only")] },
  longTermGoals: [goal("l1", "mine"), goal("l2", "file")],
};
const FILE = { format: "life-ledger-backup", schemaVersion: 4, scope: "month", data: THEIRS };
const PARTS = ["logs", "reviews", "weeklyOutputs", "weeklyReviews", "weeklyGoals", "dailyGoals", "longTermGoals"];
const parts = state => Object.fromEntries(PARTS.map(part => [part, plain(state[part])]));

async function restoredAndReceived(cloud) {
  const a = device(cloud), b = device(cloud);
  await a.sync();
  a.edit(data => Object.assign(data, plain(MINE)));
  await a.sync();
  await b.sync();
  assert.deepEqual(parts(b.read()), parts(MINE));
  await a.restore(FILE);
  await a.sync();
  await b.sync();
  await everywhere(cloud, a, b, BOTH);
  return [a, b];
}
const everywhere = async (cloud, a, b, expected) => assert.deepEqual(
  { a: parts(a.read()), b: parts(b.read()), cloud: parts(await cloud.stored()) },
  { a: expected, b: expected, cloud: expected });

for (const [edition, open] of [["Cloudflare", cloudflare], ["CloudBase", cloudbase]]) {
  test(`${edition}: an undone partial restore is undone on the other device and in the cloud`, async () => {
    const cloud = open(), [a, b] = await restoredAndReceived(cloud);
    await a.undo();
    await a.sync();
    await b.sync();
    await a.sync();
    await everywhere(cloud, a, b, parts(MINE));
  });

  // Not covered: a week or day only the file brought: see the sync issue.
  test(`${edition}: what the other device added before the undo arrived stays, the file's does not`, async () => {
    const cloud = open(), [a, b] = await restoredAndReceived(cloud);
    // Not uploaded before A's undo: CloudBase has no compare-and-swap, a late upload of B would replace the cloud copy.
    b.edit(data => {
      data.weeklyGoals["2026-W10"].push(goal("b1", "from B"));
      data.logs["2026-03-25"] = { completed: [], note: "B's day" };
    });
    await a.undo();
    await a.sync();
    await b.sync();
    await a.sync();
    const expected = parts(MINE);
    expected.weeklyGoals["2026-W10"] = [...expected.weeklyGoals["2026-W10"], goal("b1", "from B")];
    expected.logs["2026-03-25"] = { completed: [], note: "B's day" };
    await everywhere(cloud, a, b, expected);
  });
}

// #144: CloudBase has no compare-and-swap, so an upload first takes in what another device uploaded since.
test("CloudBase: an upload from a device that has not downloaded yet keeps the other device's newer text", async () => {
  const cloud = cloudbase(), a = device(cloud), b = device(cloud);
  await a.sync();
  a.edit(data => Object.assign(data, { habits: plain(MINE.habits), logs: { "2026-03-02": { completed: [], note: "old note" } } }));
  await a.sync();
  await b.sync();
  a.edit(data => { data.logs["2026-03-02"].note = "old note\n\nnew paragraph"; });
  await a.sync();
  // B was left open: its tick goes out with the queued upload, without a download first.
  b.edit(data => { data.logs["2026-03-01"] = { completed: ["h"], note: "" }; });
  assert.equal(await b.core.cloud.push(), true);
  a.load();
  await a.sync();
  await b.sync();
  const expected = { "2026-03-01": { completed: ["h"], note: "" }, "2026-03-02": { completed: [], note: "old note\n\nnew paragraph" } };
  assert.deepEqual({ a: a.read().logs, b: b.read().logs, cloud: (await cloud.stored()).logs }, { a: expected, b: expected, cloud: expected });
});

test("CloudBase: a cloud copy that cannot be read is never replaced by an upload", async () => {
  const cloud = cloudbase(), a = device(cloud);
  await a.sync();
  const unreadable = { habits: "not a list", logs: { "2026-03-02": { note: "kept" } } };
  await a.core.cloud.cloudBaseAdapter.putState(unreadable);
  a.edit(data => { data.logs["2026-03-03"] = { completed: [], note: "local" }; });
  assert.equal(await a.core.cloud.push(), false);
  assert.deepEqual(await cloud.stored(), unreadable);
  assert.equal(a.read().logs["2026-03-03"].note, "local");
});

// The merge lends this device's ledger to a cloud copy without one, so the two must not count as equal.
test("CloudBase: a ledger the cloud copy does not have is uploaded, also when that copy is newer", async () => {
  const cloud = cloudbase(), a = device(cloud);
  await a.sync();
  a.edit(data => { data.ledger = { ...plain(a.core.ledger?.emptyLedger?.() || {}), transactions: [payment("t1")] }; });
  await a.sync();
  const { ledger, ...older } = plain(await cloud.stored());
  assert.ok(ledger, "the ledger was in the cloud");
  await a.core.cloud.cloudBaseAdapter.putState({ ...older, meta: { ...older.meta, updatedAt: clock + 1000 } });
  assert.equal(await a.core.cloud.push({ force: true }), true);
  assert.deepEqual((await cloud.stored()).ledger?.transactions?.map(t => t.id), ["t1"]);
  await a.sync();
  assert.deepEqual(a.read().ledger.transactions.map(t => t.id), ["t1"]);
});

test("CloudBase: an upload hands the page the merged profile, not the cloud's older one", async () => {
  const cloud = cloudbase(), a = device(cloud), b = device(cloud);
  await a.sync();
  a.edit(data => { data.profile = { name: "Alice", avatar: "", updatedAt: 2000 }; });
  await a.sync();
  await b.sync();
  const seen = [];
  b.core.cloud.connect({ adoptRemote: payload => { seen.push(payload?.profile?.name); } });
  b.edit(data => { data.profile = { name: "Bob", avatar: "", updatedAt: 1000 }; }); // B's clock is behind A's
  assert.equal(await b.core.cloud.push(), true);
  assert.deepEqual(seen, ["Bob"]);
  assert.equal((await cloud.stored()).profile.name, "Bob");
});

const payment = id => ({ id, accountId: "a1", categoryId: "c1", amountMinor: -500, currency: "EUR", date: "2026-07-01", note: "Lunch" });
// The ledger reader leaves out a payment with a missing field. That is not the other device deleting it.
for (const way of ["upload", "download"]) test(`CloudBase: a payment the cloud holds incompletely is not deleted by an ${way}`, async () => {
  const cloud = cloudbase(), a = device(cloud);
  await a.sync();
  a.edit(data => { data.ledger = { ...plain(data.ledger || {}), transactions: [payment("t1"), payment("t2")] }; });
  await a.sync();
  const stored = plain(await cloud.stored());
  delete stored.ledger.transactions[0].note;
  stored.ledger.transactions.splice(1, 1); // t2 really was deleted elsewhere
  await a.core.cloud.cloudBaseAdapter.putState({ ...stored, meta: { ...stored.meta, updatedAt: clock + 1000 } });
  if (way === "upload") assert.equal(await a.core.cloud.push({ force: true }), true);
  else { await a.core.cloud.pull(); await a.core.cloud.push({ force: true }); }
  assert.deepEqual(a.read().ledger.transactions, [payment("t1")]);
  assert.deepEqual((await cloud.stored()).ledger.transactions, [payment("t1")], "the cloud copy is complete again");
});

// The reader also retires the early "Cash" account once it holds only copies of a real account's import. Those
// payments are complete: left out on purpose, so they must not come back beside the real ones and count twice.
for (const way of ["upload", "download"]) test(`CloudBase: retired duplicate payments do not come back by an ${way}`, async () => {
  const cloud = cloudbase(), a = device(cloud);
  await a.sync();
  const account = (id, name, icon) => ({ id, name, kind: "checking", currency: "EUR", icon, openingBalanceMinor: 0, archived: false });
  const imported = (id, accountId) => ({ ...payment(id), accountId, source: "import", bankId: "B-1" });
  a.edit(data => { data.ledger = { ...plain(data.ledger || {}),
    accounts: [account("cash", "Cash", "wallet"), account("a1", "Bank", "bank")],
    transactions: [imported("copy", "cash"), imported("real", "a1")] }; });
  await a.sync(); // uploaded before any page cleaned the ledger up
  const stored = plain(await cloud.stored());
  assert.equal(stored.ledger.transactions.length, 2, "the cloud holds the list before the clean-up");
  await a.core.cloud.cloudBaseAdapter.putState({ ...stored, meta: { ...stored.meta, updatedAt: clock + 1000 } });
  if (way === "upload") assert.equal(await a.core.cloud.push({ force: true }), true);
  else { await a.core.cloud.pull(); await a.core.cloud.push({ force: true }); }
  assert.deepEqual(a.read().ledger.transactions.map(t => t.id), ["real"]);
  assert.deepEqual((await cloud.stored()).ledger.transactions.map(t => t.id), ["real"]);
});

test("CloudBase: a payment deleted here does not return from a device that still has it, when the cloud's copy is incomplete", async () => {
  const cloud = cloudbase(), a = device(cloud), b = device(cloud);
  await a.sync();
  a.edit(data => { data.ledger = { ...plain(data.ledger || {}), transactions: [payment("t1"), payment("t2")] }; });
  await a.sync();
  await b.sync();
  const stored = plain(await cloud.stored());
  delete stored.ledger.transactions[0].note;
  await a.core.cloud.cloudBaseAdapter.putState({ ...stored, meta: { ...stored.meta, updatedAt: clock + 1e9 } }); // A's clock is behind
  a.edit(data => { data.ledger.transactions = data.ledger.transactions.filter(t => t.id !== "t1"); });
  await a.sync();
  assert.deepEqual((await cloud.stored()).ledger.transactions.map(t => t.id), ["t2"]);
  await b.sync();
  for (const d of [a, b]) assert.deepEqual(d.read().ledger.transactions.map(t => t.id), ["t2"]);
});

test("CloudBase: an upload with nothing new writes nothing", async () => {
  const cloud = cloudbase(), a = device(cloud);
  await a.sync();
  a.edit(data => { data.ledger = { ...plain(data.ledger || {}), transactions: [payment("t1")] }; });
  await a.sync();
  let writes = 0;
  const adapter = a.core.cloud.cloudBaseAdapter, put = adapter.putState;
  adapter.putState = (...args) => { writes += 1; return put.apply(adapter, args); };
  await a.core.cloud.push({ force: true });
  await a.core.cloud.push({ force: true });
  assert.equal(writes, 0);
});
