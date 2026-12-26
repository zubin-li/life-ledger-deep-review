import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("week KPI values roll from the previous value (ui/kit/Roll.jsx)", () => {
  const block = fs.readFileSync(new URL("../ui/views/WeekInsights.jsx", import.meta.url), "utf8");
  for (const id of ["weekCompletionRate", "weekBestDay", "weekSpendingValue", "weekStreak", "weekFocusMinutes"]) {
    assert.match(block, new RegExp(`<Roll quiet=\\{!tick\\} className="week-insight-value" id="${id}"`));
  }
  assert.match(fs.readFileSync(new URL("../ui/kit/Roll.jsx", import.meta.url), "utf8"), /rollText/);
});
