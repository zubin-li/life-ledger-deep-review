// A day, week or month file leaves out the import history, where a confirmed transfer is noted. The entry itself has to
// say so, or Money counts a card repayment as an expense after a restore when last month's purchases are not in the file.
import assert from "node:assert/strict";
import test from "node:test";
import "../core/ledger-core.js";
import "../public/bank-import.js";
import { createBackup, importedPayload, mergeBackupData } from "../core/backup.js";
import { seed } from "../core/config.js";

const L = globalThis.LifeLedgerLedger, B = globalThis.LifeLedgerBankImport, copy = value => JSON.parse(JSON.stringify(value));
const opened = ledger => copy(B.refreshImportedRows(L.normalize(ledger)).ledger);
// Imports a statement and accepts the preview as it is: every new row, every pair and every possible transfer.
function imported(ledger, accountId, rows) {
  const plan = B.planImport(copy(ledger), accountId, rows.map(([date, payee, amountMinor]) => ({ accountId, sourceId: `statement-${accountId}`, date, payee, text: payee, purpose: "", amountMinor, currency: "EUR" })));
  const transfers = plan.transfers.flatMap(item => item.kind === "ledger" ? [{ rowIndex: item.rowIndex, ledgerTxId: item.txId }] : item.kind === "withinFile" ? [{ rowAIndex: item.rowA._index, rowBIndex: item.rowB._index }] : []);
  const possibleOwnIndices = plan.transfers.filter(item => item.kind === "possible-own").map(item => item.txId || item.index);
  return opened(B.commitImport(copy(ledger), plan, { accountId, includeNew: true, transfers, possibleOwnIndices }).ledger);
}
const CARD = [["2026-08-20", "Example Shop", -2000], ["2026-09-12", "Zahlung erhalten", 45000]];
const BANK = [["2026-09-10", "American Express", -45000]];

// The card's August purchases are paid in September, and the repayment is paired with the card's side.
function source(order, card = CARD) {
  const ledger = L.normalize(null, { lang: "en" }), bank = ledger.accounts[0].id;
  ledger.accounts.push({ ...ledger.accounts[0], id: "card", name: "American Express", kind: "credit" }, { ...ledger.accounts[0], id: "third", name: "Example Savings" });
  const steps = { card: now => imported(now, "card", card), bank: now => imported(now, bank, BANK) };
  const first = steps[order[0]](opened(ledger));
  return { bank, first, ledger: steps[order[1]](first) };
}
const exported = (scope, ledger) => copy(createBackup(scope, { state: { ...copy(seed), habits: [], ledger }, date: "2026-09-10", month: "2026-09", storage: { getItem: () => null } }));
const restored = (file, ledger) => opened(mergeBackupData({ habits: [], logs: {}, ledger }, importedPayload(copy(file)).data, "en").ledger);
const repayment = ledger => !!ledger.transactions.find(tx => tx.amountMinor === -45000).transfer;
const byId = ledger => copy(ledger.transactions).sort((a, b) => a.id.localeCompare(b.id));
const september = (ledger, accounts) => { const { expenseMinor, incomeMinor } = L.monthSummary(L.scopeMoneyAccounts(ledger, accounts), "2026-09"); return [expenseMinor, incomeMinor].map(minor => minor || 0); };

for (const order of [["bank", "card"], ["card", "bank"]]) for (const scope of ["day", "week", "month"]) test(`a repayment confirmed by importing ${order.join(", then ")} stays a transfer after restoring a ${scope} file`, () => {
  const { bank, ledger: theirs } = source(order), before = copy(theirs), file = exported(scope, theirs);
  assert.deepEqual([repayment(theirs), september(theirs)], [true, [0, 0]], "on the device the file comes from");
  assert.deepEqual(theirs, before, "exporting changes nothing here");
  assert.deepEqual(file.data.ledger.meta.importBatches ?? [], [], "the import history stays out of the file");

  const mine = L.normalize(null, { lang: "en" });
  mine.accounts[0].name = "My bank";
  for (const here of [undefined, mine]) {
    const once = restored(file, here && copy(here));
    assert.deepEqual([repayment(once), september(once)], [true, [0, 0]]);
    assert.deepEqual(september(restored(file, copy(once))), [0, 0], "the same file again");

    const later = imported(once, "card", CARD);
    assert.deepEqual(september(later), [0, 0], "the card's statement comes later");
    // The day file has the bank's side only. With a third account left out, the card's side then counts as money from
    // another own account, as on any device that confirmed a repayment before it had the card's side.
    assert.deepEqual(september(later, [bank, "card"]), [0, scope === "day" ? 45000 : 0]);
  }
});

// Nothing was confirmed: the card's statement ended before the repayment, which is a transfer there by rule only.
test("accepted: a repayment without the card's side is an expense after a restore, as before", () => {
  const { ledger: theirs } = source(["card", "bank"], CARD.slice(0, 1));
  assert.equal(repayment(theirs), true);
  const once = restored(exported("month", theirs));
  assert.deepEqual([repayment(once), september(once)], [false, [-45000, 0]]);
});

test("restoring a file on the device it comes from leaves the import that confirmed the transfer undoable", () => {
  for (const order of [["bank", "card"], ["card", "bank"]]) for (const scope of ["day", "week", "month"]) {
    const { first, ledger } = source(order), back = restored(exported(scope, ledger), copy(ledger));
    assert.deepEqual(byId(back), byId(ledger), "nothing is marked where the confirmation is");
    const undone = B.undoImport(back, back.meta.importBatches.at(-1).id);
    assert.equal(undone.undone, true);
    assert.deepEqual(byId(undone.ledger), byId(first));
  }
});

// Imports made before entries gave a reason for their category can be paired later, too.
test("so does restoring a transfer that gives no reason", () => {
  const ledger = L.normalize(null, { lang: "en" }), bank = ledger.accounts[0].id;
  ledger.accounts.push({ ...ledger.accounts[0], id: "third", name: "Example Savings" });
  const first = imported(ledger, bank, [["2026-09-10", "Example Savings plan", -10000]]), [old] = first.transactions;
  delete old.categoryReason;
  old.categoryId = ledger.categories.find(c => c.defaultSlug === "travel").id;
  const theirs = imported(first, "third", [["2026-09-11", "Example deposit", 10000]]), paired = theirs.transactions.find(tx => tx.id === old.id);
  assert.deepEqual([paired.transfer, paired.categoryReason], [true, undefined]);
  const back = restored(exported("day", theirs), copy(theirs)), undone = B.undoImport(back, back.meta.importBatches.at(-1).id);
  assert.deepEqual(byId(back), byId(theirs));
  assert.equal(undone.undone, true);
  assert.deepEqual(byId(undone.ledger), byId(first));
});

// An entry that is here already is never changed by a dated file; where it is missing, it comes with the edit.
test("a transfer edited by hand on another device comes with its edit, and leaves the one here as it is", () => {
  const { bank, ledger } = source(["bank", "card"]), { id } = ledger.transactions.find(row => row.accountId === bank);
  ledger.transactions.find(row => row.id === id).updatedAt -= 1000; // imported a second before the edit
  const edited = copy(L.updateTransaction(ledger, id, { categoryId: ledger.categories.find(c => c.defaultSlug === "fees").id, note: "my note" }).ledger), file = exported("day", edited);
  for (const here of [ledger, edited]) assert.deepEqual(byId(restored(file, copy(here))), byId(here));
  const tx = restored(file).transactions.find(row => row.id === id);
  assert.deepEqual([tx.transfer, tx.categorySource, tx.note], [true, "manual", "my note"]);
});

test("a confirmed transfer deleted here comes back from its file, also one without a time of change", () => {
  const { bank, ledger } = source(["bank", "card"]), paid = ledger.transactions.find(row => row.accountId === bank);
  delete paid.updatedAt;
  const file = exported("day", ledger), back = restored(file, copy(L.removeTransaction(ledger, paid.id).ledger)).transactions.find(row => row.id === paid.id);
  assert.deepEqual([back.transfer, back.categorySource], [true, "manual"]);
});

test("a complete backup carries the import history and marks nothing", () => {
  const { ledger: theirs } = source(["bank", "card"]), { ledger } = exported("all", theirs).data;
  assert.deepEqual(ledger.transactions, theirs.transactions);
  assert.deepEqual(ledger.meta.importBatches, theirs.meta.importBatches);
});
