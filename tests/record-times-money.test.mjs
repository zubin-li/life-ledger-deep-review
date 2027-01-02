// What the app does to the ledger on its own when Money opens is no edit: the real page and the real store.
import test from "node:test";
import assert from "node:assert/strict";

const values = new Map();
globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
let minute = 1;
Date.now = () => minute * 60_000;
const store = await import("../core/store.js");
const { timeOf } = await import("../core/times.js");
const { moneyApp, oldImport, rows } = await import("./helpers/money-render.mjs");
const L = globalThis.LifeLedgerLedger, TODAY = "2026-12-15", clone = value => JSON.parse(JSON.stringify(value));
const time = (...path) => timeOf(store.getState(), ["ledger", ...path]);
const at = (when, change) => { minute = when; store.update(change); };

// An old import in its old category, last edited at 500; the app opened on it.
function opened(options) {
  const ledger = oldImport(TODAY, options);
  for (const tx of ledger.transactions) Object.assign(tx, { createdAt: 500 * 60_000, updatedAt: 500 * 60_000 });
  const app = moneyApp(TODAY, null);
  Object.defineProperty(app, "state", { get: store.getState });
  globalThis.LifeLedgerData = { read: store.getState, update: store.update, tidy: store.tidy };
  store.replaceState({ habits: [], logs: {}, meta: {}, ledger: clone(ledger) });
  return app;
}

test("an old import sorted again and taken for the fixed item it pays keeps the time of its last edit", () => {
  const app = opened();
  minute = 800;
  app.open();
  assert.deepEqual(rows(store.getState().ledger), [["imported", "education"]]);
  assert.equal(store.getState().ledger.transactions[0].recurringId, "rec-lessons");
  assert.equal(time("transactions", "imported"), 500);
  assert.deepEqual(JSON.parse(values.get("life-ledger-v1")), clone(store.getState()), "and it is stored");
  at(810, s => { s.logs["2026-12-15"] = { completed: [], note: "n" }; });
  assert.deepEqual([time("transactions", "imported"), time("recurring", "rec-lessons")], [500, undefined], "the next save takes none of it for an edit");
});

test("one that was deleted and brought back keeps that later time", () => {
  const app = opened();
  const { ledger, removed, index } = L.removeTransaction(store.getState().ledger, "imported");
  at(700, s => { s.ledger = ledger; });
  at(720, s => { s.ledger = L.restoreTransaction(s.ledger, removed, index); });
  minute = 800;
  app.open();
  assert.deepEqual(rows(store.getState().ledger), [["imported", "education"]]);
  assert.equal(time("transactions", "imported"), 720);
});

test("an entry the app posts for a fixed item has the minute it was posted, and nothing else is noted", () => {
  const app = opened({ paid: false });
  minute = 800;
  app.open();
  const [posted] = store.getState().ledger.transactions;
  assert.equal(posted.recurringId, "rec-lessons");
  assert.equal(time("transactions", posted.id), 800);
  assert.equal(store.getState().times, undefined);
});

for (const cadence of ["monthly", "weekly"]) {
  test(`a ${cadence} fixed item keeps the time at which the entry posted for it was brought back`, () => {
    const app = opened({ paid: false, cadence }), item = () => time("recurring", "rec-lessons");
    minute = 600;
    app.open();
    const before = clone(store.getState().ledger.recurring), [{ id }] = store.getState().ledger.transactions;
    const { ledger, removed, index } = L.removeTransaction(store.getState().ledger, id);
    at(700, s => { s.ledger = ledger; });
    app.open();
    assert.deepEqual([store.getState().ledger.transactions.some(tx => tx.id === id), item(), time("transactions", id)], [false, 700, 700], "deleted, and not posted again");
    at(720, s => { s.ledger = L.restoreTransaction(s.ledger, removed, index); });
    assert.deepEqual([item(), time("transactions", id)], [720, 720], "brought back");
    minute = 730;
    app.open();
    assert.deepEqual([item(), time("transactions", id)], [720, 720], "drawn again");
    at(740, s => { s.logs[TODAY] = { completed: [], note: "n" }; });
    store.replaceState(store.loadState());
    app.open();
    assert.deepEqual([item(), time("transactions", id)], [720, 720], "the app opened again");
    assert.deepEqual(clone(store.getState().ledger.recurring), before, "the fixed item itself is as it was");
  });
}
