// "Restore earlier records" in Settings. Everything is fictional.
import assert from "node:assert/strict";
import { WRITE, base, both, moveToLocalEdition, noteOn, open, read, replaces, undoRestore } from "./helpers/sample-page.mjs";

both("earlier records replace the current ones and stay stored, whatever still saves before the restart, and Undo returns", async page => {
  await moveToLocalEdition(page, WRITE);
  await page.evaluate(async () => {
    const state = JSON.parse(LifeLedgerStateStore.getItem("life-ledger-v1")), blank = LifeLedgerDemoWorkspace.buildClearedWorkspace({ seedHabits: state.habits });
    blank.logs["2020-01-01"] = { completed: [], note: "Earlier" };
    LifeLedgerStateStore.setItem("life-ledger-earlier-records", JSON.stringify({ savedAt: "2026-12-01T12:00:00Z", keys: { "life-ledger-v1": JSON.stringify(blank), "life-ledger-restore-safety-v1": "an older undo copy" } }));
    await LifeLedgerStateStore.flush();
  });
  const earlier = () => page.evaluate(() => LifeLedgerStateStore.getItem("life-ledger-earlier-records"));
  const stored = await earlier();
  await open(page, `${base}?mode=local`);
  await replaces(page, () => page.evaluate(() => {
    const { replaceAll } = LifeLedgerStateStore;
    LifeLedgerStateStore.replaceAll = async build => {
      const done = await replaceAll(build);
      LifeLedgerData.update(data => { data.logs["2020-05-05"] = { completed: [], note: "Just now" }; });
      await LifeLedgerStateStore.flush();
      return done;
    };
    window.appConfirm = async () => true;
    document.querySelector("#settingsButton").click();
    document.querySelector("#settingsRestoreLocal").click();
  }));
  assert.deepEqual([await noteOn(page, "2020-01-01"), await noteOn(page, "2020-05-05"), (await read(page)).active], ["Earlier", undefined, false]);
  assert.equal(await earlier(), stored, "with the older undo copy in it");
  await undoRestore(page);
  assert.equal((await read(page)).mine, "My own example");
  assert.equal(await earlier(), stored);
});

both("earlier records wait while a restore can still be undone, and say so", async page => {
  await page.evaluate(async () => {
    const text = JSON.stringify(LifeLedgerDemoWorkspace.buildClearedWorkspace({ seedHabits: LifeLedgerData.read().habits }));
    LifeLedgerStateStore.setItem("life-ledger-v1", text);
    LifeLedgerStateStore.setItem("life-ledger-restore-safety-v1", text);
    LifeLedgerStateStore.setItem("life-ledger-earlier-records", JSON.stringify({ keys: { "life-ledger-v1": text } }));
    await LifeLedgerStateStore.flush();
  });
  await open(page, `${base}?mode=local`);
  const said = await page.evaluate(() => new Promise(done => {
    window.appConfirm = async () => true;
    window.appAlert = async text => done(text);
    document.querySelector("#settingsButton").click();
    document.querySelector("#settingsRestoreLocal").click();
  }));
  assert.match(said, /Undo the previous restore/);
});
