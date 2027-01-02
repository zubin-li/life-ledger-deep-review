// A day, week or month file leaves out the import history, where a confirmed transfer is noted. The entry itself has to
// say so, or Money counts a card repayment without the card's statement as an expense after a restore.
import assert from "node:assert/strict";
import test from "node:test";
import "../core/ledger-core.js";
import "../public/bank-import.js";
import { createBackup, importedPayload, mergeBackupData } from "../core/backup.js";
import { seed } from "../core/config.js";

const L = globalThis.LifeLedgerLedger, B = globalThis.LifeLedgerBankImport, copy = value => JSON.parse(JSON.stringify(value));
const storage = { getItem: () => null };
const repaid = { transfer: true, transferAccountId: "card", categoryId: "", categoryReason: "issuer: card repayment transfer" };

// Two repayments without the card's statement: the first was confirmed when it was imported, the second was not.
function source() {
  const ledger = L.normalize(null, { lang: "en" }), bank = ledger.accounts[0].id;
  const entry = (id, date, amountMinor, more) => ({ id, accountId: bank, date, amountMinor, currency: "EUR", note: "American Express", source: "import", importBatchId: "batch", bankFingerprint: id, ...more });
  ledger.accounts.push({ ...ledger.accounts[0], id: "card", name: "American Express", kind: "credit" }, { ...ledger.accounts[0], id: "third", name: "Example Savings" });
  ledger.transactions = [entry("confirmed", "2026-09-10", -45000, repaid), entry("automatic", "2026-09-10", -7000, repaid)];
  ledger.meta.importBatches = [{ id: "batch", accountId: bank, createdAt: 1, newTxIds: ["confirmed", "automatic"], merges: [], transferLinks: [{ txIds: ["confirmed"], hadTransfer: {} }], createdAccountIds: [] }];
  return copy(L.normalize(ledger));
}
const exported = (scope, ledger) => copy(createBackup(scope, { state: { ...copy(seed), habits: [], ledger }, date: "2026-09-10", month: "2026-09", storage }));
const opened = ledger => copy(B.refreshImportedRows(L.normalize(ledger)).ledger);
const transfers = ledger => Object.fromEntries(ledger.transactions.filter(tx => tx.amountMinor < -2500).map(tx => [tx.id, !!tx.transfer]));
// The preview ticks every pair and every possible transfer it offers.
function imported(ledger, rows) {
  const plan = B.planImport(copy(ledger), "card", rows.map(([date, payee, amountMinor]) => ({ accountId: "card", sourceId: `card-${rows[0][0]}`, date, payee, text: payee, purpose: "", amountMinor, currency: "EUR" })));
  const pairs = plan.transfers.filter(item => item.kind === "ledger").map(item => ({ rowIndex: item.rowIndex, ledgerTxId: item.txId }));
  const own = plan.transfers.filter(item => item.kind === "possible-own").map(item => item.txId || item.index);
  return opened(B.commitImport(copy(ledger), plan, { accountId: "card", includeNew: true, transfers: pairs, possibleOwnIndices: own }).ledger);
}

for (const scope of ["day", "week", "month"]) for (const fresh of [false, true]) test(`a confirmed transfer stays one after restoring a ${scope} file on ${fresh ? "a new device" : "a device with a ledger"}`, () => {
  const theirs = source(), before = copy(theirs), file = exported(scope, theirs);
  assert.deepEqual(theirs, before, "exporting changes nothing here");
  assert.deepEqual(file.data.ledger.meta.importBatches ?? [], [], "the import history stays out of the file");

  const mine = L.normalize(null, { lang: "en" });
  mine.accounts[0].name = "My bank";
  const restore = ledger => mergeBackupData({ habits: [], logs: {}, ledger }, importedPayload(copy(file)).data, "en").ledger;
  const once = opened(restore(fresh ? undefined : copy(mine)));
  assert.deepEqual(transfers(once), { confirmed: true, automatic: false });
  assert.equal(L.monthSummary(once, "2026-09").expenseMinor, -7000);
  assert.deepEqual(transfers(opened(restore(copy(once)))), { confirmed: true, automatic: false }, "the same file again");

  // The card's side comes later, then a statement with an earlier purchase. The source device does the same.
  const steps = [["2026-09-12", "Zahlung erhalten", 45000]], earlier = [["2026-09-01", "Example Shop", -2000]];
  const there = imported(opened(theirs), steps), here = imported(once, steps);
  assert.deepEqual(transfers(here), transfers(there));
  assert.equal(here.transactions.find(tx => tx.amountMinor === 45000).transfer, true);
  assert.deepEqual(transfers(imported(here, earlier)), transfers(imported(there, earlier)));
  // Also with only the bank and the card selected: there the card's side counts as money from another own account, as on
  // any device that confirmed the repayment before it had the card's side.
  const bank = theirs.accounts[0].id, accounts = [undefined, [bank, "card"]];
  const totals = ledger => accounts.map(ids => { const { expenseMinor, incomeMinor } = L.monthSummary(L.scopeMoneyAccounts(ledger, ids), "2026-09"); return [expenseMinor, incomeMinor]; });
  assert.deepEqual(totals(here), totals(there));
  assert.deepEqual(totals(here), [[-7000, 0], [-7000, 45000]]);
});

test("a complete backup carries the import history and marks nothing", () => {
  const theirs = source(), { ledger } = exported("all", theirs).data;
  assert.deepEqual(ledger.transactions, theirs.transactions);
  assert.deepEqual(ledger.meta.importBatches, theirs.meta.importBatches);
});
