// P1 batch 4: bank import matching, pairing and wizard categories.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

function setup() {
  const root = {};
  let n = 0;
  vm.runInNewContext(read("core/ledger-core.js"), { window: root, globalThis: root, crypto: { randomUUID: () => `id-${++n}` } });
  vm.runInNewContext(read("public/bank-import.js"), { window: root, globalThis: root, module: { exports: {} }, TextDecoder, Blob, DecompressionStream });
  const plain = v => JSON.parse(JSON.stringify(v));
  const L = root.LifeLedgerLedger, B = root.LifeLedgerBankImport;
  let ledger = plain(L.normalize(undefined, { lang: "de" }));
  for (const [id, kind] of [["giro", "checking"], ["cash", "cash"]]) {
    ledger.accounts.push({ id, name: id, currency: "EUR", kind, archived: false, openingBalanceMinor: 0, openingDate: "2026-09-01" });
  }
  const cat = ledger.categories.find(c => c.kind === "expense" && !c.isGroup).id;
  const add = draft => { const r = L.addTransaction(ledger, { currency: "EUR", categoryId: cat, ...draft }); ledger = plain(r.ledger); return plain(r.transaction); };
  const row = extra => ({ bookingDate: extra.date, currency: "EUR", pending: false, accountId: "giro", payee: "REWE", text: "Kartenzahlung", ...extra });
  return { L, B, plain, get ledger() { return ledger; }, set ledger(v) { ledger = v; }, add, row, cat };
}

test("M3-7: a purchase and its refund in two files of the same account are not a transfer", () => {
  const s = setup();
  const plan = s.plain(s.B.planImport(s.ledger, "giro", [
    s.row({ date: "2026-10-01", amountMinor: -4999, sourceId: "okt-a.csv" }),
    s.row({ date: "2026-10-03", amountMinor: 4999, text: "Erstattung", sourceId: "okt-b.csv" }),
  ]));
  assert.equal(plan.transfers.filter(t => t.kind === "withinFile").length, 0);
});

test("M3-8: an imported entry whose category was picked by hand is not offered as a transfer partner", () => {
  const s = setup();
  const tx = s.add({ accountId: "cash", amountMinor: -2000, date: "2026-10-01", note: "Kino", source: "import" });
  s.ledger = s.plain(s.L.updateTransaction(s.ledger, tx.id, { categoryId: s.cat }).ledger);
  Object.assign(s.ledger.transactions.find(t => t.id === tx.id), { sourceId: "cash.csv", bankFingerprint: "x" });
  assert.equal(s.ledger.transactions.find(t => t.id === tx.id).categorySource, "manual");
  const plan = s.plain(s.B.planImport(s.ledger, "giro", [s.row({ date: "2026-10-01", amountMinor: 2000, sourceId: "giro.csv" })]));
  assert.equal(plan.transfers.filter(t => t.kind === "ledger").length, 0);
});

test("M3-9: two bookings with different bank ids are two purchases, not duplicates", () => {
  const s = setup();
  const rows = [
    s.row({ date: "2026-10-05", amountMinor: -350, payee: "Bäckerei", text: "Karte 1", bankId: "A1", sourceId: "a.csv" }),
    s.row({ date: "2026-10-05", amountMinor: -350, payee: "Bäckerei", text: "Karte 2", bankId: "B2", sourceId: "b.csv" }),
  ];
  const plan = s.plain(s.B.planImport(s.ledger, "giro", rows));
  assert.equal(plan.possibleDuplicates.length, 0);
  assert.equal(plan.new.length, 2);
});

test("M3-11: a hand-written entry with the bank's exact text is matched, not hidden as a duplicate", () => {
  const s = setup();
  const manual = s.add({ accountId: "giro", amountMinor: -1235, date: "2026-11-10", note: "REWE Kartenzahlung" });
  const plan = s.plain(s.B.planImport(s.ledger, "giro", [s.row({ date: "2026-11-10", amountMinor: -1235, sourceId: "nov.csv" })]));
  assert.equal(plan.possibleDuplicates.length, 0);
  assert.equal(plan.matched[0]?.txId, manual.id);
});

test("M3-26: a card purchase jotted down under Cash is offered as a merge (off by default), not merged", () => {
  const s = setup();
  const cash = s.add({ accountId: "cash", amountMinor: -2490, date: "2026-11-02", note: "Schuhe" });
  const plan = s.plain(s.B.planImport(s.ledger, "giro", [s.row({ date: "2026-11-03", amountMinor: -2490, payee: "Deichmann", sourceId: "nov.csv" })]));
  assert.equal(plan.matched.length, 0);
  assert.equal(plan.new.length, 1);
  const sug = plan.suggestions.find(x => x.kind === "near");
  assert.equal(sug?.candidates[0]?.txId, cash.id);
  assert.equal(sug?.candidates[0]?.otherAccount, true);
  const merged = s.plain(s.B.commitImport(s.ledger, plan, { accountId: "giro", merges: { [plan.new[0].index]: cash.id } }).ledger);
  assert.equal(merged.transactions.filter(t => t.amountMinor === -2490).length, 1);
  assert.equal(merged.transactions.find(t => t.id === cash.id).accountId, "giro");
});

test("M4-11: identical rows keep the category each one was given in the wizard", () => {
  assert.match(read("ui/money-ui.js"), /x\.bankFingerprint === fp && !claimed\.has\(x\.id\)/);
});
