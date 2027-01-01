// The ledger travels by content hash (core/parts.js): the cloud keeps it once, and an unchanged one is sent as a
// reference. An entry added while a download is still being written must not go out under the hash of the copy that
// was downloaded. The real client against the real server store on SQLite; only the network between them is stubbed.
import test from "node:test";
import assert from "node:assert/strict";
import { sqliteD1 } from "./helpers/sqlite-d1.mjs";
import { parseHaveParts, readStateRow, writeStateRow } from "../src/state-store.js";

const memory = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
};
globalThis.localStorage = memory();
globalThis.sessionStorage = memory();
globalThis.location = { search: "?mode=cloudflare" };

await import("../core/ledger-core.js");
const ledger = globalThis.LifeLedgerLedger;
const store = await import("../core/store.js");
const cloud = await import("../core/cloud.js");
const { seed } = await import("../core/config.js");

const clone = value => JSON.parse(JSON.stringify(value));
const KEY = "k", SYNC_BASE = "life-ledger-sync-base-v1";
const entry = (book, id) => ({ id, accountId: book.accounts[0].id, categoryId: book.categories.find(c => !c.isGroup).id,
  amountMinor: -100, currency: "EUR", date: "2026-12-31", note: "bakery ".repeat(20), createdAt: 1, updatedAt: 1 });
let db, sent;
globalThis.fetch = async (url, options = {}) => {
  const have = parseHaveParts(new URL(url, "http://cloud").searchParams.get("have"));
  if (options.method === "PUT") sent.push(JSON.parse(options.body).payload);
  const result = options.method === "PUT" ? await writeStateRow(db, KEY, JSON.parse(options.body), have) : await readStateRow(db, KEY, have);
  return new Response(JSON.stringify(result.body), { status: result.status });
};
const inCloud = async () => (await readStateRow(db, KEY)).body;
const settle = async act => { const out = await act(); cloud.runtime.clearPendingPushTimer(); return out; };

// A cloud and a device that agree, with a ledger large enough to be kept as a part of its own.
async function synced(name) {
  const book = ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" });
  book.transactions = Array.from({ length: 200 }, (_, i) => entry(book, `${name}-${i}`));
  const records = { ...clone(seed), habits: [], logs: { "2026-12-31": { completed: [], note: name } }, ledger: book, meta: { updatedAt: 1 } };
  db = sqliteD1();
  sent = [];
  await writeStateRow(db, KEY, { payload: records, baseRevision: 0 });
  store.replaceState(clone(records));
  cloud.writeSyncBase(JSON.stringify(records));
  cloud.revisionTracker.reset();
  await settle(cloud.pull);
  assert.ok((await inCloud()).parts.ledger, "the ledger is a part of its own");
}
// Another device changes the cloud copy.
async function elsewhere(change) {
  const { revision, payload } = await inCloud();
  change(payload);
  payload.meta.updatedAt += 1000;
  assert.equal((await writeStateRow(db, KEY, { payload, baseRevision: revision })).status, 200);
}
const addEntry = () => store.update(s => { const book = clone(s.ledger); book.transactions.push(entry(book, "meanwhile")); s.ledger = book; });
// Runs `edit` while the records of the next download are being written.
const duringTheWrite = edit => {
  globalThis.localStorage.flush = async () => {
    delete globalThis.localStorage.flush;
    edit();
    cloud.runtime.clearPendingPushTimer();
  };
};
// An upload that conflicted and could not be read: the next download resolves it.
async function leaveAConflictWaiting() {
  const server = globalThis.fetch;
  globalThis.fetch = async () => {
    globalThis.fetch = server;
    return new Response(JSON.stringify({ revision: 1, payload: null }), { status: 409 });
  };
  assert.equal(await settle(() => cloud.push({ force: true })), false);
  assert.ok(cloud.conflictBlocksAutoPush());
}
const has = book => book.transactions.some(t => t.id === "meanwhile");

for (const [path, before] of [["a download", async () => {}], ["a download that resolves a waiting conflict", leaveAConflictWaiting]]) {
  test(`an entry added while ${path} is being written is uploaded with its content`, async () => {
    await synced(`edit ${path}`);
    await before();
    await elsewhere(payload => { payload.logs["2026-12-31"].note = "from elsewhere"; });
    duringTheWrite(addEntry);
    await settle(cloud.pull);
    assert.equal(store.getState().logs["2026-12-31"].note, "from elsewhere");
    assert.ok(!has(JSON.parse(globalThis.localStorage.getItem(SYNC_BASE)).ledger), "not yet counted as in the cloud");
    await settle(cloud.push);
    assert.ok(has((await inCloud()).payload.ledger), "the cloud has the entry");
    assert.ok(has(store.getState().ledger));
  });

  test(`without an edit, ${path} of a ledger that is tidied on arrival is followed by a reference only`, async () => {
    await synced(`reference ${path}`);
    await before();
    // As an older version left it: a field the ledger is given when it arrives.
    await elsewhere(payload => { delete payload.ledger.accounts[0].openingDate; });
    const theirs = (await inCloud()).parts.ledger;
    await settle(cloud.pull);
    assert.equal(store.getState().ledger.accounts[0].openingDate, "", "tidied on arrival");
    sent = [];
    store.update(s => { s.logs["2026-12-31"] = { completed: [], note: "typed" }; });
    await settle(cloud.push);
    assert.deepEqual(sent.at(-1).ledger, { $part: theirs });
  });
}
