// A fixed item is not posted again when the bank already shows its charge in another category, and nothing that is in the
// ledger is touched for that (core/ledger-core.js autoPostDueMonthlyRecurring). All records are fictional.
import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
await import("../core/ledger-core.js");
const L = globalThis.LifeLedgerLedger;

const NAME = "Example Studio";
// items: [id, payee, amount, more]; entries: [payee, amount, date, more]. All entries are in "other", all items in "education".
function post(items, entries, today = "2026-12-05") {
  const ledger = L.normalize(L.emptyLedger(), { lang: "en" }), accountId = ledger.accounts[0].id;
  const category = slug => ledger.categories.find(item => item.defaultSlug === slug).id;
  ledger.recurring = items.map(([id, note, amountMinor, more]) => ({ id, label: note, note, accountId, amountMinor, currency: "EUR", categoryId: category("education"), dayOfMonth: 1, cadence: "monthly", ...more }));
  ledger.transactions = entries.map(([note, amountMinor, date, more], i) => ({ id: `entry-${i}`, note, amountMinor, date, accountId, currency: "EUR", categoryId: category("other"), source: "import", ...more }));
  const before = L.normalize(ledger), result = L.autoPostDueMonthlyRecurring(before, { today });
  const after = result?.ledger ?? before, ids = new Set(before.transactions.map(tx => tx.id));
  assert.deepEqual(after.transactions.filter(tx => ids.has(tx.id)), before.transactions, "what was there is unchanged");
  return (result?.transactions ?? []).map(tx => `${tx.recurringId} ${tx.date}`);
}

test("an import of the same payee and amount pays the item, whatever its category", () => {
  assert.deepEqual(post([["a", NAME, -2500]], [[NAME, -2500, "2026-12-03"]]), []);
  assert.deepEqual(post([["a", NAME, -2500]], [[NAME, -2600, "2026-12-03"]]), [], "also after a small price change");
  assert.deepEqual(post([["a", NAME, -2500, { cadence: "weekly", weekday: 3 }]], [[NAME, -2500, "2026-12-02"]]), [], "weekly");
});

test("last month is not caught up when the bank shows it", () => {
  const item = [["a", NAME, -2500, { dayOfMonth: 20 }]], october = [NAME, -2500, "2026-10-20", { recurringId: "a" }];
  assert.deepEqual(post(item, [october]), ["a 2026-11-20"]);
  assert.deepEqual(post(item, [october, [NAME, -2500, "2026-11-21"]]), []);
});

test("anything else is still posted", () => {
  for (const [name, entry] of Object.entries({
    "nothing there": null, "another payee, same amount": ["Sample Shop", -2500, "2026-12-03"], "a much smaller purchase there": [NAME, -400, "2026-12-03"],
    "only last month": [NAME, -2500, "2026-11-03"], "typed by hand in another category": [NAME, -2500, "2026-12-03", { source: "manual" }],
  })) assert.deepEqual(post([["a", NAME, -2500]], entry ? [entry] : []), ["a 2026-12-01"], name);
});

test("two items of one payee: one import pays one of them", () => {
  assert.deepEqual(post([["a", NAME, -2500], ["b", NAME, -6000]], [[NAME, -2500, "2026-12-03"]]), ["b 2026-12-01"]);
  assert.equal(post([["a", NAME, -2500], ["b", NAME, -2500]], [[NAME, -2500, "2026-12-03"]]).length, 1);
});
