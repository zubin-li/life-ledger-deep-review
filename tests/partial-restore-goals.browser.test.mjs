// A hand-made month file with goals that have no id (#134): each is shown, and ticked, deleted and brought back alone.
import assert from "node:assert/strict";
import { base, both, forgetUndo, open, openView, restoreFile } from "./helpers/sample-page.mjs";

const WEEK = "2026-W40";
const FILE = { scope: "month", data: { habits: [], logs: {}, weeklyGoals: { [WEEK]: [{ text: "Example one", done: false }, "Example two"] } } };
const shown = page => page.locator("#weeklyGoalList .weekly-goal-text").allTextContents();
const row = (page, text) => page.locator("#weeklyGoalList .weekly-goal", { hasText: text });
const done = page => page.evaluate(week => LifeLedgerData.read().weeklyGoals[week].map(goal => goal.done), WEEK);

both("two goals without id from a file are two goals on the Week page", async page => {
  await open(page, `${base}?mode=local`);
  await restoreFile(page, FILE);
  await openView(page, "week");
  assert.deepEqual(await shown(page), ["Example one", "Example two"]);
  await row(page, "Example one").locator(".weekly-goal-check").click();
  assert.deepEqual(await done(page), [true, false]);
  await row(page, "Example two").locator(".weekly-goal-delete").click();
  await row(page, "Example two").waitFor({ state: "detached" });
  assert.deepEqual(await shown(page), ["Example one"]);
  await page.locator("#toast").getByRole("button", { name: "Undo" }).click();
  await row(page, "Example two").waitFor();
  assert.deepEqual(await shown(page), ["Example one", "Example two"]);
  await forgetUndo(page);
  await restoreFile(page, FILE);
  await openView(page, "week");
  assert.deepEqual(await shown(page), ["Example one", "Example two"]);
  assert.deepEqual(await done(page), [true, false]);
}, page => page.clock.setFixedTime(new Date("2026-09-30T12:00:00")));
