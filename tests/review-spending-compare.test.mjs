import { appSource, uiSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = `${appSource()}\n${uiSource()}`;

test("review ledger summary compares month spending to previous month", () => {
  assert.match(app, /alignedMonthSpendCompare/);
  assert.match(app, /reviewLedgerSpendHint/);
  assert.match(app, /review\.spendingMoreMonth/);
  assert.match(app, /review\.spendingMoreMonthAmount/);
  assert.match(app, /temporalSpendCompareHint/);
  assert.match(app, /review\.spendingSameMonth/);
});
