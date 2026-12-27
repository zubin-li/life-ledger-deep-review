// Money fixes from the 2026-12 audit (M4-9, M4-16, M4-20): core behaviour only, no page.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const code = fs.readFileSync(new URL("../core/ledger-core.js", import.meta.url), "utf8");
const root = {};
let n = 0;
vm.runInNewContext(code, { window: root, globalThis: root, crypto: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` } });
const L = root.LifeLedgerLedger;
const FALLBACK = "fallback: no matching category rule";

function ledgerWithReviewRows(count) {
  let ledger = L.emptyLedger();
  const account = ledger.accounts[0].id;
  const cat = ledger.categories.find(c => c.kind === "expense" && !c.isGroup).id;
  for (let i = 0; i < count; i += 1) {
    ({ ledger } = L.addTransaction(ledger, { accountId: account, categoryId: cat, amountMinor: -100 - i, currency: "EUR", date: "2026-11-01", note: `shop ${i}` }));
  }
  ledger.transactions.forEach(t => { t.categoryReason = FALLBACK; t.categorySource = "auto"; });
  return { ledger, cat, other: ledger.categories.find(c => c.kind === "expense" && !c.isGroup && c.id !== cat).id };
}

test("editing only the note keeps a row in 'to review' (M4-9)", () => {
  const { ledger, cat } = ledgerWithReviewRows(1);
  const id = ledger.transactions[0].id;
  const res = L.updateTransaction(ledger, id, { note: "new note", categoryId: cat });
  const tx = res.ledger.transactions.find(t => t.id === id);
  assert.equal(tx.categoryReason, FALLBACK);
});

test("a real category change still marks the row as chosen (M4-9)", () => {
  const { ledger, other } = ledgerWithReviewRows(1);
  const id = ledger.transactions[0].id;
  const tx = L.updateTransaction(ledger, id, { categoryId: other }).ledger.transactions.find(t => t.id === id);
  assert.equal(tx.categorySource, "manual");
  assert.equal(tx.categoryReason, undefined);
});

test("one category for many review rows in one pass (M4-16)", () => {
  const { ledger, other } = ledgerWithReviewRows(300);
  const ids = ledger.transactions.map(t => t.id);
  const next = L.reviewCategoryMany(ledger, ids, other);
  assert.equal(next.transactions.filter(t => t.categoryId === other && t.categorySource === "manual").length, 300);
  assert.equal(L.reviewCategoryMany(ledger, ids, "no-such-category"), null);
});

test("undo of a delete that is already back adds no second copy (M4-20)", () => {
  const { ledger } = ledgerWithReviewRows(2);
  const tx = ledger.transactions[0];
  const once = L.restoreTransaction(ledger, tx, 0);
  assert.equal(once.transactions.filter(t => t.id === tx.id).length, 1);
});
