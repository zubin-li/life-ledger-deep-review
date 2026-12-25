import { appSource, uiSource } from "./helpers/app-source.mjs";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

test("habit library overview rolls stats on re-render", () => {
  const app = `${appSource()}\n${uiSource()}`;
  assert.match(app, /function rollHabitLibraryOverview\(/);
  assert.match(app, /rollHabitLibraryOverview\(\)/);
  assert.match(app, /habit-overview-stat/);
});

test("v210 styles habit library entrance and removes retired filter/spend hints", () => {
  const css = readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");
  assert.match(css, /batch 4 round 4 — habit library polish/);
  assert.match(css, /\.view\.is-entering #habitLibraryOverview article/);
  assert.doesNotMatch(css, /\.habit-filter-empty\.ll-hint-card/);
  assert.match(css, /Batch 9 r6 — journal filter stale feed/i);
  assert.match(css, /Batch 9 r7 — journal stale shimmer veil/i);
  assert.doesNotMatch(css, /\.today-insight-hint/);
  assert.doesNotMatch(css, /\.today-habit-spend-hint/);
  assert.doesNotMatch(css, /\.today-mood-spend-hint/);
  assert.match(css, /Batch 11 r8 — journal timeline streak/i);
  assert.doesNotMatch(css, /\.journal-feed-spend-insight/);
});

test("review habit compare hydrates hairline empty state", () => {
  const view = readFileSync(new URL("../ui/views/ReviewDashboard.jsx", import.meta.url), "utf8");
  const kit = readFileSync(new URL("../ui/kit/HairlineEmpty.jsx", import.meta.url), "utf8");
  // The habit table's empty state keeps the "ll-empty" look (HairlineEmpty's default).
  assert.match(view, /<HairlineEmpty asset="\.\/assets\/hairline\/empty-insights\.svg" title=\{tr\("review\.insufficient"\)\}/);
  assert.match(kit, /empty = true/);
});

test("v210 journal feed empty polish styles", () => {
  const css = readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");
  assert.match(css, /Batch 10 r4 — journal feed empty polish/i);
  assert.match(css, /\.journal-feed-filter-quiet\.ll-polished/);
});

test("journal feed empty markup wires CTAs", () => {
  const app = `${appSource()}\n${uiSource()}`;
  assert.match(uiSource(), /function FeedEmpty\(/);
  assert.match(uiSource(), /journal-feed-filter-quiet ll-polished/);
  assert.match(uiSource(), /id="journalEmptyWriteToday" onClick=\{goTodayJournal\}/);
  assert.match(uiSource(), /id="timelineCalendarEmptyWriteToday" onClick=\{goTodayJournal\}/);
  assert.match(uiSource(), /journal-feed-pane--empty/);
});

test("week and review empty states wire polished CTAs", () => {
  const app = `${appSource()}\n${uiSource()}`;
  assert.match(readFileSync(new URL("../ui/views/Week.jsx", import.meta.url), "utf8"), /id="weekEmptyStartReview" onClick=\{startWeekReview\}/);
  const week = readFileSync(new URL("../ui/week.jsx", import.meta.url), "utf8");
  assert.match(week, /id="weekEmptyAddFirstGoal"/);
  const review = readFileSync(new URL("../ui/review.jsx", import.meta.url), "utf8");
  assert.match(review, /id="reviewReflectionEmptyWrite"/);
  assert.match(week, /weekly-goals-empty ll-polished/);
  assert.match(review, /review-reflection-empty ll-polished/);
});

test("v210 week and review empty polish styles", () => {
  const css = readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");
  assert.match(css, /Batch 10 r5 — week goals \/ review reflection empty CTAs/i);
  assert.match(css, /\.weekly-goals-empty\.ll-polished/);
  assert.match(css, /\.review-reflection-empty\.ll-polished/);
});

test("today cards onboarding and review scatter empty polish", () => {
  const cards = readFileSync(new URL("../ui/views/TodayCards.jsx", import.meta.url), "utf8");
  assert.match(cards, /life-ledger-today-cards-onboarding-dismissed/);
  assert.match(cards, /data-tc-onboard-library/);
  assert.match(cards, /restart\(ref\.current, "is-saved", 720\)/);
  assert.match(cards, /tc-edit-saved-flash/);
  const app = `${appSource()}\n${uiSource()}`;
  assert.match(uiSource(), /reviewScatterEmptyHint/);
  assert.match(uiSource(), /hasSpending: summary\.expenseMinor < 0/);
  assert.match(uiSource(), /id="reviewScatterEmptyToday"/);
  assert.match(uiSource(), /timelineEmptyWriteToday/);
  assert.match(uiSource(), /timelineCalendarEmptyWriteToday/);
  assert.match(uiSource(), /journal-calendar-empty ll-polished/);
  assert.match(uiSource(), /timeline-filter-quiet ll-polished/);
  assert.match(app, /function timelineMonthEntryBasis\(/);
  const css = readFileSync(new URL("../public/v210.css", import.meta.url), "utf8");
  assert.match(css, /Batch 10 r6 — Today widget library onboarding/i);
  assert.match(css, /Batch 10 r7 — Today edit done success/i);
  assert.match(css, /Batch 10 r8 — timeline calendar/i);
  assert.match(css, /\.tc-onboard-hint/);
  assert.match(css, /\.review-scatter-empty\.ll-polished/);
});

test("journal feed avoids clearing ready on sync re-render", () => {
  const feed = uiSource();
  assert.match(feed, /ll-paint-host--stale/);
  assert.match(feed, /ll-stale-veil/);
  assert.match(feed, /const ready = painted && pending !== "skeleton";/);
});
