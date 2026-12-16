import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";
import { canonicalJson, readStateRow, writeStateRow, compareAndSwapState, sha256Hex } from "../src/state-store.js";

// Real SQLite with the real migrations, wrapped in the D1 calls the store uses.
function sqliteD1() {
  const raw = new DatabaseSync(":memory:");
  const dir = new URL("../migrations/", import.meta.url);
  for (const name of fs.readdirSync(dir).filter(n => n.endsWith(".sql")).sort()) raw.exec(fs.readFileSync(new URL(name, dir), "utf8"));
  return {
    raw,
    prepare(sql) {
      const statement = raw.prepare(sql);
      return { bind: (...args) => ({
        first: async () => statement.get(...args) ?? null,
        run: async () => ({ success: true, meta: { changes: statement.run(...args).changes } }),
      }) };
    },
  };
}
const KEY = "k1";
const ledger = { transactions: Array.from({ length: 2200 }, (_, i) => ({ id: `tx-${i}`, note: `REWE ${i} `.repeat(40), amountMinor: -i - 1 })) };
const insights = { weeks: { "2026-W50": { items: Array.from({ length: 300 }, (_, i) => ({ id: `i${i}`, text: "洞见".repeat(200) })) } } };
const state = (note, updatedAt = 1) => ({ habits: [{ id: "h" }], logs: { "2026-12-16": { note } }, ledger, insights, meta: { updatedAt } });
const partCount = db => db.raw.prepare("SELECT COUNT(*) AS n FROM state_parts").get().n;
const rowText = db => db.raw.prepare("SELECT payload FROM states").get().payload;
const ref = hash => ({ $part: hash });

test("big ledger and insights are stored once; the states row stays small and reads back identical", async () => {
  const db = sqliteD1();
  const written = await writeStateRow(db, KEY, { payload: state("a"), baseRevision: 0 });
  assert.equal(written.status, 200);
  assert.deepEqual(Object.keys(written.body.parts).sort(), ["insights", "ledger"]);
  assert.ok(rowText(db).length < 2_000, `states row ${rowText(db).length} chars`);
  assert.equal(partCount(db), 2);
  assert.deepEqual((await readStateRow(db, KEY)).body.payload, state("a"));
  assert.equal(written.body.parts.ledger, await sha256Hex(canonicalJson(ledger)));
});

test("a device that has the parts gets only references, and an edit uploads only the small rest", async () => {
  const db = sqliteD1();
  const first = await writeStateRow(db, KEY, { payload: state("a"), baseRevision: 0 });
  const have = first.body.parts;
  const got = await readStateRow(db, KEY, have);
  assert.deepEqual(got.body.payload.ledger, ref(have.ledger));
  assert.deepEqual(got.body.payload.insights, ref(have.insights));
  assert.ok(JSON.stringify(got.body).length < 2_000);

  const edit = { ...state("b", 2), ledger: ref(have.ledger), insights: ref(have.insights) };
  assert.ok(JSON.stringify(edit).length < 1_000);
  const second = await writeStateRow(db, KEY, { payload: edit, baseRevision: 1 }, have);
  assert.equal(second.status, 200);
  assert.equal(second.body.revision, 2);
  assert.equal(partCount(db), 2);
  assert.deepEqual((await readStateRow(db, KEY)).body.payload, state("b", 2));
});

test("a reference the cloud does not have is a conflict and writes nothing", async () => {
  const db = sqliteD1();
  await writeStateRow(db, KEY, { payload: state("a"), baseRevision: 0 });
  const bogus = { ...state("x", 9), ledger: ref("0".repeat(64)) };
  const result = await writeStateRow(db, KEY, { payload: bogus, baseRevision: 1 });
  assert.equal(result.status, 409);
  assert.deepEqual(result.body.payload, state("a"));
  assert.deepEqual((await readStateRow(db, KEY)).body.payload, state("a"));
});

test("a stale write with references gets 409 with the winner, leaving out what the device has", async () => {
  const db = sqliteD1();
  const { body: { parts } } = await writeStateRow(db, KEY, { payload: state("a"), baseRevision: 0 });
  await writeStateRow(db, KEY, { payload: state("phone", 2), baseRevision: 1 });
  const stale = { ...state("mac", 3), ledger: ref(parts.ledger), insights: ref(parts.insights) };
  const result = await writeStateRow(db, KEY, { payload: stale, baseRevision: 1 }, parts);
  assert.equal(result.status, 409);
  assert.equal(result.body.payload.logs["2026-12-16"].note, "phone");
  assert.deepEqual(result.body.payload.ledger, ref(parts.ledger));
});

test("old app versions (whole state, no baseRevision) still work and see the whole state", async () => {
  const db = sqliteD1();
  const legacy = await writeStateRow(db, KEY, { payload: state("old", 5) });
  assert.equal(legacy.status, 200);
  assert.equal(partCount(db), 2);
  assert.ok(rowText(db).length < 2_000);
  const read = await readStateRow(db, KEY);
  assert.deepEqual(read.body.payload, state("old", 5));
});

test("old versions of a part are removed a day after nothing references them", async () => {
  const db = sqliteD1();
  await writeStateRow(db, KEY, { payload: state("a"), baseRevision: 0 });
  const newLedger = { transactions: [...ledger.transactions, { id: "new", note: "x".repeat(50_000) }] };
  await writeStateRow(db, KEY, { payload: { ...state("a", 2), ledger: newLedger }, baseRevision: 1 });
  assert.equal(partCount(db), 3); // the old ledger is kept for a day
  db.raw.exec(`UPDATE state_parts SET created_at = ${Date.now() - 2 * 86_400_000}`);
  await writeStateRow(db, KEY, { payload: { ...state("b", 3), ledger: newLedger }, baseRevision: 2 });
  assert.equal(partCount(db), 2);
  assert.deepEqual((await readStateRow(db, KEY)).body.payload.ledger, newLedger);
});

test("the nightly insights import never loads or rewrites the ledger", async () => {
  const db = sqliteD1();
  const { body: { parts } } = await writeStateRow(db, KEY, { payload: state("a"), baseRevision: 0 });
  const current = await readStateRow(db, KEY, { ledger: true });
  assert.deepEqual(current.body.payload.ledger, ref(parts.ledger));
  const payload = { ...current.body.payload, insights: { weeks: { ...insights.weeks, extra: { items: [] } } } };
  const written = await compareAndSwapState(db, KEY, payload, 9, current.body.revision);
  assert.equal(written.status, 200);
  const after = (await readStateRow(db, KEY)).body.payload;
  assert.deepEqual(after.ledger, ledger);
  assert.ok(after.insights.weeks.extra);
});

test("the app packs and unpacks parts with the same hash the cloud uses", async () => {
  const app = fs.readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const helpers = app.slice(app.indexOf("function cloudPartTexts("), app.indexOf("function afterCloudPushSuccess("));
  const context = { CLOUD_API: "./api/state", CLOUD_PARTS: ["ledger", "insights"], cloudKnownParts: {}, cloudPartHashCache: {}, crypto: globalThis.crypto, TextEncoder, JSON };
  vm.createContext(context);
  vm.runInContext(helpers, context);
  const local = state("mac", 7);
  const texts = context.cloudPartTexts(local);
  const core = context.cloudCoreText(local, texts);
  const hashes = await context.cloudPartHashes(texts);
  assert.equal(hashes.ledger, await sha256Hex(canonicalJson(ledger)));
  // Unknown to the cloud: everything is sent.
  assert.deepEqual(JSON.parse(context.packCloudPayload(core, texts, hashes)), local);
  // Known: only references.
  context.cloudKnownParts = { ledger: hashes.ledger, insights: hashes.insights };
  const packed = JSON.parse(context.packCloudPayload(core, texts, hashes));
  assert.deepEqual(packed.ledger, ref(hashes.ledger));
  assert.deepEqual(packed.insights, ref(hashes.insights));
  assert.equal(packed.logs["2026-12-16"].note, "mac");
  assert.match(context.cloudApiWithParts(hashes), /^\.\/api\/state\?have=ledger:[0-9a-f]{64},insights:[0-9a-f]{64}$/);
  // Round trip through the real store.
  const db = sqliteD1();
  await writeStateRow(db, KEY, { payload: local, baseRevision: 0 });
  const result = await writeStateRow(db, KEY, { payload: packed, baseRevision: 1 }, hashes);
  assert.equal(result.status, 200);
  const remote = context.unpackCloudBody((await readStateRow(db, KEY, hashes)).body, texts, hashes);
  assert.deepEqual(JSON.parse(JSON.stringify(remote.payload)), local);
});

test("the same ledger with keys in another order has the same hash on both sides", async () => {
  const app = fs.readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const helpers = app.slice(app.indexOf("function cloudPartTexts("), app.indexOf("function afterCloudPushSuccess("));
  const context = { CLOUD_PARTS: ["ledger", "insights"], cloudKnownParts: {}, cloudPartHashCache: {}, crypto: globalThis.crypto, TextEncoder, JSON };
  vm.createContext(context);
  vm.runInContext(helpers, context);
  const a = { settings: { hideTransfers: true, ownerNames: [], fixedIncomeSources: [] }, transactions: [{ id: "t", note: "x" }] };
  const b = { transactions: [{ note: "x", id: "t" }], settings: { fixedIncomeSources: [], ownerNames: [], hideTransfers: true } };
  const ha = (await context.cloudPartHashes({ ledger: JSON.stringify(a) })).ledger;
  const hb = (await context.cloudPartHashes({ ledger: JSON.stringify(b) })).ledger;
  assert.equal(ha, hb);
  assert.equal(ha, await sha256Hex(canonicalJson(b)));
  assert.notEqual(ha, (await context.cloudPartHashes({ ledger: JSON.stringify({ ...a, transactions: [] }) })).ledger);
});

test("without WebCrypto the client sends the whole ledger, never an empty reference", async () => {
  const app = fs.readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const helpers = app.slice(app.indexOf("function cloudPartTexts("), app.indexOf("function afterCloudPushSuccess("));
  const context = { CLOUD_PARTS: ["ledger", "insights"], cloudKnownParts: {}, cloudPartHashCache: {}, globalThis: {}, JSON };
  vm.createContext(context);
  vm.runInContext(helpers, context);
  const source = { habits: [1], ledger: { transactions: [{ id: "t" }] }, insights: { weeks: {} } };
  const texts = context.cloudPartTexts(source);
  const hashes = await context.cloudPartHashes(texts);
  assert.equal(Object.keys(hashes).length, 0);
  assert.deepEqual(JSON.parse(context.packCloudPayload(context.cloudCoreText(source, texts), texts, hashes)), source);
  // A reply without parts (cloud holds none) forgets hashes remembered from before.
  vm.runInContext('cloudKnownParts = { ledger: "old" }', context);
  context.unpackCloudBody({ ok: true, revision: 3, payload: { habits: [] } }, texts, hashes);
  assert.equal(vm.runInContext("JSON.stringify(cloudKnownParts)", context), "{}");
});

test("a ledger taken from the cloud is sent as a reference until this device edits it", async () => {
  const app = fs.readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const helpers = app.slice(app.indexOf("function cloudPartTexts("), app.indexOf("function afterCloudPushSuccess("));
  const context = { CLOUD_PARTS: ["ledger", "insights"], cloudKnownParts: { ledger: "c".repeat(64) }, cloudPartHashCache: {}, crypto: globalThis.crypto, TextEncoder, JSON };
  vm.createContext(context);
  vm.runInContext(helpers, context);
  // Tidied on arrival: the text differs from the cloud's, the content is the cloud's.
  const remoteState = { ledger: { transactions: [{ id: "t", note: "x" }], accounts: [{ id: "a", openingBalanceMinor: 0 }] } };
  vm.runInContext(`var state = ${JSON.stringify(remoteState)};`, context);
  context.noteUnchangedCloudParts(remoteState);
  const send = () => {
    const texts = context.cloudPartTexts(vm.runInContext("state", context));
    return context.cloudPartHashes(texts).then(hashes => JSON.parse(context.packCloudPayload("{}", texts, hashes)).ledger);
  };
  assert.deepEqual(await send(), { $part: "c".repeat(64) });
  vm.runInContext('state.ledger.transactions.push({ id: "u", note: "y" })', context);
  assert.equal((await send()).transactions.length, 2, "an edited ledger is sent in full");
});
