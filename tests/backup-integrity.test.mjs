import test from "node:test";
import assert from "node:assert/strict";
import "../core/ledger-core.js";
import { scopedState, importedPayload } from "../core/backup.js";
import { emptyPlanning } from "../core/planning.js";

const state = { habits: [], logs: {}, planning: { ...emptyPlanning(), note: "keep me" } };
const month = { scope: "month", start: "2026-03-01", end: "2026-03-31" };

test("full backup round trips planning independently, dated export omits it", () => {
  const full = scopedState(state, { scope: "all" });
  assert.deepEqual(importedPayload(full).data.planning, state.planning);
  assert.notEqual(full.planning, state.planning);
  assert.equal(scopedState(state, month).planning, undefined);
  assert.throws(() => importedPayload({ ...state, planning: { phases: "bad" } }));
});

test("unknown scope and broken nested data cannot reach restore", () => {
  for (const bad of [
    { exportMeta: { scope: "mont" } },
    { logs: { "2026-03-01": null } },
    { habits: [{ id: "h", versions: [null] }] },
    { logs: { "2026-03-01": { completed: "bad" } } },
    { habits: [{ id: "h", versions: [{ effectiveDate: 1 }] }] },
    { weeklyGoals: { "2026-W01": {} } },
    { focusSessions: [null] },
  ]) assert.throws(() => importedPayload({ habits: [], logs: {}, ...bad }), JSON.stringify(bad));
  for (const scope of ["oops", "", null, undefined])
    assert.throws(() => importedPayload({ format: "life-ledger-backup", schemaVersion: 3, scope, data: state }));
});

test("partial ledger export excludes out-of-range undo data, personal hints and identity", () => {
  const ledger = globalThis.LifeLedgerLedger.normalize(null);
  ledger.accounts[0].iban = "PRIVATE";
  ledger.settings.ownerNames = ["PRIVATE"];
  ledger.meta.noteCategoryHints = { PRIVATE: "x" };
  ledger.meta.importBatches = [{ id: "b", merges: [{ txId: "t", before: { note: "PRIVATE" } }] }];
  ledger.transactions = ["03","04"].map(m => ({ id: m, accountId: ledger.accounts[0].id,
    categoryId: "", currency: "EUR", amountMinor: -100, source: "manual", date: "2026-"+m+"-01", note: m === "03" ? "ok" : "PRIVATE" }));
  Object.assign(ledger.transactions[0], { iban: "PRIVATE", ownerName: "PRIVATE", counterpartyIban: "PRIVATE" });
  const partial = scopedState({ ...state, ledger }, month).ledger;
  assert.deepEqual(partial.transactions.map(t => t.id), ["03"]);
  assert.ok(!JSON.stringify(partial).includes("PRIVATE"));
  const all = scopedState({ ...state, ledger }, { scope: "all" }).ledger;
  assert.equal(all.meta.importBatches[0].merges[0].before.note, "PRIVATE");
  assert.equal(all.accounts[0].iban, "PRIVATE");
  assert.equal(all.transactions[0].ownerName, "PRIVATE");
  const name = ledger.accounts[0].name;
  partial.accounts[0].name = "Updated name";
  partial.accounts[0].openingBalanceMinor = 100;
  const merged = globalThis.LifeLedgerLedger.mergeLedgerForBackup(ledger, partial);
  assert.equal(merged.accounts[0].iban, "PRIVATE");
  assert.equal(merged.accounts[0].name, name);
  assert.equal(merged.accounts[0].openingBalanceMinor, 0);
  const fromOlderExport = globalThis.LifeLedgerLedger.mergeLedgerForBackup(partial, ledger);
  // An older file that carries more changes nothing either.
  assert.deepEqual(Array.from(fromOlderExport.settings.ownerNames), []);
  assert.equal(fromOlderExport.accounts[0].iban, undefined);
  assert.deepEqual(merged.settings.ownerNames, ["PRIVATE"]);
  assert.equal(ledger.transactions.length, 2);
});

test("restoring insights keeps only http(s) source links", () => {
  const items = ["https://example.org/a", "javascript:alert(1)", ["https://example.org/b"]]
    .map((url, i) => ({ id: `w:${i}`, title: "t", fact: { status: "s", note: "n", url } }));
  const insights = { weeks: { "2026-W52": { importedAt: 1, items: [...items, null, { id: "w:x", fact: "odd" }] } }, marks: {}, deleted: {} };
  const restored = importedPayload({ habits: [], logs: {}, insights }).data.insights.weeks["2026-W52"].items;
  assert.deepEqual(restored.slice(0, 3).map(item => item.fact.url), ["https://example.org/a", "", ""]);
  assert.equal(restored[1].fact.note, "n");
  assert.equal(restored.length, 5);
  assert.equal(items[1].fact.url, "javascript:alert(1)");
});
