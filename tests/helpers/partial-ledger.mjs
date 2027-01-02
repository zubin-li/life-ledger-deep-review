// A made-up device with a ledger of its own, and an older day file from before it was changed. Used by the
// partial-restore-ledger tests (Node and browser). Day files go through the real export.
import "../../core/ledger-core.js";
import { createBackup } from "../../core/backup.js";
import { seed } from "../../core/config.js";

export const L = globalThis.LifeLedgerLedger;
export const copy = value => JSON.parse(JSON.stringify(value));
export const settled = ledger => copy(L.normalize(L.normalize(ledger, { lang: "en" }), { lang: "en" })); // normalize settles on the second pass
export const dayFile = (ledger, date = "2026-09-01", scope = "day") =>
  createBackup(scope, { state: { ...copy(seed), habits: [], ledger }, date, month: date.slice(0, 7), lang: "en", storage: { getItem: () => null } });

export const slug = (ledger, name) => ledger.categories.find(c => c.defaultSlug === name).id;
export const entry = (ledger, id, date, amountMinor, category, more = {}) =>
  ({ id, accountId: ledger.accounts[0].id, categoryId: slug(ledger, category), amountMinor, currency: "EUR", date, note: id, ...more });

export function devices() {
  const old = settled(null);
  const account = old.accounts[0].id;
  old.accounts[0].name = "Giro";
  const fixed = (id, category, amountMinor) => ({ id, label: id, categoryId: slug(old, category), accountId: account, amountMinor, currency: "EUR", dayOfMonth: 1, cadence: "monthly" });
  old.recurring = [fixed("rent", "housing", -90000), fixed("gym", "fees", -3000)];
  old.budgets = [["groceries", 30000], ["dining", 10000]].map(([category, limitMinor]) => ({ id: `budget-${category}`, categoryId: slug(old, category), month: "2026-09", limitMinor, currency: "EUR" }));
  old.transactions = [entry(old, "coffee", "2026-09-01", -1200, "dining"), entry(old, "lunch", "2026-09-01", -800, "dining")];
  const before = settled(old);

  // The same device later: lunch deleted, opening balance set, rent raised, gym and a budget deleted, names changed.
  const mine = copy(before);
  mine.accounts[0].name = "Main account";
  mine.accounts[0].openingBalanceMinor = 250000;
  mine.categories.find(c => c.id === slug(mine, "dining")).name = "Eating out";
  mine.recurring = [{ ...mine.recurring[0], amountMinor: -95000 }];
  mine.budgets = [{ ...mine.budgets[0], limitMinor: 45000 }];
  mine.settings.defaultCurrency = "CHF";
  mine.settings.monthlyBudgetMinor = 90000;
  mine.transactions = [mine.transactions.find(t => t.id === "coffee"), entry(mine, "auto-rent-2026-10", "2026-10-01", -95000, "housing", { recurringId: "rent" })];
  return { before, mine: settled(mine), file: dayFile(before) };
}
