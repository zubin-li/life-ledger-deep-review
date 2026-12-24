import { appSource, uiSource } from "./helpers/app-source.mjs";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

test("review money panel uses scatter grid and insight stack markup", () => {
  const app = `${appSource()}\n${uiSource()}`;
  const panel = readFileSync(new URL("../ui/views/ReviewLedgerSummary.jsx", import.meta.url), "utf8");
  // Scatter charts hydrate chart by chart into the pending grid; insight lines render when the browser is idle.
  assert.match(panel, /review-scatter-grid is-retargeting\$\{done \? "" : " is-scatter-pending"\}/);
  assert.match(panel, /function ScatterGrid\(/);
  assert.match(panel, /requestAnimationFrame\(\(\) => step\(n \+ 1\)\)/);
  assert.match(panel, /id=\{`review-scatter-\$\{chart\.key\}`\}/);
  assert.match(panel, /review-ledger-insights is-retargeting\$\{ready \? "" : " is-insights-pending"\}/);
  assert.match(panel, /function insightLines\(/);
  assert.match(panel, /runWhenIdle\(/);
  assert.match(panel, /className="review-ledger-insight-kicker"/);
  assert.match(panel, /className="review-scatter-jump"/);
  assert.match(panel, /data-review-scatter-jump=\{id\}/);
  const css = readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");
  assert.match(css, /grid-template-columns: repeat\(3/);
  assert.match(css, /max-width: 959px/);
  assert.match(css, /review-ledger-insight-kicker/);
  assert.match(css, /review-scatter-jump-chip/);
  assert.match(css, /scroll-margin-top/);
  assert.match(css, /review-insights-pending-skeleton/);
  assert.match(app, /bindReviewScatterJumpSpy/);
  assert.match(app, /IntersectionObserver/);
});
