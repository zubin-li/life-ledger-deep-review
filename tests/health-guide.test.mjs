import test from "node:test";
import assert from "node:assert/strict";
import * as G from "../core/health-guide.js";
import "../core/health-import.js";

const H = globalThis.LifeLedgerHealth;

test("VO2 max percentile follows the FRIEND 2022 table for age and sex", () => {
  assert.deepEqual(G.vo2Percentile(46.5, 28, "male"), { low: 50, high: 60, median: 46.5 });
  assert.deepEqual(G.vo2Percentile(28, 25, "male"), { low: 0, high: 10, median: 46.5 });
  assert.deepEqual(G.vo2Percentile(60, 35, "male"), { low: 90, high: 100, median: 39.7 });
  assert.equal(G.vo2Percentile(40, 28, ""), null);
  assert.equal(G.vo2Percentile(40, null, "male"), null);
  assert.equal(G.age("1998-07-28", "2026-12-31"), 28);
  assert.equal(G.age("1998-12-31", "2026-12-30"), 27);
});

test("levels follow the cited thresholds", () => {
  assert.equal(G.stepsLevel(4000, 28), "low");
  assert.equal(G.stepsLevel(6000, 28), "ok");
  assert.equal(G.stepsLevel(6000, 65), "good");
  assert.equal(G.exerciseLevel(149), "ok");
  assert.equal(G.exerciseLevel(150), "good");
  assert.equal(G.sleepLevel(6.5 * 60, 30), "ok");
  assert.equal(G.sleepLevel(7.5 * 60, 30), "good");
  assert.equal(G.sleepLevel(8.5 * 60, 70), "ok");
  assert.equal(G.rhrLevel(58), "good");
  assert.equal(G.rhrLevel(85), "low");
  assert.equal(G.rhrLevel(105), "alert");
});

test("assess reads exercise per week, HRV against its own baseline, latest VO2 max", () => {
  const day = i => { const d = new Date("2026-12-31T12:00:00"); d.setDate(d.getDate() - i); return d.toISOString().slice(0, 10); };
  const exercise = {}, hrv = {};
  for (let i = 0; i < 14; i++) exercise[day(i)] = i % 2 ? 0 : 30; // 7 × 30 min in two weeks
  for (let i = 0; i < 70; i++) hrv[day(i)] = i < 7 ? 30 : 50 + (i % 3);
  const a = G.assess({ exercise, vitals: { hrv, vo2: { [day(40)]: 40, [day(3)]: 44 } }, profile: { birth: "1998-07-28", sex: "male" } }, "2026-12-31", 14);
  assert.equal(Math.round(a.exercise.weekly), 105);
  assert.equal(a.exercise.level, "ok");
  assert.equal(a.hrv.level, "low");
  assert.equal(a.vo2.value, 44);
  assert.equal(a.vo2.percentile.low, 40);
  assert.equal(a.years, 28);
});

test("import reads exercise minutes and the profile from <Me>", async () => {
  const xml = `<?xml version="1.0"?><HealthData locale="de_DE"><ExportDate value="2026-12-31 15:30:38 +0100"/>
<Me HKCharacteristicTypeIdentifierDateOfBirth="1998-07-28" HKCharacteristicTypeIdentifierBiologicalSex="HKBiologicalSexMale"/>
<Record type="HKQuantityTypeIdentifierAppleExerciseTime" sourceName="Watch" unit="min" startDate="2026-12-30 18:00:00 +0100" endDate="2026-12-30 18:01:00 +0100" value="1"/>
<Record type="HKQuantityTypeIdentifierAppleExerciseTime" sourceName="Watch" unit="min" startDate="2026-12-30 18:01:00 +0100" endDate="2026-12-30 18:02:00 +0100" value="1"/>
<Record type="HKQuantityTypeIdentifierAppleExerciseTime" sourceName="iPhone" unit="min" startDate="2026-12-30 18:00:00 +0100" endDate="2026-12-30 18:02:00 +0100" value="2"/>
</HealthData>`;
  const got = await H.readExport(new Blob([xml]), undefined, "Europe/Berlin", "2026-12-31T15:00:00Z");
  assert.deepEqual(got.exercise, { "2026-12-30": 2 }); // iPhone overlap not counted twice
  assert.deepEqual(got.profile, { birth: "1998-07-28", sex: "male" });
  assert.equal(got.exportedAt, "2026-12-31T14:30:38.000Z");
  const merged = H.merge({ steps: { "2026-12-01": 5 } }, {}, "2026-12-31T15:00:00Z", {}, {}, got.exportedAt, got.exercise, got.profile);
  assert.deepEqual(merged.exercise, { "2026-12-30": 2 });
  assert.deepEqual(merged.profile, { birth: "1998-07-28", sex: "male" });
  assert.deepEqual(merged.steps, { "2026-12-01": 5 });
});
