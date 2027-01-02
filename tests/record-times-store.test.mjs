// Which ways of changing the records note a time (core/store.js), through the store's own update(), save(),
// replaceState(), tidy() and loadState(), with Money's and the core's own functions. Sync is in record-times-sync.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";
import { moneySource } from "./helpers/app-source.mjs";

const values = new Map();
let full = false, writes = 0;
globalThis.localStorage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => { writes += 1; if (full) throw new Error("full"); values.set(key, String(value)); },
  removeItem: key => values.delete(key),
};
let minute = 1000;
Date.now = () => minute * 60_000;

await import("../core/ledger-core.js");
await import("../core/health-import.js");
const store = await import("../core/store.js");
const { timeOf } = await import("../core/times.js");
const { STORAGE_KEY, seed } = await import("../core/config.js");
const habits = await import("../core/habits.js");
const insights = await import("../core/insights.js");
const backup = await import("../core/backup.js");
const { readUndoCopy, restoredRecords, undoneRecords } = await import("../core/restore.js");
const ledger = globalThis.LifeLedgerLedger;
store.onLocalSaveError(() => {});

const clone = value => JSON.parse(JSON.stringify(value));
const D = "2026-12-31", state = store.getState;
const time = (...path) => timeOf(state(), path);
const note = () => time("logs", "2026-12", "-31", "note");
const written = () => assert.equal(values.get(STORAGE_KEY), JSON.stringify(state()), "the saved text is the text of the state");
const at = (when, change, options) => { minute = when; store.update(change, options); written(); };
const start = records => store.replaceState({ habits: [], logs: {}, meta: {}, ...clone(records || {}) });

test("a save notes what the user changed, also one that skips the upload (dictation)", () => {
  start();
  at(100, s => { s.logs[D] = { completed: [], note: "typed" }; });
  assert.equal(note(), 100);
  at(110, s => { s.logs[D] = { ...s.logs[D], note: "typed and said" }; }, { skipCloud: true, bumpUpdatedAt: true });
  assert.equal(note(), 110);
  minute = 120;
  state().logs[D].mood = "calm";
  store.save();
  written();
  assert.equal(time("logs", "2026-12", "-31", "mood"), 120);
});

test("taking over what was written elsewhere notes nothing, and the old time no longer counts", () => {
  start();
  at(100, s => { s.prefs = { a: 1 }; });
  assert.equal(time("prefs"), 100);
  at(200, s => { s.prefs = { a: 2 }; s.profile = { name: "Sam" }; }, { skipCloud: true, preserveUpdatedAt: true });
  assert.equal(time("prefs"), undefined);
  at(300, s => { s.logs[D] = { completed: [], note: "n" }; });
  assert.equal(time("prefs"), undefined, "the next save does not note it as changed then");
});

test("loading the stored records, also with the starter habits replaced, notes nothing", () => {
  const old = { habits: ["wake", "move", "protein"].map(id => ({ id, versions: [] })), logs: {}, meta: {} };
  values.set(STORAGE_KEY, JSON.stringify(old));
  const loaded = store.loadState();
  assert.notDeepEqual(loaded.habits.map(habit => habit.id), ["wake", "move", "protein"], "the habits were replaced");
  assert.equal(loaded.times, undefined);
  assert.equal(JSON.parse(values.get(STORAGE_KEY)).times, undefined);
  store.replaceState(loaded);
  at(300, s => { s.logs[D] = { completed: [], note: "n" }; });
  assert.deepEqual(Object.keys(state().times), ["logs"]);
});

test("removing the stored records takes their times with them", () => {
  start();
  at(100, s => { s.logs[D] = { completed: [], note: "n" }; });
  values.delete(STORAGE_KEY);
  assert.equal(store.loadState().times, undefined);
});

test("records put in place, as a sample is, are noted only once the user changes them", () => {
  start({ habits: clone(seed.habits), logs: { [D]: { completed: ["reading"], note: "sample" } }, reviews: { "2026-12": "sample" } });
  at(100, () => {});
  assert.equal(state().times, undefined);
  at(110, s => { s.reviews["2026-12"] = "mine"; });
  assert.deepEqual(state().times, { reviews: { "2026-12": state().times.reviews["2026-12"] } });
});

// The real Money page's ledgerState(), which fills in what an older ledger lacks in memory on every opening.
function openMoney(more) {
  const page = { ...more, LifeLedgerData: { tidy: store.tidy, update: store.update, read: state }, LifeLedgerLedger: ledger, localStorage, console };
  page.globalThis = page;
  vm.runInNewContext(moneySource(), page);
  page.LifeLedgerMoneyModule.setContext({ state, lang: () => "en" });
  return page.LifeLedgerMoneyModule.ledgerState;
}

test("opening Money on an older ledger and then writing a day note notes no ledger record", () => {
  const full = ledger.normalize(null, { lang: "en" });
  const old = { categories: full.categories.slice(0, 3).map(({ isGroup, parentId, ...category }) => category),
    accounts: [], budgets: [{ month: "2026-12", categoryId: full.categories[0].id, limitMinor: 100 }], transactions: [] };
  start({ ledger: old });
  const opened = openMoney()();
  assert.ok(opened.accounts.length && opened.categories.length > 3 && opened.budgets[0].id, "the ledger was filled in");
  at(100, s => { s.logs[D] = { completed: [], note: "n" }; });
  assert.deepEqual(Object.keys(state().times), ["logs"]);
});

test("opening Money writes nothing, and keeps the time of what it fills in", () => {
  start({ ledger: ledger.normalize(null, { lang: "en" }) });
  const id = state().ledger.accounts[0].id;
  // Saved without a field, as a ledger from before that field existed.
  at(210, s => { s.ledger = clone(s.ledger); s.ledger.accounts[0].name = "Wallet"; delete s.ledger.accounts[0].icon; });
  minute = 300;
  const saved = values.get(STORAGE_KEY), revision = store.getRevision();
  assert.ok(openMoney()().accounts[0].icon, "filled in");
  assert.equal(values.get(STORAGE_KEY), saved);
  assert.equal(store.getRevision(), revision, "nobody is told to draw again");
  assert.equal(time("ledger", "accounts", id), 210);
});

// The first import went into the account the app makes, the same statement later into the real one: Money removes the
// first account on its own.
function twoAccounts() {
  const book = clone(ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" })), [cash] = book.accounts;
  book.accounts.push({ ...cash, id: "bank", name: "Bank" });
  const row = { date: "2026-12-01", amountMinor: -300, currency: "EUR", categoryId: book.categories.find(c => !c.isGroup).id, note: "Bakery", source: "import", bankId: "1", createdAt: 1, updatedAt: 1 };
  book.transactions = [{ ...row, id: "t1", accountId: cash.id }, { ...row, id: "t2", accountId: "bank" }];
  return { book, cash: cash.id };
}
test("an account that Money removes on its own has no time, also after the next save", () => {
  const { book, cash } = twoAccounts();
  start({ ledger: book });
  at(600, s => { s.ledger = clone(s.ledger); for (const account of s.ledger.accounts) account.color = "sand"; });
  assert.equal(time("ledger", "accounts", cash), 600);
  minute = 700;
  assert.deepEqual(Array.from(openMoney()().accounts, account => account.id), ["bank"]);
  at(710, s => { s.logs[D] = { completed: [], note: "n" }; });
  assert.deepEqual([time("ledger", "accounts", cash), time("ledger", "accounts", "bank")], [undefined, 600]);
  assert.ok(!(cash in state().times.ledger.accounts), "nothing is left that could count as its removal");
});

test("records that come in whole leave behind the times that do not fit them", () => {
  start();
  at(600, s => { s.logs[D] = { completed: [], note: "A" }; s.reviews = { 2026: "r" }; });
  const stale = clone(state());
  stale.logs[D].note = "B"; // as an older version leaves it
  for (const load of [() => store.replaceState(clone(stale)), () => { values.set(STORAGE_KEY, JSON.stringify(stale)); store.replaceState(store.loadState()); }]) {
    load();
    assert.deepEqual(Object.keys(state().times), ["reviews"]);
    // The old content comes back by other means than an edit: its old time does not.
    minute = 700;
    store.update(s => { s.logs[D].note = "A"; }, { preserveUpdatedAt: true });
    assert.equal(note(), undefined);
  }
});

test("where there is no room for the times, the records are saved without them", () => {
  start();
  const plain = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = (key, value) => { if (value.includes('"times"')) throw new Error("full"); plain(key, value); };
  try {
    minute = 600;
    store.update(s => { s.logs[D] = { completed: [], note: "n" }; });
    assert.equal(store.lastSaveSucceeded(), true);
    assert.equal(JSON.parse(values.get(STORAGE_KEY)).logs[D].note, "n");
    assert.equal(note(), 600);
  } finally { globalThis.localStorage.setItem = plain; }
  at(610, s => { s.reviews = { 2026: "r" }; });
  assert.equal(timeOf(JSON.parse(values.get(STORAGE_KEY)), ["logs", "2026-12", "-31", "note"]), 600, "the next save has room again");
});

// The quick entry (ui/ledger-ui.jsx) with its own ledgerState(), before the Money page was ever drawn.
function quickEntry() {
  const page = { LifeLedgerData: { tidy: store.tidy, update: store.update, read: state }, LifeLedgerLedger: ledger, console, setTimeout,
    URLSearchParams, location: { search: "" }, window: { addEventListener() {} }, document: { querySelector: () => null, getElementById: () => null, addEventListener() {} } };
  page.globalThis = page;
  vm.runInNewContext(readFileSync(new URL("../public/bank-import.js", import.meta.url), "utf8"), page);
  vm.runInNewContext(buildSync({ entryPoints: [fileURLToPath(new URL("../ui/ledger-ui.jsx", import.meta.url))], bundle: true, format: "iife",
    globalName: "LedgerPage", jsx: "automatic", write: false, define: { __LL_OFFLINE__: "false", "process.env.NODE_ENV": '"production"' } }).outputFiles[0].text, page);
  page.LedgerPage.renderLedgerPage({ state, lang: () => "en", iso: () => D });
  return { add: text => { assert.ok(page.LedgerPage.quickAdd(text, D, { render: false }).ok); written(); }, bank: page.LifeLedgerBankImport };
}

test("a quick entry on an older ledger notes no account or category", () => {
  const filled = ledger.normalize(null, { lang: "en" });
  const old = { accounts: [{ id: "a", name: "Bank" }], categories: filled.categories.map(({ isGroup, ...category }) => category), transactions: [] };
  start({ ledger: old });
  const entry = quickEntry();
  minute = 100;
  entry.add("3 lunch");
  assert.equal(state().ledger.transactions.length, 1);
  assert.equal(state().times?.ledger?.accounts, undefined);
  assert.equal(state().times?.ledger?.categories, undefined);
});

test("the account the app adds by itself is complete at once, so a quick entry does not note it as edited", () => {
  const { categories } = ledger.normalize(null, { lang: "en" });
  for (const records of [{}, { ledger: { categories, transactions: [] } }]) {
    start(records);
    const entry = quickEntry();
    minute = 100;
    entry.add("3 lunch");
    const [account] = state().ledger.accounts;
    assert.equal(state().times?.ledger?.accounts, undefined);
    assert.deepEqual({ ...clone(account), id: "any" }, { id: "any", name: "Cash", currency: "EUR", kind: "checking", icon: "wallet",
      color: "sage", archived: false, openingBalanceMinor: 0, openingDate: "" });
    // The two fields change no balance: the same entries count without them.
    const without = clone(state().ledger);
    delete without.accounts[0].openingBalanceMinor;
    delete without.accounts[0].openingDate;
    assert.deepEqual([state().ledger, without].map(book => entry.bank.accountBalance(book, account.id)), [-300, -300]);
  }
});

test("imported bills and a renamed account: the account has a time, the entries their own", () => {
  // As Money holds it once opened: tidied from then on.
  start({ ledger: ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" }) });
  const imported = ledger.importGermanBankCsv("Datum;Verwendungszweck;Betrag\n02.12.2026;Bakery;-3,00", state().ledger);
  at(100, s => { s.ledger = imported.ledger; });
  const [tx] = state().ledger.transactions, account = state().ledger.accounts[0].id;
  assert.equal(state().times?.ledger?.transactions, undefined, "nothing but the entry's own time");
  assert.equal(time("ledger", "accounts", account), undefined);
  at(110, s => { const next = clone(s.ledger); next.accounts[0].name = "Cash box"; s.ledger = next; });
  assert.equal(time("ledger", "accounts", account), 110);
  at(120, s => { s.ledger = ledger.removeTransaction(s.ledger, tx.id).ledger; });
  assert.equal(time("ledger", "transactions", tx.id), 120);
});

test("a transfer confirmed during an import, and the import undone, are noted although the entries keep their old own time", () => {
  const { bank } = quickEntry(), book = clone(ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" })), [cash] = book.accounts;
  book.accounts.push({ ...cash, id: "b", name: "Savings", icon: "bank" });
  const row = (id, accountId, amountMinor) => ({ id, accountId, amountMinor, categoryId: book.categories.find(c => !c.isGroup).id, currency: "EUR", date: "2026-12-01", note: `Moved ${id}`, source: "manual", createdAt: 1, updatedAt: 500 * 60_000 });
  book.transactions = [row("out", cash.id, -5000), row("in", "b", 5000)];
  start({ ledger: ledger.normalize(book, { lang: "en" }) });
  const reload = () => store.replaceState(store.loadState()), both = () => ["out", "in"].map(id => time("ledger", "transactions", id));
  const own = () => state().ledger.transactions.map(tx => [tx.transfer === true, tx.updatedAt / 60_000]);
  const linked = bank.commitImport(state().ledger, { transfers: [], new: [], matched: [], possibleDuplicates: [], skipped: [] }, { accountId: cash.id, transfers: [{ txIds: ["out", "in"] }], linkTransfersOnly: true });
  at(700, s => { s.ledger = clone(linked.ledger); });
  reload();
  assert.deepEqual([own(), both()], [[[true, 500], [true, 500]], [700, 700]]);
  at(720, s => { s.ledger = clone(bank.undoImport(s.ledger, linked.batchId).ledger); });
  reload();
  assert.deepEqual([own(), both()], [[[false, 500], [false, 500]], [720, 720]]);
});

test("Money sorting old imports again by its own rules is no edit", () => {
  const book = clone(ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" }));
  book.transactions = [{ id: "shop", accountId: book.accounts[0].id, categoryId: book.categories.find(c => c.defaultSlug === "other").id, categoryReason: "fallback: no matching category rule", amountMinor: -900, currency: "EUR",
    date: "2026-12-01", note: "REWE SAGT DANKE", source: "import", createdAt: 1, updatedAt: 500 * 60_000 }];
  start({ ledger: ledger.normalize(book, { lang: "en" }) });
  minute = 800;
  openMoney({ LifeLedgerBankImport: quickEntry().bank })();
  written();
  assert.equal(state().ledger.categories.find(c => c.id === state().ledger.transactions[0].categoryId).defaultSlug, "groceries");
  assert.equal(time("ledger", "transactions", "shop"), 500);
  assert.equal(state().times, undefined);

  // Deleted and brought back before: that later time stays too.
  start({ ledger: ledger.normalize(book, { lang: "en" }) });
  const { ledger: without, removed, index } = ledger.removeTransaction(state().ledger, "shop");
  at(700, s => { s.ledger = without; });
  at(720, s => { s.ledger = ledger.restoreTransaction(s.ledger, removed, index); });
  minute = 800;
  openMoney({ LifeLedgerBankImport: quickEntry().bank })();
  assert.equal(state().ledger.categories.find(c => c.id === state().ledger.transactions[0].categoryId).defaultSlug, "groceries");
  assert.equal(time("ledger", "transactions", "shop"), 720);
});

test("health and insights carry their own times", () => {
  start();
  at(100, s => { s.health = globalThis.LifeLedgerHealth.merge(s.health, { "2026-12-30": { hours: 7 } }, "2026-12-31T00:00:00Z"); });
  at(110, s => insights.keep(s, "i1", 1));
  at(120, s => insights.remove(s, "i1", 2));
  assert.equal(state().times, undefined);
});

test("the photo wall's list has one time", () => {
  start();
  at(100, s => { s.wallMedia = { ...(s.wallMedia || {}), wall: [{ id: "p1" }] }; });
  at(110, s => { s.wallMedia = { ...s.wallMedia, wall: [{ id: "p1" }, { id: "p2" }] }; });
  assert.deepEqual(Object.keys(state().times), ["wallMedia"]);
  assert.equal(time("wallMedia"), 110);
});

test("deleting and undoing notes the moment of the undo", () => {
  start({ habits: [{ id: "walk", name: "Walk", versions: [] }], logs: { [D]: { completed: ["walk"], note: "" } },
    weeklyGoals: { w: [{ id: "g", text: "x" }] }, longTermGoals: [{ id: "l", updatedAt: 1 }] });
  const snapshot = habits.deletionSnapshot(state(), "walk"), goal = state().weeklyGoals.w[0], long = state().longTermGoals[0];
  const tick = () => time("done", "walk", "2026-12", "-31");
  at(100, s => habits.removeHabit(s, "walk"));
  at(101, s => { s.weeklyGoals.w = []; s.longTermGoals = []; });
  assert.deepEqual([time("habits", "walk"), tick(), time("weeklyGoals", "w", "g"), time("longTermGoals", "l")], [100, 100, 101, 101]);
  at(200, s => habits.restoreHabit(s, snapshot));
  at(201, s => { s.weeklyGoals.w = [goal]; s.longTermGoals = [long]; });
  assert.deepEqual([time("habits", "walk"), tick(), time("weeklyGoals", "w", "g"), time("longTermGoals", "l")], [200, 200, 201, 201]);
});

test("an entry deleted on a device whose clock is behind, and brought back: saved and loaded, neither looks older than its last edit", () => {
  start({ ledger: ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" }) });
  const reload = () => store.replaceState(store.loadState()), path = id => ["ledger", "transactions", id];
  minute = 600;
  const book = state().ledger, added = ledger.addTransaction(book, { accountId: book.accounts[0].id, categoryId: book.categories.find(c => !c.isGroup).id, amountMinor: -300, currency: "EUR", date: D, note: "Bakery", source: "manual" }, { lang: "en" });
  const { id } = added.transaction;
  at(600, s => { s.ledger = added.ledger; });
  at(610, s => { s.ledger = ledger.updateTransaction(s.ledger, id, { note: "Bakery, corrected" }, { lang: "en" }).ledger; });
  assert.equal(state().ledger.transactions[0].updatedAt, 610 * 60_000);
  assert.equal(time(...path(id)), 610);
  assert.equal(state().times?.ledger?.transactions, undefined, "the entry says it itself");
  const { ledger: without, removed, index } = ledger.removeTransaction(state().ledger, id);
  at(605, s => { s.ledger = without; });
  reload();
  assert.equal(time(...path(id)), 610);
  at(620, s => { s.ledger = ledger.restoreTransaction(s.ledger, removed, index); });
  reload();
  assert.equal(state().ledger.transactions[0].updatedAt, 610 * 60_000);
  assert.equal(time(...path(id)), 620);
});

test("a save that failed keeps the times for the next one", () => {
  start();
  full = true;
  minute = 100;
  store.update(s => { s.logs[D] = { completed: [], note: "n" }; });
  assert.equal(store.lastSaveSucceeded(), false);
  assert.equal(note(), 100);
  full = false;
  at(200, s => { s.logs[D].mood = "calm"; });
  assert.equal(note(), 100);
  assert.equal(JSON.parse(values.get(STORAGE_KEY)).times.logs["2026-12"]["-31"].note, state().times.logs["2026-12"]["-31"].note);
});

test("records an older version wrote over read as unknown", () => {
  start();
  at(100, s => { s.logs[D] = { completed: ["walk"], note: "a" }; });
  const old = clone(state()); // it keeps `times` as it is and changes the records
  old.logs[D] = { completed: [], note: "b" };
  store.replaceState(old);
  assert.equal(note(), undefined);
  assert.equal(time("done", "walk", "2026-12", "-31"), undefined);
});

// An id that cannot be turned into a name makes noting throw. It can only come from a file.
const ODD = { toString: 0 };
function quietly(run) {
  const warn = console.warn, warned = [];
  console.warn = (...args) => warned.push(args);
  try { run(); } finally { console.warn = warn; }
  return warned.length;
}

test("a partial restore that adds goals and joins texts: what stayed keeps its time, what it changed has none", () => {
  const W = "2026-W53", texts = text => ({ [W]: text });
  start();
  at(100, s => Object.assign(s, { logs: { [D]: { completed: [], note: "n" } }, reviews: { 2026: "here", "2026-12": "same" }, weeklyOutputs: texts("here"), weeklyReviews: texts("same"),
    weeklyGoals: { [W]: [{ id: "a", text: "here", done: true }, { id: "gone", text: "x" }] }, dailyGoals: { [D]: [{ text: "here" }], "2026-12-30": [{ text: "same" }] }, longTermGoals: [{ id: "l", title: "x" }] }));
  at(110, s => { s.weeklyGoals[W].pop(); s.longTermGoals = []; });
  const before = clone(state());
  const raw = { format: "life-ledger-backup", schemaVersion: 4, scope: "month", data: { habits: [], logs: {}, reviews: { 2026: "file", "2026-12": "same" }, weeklyOutputs: texts("file"), weeklyReviews: texts("same"),
    weeklyGoals: { [W]: [{ id: "a", text: "file" }, { id: "gone", text: "x" }, "plain"] }, dailyGoals: { [D]: [{ text: "file" }], "2026-12-30": [{ text: "same" }] }, longTermGoals: [{ id: "l", title: "x" }] } };
  const storage = { getItem: () => null, setItem() {}, removeItem() {} };
  const { records, undoCopy } = restoredRecords({ picked: backup.importedPayload(raw), current: state(), storage, lang: "en", blank: {} });
  const copy = readUndoCopy(JSON.stringify(undoCopy));
  start(records); // as after the reload
  const added = state().weeklyGoals[W][2].id;
  assert.deepEqual([state().reviews[2026], state().weeklyGoals[W].map(goal => goal.id)], ["here\n\nfile", ["a", "gone", added]]);
  const check = when => {
    assert.deepEqual([note(), time("reviews", "2026-12"), time("weeklyReviews", W), time("weeklyGoals", W, "a"), time("dailyGoals", "2026-12-30")], [100, 100, 100, 100, 100], `${when}: untouched`);
    assert.deepEqual([time("reviews", "2026"), time("weeklyOutputs", W), time("weeklyGoals", W, "gone"), time("dailyGoals", D), time("longTermGoals", "l")], Array(5).fill(undefined), `${when}: joined, or back from the file`);
  };
  check("restored");
  assert.equal(time("weeklyGoals", W, added), undefined);
  at(300, s => { s.weeklyGoals[W][2].done = true; });
  check("after the next save");
  assert.equal(time("weeklyGoals", W, added), 300, "a goal that got its id from the restore is noted like any other");

  // Undo gives the content back. Whatever time is there is the one from before, never that of the undo.
  start(undoneRecords({ copy, current: state(), storage }).records);
  assert.deepEqual([state().reviews, state().weeklyGoals, state().longTermGoals], [before.reviews, before.weeklyGoals, before.longTermGoals]);
  at(400, s => { s.logs[D].note = "later"; });
  for (const path of [["reviews", "2026"], ["weeklyOutputs", W], ["weeklyGoals", W, "a"], ["dailyGoals", D]]) assert.ok([undefined, timeOf(before, path)].includes(time(...path)), path.join());
});

test("records that noting chokes on are saved all the same, and the next save is noted again", () => {
  start({ weeklyGoals: { w: [{ id: ODD, text: "odd" }] } });
  const warned = quietly(() => {
    at(100, s => { s.weeklyGoals.w = []; });
    assert.equal(store.lastSaveSucceeded(), true);
    at(110, s => { s.logs[D] = { completed: [], note: "n" }; });
  });
  assert.equal(warned, 1);
  assert.equal(note(), 110);
});

test("a full storage is reported as before when noting throws too: one write, one error", () => {
  start({ weeklyGoals: { w: [{ id: ODD, text: "odd" }] } });
  const errors = [];
  store.onLocalSaveError(error => errors.push(error.message));
  full = true;
  writes = 0;
  quietly(() => store.update(s => { s.weeklyGoals.w = []; }));
  full = false;
  store.onLocalSaveError(() => {});
  assert.deepEqual([store.lastSaveSucceeded(), writes, errors], [false, 1, ["full"]]);
});

test("opening Money on a restored ledger that noting chokes on does not fail", () => {
  start({ ledger: { accounts: [{ id: ODD, name: "odd" }], categories: [], transactions: [] } });
  let opened;
  quietly(() => { opened = openMoney()(); });
  assert.ok(opened.accounts.length);
});

test("tidying the ledger does not take an unsaved change of something else with it", () => {
  start({ ledger: ledger.normalize(ledger.normalize(null, { lang: "en" }), { lang: "en" }) });
  at(100, s => { s.logs[D] = { completed: [], note: "a" }; });
  minute = 200;
  state().logs[D].note = "changed, not saved yet";
  store.tidy("ledger", s => { s.ledger = { ...clone(s.ledger), addedByTheApp: 1 }; });
  store.save();
  written();
  assert.equal(note(), 200);
});

// How each part of the state changes. A part that appears in the records must be listed here, or on the short list.
const OWN_TIMES = ["meta", "times", "health", "insights", "profile", "focusSessions"]; // a session is only ever added, with its start
const CHANGE = {
  habits: s => { s.habits[0].name = "Run"; },
  logs: s => { s.logs[D] = { completed: [], note: "changed" }; },
  reviews: s => { s.reviews["2026-12"] = "changed"; },
  dailyGoals: s => { s.dailyGoals[D] = [{ id: "d", text: "changed" }]; },
  weeklyGoals: s => { s.weeklyGoals.w[0].text = "changed"; },
  longTermGoals: s => { s.longTermGoals = []; },
  weeklyOutputs: s => { s.weeklyOutputs.w = "changed"; },
  weeklyReviews: s => { s.weeklyReviews.w = { text: "changed" }; },
  focusSettings: s => { s.focusSettings.preset = "changed"; },
  quoteSettings: s => { s.quoteSettings = { mode: "custom", items: ["changed"] }; },
  planning: s => { s.planning.phases = []; },
  ledger: s => { s.ledger.accounts[0].name = "changed"; },
  prefs: s => { s.prefs = { changed: true }; },
  wallMedia: s => { s.wallMedia = { wall: [] }; },
};

test("every part of the records gets a time when it changes, or has times of its own", () => {
  const records = { ...clone(seed), weeklyGoals: { w: [{ id: "g", text: "x" }] }, longTermGoals: [{ id: "l" }], focusSessions: [{ id: "f", date: D }],
    planning: { phases: [{ id: "p" }], note: "", currentPhaseId: "" }, ledger: ledger.normalize(null, { lang: "en" }), health: { sleep: {} },
    insights: { weeks: {}, marks: {} }, quoteSettings: { mode: "auto", items: [] }, prefs: {}, wallMedia: {}, profile: { name: "Sam" }, meta: {} };
  const { exportMeta, ...exported } = backup.createBackup("all", { state: records, storage: localStorage, suffix: "" }).data;
  const parts = new Set([...Object.keys(seed), ...Object.keys(records), ...Object.keys(exported), "times"]);
  for (const part of parts) {
    if (OWN_TIMES.includes(part)) continue;
    assert.ok(CHANGE[part], `${part}: say here how it changes`);
    start(records);
    at(100, CHANGE[part]);
    assert.ok(state().times?.[part === "logs" ? "logs" : part], `${part} changed and got no time`);
  }
});
