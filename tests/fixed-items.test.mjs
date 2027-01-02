// #114: an old import that pays a fixed item is not posted again.
import assert from "node:assert/strict";
import test from "node:test";
import { moneyApp, oldImport, rows } from "./helpers/money-render.mjs";

const TODAY = "2026-12-02"; // the first Wednesday of the month, so a weekly item is due once
const PAID = [["imported", "education"]];

for (const cadence of ["monthly", "weekly"]) test(`an old import that pays a ${cadence} fixed item is not posted again`, () => {
  assert.deepEqual(rows(moneyApp(TODAY, { ledger: oldImport(TODAY, { cadence }) }).open()), PAID);
});

test("a fixed item that nothing has paid is still posted when Money opens", () => {
  assert.deepEqual(rows(moneyApp(TODAY, { ledger: oldImport(TODAY, { paid: false }) }).open()), [["auto-rec-lessons-2026-12", "education"]]);
});

test("records replaced after Money was already open get today's categories, also when nothing is due", () => {
  const app = moneyApp(TODAY, { ledger: oldImport(TODAY, { paid: false }) });
  app.open();
  app.state = { ledger: { ...oldImport(TODAY), recurring: [] } };
  assert.deepEqual(rows(app.open()), PAID);
});

// An import, or a category rule learned meanwhile, changes the ledger without a new set of records.
test("nor is one that comes into the same records after Money was already open", () => {
  const app = moneyApp(TODAY, { ledger: oldImport(TODAY, { paid: false }) });
  app.open();
  app.state.ledger = oldImport(TODAY);
  assert.deepEqual(rows(app.open()), PAID);
});

test("the same holds for records replaced after Money was already open", () => {
  const app = moneyApp(TODAY, { ledger: oldImport(TODAY, { paid: false }) });
  app.open();
  app.state = { ledger: oldImport(TODAY) };
  assert.deepEqual(rows(app.open()), PAID);
});

// Two fixed items of 25.00 in one category. On this Wednesday "a" and "b" are due together and "month" was due the day before.
const items = { friday: { cadence: "weekly", weekday: 5 }, a: { cadence: "weekly" }, b: { cadence: "weekly" }, month: { cadence: "monthly" }, second: { cadence: "monthly" }, later: { cadence: "monthly", dayOfMonth: 2 }, month4: { cadence: "monthly", dayOfMonth: 4 } };
function several(ids, { category = "other", dates = [TODAY], swap = false } = {}) {
  const ledger = oldImport(TODAY), [item] = ledger.recurring, [paid] = ledger.transactions;
  ledger.recurring = ids.map(id => ({ ...item, weekday: 3, ...items[id], id }));
  ledger.transactions = dates.map((date, i) => ({ ...paid, id: `paid-${i + 1}`, date, categoryId: ledger.categories.find(c => c.defaultSlug === category).id }));
  if (swap) { ledger.recurring.reverse(); ledger.transactions.reverse(); }
  return ledger;
}
const copy = value => JSON.parse(JSON.stringify(value));
const ids = ledger => ledger.transactions.map(tx => tx.id).sort();

// One old import settles one item. Weekly items go first, then the one due first, then by id; the other one is posted.
for (const [name, due, posted] of [
  ["two weekly items due the same day", ["a", "b"], "auto-b-2026-12-02"],
  ["a monthly and a weekly item", ["month", "a"], "auto-month-2026-12"],
  ["two monthly items due the same day", ["month", "second"], "auto-second-2026-12"],
  ["two monthly items due one after the other", ["month", "later"], "auto-later-2026-12"],
]) test(`one old import settles one of ${name}`, () => {
  for (const swap of [false, true]) {
    const old = several(due, { swap }), app = moneyApp(TODAY, { ledger: copy(old) });
    const opened = copy(app.open());
    assert.deepEqual(ids(opened), [posted, "paid-1"]);
    assert.deepEqual(copy(app.open()), opened, "opening Money again");
    app.state = { ledger: copy(old) };
    assert.deepEqual(ids(app.open()), [posted, "paid-1"], "after the old ledger was restored");
    app.state = { ledger: copy(opened) };
    assert.deepEqual(copy(app.open()), opened, "after the new ledger was restored");
    assert.deepEqual(copy(moneyApp(TODAY, { ledger: copy(opened) }).open()), opened, "after the app was started again");
  }
});

test("two old imports settle a monthly and a weekly item, whichever could have taken both", () => {
  for (const swap of [false, true]) assert.deepEqual(ids(moneyApp("2026-12-08", { ledger: several(["month", "a"], { dates: ["2026-12-02", "2026-12-07"], swap }) }).open()), ["paid-1", "paid-2"]);
});

// Which item an import settled stays with it, so an item that falls due later in the week or month is posted either way.
for (const [name, due, friday] of [
  ["two weekly items", ["a", "friday"], "auto-friday-2026-12-04"],
  ["a weekly and a later monthly item", ["a", "month4"], "auto-month4-2026-12"],
]) test(`opening Money on Wednesday and Friday gives what opening it on Friday gives: ${name}`, () => {
  for (const swap of [false, true]) {
    const old = several(due, { swap }), open = (today, ledger) => copy(moneyApp(today, { ledger: copy(ledger) }).open());
    const wednesday = open(TODAY, old);
    assert.deepEqual(ids(wednesday), ["paid-1"]);
    assert.deepEqual(ids(open("2026-12-04", old)), [friday, "paid-1"], "Friday only");
    assert.equal(wednesday.transactions[0].recurringId, "a");
    const both = open("2026-12-04", wednesday);
    assert.deepEqual(ids(both), [friday, "paid-1"], "Wednesday, then Friday");
    assert.deepEqual(open("2026-12-04", both), both, "again");
    const app = moneyApp("2026-12-04", { ledger: copy(both) });
    app.open();
    app.state = { ledger: copy(wednesday) };
    assert.deepEqual(ids(app.open()), [friday, "paid-1"], "Wednesday's ledger restored on Friday");
  }
});

// Tuesday's copy has the import in its category, but nothing was due yet. Restoring a dated file never changes an entry
// that is here already: Wednesday's device keeps which item the import settled, and Tuesday's goes on as without the file.
test("merging a backup keeps which item an import settled here, and a change made by hand here", () => {
  const L = globalThis.LifeLedgerLedger, old = several(["a", "friday"], { dates: ["2026-12-01"] });
  Object.assign(old.transactions[0], { createdAt: 1000, updatedAt: 1000 });
  const open = (today, ledger) => copy(moneyApp(today, { ledger: copy(ledger) }).open()), merge = (into, file) => copy(L.mergeLedgerForBackup(copy(into), copy(file)));
  const tuesday = open("2026-12-01", old), wednesday = open(TODAY, old);
  assert.deepEqual([tuesday, wednesday].map(ledger => ledger.transactions[0].recurringId), [undefined, "a"]);
  const edited = copy(tuesday);
  Object.assign(edited.transactions[0], { note: "my note", updatedAt: 2000 });
  for (const [here, file] of [[wednesday, tuesday], [tuesday, wednesday], [wednesday, edited], [edited, wednesday]]) {
    const merged = merge(here, file);
    assert.deepEqual(merged.transactions, here.transactions);
    assert.deepEqual(merge(merged, file).transactions, here.transactions, "the same file again");
    const friday = open("2026-12-04", merged);
    assert.deepEqual(ids(friday), ids(open("2026-12-04", here)));
    assert.deepEqual(ids(friday).includes("auto-friday-2026-12-04"), here === wednesday);
    assert.deepEqual(open("2026-12-04", friday), friday, "again");
  }
});

// The rule for payments that were in the category all along is the one of before: nothing new appears in such a ledger.
test("a ledger whose payments already have the category gets no new entries", () => {
  const weeks = ["2026-12-02", "2026-12-09", "2026-12-16", "2026-12-23"];
  for (const due of [["a", "b"], ["month", "a"]]) for (const dates of [[TODAY], weeks]) {
    assert.deepEqual(ids(moneyApp(dates.at(-1), { ledger: several(due, { category: "education", dates }) }).open()), dates.map((_, i) => `paid-${i + 1}`));
  }
});

// Money cannot tell the two apart: category, amount, account and currency are all it compares.
test("another purchase of that amount which only now gets the item's category counts as its payment", () => {
  assert.deepEqual(rows(moneyApp(TODAY, { ledger: oldImport(TODAY, { label: "Example Language School", note: "Example Fahrschule" }) }).open()), PAID);
});
