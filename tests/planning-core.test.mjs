import test from "node:test";
import assert from "node:assert/strict";
import { emptyPlanning, validPlanning, carryGoals } from "../core/planning.js";

test("planning validation and carrying unfinished plans", () => {
  assert.equal(validPlanning(emptyPlanning()), true);
  const phase = { id: "p1", name: "Autumn", startDate: "2026-10-01", endDate: "2026-12-31", status: "active", focus: "", events: [] };
  assert.equal(validPlanning({ ...emptyPlanning(), phases: [phase], currentPhaseId: "p1" }), true);
  assert.equal(validPlanning({ ...emptyPlanning(), phases: [{ ...phase, endDate: "2026-09-01" }] }), false);
  assert.equal(validPlanning({ ...emptyPlanning(), phases: [{ ...phase, startDate: "2026-02-30" }] }), false);
  assert.equal(validPlanning({ ...emptyPlanning(), phases: [{ ...phase, status: "closed" }], currentPhaseId: "p1" }), false);
  let n = 0;
  const goals = [
    { id: "a", phaseId: "p1", status: "active", steps: [{ id: "s1", text: "x", done: true }, { id: "s2", text: "y", done: false }] },
    { id: "b", phaseId: "p1", status: "completed", steps: [] },
    { id: "c", phaseId: "p0", status: "active", steps: [] },
  ];
  const next = { id: "p2", startDate: "2027-01-01", endDate: "2027-03-31" };
  const carried = carryGoals(goals, "p1", next, () => `n${++n}`, "now");
  assert.equal(carried.length, 1);
  assert.deepEqual([carried[0].carriedFrom, carried[0].phaseId, carried[0].reviewDate, carried[0].steps.map(s => s.text)], ["a", "p2", "2027-03-31", ["y"]]);
});
