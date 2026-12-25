import { appSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { flipDelta } from "../ui/motion.js";

test("flipDelta returns invert translate for moved rects", () => {
  const prev = { x: 100, y: 200, width: 80, height: 24 };
  const next = { x: 100, y: 260, width: 80, height: 24 };
  const invert = flipDelta(prev, next);
  assert.equal(invert.x, 0);
  assert.equal(invert.y, -60);
});

test("v210 styles ledger day FLIP play state", () => {
  const css = fs.readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");
  assert.match(css, /\.ledger-day-group\.ll-flip-play/);
  assert.match(css, /ledgerDayRowsReveal/);
});

test("page switches cut instantly (no whole-page view transition)", () => {
  const app = appSource();
  assert.doesNotMatch(app, /LifeLedgerInteraction\?\.withViewTransition/);
  const css = fs.readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /ll-main-view/);
});
