import { renderedIndex } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../ui/views/WeekInsights.jsx", import.meta.url), "utf8");
const html = renderedIndex();

test("week insights focus tile shows journal days vs last week", () => {
  assert.match(html, /id="weekJournalHint"/);
  assert.match(app, /journalEntryDaysInRange/);
  assert.match(app, /alignedWeekJournalCompare/);
  assert.match(app, /week\.journalDaysMany/);
  assert.match(app, /week\.journalMorePeriod/);
  assert.match(app, /weekJournalHint/);
});

test("week insights empty art treats journal days as activity", () => {
  assert.match(app, /journalDays\s*>\s*0/);
});
