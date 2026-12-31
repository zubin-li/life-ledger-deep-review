// The other ways the sample ends: in an ordinary local edition, by an older Undo, through a sync. Same table as in
// clear-sample-ends. Everything is fictional.
import assert from "node:assert/strict";
import { BLANK, LOCAL, OWN, ending, onDevice, onDeviceNowAndLater, same } from "./helpers/sample-ends.mjs";
import { DAY_FILE, WRITE, assertKept, clear, moveToLocalEdition, noteOn, open, restoreFile, showcase, undoRestore } from "./helpers/sample-page.mjs";

const yes = page => page.evaluate(() => { window.asked = []; window.appConfirm = async text => { window.asked.push(text); return true; }; });

ending("the clean-up at start leaves nothing of an unchanged sample", async (page, { fill }) => {
  await moveToLocalEdition(page);
  await fill("");
  await open(page, LOCAL);
  await page.waitForFunction(() => !LifeLedgerData.read().meta.demo?.active);
  same(await onDeviceNowAndLater(page), BLANK, "start");
});

ending("in the local edition Clear this device also takes the sample's photos, and says so", async (page, { fill }) => {
  await moveToLocalEdition(page);
  await fill("");
  await open(page, LOCAL);
  const before = await onDevice(page);
  assert.deepEqual([before.sample, before.walls, before.ownShown], [true, "1,2,1", true], "a photo of the user's own keeps the sample at start");
  await assertKept(page);
  await page.evaluate(() => { window.appConfirm = async text => { sessionStorage.setItem("asked", text); return true; }; });
  await page.locator("#settingsButton").click();
  await Promise.all([page.waitForEvent("load"), page.locator("#settingsClearLocal").click()]);
  await page.waitForFunction(() => window.LifeLedgerData?.read());
  assert.match(await page.evaluate(() => sessionStorage.getItem("asked")), /Wall media .* will stay on this device\. The sample's own pictures are removed too\./);
  same(await onDeviceNowAndLater(page), { ...BLANK, ...OWN }, "settings");
}, { own: true });

ending("bringing back earlier records ends the sample, and Undo brings it back", async (page, { fill }) => {
  await moveToLocalEdition(page);
  await fill("");
  await page.evaluate(async () => {
    const state = JSON.parse(LifeLedgerStateStore.getItem("life-ledger-v1")), blank = LifeLedgerDemoWorkspace.buildClearedWorkspace({ seedHabits: state.habits });
    blank.logs["2020-01-01"] = { completed: [], note: "Earlier" };
    LifeLedgerStateStore.setItem("life-ledger-earlier-records", JSON.stringify({ savedAt: "2026-12-01T12:00:00Z", keys: { "life-ledger-v1": JSON.stringify(blank) } }));
    await LifeLedgerStateStore.flush();
  });
  await open(page, LOCAL);
  const before = await onDevice(page);
  await yes(page);
  await page.locator("#settingsButton").click();
  await Promise.all([page.waitForEvent("load"), page.locator("#settingsRestoreLocal").click()]);
  await page.waitForFunction(() => window.LifeLedgerData?.read());
  assert.equal(await noteOn(page, "2020-01-01"), "Earlier");
  same(await onDeviceNowAndLater(page), { ...BLANK, ...OWN, days: 1, stored: "1,2,1" }, "earlier records");
  await undoRestore(page);
  await page.waitForFunction(() => LifeLedgerData.read().meta.demo?.active);
  await page.evaluate(() => document.querySelector("#exportDialog").close());
  same(await onDeviceNowAndLater(page), before, "undo");
}, { own: true });

ending("an Undo that puts records back in place of the sample ends it", async (page, { fill }) => {
  await yes(page);
  await clear(page).click();
  await page.waitForFunction(() => !LifeLedgerData.read().meta.demo?.active);
  await page.evaluate(source => LifeLedgerData.update(new Function("data", source)), WRITE);
  await restoreFile(page, DAY_FILE);
  await open(page, `${showcase}&demo-reset=1`);
  await fill("-preview-demo-showcase-v1");
  await open(page, showcase);
  assert.deepEqual([(await onDevice(page)).sample, (await onDevice(page)).walls], [true, "1,1,1"]);
  await undoRestore(page);
  await page.waitForFunction(() => !LifeLedgerData.read().meta.demo?.active);
  await page.evaluate(() => document.querySelector("#exportDialog").close());
  same(await onDeviceNowAndLater(page), { ...BLANK, days: 1 }, "undo");
  assert.equal(await noteOn(page, "2020-01-01"), "My own example");
});

ending("nothing of the sample stays in sight when a sync brings records without it", async page => {
  const { sample } = await onDevice(page);
  assert.equal(sample, true);
  await page.evaluate(() => {
    const { store } = LifeLedgerCore, state = LifeLedgerDemoWorkspace.buildClearedWorkspace({ seedHabits: store.getState().habits });
    state.logs["2020-01-01"] = { completed: [], note: "From another device" };
    store.replaceState(state);
    store.writeLocal();
    LifeLedgerPage.renderAll();
  });
  // Nobody ended it here, so its photos stay stored, and unseen.
  same(await onDeviceNowAndLater(page), { ...BLANK, ...OWN, days: 1, stored: "1,2,1", dismissed: false }, "sync");
}, { own: true });
