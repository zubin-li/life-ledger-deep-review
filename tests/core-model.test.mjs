import test from "node:test";
import assert from "node:assert/strict";
import {
  isoDate, parseDate, isoWeekKey, weekDatesFromKey, shiftWeekKey, weekDistance, versionFor, countsTowardDaily,
  completionOn, logOn, scheduleLabel, trackingModeFor, focusSessionsIn,
} from "../core/model.js";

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
