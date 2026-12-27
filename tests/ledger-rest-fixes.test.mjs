// Money fixes from the 2026-12 audit (M4-9, M4-16, M4-20): core behaviour only, no page.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const code = fs.readFileSync(new URL("../core/ledger-core.js", import.meta.url), "utf8");
const root = {};
vm.runInNewContext(code, { globalThis: root });
const L = root.LifeLedgerLedger;
const FALLBACK = "fallback: no matching category rule";

function ledgerWithReviewRows(count) {
  const ledger = L.normalize(null);
  const cat = ledger.categories.find(c => c.defaultSlug === "other").id;
  ledger.transactions = Array.from({ length: count }, (_, i) => ({
    id: `row-${i + 1}`, accountId: ledger.accounts[0].id, categoryId: cat, currency: "EUR", date: "2026-11-01",
    amountMinor: -100 - i, note: `shop ${i}`, source: "import", categoryReason: FALLBACK,
  }));
  return { ledger: L.normalize(ledger), cat, other: ledger.categories.find(c => c.defaultSlug === "dining").id };
}

test("editing only the note keeps a row in 'to review' (M4-9)", () => {
  const { ledger, cat } = ledgerWithReviewRows(1);
  const id = ledger.transactions[0].id;
  const res = L.updateTransaction(ledger, id, { note: "new note" });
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

test("undo of a habit delete brings back only its own ticks, in their old place (M5-7)", async () => {
  const { deletionSnapshot, removeHabit, restoreHabit } = await import("../core/habits.js");
  const state = { habits: [{ id: "a" }, { id: "b" }, { id: "c" }], logs: { d1: { completed: ["b", "a"] } } };
  const snap = deletionSnapshot(state, "b");
  removeHabit(state, "b");
  state.logs.d1.completed.push("c"); // ticked after the delete
  restoreHabit(state, snap);
  assert.deepEqual(state.logs.d1.completed, ["b", "a", "c"]);
});

test("restoring a backup onto a device with a renamed account but no entries merges, never replaces (review)", () => {
  const mine = L.normalize(null);
  mine.accounts[0].name = "My Giro";
  const backup = L.normalize(null);
  backup.accounts[0].name = "Backup Cash";
  const merged = L.mergeLedgerForBackup(mine, backup);
  assert.ok(merged.accounts.some(a => a.name === "My Giro"));
  // An untouched new device still takes the backup as it is (M3-23).
  assert.deepEqual(Array.from(L.mergeLedgerForBackup(L.normalize(null), backup).accounts, a => a.name), ["Backup Cash"]);
});

test("a conflict merge told to keep this device's side ignores record clocks (review)", async () => {
  const { mergeSyncObject } = await import("../core/sync.js");
  const base = { tx: [{ id: "a", note: "old", updatedAt: 1 }] };
  const local = { tx: [{ id: "a", note: "mine", updatedAt: 2 }] };
  const remote = { tx: [{ id: "a", note: "theirs", updatedAt: 9 }] };
  assert.equal(mergeSyncObject(base, local, remote, "always").tx[0].note, "mine");
  assert.equal(mergeSyncObject(base, local, remote, true).tx[0].note, "theirs");
});

test("an untouched device is recognised with real UUID ids too, and still merges once renamed (review)", () => {
  const r = { crypto: globalThis.crypto };
  vm.runInNewContext(code, { globalThis: r });
  const U = r.LifeLedgerLedger;
  const backup = U.normalize(null);
  backup.accounts[0].name = "Backup Cash";
  const fresh = U.normalize(U.normalize(null));
  assert.match(fresh.accounts[0].id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(Array.from(U.mergeLedgerForBackup(fresh, backup).accounts, a => a.name), ["Backup Cash"]);
  fresh.accounts[0].name = "My Giro";
  assert.ok(U.mergeLedgerForBackup(fresh, backup).accounts.some(a => a.name === "My Giro"));
  // A device whose entries were all deleted but which still has learned payee rules is not "untouched" either.
  const learned = U.normalize(U.normalize(null));
  learned.meta.noteCategoryHints = { "example cafe": learned.categories[0].id };
  assert.equal(Object.keys(U.mergeLedgerForBackup(learned, backup).meta.noteCategoryHints || {}).length, 1);
});
