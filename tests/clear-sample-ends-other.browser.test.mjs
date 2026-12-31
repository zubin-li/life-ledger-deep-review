// The other ways the sample ends: in an ordinary local edition, by an older Undo, through a sync. Same table as in
// clear-sample-ends. Everything is fictional.
import assert from "node:assert/strict";
import { BLANK, LOCAL, OWN, ending, onDevice, onDeviceNowAndLater, same } from "./helpers/sample-ends.mjs";
import { DAY_FILE, WRITE, clear, moveToLocalEdition, noteOn, open, replaces, restoreFile, showcase, undoRestore } from "./helpers/sample-page.mjs";

const yes = page => page.evaluate(() => { window.asked = []; window.appConfirm = async text => { window.asked.push(text); return true; }; });

ending("a sample left in an ordinary local edition stays at start, and clearing it leaves nothing of it", async (page, { fill }) => {
  await moveToLocalEdition(page);
  await fill("");
  await open(page, LOCAL);
  const [now, later] = await onDeviceNowAndLater(page);
  assert.deepEqual([now.sample, now.notice, later.sample, later.notice], [true, true, true, true]);
  await yes(page);
  await replaces(page, () => clear(page).click());
  same(await onDeviceNowAndLater(page), BLANK, "clear");
});

ending("a device that was cleared with an earlier version is not cleared again", async page => {
  await page.evaluate(async source => {
    const blank = LifeLedgerDemoWorkspace.buildClearedWorkspace({ seedHabits: LifeLedgerData.read().habits });
    new Function("data", source)(blank);
    localStorage.setItem("life-ledger-local-edition", "records-cleared");
    LifeLedgerStateStore.setItem("life-ledger-v1", JSON.stringify(blank));
    await LifeLedgerStateStore.flush();
  }, WRITE);
  await open(page, LOCAL);
  assert.equal(await noteOn(page, "2020-01-01"), "My own example");
});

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
  await replaces(page, () => page.locator("#settingsRestoreLocal").click());
  assert.equal(await noteOn(page, "2020-01-01"), "Earlier");
  same(await onDeviceNowAndLater(page), { ...BLANK, ...OWN, days: 1, stored: "1,2,1", dismissed: false }, "earlier records");
  await undoRestore(page);
  await page.waitForFunction(() => LifeLedgerData.read().meta.demo?.active);
  same(await onDeviceNowAndLater(page), before, "undo");
}, { own: true });

ending("an Undo that puts records back in place of the sample ends it", async (page, { fill }) => {
  await yes(page);
  await replaces(page, () => clear(page).click());
  await page.evaluate(source => LifeLedgerData.update(new Function("data", source)), WRITE);
  await restoreFile(page, DAY_FILE);
  await open(page, `${showcase}&demo-reset=1`);
  await fill("-preview-demo-showcase-v1");
  await open(page, showcase);
  assert.deepEqual([(await onDevice(page)).sample, (await onDevice(page)).walls], [true, "1,1,1"]);
  await undoRestore(page);
  await page.waitForFunction(() => !LifeLedgerData.read().meta.demo?.active);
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
  // Nobody ended it here: its photos are unseen at once and gone after the next start.
  const [now, later] = await onDeviceNowAndLater(page);
  same([now], { ...BLANK, ...OWN, days: 1, stored: "1,2,1", dismissed: false }, "sync");
  same([later], { ...BLANK, ...OWN, days: 1 }, "sync, next start");
}, { own: true });
