// A merge decides the content as it always did and then picks each record's time (core/sync.js, core/cloud.js). The
// devices' records are made with the store's own update(); the cloud is a stubbed fetch.
import test from "node:test";
import assert from "node:assert/strict";
import * as old from "./fixtures/sync-merge-2.3.10.mjs";

const memory = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
};
globalThis.localStorage = memory();
globalThis.sessionStorage = memory();
globalThis.location = { search: "?mode=cloudflare" };
let minute = 1;
Date.now = () => minute * 60_000;

await import("../core/ledger-core.js");
const ledger = globalThis.LifeLedgerLedger;
const store = await import("../core/store.js");
const cloud = await import("../core/cloud.js");
const sync = await import("../core/sync.js");
const { timeOf } = await import("../core/times.js");
const { seed } = await import("../core/config.js");
const { canonicalJson } = await import("../core/parts.js");

const clone = value => JSON.parse(JSON.stringify(value));
const D = "2026-12-31";
const noteTime = records => timeOf(records, ["logs", "2026-12", "-31", "note"]);
const tickTime = records => timeOf(records, ["done", "walk", "2026-12", "-31"]);
const habit = { id: "walk", name: "Walk", color: "a", versions: [{ effectiveDate: "2026-01-01", target: 1 }] };
// A copy of `records` after a change the user made at minute `when` (which also dates the whole copy).
function on(records, when, change) {
  minute = when;
  store.replaceState(clone(records));
  store.update(change);
  cloud.runtime.clearPendingPushTimer();
  return clone(store.getState());
}
const start = () => on({ habits: [clone(habit)], logs: {}, meta: {} }, 1, s => { s.logs[D] = { completed: ["walk"], note: "x" }; });
const note = text => s => { s.logs[D] = { ...s.logs[D], note: text }; };
const check = on_ => s => { s.logs[D] = { ...s.logs[D], completed: on_ ? ["walk"] : [] }; };

// Both orders of the two devices: the content is what 2.3.10 would keep, and both get the same times (in the order of
// names the cloud copy has, when nothing but that order would differ from it).
function merge(base, a, b) {
  const results = [[a, b], [b, a]].map(([local, remote]) => {
    const merged = sync.mergeCloudStates(base && clone(base), clone(local), clone(remote));
    const today = old.mergeCloudStates(sync.withoutTimes(base), sync.withoutTimes(local), sync.withoutTimes(remote));
    assert.equal(JSON.stringify(sync.withoutTimes(merged)), JSON.stringify(today), "content as before");
    return merged;
  });
  assert.equal(canonicalJson(results[0].times), canonicalJson(results[1].times), "the same times on both devices");
  return results[0];
}

test("the same check-in cancelled on two devices keeps the later cancel", () => {
  const base = start();
  const a = on(on(base, 600, check(false)), 720, note("a's note")), b = on(base, 660, check(false));
  const merged = merge(base, a, b);
  assert.deepEqual(merged.logs[D].completed, []);
  assert.equal(tickTime(merged), 660);
  assert.equal(noteTime(merged), 720);
});

test("a clash keeps the content it always kept, with that content's own time", () => {
  const base = start();
  // The phone wrote first, and its whole copy is the one saved later.
  const phone = on(on(base, 600, note("phone")), 900, s => { s.prefs = { a: 1 }; }), web = on(base, 630, note("web"));
  const merged = merge(base, phone, web);
  assert.equal(merged.logs[D].note, "phone");
  assert.equal(noteTime(merged), 600);
});

test("cancelled on one device, cancelled and ticked again on the other: the time of the cancel that is kept", () => {
  const base = start();
  const a = on(base, 50, check(false)), b = on(on(base, 60, check(false)), 80, check(true));
  const merged = merge(base, a, b);
  assert.deepEqual(merged.logs[D].completed, []);
  assert.equal(tickTime(merged), 50);
});

test("a device that is not updated changes a text and leaves the old time: unknown", () => {
  const base = on(start(), 600, note("A"));
  const oldApp = clone(base);
  oldApp.logs[D].note = "B";
  oldApp.meta.updatedAt = 620 * 60_000;
  for (const from of [base, undefined]) {
    const merged = merge(from, base, oldApp);
    assert.equal(merged.logs[D].note, "B");
    assert.equal(noteTime(merged), undefined);
  }
});

test("two changes to one habit that are both kept have no time until the next change", () => {
  const base = start();
  const a = on(base, 600, s => { s.habits[0].name = "Run"; }), b = on(base, 660, s => { s.habits[0].color = "b"; });
  const merged = merge(base, a, b);
  assert.deepEqual([merged.habits[0].name, merged.habits[0].color], ["Run", "b"]);
  assert.equal(timeOf(merged, ["habits", "walk"]), undefined);
});

test("a merge that happens upon content neither device holds any more does not bring back its old time", () => {
  const base = on({ habits: [{ ...clone(habit), active: true }], logs: {}, meta: {} }, 1, s => { s.logs[D] = { completed: [], note: "x" }; });
  const time = records => timeOf(records, ["habits", "walk"]);
  const a = on(base, 600, s => { Object.assign(s.habits[0], { name: "Run", active: false }); });
  assert.equal(time(a), 600);
  // A device that is not updated resumes it and leaves the time of the paused one behind.
  const cloud = clone(a);
  cloud.habits[0].active = true;
  cloud.meta.updatedAt = 620 * 60_000;
  // Another one, still at the baseline, pauses it under its old name. Or it carries the same left-over time.
  const b = on(base, 660, s => { s.habits[0].active = false; }), same = { ...clone(b), times: clone(cloud.times) };
  for (const other of [b, same]) {
    const merged = merge(base, cloud, other);
    assert.deepEqual([merged.habits[0].name, merged.habits[0].active], ["Run", false]);
    assert.equal(time(merged), undefined);
    for (const [from, copy] of [[cloud, cloud], [base, cloud], [undefined, cloud], [other, other]]) {
      const next = merge(from, merged, copy);
      assert.deepEqual([next.habits[0].name, next.habits[0].active], ["Run", false]);
      assert.equal(time(next), undefined, "nor does the next sync");
    }
  }
});

test("an entry put together from both devices does not take the time at which one of them brought its own back", () => {
  const entry = { id: "t", amountMinor: -300, note: "Bakery", updatedAt: 500 * 60_000 }, time = records => timeOf(records, ["ledger", "transactions", "t"]);
  const base = on({ habits: [], logs: {}, meta: {}, ledger: { transactions: [entry] } }, 501, () => {});
  const set = change => s => { s.ledger = { transactions: s.ledger.transactions.map(tx => ({ ...tx, ...change })) }; };
  const edited = on(base, 610, set({ amountMinor: -400, updatedAt: 610 * 60_000 }));
  const back = on(on(edited, 620, s => { s.ledger = { transactions: [] }; }), 630, s => { s.ledger = clone(edited.ledger); });
  assert.equal(time(back), 630);
  const merged = merge(base, back, on(base, 605, set({ note: "Bakery, corner", updatedAt: 605 * 60_000 })));
  assert.deepEqual(merged.ledger.transactions.map(tx => [tx.amountMinor, tx.note]), [[-400, "Bakery, corner"]]);
  assert.equal(time(merged), 610, "only the entry's own time is left");
});

test("the same content on both devices takes the later time that fits, also when one copy is returned early", () => {
  const base = start();
  const a = on(base, 600, note("same")), b = on(base, 660, note("same"));
  assert.equal(noteTime(merge(base, a, b)), 660);
  // Nothing but the times differs from the baseline: the early returns.
  assert.equal(noteTime(merge(a, a, b)), 660);
  assert.equal(noteTime(merge(b, a, b)), 660);
  assert.equal(noteTime(merge(undefined, a, b)), 660);
});

test("a copy that already says it all is returned as it is, so nothing is written or uploaded again", () => {
  const base = start();
  const newer = on(on(base, 600, note("new")), 610, check(false));
  const here = clone(base);
  assert.equal(sync.mergeCloudStates(clone(base), here, newer), newer);
  assert.equal(sync.mergeCloudStates(clone(base), newer, here), newer);
  assert.equal(sync.mergeCloudStates(undefined, newer, clone(newer)), newer);
  assert.equal(sync.mergeCloudStates(base, null, newer), newer);
  assert.equal(sync.mergeCloudStates(base, newer, undefined), newer);
});

test("the conflict copy that can be downloaded carries no times", () => {
  const losing = start();
  const plan = sync.planCloudStateConflict({ losingState: losing, storage: memory(), conflictBody: { revision: 2, payload: clone(losing) },
    encodePreferences: () => undefined, cloneDataFn: clone, seed: {}, base: undefined });
  assert.equal(plan.record.backup.data.times, undefined);
  assert.ok(losing.times, "the records themselves keep them");
  assert.equal(tickTime(plan.adoptedState), 1);
});

// One cloud with revisions, as the server keeps them: an upload on an old revision is refused with the current copy.
function cloudOf(payload) {
  const held = { revision: 1, payload: clone(payload), uploads: [] };
  globalThis.fetch = async (url, options = {}) => {
    const current = () => clone({ revision: held.revision, payload: held.payload });
    if (!options.body) return { status: 200, ok: true, json: async () => current() };
    const body = JSON.parse(options.body), stored = body.baseRevision === held.revision;
    held.uploads.push(stored ? "stored" : "refused");
    if (!stored) return { status: 409, ok: false, json: async () => current() };
    held.payload = body.payload;
    held.revision += 1;
    return { status: 200, ok: true, json: async () => ({ revision: held.revision }) };
  };
  return held;
}
const deviceWith = (records, synced = records, revision = 1) => ({ records: JSON.stringify(records), base: JSON.stringify(synced), revision, dirty: false });
// One device's turn with the real store and cloud: its records, baseline and revision are put in place first.
async function turn(device, { download = true } = {}) {
  store.replaceState(JSON.parse(device.records));
  cloud.writeSyncBase(device.base);
  cloud.revisionTracker.reset();
  cloud.revisionTracker.noteRemoteBody({ revision: device.revision });
  cloud.runtime.state.dirty = device.dirty;
  if (download) await pull();
  if (cloud.runtime.state.dirty) await cloud.push();
  cloud.runtime.clearPendingPushTimer();
  Object.assign(device, { records: JSON.stringify(store.getState()), base: globalThis.localStorage.getItem("life-ledger-sync-base-v1"),
    revision: cloud.revisionTracker.getRevision(), dirty: cloud.runtime.state.dirty });
}
// The same records with the names in `times` in another order.
const reordered = records => ({ ...clone(records), times: Object.fromEntries(Object.entries(records.times).reverse()) });
// As a device holds them once loaded: with every section of a new workspace, in that order.
const loaded = () => on({ ...clone(seed), habits: [clone(habit)], logs: {}, meta: {} }, 1, s => { s.logs[D] = { completed: ["walk"], note: "x" }; });
const bothWays = () => {
  const records = on(on(loaded(), 600, note("n")), 610, check(false));
  records.times = { logs: records.times.logs, done: records.times.done };
  return records;
};

test("after a conflict with a copy that differs only in the order of names, two devices upload nothing more", async () => {
  const records = bothWays();
  const held = cloudOf(records);
  cloud.revisionTracker.reset();
  await pull(); // the gate opens
  const first = deviceWith(records), second = deviceWith(records, loaded(), 0);
  second.dirty = true;
  await turn(second, { download: false });
  for (let round = 0; round < 3; round++) { await turn(first); await turn(second); }
  assert.deepEqual(held.uploads, ["refused"]);
});

test("two devices pulling in turn a copy an older version merged, its names in another order, upload nothing", async () => {
  const records = bothWays();
  const merged = old.mergeCloudStates(undefined, reordered(records), clone(records));
  assert.deepEqual(Object.keys(merged.times), ["done", "logs"]);
  const held = cloudOf(merged);
  const first = deviceWith(records), second = deviceWith(records);
  for (let round = 0; round < 3; round++) { await turn(first); await turn(second); }
  assert.deepEqual(held.uploads, []);
  assert.equal(tickTime(JSON.parse(first.records)), 610);
});

test("an edit made while a conflict copy is written is uploaded, also when the records are the cloud's copy", async () => {
  const records = bothWays();
  const held = cloudOf(records); // its names are not in the order a merge writes them
  cloud.revisionTracker.reset();
  await pull(); // the gate opens
  const device = deviceWith(records, loaded(), 0);
  device.dirty = true;
  let writes = 0;
  globalThis.localStorage.flush = async () => {
    // The first write is the conflict copy's; the edit comes while the adopted records are written.
    if (++writes < 2) return;
    delete globalThis.localStorage.flush;
    minute = 700;
    store.update(note("typed meanwhile"));
    cloud.runtime.clearPendingPushTimer();
  };
  await turn(device, { download: false });
  assert.equal(held.payload.logs[D].note, "typed meanwhile");
  assert.deepEqual(held.uploads, ["refused", "stored"]);
});

test("a download whose times cannot be followed still arrives", async () => {
  const base = on(start(), 600, s => { s.weeklyGoals = { w: [{ id: "g", text: "x" }] }; });
  const other = on(base, 700, s => { s.weeklyGoals.w[0].text = "theirs"; note("from the other device")(s); });
  const here = on(base, 800, s => { s.prefs = { a: 1 }; }); // saved last, so its goal list stays
  here.weeklyGoals.w[0].id = { toString: 0 }; // only a file can hold this
  store.replaceState(here);
  cloud.writeSyncBase(JSON.stringify(base));
  cloud.revisionTracker.reset();
  cloudOf(other);
  const warn = console.warn;
  console.warn = () => {};
  try { await pull(); } finally { console.warn = warn; }
  assert.equal(store.getState().logs[D].note, "from the other device");
  assert.equal(store.getState().times, undefined, "what cannot be checked is not kept");
});

test("an account the app removed on its own is no deletion for another device, whichever merges", () => {
  const book = ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" });
  const base = on(start(), 2, s => { s.ledger = clone(book); s.ledger.accounts.push({ ...clone(book.accounts[0]), id: "twin", name: "Twin" }); });
  const there = on(base, 600, s => { s.ledger = clone(s.ledger); s.ledger.accounts[1].color = "sand"; });
  const time = records => timeOf(records, ["ledger", "accounts", "twin"]);
  assert.equal(time(there), 600);
  minute = 700;
  store.replaceState(clone(there));
  store.tidy("ledger", s => { s.ledger = { ...s.ledger, accounts: s.ledger.accounts.slice(0, 1) }; });
  const here = on(store.getState(), 710, note("here"));
  const merged = merge(there, here, there);
  assert.deepEqual([merged.ledger.accounts.length, time(merged)], [1, undefined]);
});

test("a cloud copy is checked before its ledger is tidied: a left-over removal stays unknown", async () => {
  const book = ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" }), [cash] = book.accounts;
  const row = { date: "2026-12-01", amountMinor: -300, currency: "EUR", categoryId: book.categories.find(c => !c.isGroup).id, note: "Bakery", source: "import", bankId: "1", createdAt: 1, updatedAt: 1 };
  const copy = on(start(), 2, s => {
    s.ledger = { ...clone(book), accounts: [clone(cash), { ...clone(cash), id: "bank", name: "Bank" }], transactions: [{ ...row, id: "t1", accountId: cash.id }, { ...row, id: "t2", accountId: "bank" }] };
  });
  copy.times = { ...copy.times, ledger: { accounts: { [cash.id]: "100." } } };
  store.replaceState(start());
  cloud.writeSyncBase("");
  server([{ body: { revision: 2, payload: copy } }]);
  await pull();
  assert.deepEqual(store.getState().ledger.accounts.map(account => account.id), ["bank"]);
  assert.equal(timeOf(store.getState(), ["ledger", "accounts", cash.id]), undefined);
});

const server = replies => {
  const sent = [];
  globalThis.fetch = async (url, options = {}) => {
    if (options.body) sent.push(JSON.parse(options.body).payload);
    const reply = replies.shift();
    assert.ok(reply, "one request too many");
    return { status: reply.status || 200, ok: !reply.status, json: async () => clone(reply.body) };
  };
  return sent;
};
const pull = async () => { assert.equal((await cloud.pull()).outcome, "loaded"); cloud.runtime.clearPendingPushTimer(); };

test("a downloaded copy is merged and its times are kept, also those of a ledger that is tidied on arrival", async () => {
  // As Money holds a ledger once opened.
  const base = on(start(), 2, s => { s.ledger = ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" }); });
  const here = on(base, 600, check(false));
  const other = on(on(base, 660, note("other")), 670, s => { s.ledger = clone(s.ledger); s.ledger.accounts[0].name = "Renamed"; });
  cloud.writeSyncBase(JSON.stringify(base));
  store.replaceState(here);
  server([{ body: { revision: 2, payload: other } }]);
  await pull();
  assert.equal(tickTime(store.getState()), 600);
  assert.equal(noteTime(store.getState()), 660);
  assert.equal(timeOf(store.getState(), ["ledger", "accounts", base.ledger.accounts[0].id]), 670);
  assert.equal(globalThis.localStorage.getItem("life-ledger-v1"), JSON.stringify(store.getState()));
});

test("an upload that conflicts keeps this device's content and the later time of the same content", async () => {
  const base = start();
  const here = on(on(base, 600, check(false)), 720, note("here")), other = on(base, 660, check(false));
  store.replaceState(clone(base));
  server([{ body: { revision: 2, payload: base } }]);
  await pull();
  cloud.writeSyncBase(JSON.stringify(base));
  store.replaceState(clone(here));
  const sent = server([{ status: 409, body: { revision: 3, payload: other } }, { body: { revision: 4 } }]);
  // Ticked and cancelled again while the conflict copy is being written, by a clock set back a little.
  globalThis.localStorage.flush = async () => {
    delete globalThis.localStorage.flush;
    minute = 640;
    store.update(check(true));
    minute = 650;
    store.update(check(false));
    cloud.runtime.clearPendingPushTimer();
  };
  assert.equal(await cloud.push({ force: true }), true);
  assert.deepEqual(store.getState().logs[D].completed, []);
  assert.equal(tickTime(store.getState()), 660);
  assert.equal(noteTime(store.getState()), 720);
  assert.equal(tickTime(sent.at(-1)), 660, "and that is what is uploaded");
});

test("a conflict that waited for the next download is merged the same way", async () => {
  const base = start();
  const here = on(on(base, 600, check(false)), 720, note("here")), other = on(base, 660, check(false));
  store.replaceState(clone(base));
  server([{ body: { revision: 4, payload: base } }]);
  await pull();
  cloud.writeSyncBase(JSON.stringify(base));
  store.replaceState(clone(here));
  server([{ status: 409, body: { revision: 5, payload: null } }]);
  assert.equal(await cloud.push({ force: true }), false);
  assert.ok(cloud.conflictBlocksAutoPush(), "the conflict is waiting");
  server([{ body: { revision: 5, payload: other } }]);
  await pull();
  assert.equal(tickTime(store.getState()), 660);
});

test("a copy the cloud refuses as too large goes up without the times; only then is it said to be full", async () => {
  const records = on(start(), 600, note("n"));
  store.replaceState(clone(records));
  cloud.writeSyncBase(JSON.stringify(records));
  const said = [];
  cloud.connect({ status: (_mode, key) => said.push(key) });
  // Too large, then another device was first, then stored.
  const other = on(records, 660, s => { s.prefs = { a: 1 }; });
  on(records, 700, note("m"));
  const sent = server([{ status: 413, body: {} }, { status: 409, body: { revision: 5, payload: other } }, { body: { revision: 6 } }, { body: { revision: 7 } }]);
  assert.equal(await cloud.push({ force: true }), true);
  assert.deepEqual(sent.map(payload => "times" in payload), [true, false, false]);
  assert.deepEqual([sent[2].logs[D].note, sent[2].prefs, said.at(-1)], ["m", { a: 1 }, "save.cloudSaved"]);
  assert.equal(noteTime(store.getState()), 700, "this device keeps them");
  // Until the app is opened again they stay out.
  minute = 710;
  store.update(check(false));
  cloud.runtime.clearPendingPushTimer();
  await cloud.push();
  assert.equal("times" in sent[3], false);

  server([{ status: 413, body: {} }]);
  const warn = console.warn;
  console.warn = () => {};
  try { assert.equal(await cloud.push({ force: true }), false); } finally { console.warn = warn; }
  assert.equal(said.at(-1), "save.cloudTooLarge");
  cloud.runtime.clearPendingPushTimer();
});
