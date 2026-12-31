// Looking around in the sample does not change it. In a file of its own: opening every page takes its time in WebKit.
import assert from "node:assert/strict";
import { both, clear, openView, read, replaces } from "./helpers/sample-page.mjs";

both("unchanged sample: the button stays through visits and language changes, and clears", async page => {
  const visit = async () => { for (const view of ["week", "longrange", "timeline", "ledger", "review", "today"]) await openView(page, view); };
  await visit();
  assert.equal(await clear(page).isVisible(), true, "after visiting the pages");
  for (const lang of ["zh", "de", "en"]) {
    const before = await page.evaluate(() => JSON.stringify(LifeLedgerData.read().logs));
    await page.evaluate(next => LifeLedgerPage.changeLanguage(next), lang);
    await page.waitForFunction(old => JSON.stringify(LifeLedgerData.read().logs) !== old, before); // the sample is translated
    await visit();
    assert.equal(await clear(page).isVisible(), true, lang);
  }
  await page.reload();
  await clear(page).waitFor({ state: "visible" });
  await page.evaluate(() => { window.appConfirm = async () => true; });
  await replaces(page, () => clear(page).click());
  assert.equal((await read(page)).active, false);
  assert.equal((await read(page)).logs, 0);
  assert.equal(await page.locator("#demoWorkspaceNotice").isHidden(), true);
});
