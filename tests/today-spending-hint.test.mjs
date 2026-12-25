import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cards = readFileSync(new URL("../ui/views/TodayToolCards.jsx", import.meta.url), "utf8");

test("Slice 1 — Today spending card is total + 7-day bars; the card opens the sheet", () => {
  assert.match(cards, /className="tw-spend-amount"/);
  assert.match(cards, /className="tw-spend-week-bars"/);
  assert.match(cards, /rangeSummary\(ledger, key, key\)/);
  assert.match(cards, /<CardArticle id="spending" onOpen=\{[^}]*setSheet/);
  assert.match(cards, /createPortal\(<TodayLedgerSheet/);
  assert.doesNotMatch(cards, /tw-spend-add|tw-spend-mood-pill|tw-spend-recurring-pill|tw-spend-compare|tw-spend-sparkline/);
});

test("Today spending empty state is quiet once the ledger has any transaction", () => {
  assert.match(cards, /const ledgerHasEntries = Boolean\(ledger\?\.transactions\?\.length\)/);
  assert.match(cards, /const enter = Boolean\(day\) && !todayMinor && !ledgerHasEntries/);
});

test("Today spending header link opens Money filtered to the planning day", () => {
  assert.match(cards, /className="text-button tw-spend-open" onClick=\{openLedgerForPlanningDay\}/);
  assert.match(cards, /openToDay\?\.\(pageState\.selectedPlanningDate\)/);
});
