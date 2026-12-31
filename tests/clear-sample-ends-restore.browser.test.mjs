// What a restore and its Undo do to the sample: the same table as in clear-sample-ends. Everything is fictional.
import { RESTORED, ending, onDeviceNowAndLater, same, sampleShown } from "./helpers/sample-ends.mjs";
import { DAY_FILE, restoreFile, undoRestore } from "./helpers/sample-page.mjs";

for (const own of [false, true]) {
  ending("a complete restore ends the sample, and Undo brings all of it back", async page => {
    const before = await sampleShown(page, own);
    await restoreFile(page, { ...DAY_FILE, scope: "all" });
    same(await onDeviceNowAndLater(page), RESTORED(own), "restore");
    await undoRestore(page);
    await page.waitForFunction(() => LifeLedgerData.read().meta.demo?.active);
    await page.evaluate(() => document.querySelector("#exportDialog").close());
    same(await onDeviceNowAndLater(page), before, "undo");
  }, { own });
}

ending("restoring one day ends an unchanged sample, and Undo brings all of it back", async page => {
  const before = await sampleShown(page, false);
  await restoreFile(page, DAY_FILE);
  same(await onDeviceNowAndLater(page), RESTORED(false), "restore");
  await undoRestore(page);
  await page.waitForFunction(() => LifeLedgerData.read().meta.demo?.active);
  await page.evaluate(() => document.querySelector("#exportDialog").close());
  same(await onDeviceNowAndLater(page), before, "undo");
});

ending("restoring one day keeps the sample", async page => {
  const before = await sampleShown(page, true);
  await restoreFile(page, DAY_FILE);
  same(await onDeviceNowAndLater(page), { ...before, days: before.days + 1 }, "restore");
  await undoRestore(page);
  await page.waitForFunction(days => Object.keys(LifeLedgerData.read().logs).length === days, before.days);
  await page.evaluate(() => document.querySelector("#exportDialog").close());
  same(await onDeviceNowAndLater(page), before, "undo");
}, { own: true });
