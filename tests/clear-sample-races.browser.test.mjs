// What can happen while the app is still checking whether the sample is unchanged: the photo check is held back here.
// Everything is fictional.
import assert from "node:assert/strict";
import { DAY_FILE, WRITE, assertKept, both, checksWaiting, clear, holdChecks, noteOn, putPhoto, read, releaseChecks, replaces, restoreFile, undoRestore, update } from "./helpers/sample-page.mjs";

const PHOTOS = "life-ledger-photos-preview-demo-showcase-v1";
const file = data => ({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ format: "life-ledger-backup", schemaVersion: 4, exportedAt: "2026-12-30T12:00:00.000Z", ...data })) });
const settled = page => page.waitForTimeout(300);
const pick = async (page, data) => {
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles(file(data));
  await page.locator("#restoreImport").waitFor();
};

// The mark still fits: every part of the sample is as the app wrote it.
const assertSampleBack = async page => {
  await page.waitForFunction(() => LifeLedgerData.read().meta.demo?.active);
  await clear(page).waitFor({ state: "visible", timeout: 5000 });
};

both("two overlapping restores: only the confirmed file is restored, and Undo brings the sample back", async page => {
  await holdChecks(page);
  await pick(page, DAY_FILE);
  await page.locator("#restoreImport").click();
  await checksWaiting(page, 1);
  await page.locator("#importFile").setInputFiles(file({ scope: "day", data: { habits: [], logs: { "2020-03-03": { completed: [], note: "Another file" } } } }));
  await settled(page);
  await page.evaluate(() => document.querySelector("#restoreImport").click());
  await settled(page);
  await replaces(page, () => releaseChecks(page));
  assert.deepEqual([await noteOn(page, "2020-02-02"), await noteOn(page, "2020-03-03")], ["From the backup", undefined]);
  await undoRestore(page);
  await assertSampleBack(page);
});

both("the same restore pressed twice does not replace the undo copy", async page => {
  await holdChecks(page);
  await pick(page, DAY_FILE);
  await page.evaluate(() => { const button = document.querySelector("#restoreImport"); button.click(); button.click(); });
  await checksWaiting(page, 1);
  await settled(page);
  await replaces(page, () => releaseChecks(page));
  assert.equal(await noteOn(page, "2020-02-02"), "From the backup");
  await undoRestore(page);
  await assertSampleBack(page);
});

both("a language switch during a restore waits for it", async page => {
  await holdChecks(page);
  await pick(page, DAY_FILE);
  await page.locator("#restoreImport").click();
  await checksWaiting(page, 1);
  await page.evaluate(() => LifeLedgerPage.changeLanguage("de"));
  await settled(page);
  await replaces(page, () => releaseChecks(page));
  assert.deepEqual([await noteOn(page, "2020-02-02"), await read(page)], ["From the backup", { active: false, logs: 1, mine: undefined }]);
});

both("clearing asks once, however often it is pressed, and an entry made meanwhile keeps the sample", async page => {
  await clear(page).waitFor({ state: "visible" });
  await page.evaluate(() => { window.asked = 0; window.appConfirm = async () => { window.asked += 1; return true; }; });
  await holdChecks(page);
  await page.evaluate(() => { const button = document.querySelector("#clearDemoWorkspace"); button.click(); button.click(); });
  await checksWaiting(page, 1);
  await releaseChecks(page, 0, 1);
  await checksWaiting(page, 1); // the check after the answer
  await update(page, WRITE);
  await releaseChecks(page);
  await settled(page);
  assert.deepEqual([await page.evaluate(() => window.asked), (await read(page)).mine], [1, "My own example"]);
  await assertKept(page);
});

both("an older check never brings the clear buttons back after a photo was added", async page => {
  await clear(page).waitFor({ state: "visible" });
  await holdChecks(page);
  await page.evaluate(() => LifeLedgerPage.changeLanguage("de"));
  await checksWaiting(page, 1);
  await settled(page);
  const older = await page.evaluate(() => heldChecks.length / 5);
  await putPhoto(page, PHOTOS);
  await page.evaluate(() => { window.appConfirm = async () => true; document.querySelector("#clearDemoWorkspace").click(); });
  await checksWaiting(page, older + 1);
  await releaseChecks(page, older, 1);
  await settled(page);
  await releaseChecks(page);
  await settled(page);
  assert.equal(await clear(page).isHidden(), true);
  assert.equal((await read(page)).active, true);
});

both("an undo pressed twice is one undo", async page => {
  await restoreFile(page, DAY_FILE);
  await replaces(page, () => page.evaluate(() => {
    window.appConfirm = async () => true;
    window.appAlert = async text => { sessionStorage.setItem("said", text); };
    LifeLedgerPage.openBackupDialog("import");
    const button = document.querySelector("#undoRestore");
    button.click(); button.click();
  }));
  await assertSampleBack(page);
  assert.equal(await page.evaluate(() => sessionStorage.getItem("said")), null);
});

both("photo storage that never answers counts as the user's own and holds nothing up", async page => {
  const { logs } = await read(page);
  await holdChecks(page);
  await restoreFile(page, DAY_FILE);
  assert.deepEqual([(await read(page)).logs, (await read(page)).active], [logs + 1, true]);
});
