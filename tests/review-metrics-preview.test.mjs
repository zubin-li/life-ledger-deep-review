import { uiSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// The detailed-metrics summary line (and its preview helper) left with the always-open layout (2026-12-31).

test("v210 round 5 styles review summary and week modules", () => {
  const css = fs.readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");
  assert.match(css, /batch 4 round 5 — review metrics discoverability/);
  assert.match(css, /\.review-detailed-summary-preview/);
  assert.match(css, /#ledgerView\.view\.is-entering \.ledger-summary article/);
  assert.match(css, /#weekView\.view\.is-entering \.module-card/);
});

test("v210 round 6 habit chips and week insights enter", () => {
  const css = fs.readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");
  assert.match(css, /batch 4 round 6 — review habit chips/);
  assert.match(css, /\.review-detailed-habit-chip/);
  assert.match(css, /#weekView\.view\.is-entering \.week-insight-card/);
});
