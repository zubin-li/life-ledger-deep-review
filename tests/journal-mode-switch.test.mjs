import { appSource, uiSource } from "./helpers/app-source.mjs";
import { readFileSync } from "node:fs";

const feedSource = readFileSync(new URL("../ui/views/JournalFeed.jsx", import.meta.url), "utf8");
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("journal feed async repaint clears ready only when not keeping stale feed", () => {
  // Only the daily feed (which waits for photos) shows a skeleton or a veiled stale feed; ready is dropped
  // only for the skeleton.
  assert.match(feedSource, /if \(daily\) \{\s*const keep = feed\.painted && feed\.list && (?:pageState\.)?journalFeedFilterEntering;\s*publish\(\{ header, pending: keep \? "stale" : "skeleton" \}\);/);
  assert.match(feedSource, /const ready = painted && pending !== "skeleton";/);
});

test("setJournalMode marks feed pane when switching weeks, months, or daily feed", () => {
  const app = appSource();
  assert.match(app, /const previousMode = (?:pageState\.)?journalMode/);
  assert.match(app, /feedPane\.classList\.add\("is-mode-entering"\)/);
  assert.match(uiSource(), /journal-library--ready/);
  assert.match(app, /is-calendar-entering/);
  assert.match(app, /(?:pageState\.)?journalFeedRevealFrom/);
  assert.match(app, /pulseJournalFeedFilter/);
  assert.match(uiSource(), /timeline-entry-list--entering/);
});
