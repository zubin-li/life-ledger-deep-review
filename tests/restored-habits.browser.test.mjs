// #112: restored habits survive the next start.
import assert from "node:assert/strict";
import { LEGACY, both, habit, habitIds, replaces, restore } from "./helpers/midnight-page.mjs";

both("restored starter habits survive a reload", null, async page => {
  const logs = { "2026-01-08": { completed: ["wake", "move", "protein", "example-custom"] } };
  await restore(page, LEGACY, logs);
  assert.deepEqual(await habitIds(page), LEGACY);
  await page.reload();
  assert.deepEqual(await habitIds(page), LEGACY);
  assert.deepEqual(await page.evaluate(() => LifeLedgerData.read().logs), logs);
});

both("starter habits put back by undoing a restore survive a reload", null, async page => {
  await page.evaluate(habits => LifeLedgerData.update(data => { data.habits = habits; data.logs = {}; }), LEGACY.map(habit));
  await restore(page, ["example-other"], {});
  assert.deepEqual(await habitIds(page), ["example-other"]);
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await replaces(page, "#undoRestore");
  assert.deepEqual(await habitIds(page), LEGACY);
  await page.reload();
  assert.deepEqual(await habitIds(page), LEGACY);
});
