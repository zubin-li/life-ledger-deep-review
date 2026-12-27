// P1 batch 1 (audit #63 family): amounts, statement detection, category learning.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const root = {};
let n = 0;
vm.runInNewContext(read("core/ledger-core.js"), { window: root, globalThis: root, crypto: { randomUUID: () => `id-${++n}` } });
vm.runInNewContext(read("public/bank-import.js"), { window: root, globalThis: root, module: { exports: {} }, TextDecoder, Blob, DecompressionStream });
const L = root.LifeLedgerLedger, B = root.LifeLedgerBankImport;
const plain = v => JSON.parse(JSON.stringify(v));

test("M3-12: one amount rule in the form, quick entry and bank import", () => {
  for (const [text, minor] of [["1.200", 120000], ["1,200", 120000], ["12,50", 1250], ["12.5", 1250], ["1.234,56", 123456], ["1,234.56", 123456]]) {
    assert.equal(L.parseMoneyInput(text), minor, `form ${text}`);
    assert.equal(L.parseAmountToken(text), minor, `quick/edit ${text}`);
    assert.equal(B.parseGermanAmount(text), minor, `import ${text}`);
  }
  for (const bad of ["31.10.2026", "15.11.", "1,2,3", "1..50", "1.234.56"]) {
    assert.equal(L.parseMoneyInput(bad), null, `form ${bad}`);
    assert.equal(L.parseAmountToken(bad), null, `quick/edit ${bad}`);
    assert.equal(B.parseGermanAmount(bad), null, `import ${bad}`);
  }
  assert.equal(L.parseMoneyInput("500 EUR "), 50000);
  assert.equal(L.parseMoneyInput("€ 12,50"), 1250);
});

test("M3-13: malformed or absurd statement amounts are unreadable, not guessed", () => {
  for (const bad of ["--12", "12-3", "31.10.2026", "1e5", "abc", "1,2,3", "99999999999999"]) assert.equal(B.parseGermanAmount(bad), null, bad);
  assert.equal(B.parseGermanAmount("12,50-"), -1250);
  assert.equal(B.parseGermanAmount("-1.234,56 €"), -123456);
});

test("M3-6: a plain German Datum/Beschreibung/Betrag export keeps its signs", () => {
  const text = "Datum;Beschreibung;Betrag\n01.10.2026;REWE Markt;-45,20\n02.10.2026;Gehalt;2500,00\n03.10.2026;Miete;-900,00\n";
  const parsed = plain(B.parseStatement(text));
  assert.notEqual(parsed.presetId, "amex-de");
  const rows = plain(B.applyMapping(parsed, parsed.guessedMapping, "acc", { sourceId: "plain.csv" }));
  assert.deepEqual(rows.map(r => r.amountMinor).sort((a, b) => a - b), [-90000, -4520, 250000]);
});

test("M3-14: unified-format rows with a bad date or amount are listed, not silently skipped", () => {
  const text = "date,amount,currency,payee,description,category,type\n2026-10-01,-12.50,EUR,REWE,,,\n2026-13-45,-3.00,EUR,Broken date,,,\n2026-10-02,abc,EUR,Broken amount,,,\n";
  const parsed = B.parseStatement(text);
  assert.equal(plain(parsed).presetId, "unified");
  const rows = plain(B.applyMapping(parsed, parsed.guessedMapping, "acc", { sourceId: "u.csv" }));
  assert.equal(rows.length, 1);
  assert.equal(parsed.unreadable.length, 2);
});

test("M3-37: wallet names and substrings do not decide the category", () => {
  const ledger = L.normalize(undefined, { lang: "en" });
  const slug = note => ledger.categories.find(c => c.id === L.guessCategory(ledger, note, -1000, { bankImport: true }).categoryId)?.defaultSlug;
  assert.notEqual(slug("LIDL SAGT DANKE — Google Pay"), "subscriptions");
  assert.notEqual(slug("Pizzeria Rinaldi"), "groceries");
  assert.equal(slug("ALDI SUED 123"), "groceries");
  assert.equal(slug("REWE Markt Essen"), "groceries");
});

test("M3-38: categorising one PayPal purchase does not relabel other PayPal sellers", () => {
  assert.notEqual(L.reviewMerchantKey("PayPal Europe S.a.r.l. — Spotify AB"), L.reviewMerchantKey("PayPal Europe S.a.r.l. — Zalando SE"));
  assert.equal(L.reviewMerchantKey("REWE Markt GmbH — Karte 1234"), L.reviewMerchantKey("REWE Markt GmbH — Karte 9999"));
});

test("M4-8/M4-13/M4-32/M4-38: entry sheets keep direction, honour failed saves, never learn 'Other', reject bad budgets", () => {
  const sheets = read("ui/views/MoneySheets.jsx");
  assert.match(sheets, /was > 0 \|\| cat\?\.kind === "income" \? 1 : -1/);
  assert.match(sheets, /const stored = commit\(led\);\n    closeSheet\(\);\n    if \(stored\) ctx\.toast/, "a failed save closes the sheet (no double entry on retry) without claiming saved");
  assert.match(sheets, /if \(!commit\(res\.ledger\)\) return;/);
  assert.match(sheets, /if \(text && category && \(!ui\.catTouched \|\| learnOn\)\)/);
  assert.match(sheets, /Not an amount — budget unchanged/);
  assert.match(read("core/store.js"), /catch \(error\) \{ lastSaveOk = false; onSaveError\(error\); \}/);
});
