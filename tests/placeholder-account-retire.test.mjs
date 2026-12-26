import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const sandbox = { crypto: { randomUUID: () => `id-${Math.random().toString(16).slice(2)}` } };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(fs.readFileSync(new URL("../core/ledger-core.js", import.meta.url), "utf8"), sandbox);
const L = sandbox.LifeLedgerLedger;

const cash = { id: "cash", name: "Cash", currency: "EUR", kind: "checking", icon: "wallet", color: "sage", archived: false };
const amex = { id: "amex", name: "American Express", currency: "EUR", kind: "credit", icon: "wallet", color: "sage", archived: false };
const tx = (id, accountId, date, amountMinor, source = "import") => ({ id, accountId, date, amountMinor, currency: "EUR", source, categoryId: "", note: "x" });
const rec = (id, accountId) => ({ id, accountId, label: "CURSOR", categoryId: "c", amountMinor: -1790, currency: "EUR", dayOfMonth: 3, cadence: "monthly" });

function ledger(cashTx, amexTx, recurring = []) {
  return JSON.parse(JSON.stringify({ accounts: [cash, amex], transactions: [...cashTx, ...amexTx], recurring, meta: { importBatches: [{ id: "b", accountId: "cash", createdAt: 1, newTxIds: [] }] } }));
}

test("placeholder Cash holding only copies of a real bank account is retired", () => {
  const raw = ledger(
    [tx("c1", "cash", "2026-09-03", -1790), tx("c2", "cash", "2026-09-03", -1790), tx("c3", "cash", "2026-10-03", -1790)],
    [tx("a1", "amex", "2026-09-03", -1790), tx("a2", "amex", "2026-09-03", -1790), tx("a3", "amex", "2026-10-03", -1790), tx("a4", "amex", "2026-11-01", -500)],
    [rec("r1", "cash"), { ...rec("r2", "cash"), label: "OPENAI" }, rec("r3", "amex")],
  );
  for (const t of raw.transactions) t.bankId = "ref-" + t.id.slice(1);
  const out = L.normalize(raw);
  assert.deepEqual(out.accounts.map(a => a.name), ["American Express"]);
  assert.deepEqual(out.transactions.map(t => t.id).sort(), ["a1", "a2", "a3", "a4"]);
  assert.deepEqual(out.recurring.map(r => [r.id, r.accountId]).sort(), [["r2", "amex"], ["r3", "amex"]]);
  assert.equal(out.meta.importBatches[0].accountId, "amex");
});

test("Cash with any entry not mirrored elsewhere is left untouched", () => {
  const raw = ledger(
    [tx("c1", "cash", "2026-09-03", -1790), tx("c2", "cash", "2026-09-04", -999)],
    [tx("a1", "amex", "2026-09-03", -1790)],
  );
  const out = L.normalize(raw);
  assert.deepEqual(out.accounts.map(a => a.name), ["Cash", "American Express"]);
  assert.equal(out.transactions.length, 3);
});

test("a manual-only Cash account is never retired", () => {
  const out = L.normalize(ledger([tx("c1", "cash", "2026-09-03", -1790, "manual")], [tx("a1", "amex", "2026-09-03", -1790)]));
  assert.deepEqual(out.accounts.map(a => a.name), ["Cash", "American Express"]);
});

test("matching dates and amounts never justify discarding a cash purchase", () => {
  const day = "2026-09-03";
  const raw = ledger([tx("c", "cash", day, -100), { ...tx("m", "cash", day, -200, "manual"), note: "bakery" }],
    [tx("a", "amex", day, -100), { ...tx("b", "amex", day, -200), note: "train" }]);
  assert.equal(L.normalize(raw).transactions.length, 4);
});

test("unidentified imports and differing currencies or notes keep both accounts", () => {
  for (const change of [{ bankId: "" }, { currency: "USD" }, { note: "other" }, { source: "manual" }]) {
    const row = { ...tx("c", "cash", "2026-09-03", -1790), bankId: "ref" };
    const other = { ...row, accountId: "amex", id: "a" };
    assert.equal(L.normalize(ledger([{ ...row, ...change }], [other])).transactions.length, 2);
  }
});
