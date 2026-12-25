import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const css = fs.readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");

test("v210 ledger chart retarget rules cover heat and donut", () => {
  assert.match(css, /\.ledger-heat-grid\.is-retargeting/);
  assert.match(css, /\.ledger-donut-segments\.is-retargeting/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
