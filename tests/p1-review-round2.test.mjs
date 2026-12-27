// Fixes from the ChatGPT/Gemini review of the P1 batch.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { parse as parseInsights } from "../core/insights.js";

const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const root = {};
let n = 0;
vm.runInNewContext(read("core/ledger-core.js"), { window: root, globalThis: root, crypto: { randomUUID: () => `id-${++n}` } });
vm.runInNewContext(read("public/bank-import.js"), { window: root, globalThis: root, module: { exports: {} }, TextDecoder, Blob, DecompressionStream });
const L = root.LifeLedgerLedger, B = root.LifeLedgerBankImport;
const plain = v => JSON.parse(JSON.stringify(v));

test("M3-6: a plain bank file with one salary and one purchase keeps its signs", () => {
  const parsed = B.parseStatement(`Datum,Beschreibung,Betrag
"01.11.2026","GEHALT","2500,00"
"03.11.2026","REWE","-20,00"`);
  assert.notEqual(parsed.presetId, "amex-de");
});

test("M3-20: one hand-entered €10 pays only one of two €10 fixed items", () => {
  const ledger = plain(L.normalize(undefined, { lang: "en" }));
  ledger.accounts.push({ id: "giro", name: "Giro", currency: "EUR", kind: "checking", archived: false, openingBalanceMinor: 0, openingDate: "2026-01-01" });
  const cat = ledger.categories.find(c => c.kind === "expense" && !c.isGroup).id;
  ledger.recurring = ["a", "b"].map(id => ({ id, accountId: "giro", categoryId: cat, currency: "EUR", cadence: "monthly", dayOfMonth: 5, amountMinor: -1000, note: id }));
  const withManual = plain(L.addTransaction(ledger, { accountId: "giro", categoryId: cat, currency: "EUR", amountMinor: -1000, date: "2026-11-02", note: "paid by hand" }).ledger);
  const out = L.autoPostDueMonthlyRecurring(withManual, { today: "2026-11-06" });
  assert.deepEqual(plain(out.transactions).map(t => t.recurringId), ["b"]);
  withManual.recurring[0].skippedMonths = ["2026-11"];
  assert.equal(L.autoPostDueMonthlyRecurring(withManual, { today: "2026-11-06" }), null, "a skipped item does not take the manual entry");
});

test("M3-22: a rename to an old default label survives later loads", () => {
  const first = plain(L.normalize(undefined, { lang: "en" }));
  const groceries = first.categories.find(c => c.defaultSlug === "groceries");
  groceries.name = "日用"; // an old default label, chosen by the owner after the one-time repair
  const again = plain(L.normalize(first, { lang: "en" }));
  assert.equal(again.categories.find(c => c.id === groceries.id).name, "日用");
});

test("M6-9: a generated suffix never takes a later real id", () => {
  const { items } = parseInsights({ format: "life-ledger-insights", version: 1, week: "2026-W46", items: [{ id: "x", title: "A" }, { id: "x", title: "B" }, { id: "x~2", title: "C" }] });
  assert.deepEqual(items.map(i => i.id), ["2026-W46:x", "2026-W46:x~3", "2026-W46:x~2"]);
});

test("M6-4: saving a plan without touching its steps keeps a step another device added", () => {
  assert.match(read("ui/views/LongRange.jsx"), /const steps = !edited \? \(cur\?\.steps \|\| \[\]\) : \[\.\.\.kept, \.\.\.\(cur\?\.steps \|\| \[\]\)\.filter\(s => !shownIds\.has\(s\.id\)/);
});
