import test from "node:test";
import assert from "node:assert/strict";
import {
  isoDate, parseDate, isoWeekKey, weekDatesFromKey, shiftWeekKey, weekDistance, versionFor, countsTowardDaily,
  completionOn, logOn, scheduleLabel, trackingModeFor, focusSessionsIn,
} from "../core/model.js";
import { versionFromDraft, writeVersion } from "../core/habit-versions.js";
import { budgetUse, focusMinutesIn } from "../core/page-figures.js";

test("ISO weeks: year boundaries, shifting and distance", () => {
  assert.equal(isoDate(parseDate("2026-12-24")), "2026-12-24");
  assert.equal(isoWeekKey(parseDate("2026-12-24")), "2026-W52");
  // 1–3 Jan 2027 are in ISO week 2026-W53 (the calendar year made it "2027-W53", a week in January 2028).
  for (const day of ["2026-12-28", "2027-01-01", "2027-01-03"]) assert.equal(isoWeekKey(parseDate(day)), "2026-W53", day);
  assert.equal(isoWeekKey(parseDate("2027-01-04")), "2027-W01");
  assert.equal(isoWeekKey(parseDate("2024-12-30")), "2025-W01", "and the other way round: late December can be week 1");
  const { monday, sunday } = weekDatesFromKey("2026-W01");
  assert.equal(isoDate(monday), "2025-12-29");
  assert.equal(isoDate(sunday), "2026-01-04");
  assert.equal(shiftWeekKey("2026-W52", 1), "2026-W53");
  assert.equal(weekDistance("2026-W50", "2026-W52"), 2);
});

test("habit version in force, daily count and completion", () => {
  const habit = { id: "read", active: true, versions: [
    { effectiveDate: "2026-01-01", frequency: "daily" },
    { effectiveDate: "2026-06-01", frequency: "weekly", periodTarget: 3 },
  ] };
  const walk = { id: "walk", active: true, versions: [{ effectiveDate: "2026-01-01", frequency: "daily" }] };
  assert.equal(versionFor(habit, "2025-12-31"), undefined);
  assert.equal(versionFor(habit, "2026-07-01").frequency, "weekly");
  assert.equal(countsTowardDaily(habit, "2026-03-01"), true);
  assert.equal(countsTowardDaily(habit, "2026-07-01"), false);
  const data = { habits: [habit, walk], logs: { "2026-03-01": { completed: ["read"] }, "2026-07-01": { completed: ["read"] } } };
  assert.equal(completionOn(data, "2026-03-01"), 50);
  assert.equal(completionOn(data, "2026-07-01"), 0, "a weekly habit no longer counts toward the daily score");
  assert.deepEqual(logOn(data, "2026-01-02"), { completed: [], mood: "", moodReason: "", note: "" });
});

test("a time in the old unit field is a schedule and makes the habit a check", () => {
  assert.equal(scheduleLabel({ unit: "7:00–8:00" }), "7:00–8:00");
  assert.equal(scheduleLabel({ unit: "min", scheduleTime: "06:30" }), "06:30");
  assert.equal(trackingModeFor({ unit: "07:30" }), "check");
  assert.equal(trackingModeFor({ unit: "km" }), "measured");
  assert.equal(focusSessionsIn({ focusSessions: [{ date: "2026-01-01" }, { date: "2026-02-01" }] }, "2026-01-01", "2026-01-31").length, 1);
});

// The expected values below were recorded from the page code these rules used to live in.
test("a habit draft becomes a version; saving on the same effective date replaces it", () => {
  const draft = { name: "Read", icon: "book", color: "sage", note: "  ten pages ", target: "30", unit: " min ", trackingMode: "measured", frequency: "weekly", scheduleTime: "07:30", periodTarget: "3", countsTowardDaily: 0, effectiveDate: "2026-06-01" };
  // Compared as JSON: this is what is stored and synced, so field order counts too.
  const stored = patch => JSON.stringify(versionFromDraft({ ...draft, ...patch }));
  assert.equal(stored({}), '{"trackingMode":"measured","note":"ten pages","target":30,"unit":"min","frequency":"weekly","scheduleTime":"07:30","periodTarget":3,"weeklyTarget":3,"countsTowardDaily":false,"effectiveDate":"2026-06-01"}');
  assert.equal(stored({ trackingMode: "check", frequency: "daily", note: undefined, scheduleTime: undefined, countsTowardDaily: true }), '{"trackingMode":"check","note":"","target":1,"unit":"","frequency":"daily","scheduleTime":"","periodTarget":null,"weeklyTarget":null,"countsTowardDaily":true,"effectiveDate":"2026-06-01"}');
  assert.equal(stored({ frequency: "monthly", target: "", unit: null }), '{"trackingMode":"measured","note":"ten pages","target":0,"unit":"","frequency":"monthly","scheduleTime":"07:30","periodTarget":3,"weeklyTarget":null,"countsTowardDaily":false,"effectiveDate":"2026-06-01"}');

  const habit = { id: "read", versions: [{ effectiveDate: "2026-06-01", target: 1 }, { effectiveDate: "2026-01-01", target: 2 }] };
  writeVersion(habit, { effectiveDate: "2026-06-01", target: 3 });
  writeVersion(habit, { effectiveDate: "2026-03-01", target: 4 });
  assert.deepEqual(habit, { id: "read", versions: [{ effectiveDate: "2026-01-01", target: 2 }, { effectiveDate: "2026-06-01", target: 3 }, { effectiveDate: "2026-03-01", target: 4 }] });
});

test("variable budget: share used and amount left, also over budget and with net refunds", () => {
  assert.deepEqual(budgetUse(180000, 45000), { used: 0.25, left: 135000 });
  assert.deepEqual(budgetUse(180000, 180000), { used: 1, left: 0 });
  assert.deepEqual(budgetUse(100000, 125050), { used: 1.2505, left: -25050 });
  assert.deepEqual(budgetUse(100000, -5000), { used: -0.05, left: 105000 });
});

test("focus minutes: range ends included, ended-early sessions count, rounded once", () => {
  const s = (date, outcome, actualMinutes, durationMinutes) => ({ date, outcome, actualMinutes, durationMinutes });
  const data = { focusSessions: [
    s("2026-06-01", "completed", 12.4), s("2026-06-03", "finishedEarly", 12.4), s("2026-06-07", "interrupted", "5.4"),
    s("2026-06-02", "completed", 0, 25), s("2026-06-02", "completed", "x", 9), s("2026-06-04", "abandoned", 50), s("2026-06-04", undefined, 50),
    s("2026-05-31", "completed", 100), s("2026-06-08", "completed", 100),
  ] };
  assert.equal(focusMinutesIn(data, "2026-06-01", "2026-06-07"), 55);
  assert.equal(focusMinutesIn(data, "2026-06-09", "2026-06-10"), 0);
  assert.equal(focusMinutesIn({}, "2026-06-01", "2026-06-07"), 0);
});
