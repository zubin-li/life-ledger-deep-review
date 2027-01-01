// Restoring a day, week or month only adds to the ledger: one table for what is added and what stays, through the
// real export, import, merge and normalize. Everything is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { importedPayload, mergeBackupData } from "../core/backup.js";
import { readUndoCopy, restoredRecords, undoneRecords } from "../core/restore.js";
import { L, copy, dayFile, devices, entry, settled, slug } from "./helpers/partial-ledger.mjs";
import { moneyApp } from "./helpers/money-render.mjs";

function restore(current, file) {
  const picked = importedPayload(copy(file)).data;
  const inputs = copy([current, picked]);
  const state = { habits: [], logs: {}, ...(current && { ledger: current }) };
  const merged = mergeBackupData(state, picked, "en").ledger;
  assert.deepEqual(copy([current, picked]), inputs, "both inputs stay as they are");
  return settled(merged);
}
const sorted = transactions => [...transactions].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
const only = (ledger, changes) => settled({ ...copy(ledger), ...changes });
// A file as older versions wrote it: the whole ledger, with hints, names and sources.
const olderFile = ledger => ({ ...dayFile(ledger), data: { habits: [], logs: {}, ledger: copy(ledger) } });
function withEverything(ledger) {
  const out = copy(ledger);
  out.settings.ownerNames = ["Example Person"];
  out.settings.fixedIncomeSources = [{ merchantKey: "example employer", currency: "EUR", label: "Salary", enabled: true }];
  out.settings.subscriptionSources = [{ id: "source", label: "Example Streaming", merchantKey: "example streaming", amountMinor: -999, currency: "EUR" }];
  out.meta.noteCategoryHints = { "example cafe": slug(out, "dining") };
  out.meta.merchantNames = { "example cafe": "Example Cafe" };
  out.meta.dismissedRecurringKeys = ["income:EUR:example"];
  out.meta.importBatches = [{ id: "batch", accountId: out.accounts[0].id, createdAt: 1, newTxIds: [], merges: [], transferLinks: [], createdAccountIds: [] }];
  return settled(out);
}

test("only the missing entries are added; accounts, categories, budgets, fixed items and settings stay", () => {
  const { before, mine, file } = devices();
  const expected = only(mine, { transactions: sorted([...mine.transactions, before.transactions.find(t => t.id === "lunch")]) });
  assert.deepEqual(restore(mine, file), expected);
  for (const scope of ["week", "month"]) assert.deepEqual(restore(mine, dayFile(before, "2026-09-01", scope)), expected, scope);
  assert.equal(L.autoPostDueMonthlyRecurring(expected, { today: "2026-10-15" }), null);
});

test("an older file with hints, names and sources adds nothing of them", () => {
  const { before, mine } = devices();
  const older = withEverything(before);
  assert.deepEqual(restore(mine, olderFile(older)), only(mine, { transactions: sorted([...mine.transactions, older.transactions.find(t => t.id === "lunch")]) }));
});

test("the same entry on both sides stays as it is here, whether the file's is newer, older or without a time", () => {
  for (const updatedAt of [9, 1, undefined]) {
    const { before } = devices();
    const mine = only(before, { transactions: [entry(before, "coffee", "2026-09-01", -1200, "dining", { updatedAt: 5 })] });
    const theirs = only(before, { transactions: [entry(before, "coffee", "2026-09-01", -9900, "groceries", { note: "File", updatedAt })] });
    assert.deepEqual(restore(mine, dayFile(theirs)), mine, String(updatedAt));
  }
});

test("a transfer confirmed here is not turned back into an expense", () => {
  const { before } = devices();
  const here = only(before, { transactions: [entry(before, "move", "2026-09-01", -10000, "dining", { transfer: true })] });
  const theirs = only(before, { transactions: [entry(before, "move", "2026-09-01", -10000, "dining", { updatedAt: 9 })] });
  assert.deepEqual(restore(here, dayFile(theirs)), here);
});

test("accepted: an expense here stays one when the file brings the confirmed other end", () => {
  const { before } = devices();
  const savings = { ...before.accounts[0], id: "savings", name: "Savings" };
  const out = entry(before, "out", "2026-09-01", -10000, "dining");
  const into = entry(before, "in", "2026-09-01", 10000, "dining", { accountId: "savings", transfer: true, transferAccountId: before.accounts[0].id });
  const mine = only(before, { transactions: [out] });
  const theirs = only(before, { accounts: [...before.accounts, savings], transactions: [{ ...out, transfer: true, transferAccountId: "savings" }, into] });
  const result = restore(mine, dayFile(theirs));
  assert.deepEqual(result, only(mine, { accounts: [...mine.accounts, theirs.accounts.find(a => a.id === "savings")], transactions: sorted([...mine.transactions, theirs.transactions.find(t => t.id === "in")]) }));
  assert.equal(result.transactions.find(t => t.id === "out").transfer, undefined);
});

// Money looks at every imported entry again when it opens. What a person had decided about one stands in the file's
// import history and rules, which are not taken: the added entry has to carry it itself.
test("an older file: a confirmed card repayment and a saved category stay what they were when Money opens", () => {
  const { before, mine: device } = devices();
  const mine = only(device, { settings: { ...device.settings, defaultCurrency: "EUR" } }); // the month below counts euros
  const theirs = copy(before), bank = before.accounts[0].id, card = { ...before.accounts[0], id: "card", name: "American Express", kind: "credit" };
  theirs.accounts.push(card);
  const bill = (id, more) => entry(before, id, "2026-09-01", -45000, "dining", { note: "American Express", source: "import", transfer: true, transferAccountId: "card", categoryId: "", categoryReason: "issuer: card repayment transfer", ...more });
  theirs.transactions = [
    bill("confirmed", { importBatchId: "batch" }), bill("automatic", { amountMinor: -7000 }),
    entry(before, "ruled", "2026-09-01", -2500, "other", { note: "Example Fahrschule", source: "import" }),
    entry(before, "manual", "2026-09-02", -2700, "other", { note: "Example Fahrschule", source: "import", categorySource: "manual" }),
    // Waiting for a decision when the file was made: the rule came later and says nothing about these two.
    entry(before, "waiting", "2026-09-02", -2800, "other", { note: "Example Quux", source: "import", categoryReason: "fallback: no matching category rule" }),
    bill("missing", { amountMinor: -9000, transfer: false, transferAccountId: "", categoryId: slug(before, "credit-card"), categoryReason: "issuer: card statement missing" }),
    entry(before, "unruled", "2026-09-01", -2600, "other", { note: "Example Musikschule Fahrschule", source: "import" }),
  ];
  theirs.meta.importBatches = [{ id: "batch", accountId: bank, createdAt: 1, newTxIds: ["confirmed"], merges: [], transferLinks: [{ txIds: ["confirmed", "card-side"], hadTransfer: {} }], createdAccountIds: [] }];
  theirs.meta.noteCategoryHints = { "example fahrschule": slug(before, "other"), "example quux": slug(before, "other"), "american express": slug(before, "credit-card") };
  const file = importedPayload(copy(olderFile(settled(theirs)))), storage = { getItem: () => null };
  const here = { habits: [], logs: {}, ledger: mine };
  const restoredOnce = restoredRecords({ picked: file, current: here, storage, lang: "en" });
  const opened = records => copy(moneyApp("2026-10-15", copy(records)).open());
  const once = opened(restoredOnce.records), by = (ledger, id) => ledger.transactions.filter(tx => tx.id === id);

  const [repayment] = by(once, "confirmed");
  assert.deepEqual([repayment.transfer, repayment.transferAccountId, repayment.categoryId, repayment.amountMinor], [true, "card", "", -45000]);
  assert.equal(by(once, "automatic")[0].transfer, false, "a repayment nobody confirmed still follows the rule");
  assert.deepEqual(["ruled", "manual"].map(id => [by(once, id)[0].categoryId, by(once, id)[0].categoryReason || ""]),
    [[slug(before, "other"), "saved category rule"], [slug(before, "other"), ""]]);
  assert.equal(by(once, "unruled")[0].categoryId, slug(before, "education"), "without a rule in the file today's rules decide");
  assert.equal(L.monthSummary(once, "2026-09").expenseMinor, L.monthSummary(mine, "2026-09").expenseMinor - 7000 - 2500 - 2600 - 2700 - 2800 - 9000);

  assert.deepEqual([once.meta.importBatches ?? [], once.meta.noteCategoryHints], [mine.meta.importBatches ?? [], mine.meta.noteCategoryHints], "no history and no rule of the file");
  for (const tx of mine.transactions) assert.deepEqual(by(once, tx.id), [tx]);
  const twice = opened(restoredRecords({ picked: file, current: { ...here, ledger: once }, storage, lang: "en" }).records);
  assert.deepEqual(twice.transactions, once.transactions, "the same file again changes nothing");
  assert.deepEqual(["waiting", "missing"].map(id => by(once, id)[0].categoryReason), ["fallback: no matching category rule", "issuer: card statement missing"]);

  // The card's side of the confirmed repayment comes later, with every suggested pair accepted, as the preview does.
  const B = globalThis.LifeLedgerBankImport, spending = L.monthSummary(once, "2026-09").expenseMinor;
  const plan = B.planImport(copy(once), "card", [{ accountId: "card", sourceId: "statement", date: "2026-09-02", amountMinor: 45000, currency: "EUR", payee: "Zahlung erhalten", text: "", purpose: "" }]);
  const pairs = plan.transfers.filter(item => item.kind === "ledger").map(item => ({ rowIndex: item.rowIndex, ledgerTxId: item.txId }));
  const own = plan.transfers.filter(item => item.kind === "possible-own" && !item.txId).map(item => item.index);
  const later = copy(B.commitImport(copy(once), plan, { accountId: "card", includeNew: true, transfers: pairs, possibleOwnIndices: own }).ledger);
  assert.equal(by(later, "confirmed")[0].transfer, true);
  assert.equal(L.monthSummary(later, "2026-09").expenseMinor, spending);
  const undone = undoneRecords({ copy: readUndoCopy(JSON.stringify(restoredOnce.undoCopy)), current: { ...here, ledger: once }, storage });
  assert.deepEqual(copy(undone.records.ledger), mine);
});

test("only the accounts and categories that an added entry uses come along, as the file has them", () => {
  const { before, mine } = devices();
  const theirs = copy(before);
  const account = (id, more) => ({ ...theirs.accounts[0], id, name: id, openingBalanceMinor: 7000, ...more });
  theirs.accounts.push(account("bank"), account("other-end"), account("unused"));
  const category = (id, more) => ({ id, name: id, nameZh: "", nameDe: "", kind: "expense", icon: "more", color: "sage", parentId: "", archived: false, defaultSlug: "", isGroup: false, ...more });
  theirs.categories.push(category("group", { isGroup: true }), category("leaf", { parentId: "group" }), category("unused-leaf"));
  // A transfer over two days: the file of the first day holds one end only.
  theirs.transactions.push(
    entry(theirs, "ticket", "2026-09-01", -500, "dining", { accountId: "bank", categoryId: "leaf" }),
    entry(theirs, "send", "2026-09-01", -2000, "dining", { accountId: "bank", transfer: true, transferAccountId: "other-end" }),
    entry(theirs, "arrive", "2026-09-02", 2000, "dining", { accountId: "other-end", transfer: true, transferAccountId: "bank" }),
  );
  const file = settled(theirs);
  const pick = (list, ids) => ids.map(id => list.find(item => item.id === id));
  const added = pick(file.transactions, ["lunch", "ticket", "send"]);
  assert.deepEqual(restore(mine, dayFile(file)), only(mine, {
    accounts: [...mine.accounts, ...pick(file.accounts, ["bank", "other-end"])],
    categories: [...mine.categories, ...pick(file.categories, ["group", "leaf"])],
    transactions: sorted([...mine.transactions, ...added]),
  }));
});

test("an archived account stays archived, and a fixed item keeps its skipped months", () => {
  const { before, mine } = devices();
  const here = only(mine, { accounts: [{ ...mine.accounts[0], archived: true }, { ...mine.accounts[0], id: "now", name: "Now" }], recurring: [{ ...mine.recurring[0], skippedMonths: ["2026-09"] }] });
  assert.deepEqual(restore(here, dayFile(before)), only(here, { transactions: sorted([...here.transactions, before.transactions.find(t => t.id === "lunch")]) }));
});

test("the same file twice changes nothing; A, then B, then A again neither", () => {
  const { before, mine, file } = devices();
  const other = dayFile(only(before, { transactions: [entry(before, "book", "2026-09-02", -1500, "dining")] }), "2026-09-02");
  const once = restore(mine, file);
  assert.deepEqual(restore(once, file), once);
  const both = restore(once, other);
  assert.deepEqual(both.transactions.map(t => t.id), ["coffee", "lunch", "book", "auto-rent-2026-10"]);
  assert.deepEqual(restore(both, file), both);
});

test("a new device takes the file's ledger, but no fixed item, so nothing is posted", () => {
  const { before } = devices();
  const theirs = withEverything(only(before, { settings: { ...before.settings, defaultCurrency: "CHF", monthlyBudgetMinor: 90000 } }));
  for (const [file, ledger] of [[dayFile(theirs), importedPayload(copy(dayFile(theirs))).data.ledger], [olderFile(theirs), theirs]]) {
    for (const device of [undefined, settled(null)]) {
      const result = restore(device, file);
      assert.deepEqual(result, only(ledger, { recurring: [] }));
      assert.equal(result.settings.defaultCurrency, "CHF");
      assert.equal(L.autoPostDueMonthlyRecurring(result, { today: "2026-10-15" }), null);
    }
  }
});

// A file of someone who uses francs, and what a device that has only opened Money holds, as the page itself makes it.
function francs() {
  const theirs = copy(devices().before);
  Object.assign(theirs.settings, { defaultCurrency: "CHF", monthlyBudgetMinor: 90000 });
  theirs.accounts[0].currency = "CHF";
  for (const item of [...theirs.transactions, ...theirs.budgets, ...theirs.recurring]) item.currency = "CHF";
  return settled(theirs);
}
const openedMoney = (lang, state = { habits: [], logs: {} }) => { const app = moneyApp("2026-10-15", state, lang); app.open(); return app.state; };

test("a device that has only opened Money is new: it takes the file's currency and budgets, no fixed item", () => {
  const theirs = francs(), file = dayFile(theirs), picked = importedPayload(copy(file)).data;
  for (const lang of ["en", "zh", "de"]) {
    const opened = openedMoney(lang);
    const reloaded = openedMoney(lang, copy(opened));
    for (const [name, state] of Object.entries({ opened, reloaded })) {
      const result = settled(mergeBackupData(copy(state), picked, lang).ledger);
      assert.deepEqual(result, settled({ ...copy(picked.ledger), recurring: [] }), `${lang}, ${name}`);
      assert.deepEqual([result.accounts.length, result.settings.defaultCurrency, result.settings.monthlyBudgetMinor, result.budgets, result.recurring], [1, "CHF", 90000, theirs.budgets, []]);
      assert.equal(L.monthSummary(result, "2026-09").expenseMinor, -2000);
    }
  }
});

test("after Money was opened, one renamed account or changed setting makes the ledger its own", () => {
  const file = dayFile(francs());
  for (const current of [openedMoney("en").ledger, settled(null)]) {
    for (const change of [l => { l.accounts[0].name = "Mine"; }, l => { l.settings.monthlyBudgetMinor = 100; }]) {
      const mine = copy(current);
      change(mine);
      const result = restore(mine, file);
      assert.deepEqual([result.settings, result.budgets], [settled(mine).settings, []]);
    }
  }
  // Clearing the fixed categories and nothing else leaves what Money itself makes: taken as new.
  const cleared = settled(null);
  cleared.settings.fixedCategoryIds = [];
  assert.equal(restore(cleared, file).settings.defaultCurrency, "CHF");
});

test("a category that is here already does not bring its old group back", () => {
  const { before } = devices();
  const group = { id: "old-group", name: "Old", nameZh: "", nameDe: "", kind: "expense", icon: "more", color: "sage", parentId: "", archived: false, defaultSlug: "", isGroup: true };
  const theirs = only(before, { categories: [...before.categories.map(c => c.id === slug(before, "dining") ? { ...c, parentId: group.id } : c), group] });
  const mine = only(before, { transactions: [] });
  assert.deepEqual(restore(mine, dayFile(theirs)), only(mine, { transactions: theirs.transactions }));
});
