// Every way the sample ends, and what is left of it: records, calendar and wall photos (shown and stored), notice,
// weather city, the "do not show again" mark, at once and after a restart. Everything is fictional.
import { BLANK, ending, onDeviceNowAndLater, same, sampleShown } from "./helpers/sample-ends.mjs";
import { assertKept, clear } from "./helpers/sample-page.mjs";

const yes = page => page.evaluate(() => { window.appConfirm = async text => { (window.asked ??= []).push(text); return true; }; });

ending("clearing the sample leaves nothing of it", async page => {
  await sampleShown(page, false);
  await yes(page);
  await clear(page).click();
  await page.waitForFunction(() => !LifeLedgerData.read().meta.demo?.active);
  same(await onDeviceNowAndLater(page), BLANK, "clear");
});

ending("resetting the sample gives a complete new one", async page => {
  const before = await sampleShown(page, false);
  await yes(page);
  // A note outside the records proper, which does not count as a change: the new sample does not have it.
  await page.evaluate(() => LifeLedgerData.update(data => { data.meta.example = "old"; }));
  await page.locator("#demoPreviewReset").click();
  await page.waitForFunction(() => LifeLedgerData.read().meta.demo?.active && !LifeLedgerData.read().meta.example);
  same(await onDeviceNowAndLater(page), before, "reset");
});

ending("neither clearing nor resetting is offered", async page => {
  await sampleShown(page, true);
  await assertKept(page);
}, { own: true });
