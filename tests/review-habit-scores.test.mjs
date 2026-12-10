import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

// Owner asked (2026-12-10) to drop the Review "habit scores" window; keep it gone.
test("Review page no longer renders the habit score window", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /review-score-table|reviewScoreSummary/);
});
