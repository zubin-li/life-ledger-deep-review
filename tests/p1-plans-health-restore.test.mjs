// P1 batch 5: long-range plans, health import, insights, photo restore, default categories.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { repairPlanning, validPlanning } from "../core/planning.js";
import { parse as parseInsights } from "../core/insights.js";
import "../core/health-import.js";

const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const phase = (id, extra = {}) => ({ id, name: id, startDate: "2026-10-01", endDate: "2026-12-31", status: "active", focus: "", events: [], ...extra });

test("M6-24: one bad phase or a stale current pointer no longer empties the whole plan", () => {
  const archivedElsewhere = { phases: [phase("a", { status: "closed" }), phase("b")], currentPhaseId: "a", note: "keep me", updatedAt: 1 };
  assert.equal(validPlanning(archivedElsewhere), false);
  const fixed = repairPlanning(archivedElsewhere);
  assert.deepEqual(fixed.phases.map(p => p.id), ["a", "b"]);
  assert.equal(fixed.currentPhaseId, "");
  assert.equal(fixed.note, "keep me");
  const broken = repairPlanning({ phases: [phase("a"), phase("x", { endDate: "2026-01-01" })], currentPhaseId: "a", note: "", updatedAt: 1 });
  assert.deepEqual(broken.phases.map(p => p.id), ["a"]);
  assert.equal(broken.invalidPhases[0].id, "x", "the bad phase is parked, not deleted");
  assert.equal(validPlanning(broken), true);
});

test("M6-4/M6-28: plan dialogs write into the stored copy; a reworded step keeps its done mark", () => {
  const src = read("ui/views/LongRange.jsx");
  assert.match(src, /const plan = \(\) => repairPlanning\(readData\(\)\.planning\)/);
  assert.match(src, /const cur = goalsOf\(\)\.find\(g => g\.id === id\) \|\| goal;/);
  assert.match(src, /const old = plan\(\), cur = old\.phases\.find\(item => item\.id === p\.id\);/);
  const body = src.slice(src.indexOf("function reworded"), src.indexOf("function QuietEmpty"));
  const keepSteps = new Function("newId", `${body.replace("export function keepSteps", "function keepSteps")}\nreturn keepSteps;`)(() => "new");
  const old = [{ id: "s1", text: "Buy shoes", done: true, doneAt: "2026-11-01" }, { id: "s2", text: "Run 5k", done: false }];
  const out = keepSteps(old, ["Buy running shoes", "Run 5k"]);
  assert.deepEqual(out.map(s => [s.id, s.text, s.done]), [["s1", "Buy running shoes", true], ["s2", "Run 5k", false]]);
  assert.deepEqual(keepSteps(old, ["Run 5k", "Buy shoes"]).map(s => s.id), ["s2", "s1"], "reordered steps keep their ids");
  const replaced = keepSteps(old, ["Call the bank", "Run 5k"]);
  assert.deepEqual(replaced.map(s => [s.id, s.done]), [["new", false], ["s2", false]], "a different step does not inherit done");
  const rent = keepSteps([{ id: "r", text: "Pay rent", done: true }], ["Pay taxes"]);
  assert.deepEqual([rent[0].id, rent[0].done], ["new", false], "a new task with a shared first word is a new step");
});

test("M6-7: an older Health export only fills missing days", () => {
  const H = globalThis.LifeLedgerHealth;
  const newer = H.merge(undefined, { "2026-12-02": { asleep: 420 } }, "2026-12-17T08:00:00.000Z", { "2026-12-02": 9000 }, {}, "2026-12-17T07:00:00.000Z");
  const older = H.merge(newer, { "2026-12-01": { asleep: 380 }, "2026-12-02": { asleep: 200 } }, "2026-12-18T08:00:00.000Z", { "2026-12-02": 3000 }, {}, "2026-12-03T07:00:00.000Z");
  assert.equal(older.sleep["2026-12-02"].asleep, 420);
  assert.equal(older.steps["2026-12-02"], 9000);
  assert.equal(older.sleep["2026-12-01"].asleep, 380);
  assert.equal(older.exportedAt, "2026-12-17T07:00:00.000Z");
});

test("M6-9: repeated insight ids become distinct", () => {
  const { items } = parseInsights({ format: "life-ledger-insights", version: 1, week: "2026-W46", items: [{ id: "x", title: "A" }, { id: "x", title: "B" }] });
  assert.equal(new Set(items.map(i => i.id)).size, 2);
});

test("M2-18: a day with three photos is skipped and reported, the restore goes on", () => {
  const src = read("ui/restore-records.js");
  assert.match(src, /if \(error\?\.code !== "PHOTO_DAY_LIMIT"\) throw error;/);
  assert.match(src, /tr\("backup\.mediaDayFull"\)/);
  assert.equal((read("core/i18n.js").match(/mediaDayFull:/g) || []).length, 3);
});

test("M3-22: a renamed default category and a moved default category stay as the owner left them", () => {
  const root = {};
  let n = 0;
  vm.runInNewContext(read("core/ledger-core.js"), { window: root, globalThis: root, crypto: { randomUUID: () => `id-${++n}` } });
  const L = root.LifeLedgerLedger;
  const plain = v => JSON.parse(JSON.stringify(v));
  const first = plain(L.normalize(undefined, { lang: "en" }));
  const groceries = first.categories.find(c => c.defaultSlug === "groceries") || first.categories.find(c => !c.isGroup && c.kind === "expense");
  groceries.name = "Food shop";
  const dining = first.categories.find(c => c.defaultSlug === "dining");
  const food = first.categories.find(c => c.defaultSlug === "grp-food");
  if (dining && food) dining.parentId = food.id;
  const again = plain(L.normalize(plain(L.normalize(first, { lang: "en" })), { lang: "en" }));
  assert.equal(again.categories.find(c => c.id === groceries.id).name, "Food shop");
  if (dining && food) assert.equal(again.categories.find(c => c.id === dining.id).parentId, food.id);
});
