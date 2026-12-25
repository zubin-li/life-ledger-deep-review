import { appSource, renderedIndex, uiSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = renderedIndex();
const css = readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");
const app = appSource();

test("Day Plan keeps the schedule and removes daily flexible goals", () => {
  const card = html.match(/<article class="daily-goals-card" data-plan="selected-day">([\s\S]*?)<\/article>/);
  assert.ok(card, "Day Plan card is missing");
  assert.match(card[1], /id="dayScheduleList"/);
  assert.match(card[1], /id="toggleRoutineEvents"/);
  assert.match(card[1], /id="openDayPlan"/);
  assert.doesNotMatch(card[1], /id="dayScheduleCount"/);
  assert.doesNotMatch(card[1], /class="day-schedule-summary"/);
  assert.doesNotMatch(card[1], /id="dayPlanViewSwitch"/);
  assert.doesNotMatch(card[1], /id="dayGoalsPanel"/);
  assert.doesNotMatch(card[1], /id="dailyGoalList"/);
  assert.doesNotMatch(card[1], /id="dailyGoalForm"/);
  assert.doesNotMatch(html, /id="dayPlanDialogGoals"/);
  assert.doesNotMatch(html, /id="focusGoalSelect"/);
  assert.match(uiSource(), /calendarEventsForDate\(day\.date\)/);
  assert.match(uiSource(), /event\.routine/);
  assert.doesNotMatch(app, /function setDayPlanPane\(pane\)/);
  assert.doesNotMatch(app, /const dailyGoals = dates\.flatMap/);
});

test("the selected Day Plan date drives the complete Today workspace", () => {
  assert.match(uiSource(), /function useDay\(channel\) \{[\s\S]*?const date = (?:pageState\.)?selectedPlanningDate;/);
  assert.match(app, /date, locked: isFutureDate\(date\), completed: \[\.\.\.getLog\(date\)\.completed\]/);
  assert.match(uiSource(), /setMood\((?:pageState\.)?selectedPlanningDate, mood, true, event\.currentTarget\)/);
  assert.match(uiSource(), /const date = (?:pageState\.)?selectedPlanningDate;\s*const log = getLog\(date\);/);
  assert.match(app, /(?:pageState\.)?selectedPlanningDate = isoDate\((?:pageState\.)?cursor\);/);
  assert.match(app, /(?:pageState\.)?cursor = new Date\(selected\);\s*setDailyToolPage\("journal"/);
  assert.match(css, /\.habit-card\.future-locked\s*\{/);
});

test("Google Calendar stays read-only and progressively disclosed inside Day Plan", () => {
  assert.match(cardMarkup(), /id="calendarConnectionButton"/);
  assert.match(html, /id="calendarSettingsDialog"/);
  assert.match(html, /id="calendarHideRecurring"[^>]*checked/);
  assert.match(app, /calendarApi\("calendars"\)/);
  assert.match(app, /calendarApi\(`events\?\$\{query\}`\)/);
  assert.match(app, /method: "DELETE"/);
  assert.doesNotMatch(app, /calendarApi\("event"/);
  assert.match(uiSource(), /day-calendar-status/);
});

test("calendar settings connect two accounts without adding another page", () => {
  assert.match(html, /id="calendarAddAccountButton"/);
  assert.match(html, /id="calendarAccountsList"/);
  assert.match(app, /googleCalendar\.accounts\.length >= 2/);
  assert.match(app, /disconnect\?connectionId=/);
  assert.match(app, /body: JSON\.stringify\(\{ accounts, hideRecurring:/);
  assert.doesNotMatch(html, /id="calendarDisconnectButton"/);
});

function cardMarkup() {
  return html.match(/<article class="daily-goals-card" data-plan="selected-day">([\s\S]*?)<\/article>/)?.[1] || "";
}

test("weekly goals card switches to the long-range page for longer-term goals", () => {
  assert.match(html, /id="goalHorizonSwitch"/);
  assert.match(html, /id="weeklyGoalsPane"/);
  assert.match(app, /longTermGoals:\s*\[\]/);
  assert.match(app, /"data-goal-horizon": "long"/);
  assert.match(app, /onSelect=\{key => key === "long" && openLongTermWorkspace\(\)\}/);
});

test("mobile Day Plan keeps one responsive schedule without horizontal scrolling", () => {
  const mobile = css.slice(css.lastIndexOf("/* Day Plan:"));
  assert.match(css, /@media \(min-width: 1101px\)\s*\{\s*\.daily-planning-grid\s*\{\s*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(mobile, /\.day-plan-dialog-body\s*\{\s*grid-template-columns:\s*1fr;/);
  assert.doesNotMatch(mobile, /overflow-x:\s*(auto|scroll)/);
});

test("focus and month calendar reflow instead of clipping on narrow screens", () => {
  assert.match(css, /\.focus-overview-card\s*\{[\s\S]*?grid-template-columns:\s*repeat\(auto-fit, minmax\(min\(100%, 360px\), 1fr\)\);/);
  const compactCalendar = css.slice(css.lastIndexOf("/* Compact month view"));
  assert.match(compactCalendar, /@media \(min-width: 761px\) and \(max-width: 1100px\)[\s\S]*?\.calendar-card\s*\{[^}]*aspect-ratio:\s*1;/);
  assert.match(compactCalendar, /\.calendar-card\s*\{[^}]*aspect-ratio:\s*1;/);
  assert.match(compactCalendar, /\.calendar-grid\s*\{[^}]*grid-template-rows:\s*repeat\(6, minmax\(0, 1fr\)\);/);
  assert.match(compactCalendar, /\.calendar-day\s*\{[^}]*min-height:\s*0;/);
});

test("long-term goals are included in backup and restore state", () => {
  assert.match(app, /longTermGoals:\s*cloneData\(state\.longTermGoals \|\| \[\]\)/);
  assert.match(app, /invalid-longTermGoals/);
  assert.match(app, /longTermGoals:\s*cloneData\(payload\.longTermGoals \|\| \[\]\)/);
});
