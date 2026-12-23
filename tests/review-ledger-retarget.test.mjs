import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = fs.readFileSync(join(repo, "public/v210.css"), "utf8");
const panel = fs.readFileSync(join(repo, "ui/views/ReviewLedgerSummary.jsx"), "utf8");

test("review ledger summary uses is-retargeting scopes and retarget hook", () => {
  assert.match(panel, /review-ledger-stats is-retargeting/);
  assert.match(panel, /review-scatter-grid is-retargeting/);
  assert.match(panel, /review-ledger-insights is-retargeting/);
  assert.match(panel, /"--stat-i": i/);
  assert.match(panel, /retarget\?\.\(el\.querySelector\("\.review-ledger-stats\.is-retargeting"\)\)/);
});

test("v210 review ledger retarget rules cover stats, scatter, insights", () => {
  assert.match(css, /\.review-ledger-stats\.is-retargeting/);
  assert.match(css, /\.review-scatter-grid\.is-retargeting/);
  assert.match(css, /\.review-ledger-insights\.is-retargeting/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
