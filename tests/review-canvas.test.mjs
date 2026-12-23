import { appSource, renderedIndex } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";

const index = renderedIndex();
const app = appSource();

test("no generated review canvas: week and month reflections are only what you write (user 10/27)", () => {
  assert.doesNotMatch(index, /reviewCanvasDialog|openWeeklyReviewCanvas|id="generateReview"/);
  assert.doesNotMatch(app, /buildLocalReviewDraft|openReviewCanvas|reviewCanvas/);
  // the week timeline reads the weekly reflection only, never the old generated drafts
  assert.match(readFileSync(new URL("../ui/views/JournalFeed.jsx", import.meta.url), "utf8"), /entries = Object\.keys\(data\.weeklyOutputs \|\| \{\}\)/);
  assert.doesNotMatch(app, /text:state\.weeklyReviews/);
  // old drafts stay in backups and sync so nothing is lost
  assert.match(app, /weeklyReviews: \{ \.\.\.\(current\.weeklyReviews/);
});

test("daily reminder entry lives in Habit Settings instead of the global toolbar", () => {
  assert.match(index, /id="habitReminderCard"/);
  assert.doesNotMatch(index, /id="reminderButton"/);
  assert.match(app, /\$\("#habitReminderCard"\)\.addEventListener/);
});
