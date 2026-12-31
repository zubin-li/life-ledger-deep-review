import { appSource, renderedIndex, uiSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const index = renderedIndex();
const app = appSource();

test("today keeps focus controls inline and reports minutes rather than sessions", () => {
  const dailyToolStart = index.indexOf('class="daily-goals-card daily-tool-card"');
  const journalPanel = index.indexOf('id="journalToolPanel"');
  const focusPanel = index.indexOf('id="focusToolPanel"');
  assert.ok(dailyToolStart > 0);
  assert.ok(journalPanel > dailyToolStart);
  assert.ok(focusPanel > journalPanel);
  assert.match(index, /id="dailyToolViewport"/);
  assert.match(index, /data-daily-tool="journal"/);
  assert.match(index, /data-daily-tool="focus"/);
  assert.match(index, /id="focusMiniStatus"/);
  assert.match(index, /id="focusInlineTimer"/);
  assert.match(index, /id="focusQuickPrimary"/);
  assert.match(index, /id="focusTodayBreakdown"/);
  assert.match(index, /id="focusTodaySummary"/);
  assert.match(index, /id="focusCustomLabel"/);
  assert.doesNotMatch(index, /id="focusQuickLabel"/);
  assert.doesNotMatch(index, /id="focusPill"/);
  assert.doesNotMatch(index, /id="focusTodaySessions"/);
  assert.match(uiSource(), /focus\.todaySummary/);
  assert.match(uiSource(), /export function setDailyToolPage\(/);
  assert.match(uiSource(), /showPage\(page === "focus" \? "focus" : "journal"\)/);
  assert.match(uiSource(), /showPage\(viewport\.scrollLeft >= viewport\.clientWidth \/ 2 \? "focus" : "journal"\)/);
  assert.doesNotMatch(app, /focus\.sessionOrdinal/);
  assert.match(uiSource(), /defaultTopic/);
});

test("review no longer shows focus time (owner 2026-12-31: he does not use it; Today keeps its focus card)", () => {
  assert.doesNotMatch(index, /class="panel focus-review-panel"/);
  assert.doesNotMatch(index, /id="focusReviewBars"/);
  assert.doesNotMatch(uiSource(), /function FocusReview\(/);
  assert.doesNotMatch(uiSource(), /review-scatter-focus/);
});
