// Restoring a day or a month while the sample is active. Everything here is fictional.
import assert from "node:assert/strict";
import { DAY_FILE, WRITE, assertKept, base, both, clear, forgetUndo, noteOn, open, putPhoto, read, refusePhotos, restoreFile, showcase, update } from "./helpers/sample-page.mjs";

both("restoring one day keeps what was added to the sample; an unchanged sample gives way", async page => {
  await update(page, WRITE);
  const { logs } = await read(page);
  await restoreFile(page, DAY_FILE);
  assert.deepEqual([await noteOn(page, "2020-01-01"), await noteOn(page, "2020-02-02"), (await read(page)).logs], ["My own example", "From the backup", logs + 1]);
  await assertKept(page);
  await page.reload();
  await assertKept(page);
  assert.equal(await noteOn(page, "2020-01-01"), "My own example");
  await forgetUndo(page);
  await page.goto(`${showcase}&demo-reset=1`);
  await clear(page).waitFor({ state: "visible" });
  await restoreFile(page, DAY_FILE);
  assert.deepEqual([(await read(page)).logs, (await read(page)).active], [1, false]);
});

for (const [label, protect] of Object.entries({
  "a day photo": page => putPhoto(page, "life-ledger-photos-preview-demo-showcase-v1"),
  "photo storage that cannot be read": refusePhotos,
  "the cloud": page => page.evaluate(() => { LifeLedgerPage.page.cloudMode = true; }),
})) both(`restoring one day keeps a sample with ${label}`, async page => {
  await protect(page);
  const { logs } = await read(page);
  await restoreFile(page, DAY_FILE);
  assert.deepEqual([(await read(page)).logs, (await read(page)).active], [logs + 1, true]);
});

both("what a restored day does to the same day is the same in a changed sample as in ordinary records", async page => {
  // For goals, plans and reviews the file wins, in every workspace (core/backup.js mergeBackupData); texts of a day are joined.
  const date = "2020-02-02", month = "2020-02", week = "2020-W05";
  const mine = { completed: [], note: "Mine" }, goal = text => [{ id: "g", text, done: false }];
  const file = { scope: "month", data: { habits: [], logs: { [date]: { completed: [], note: "File" } }, dailyGoals: { [date]: goal("File") }, weeklyGoals: { [week]: goal("File") }, weeklyOutputs: { [week]: "File" }, reviews: { [month]: "File" } } };
  const result = async () => {
    await page.evaluate(([date, month, week, mine, goal]) => LifeLedgerData.update(data => {
      data.logs[date] = mine; data.dailyGoals[date] = goal; data.weeklyGoals[week] = goal; data.weeklyOutputs[week] = "Mine"; data.reviews[month] = "Mine";
    }), [date, month, week, mine, goal("Mine")]);
    const seen = [];
    for (let round = 0; round < 2; round++) {
      await restoreFile(page, file);
      seen.push(await page.evaluate(([date, month, week]) => { const data = LifeLedgerData.read(); return [data.logs[date].note, data.dailyGoals[date][0].text, data.weeklyGoals[week][0].text, data.weeklyOutputs[week], data.reviews[month]]; }, [date, month, week]));
      await forgetUndo(page);
    }
    return seen;
  };
  const inSample = await result();
  await open(page, `${base}?mode=local`);
  assert.equal((await read(page)).active, false);
  assert.deepEqual(inSample, await result());
  assert.deepEqual(inSample, Array(2).fill(["Mine\n\nFile", "File", "File", "File", "File"]));
});
