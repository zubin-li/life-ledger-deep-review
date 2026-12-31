// What can happen while the app is still checking whether the sample is unchanged: the photo check is held back here.
// Everything is fictional.
import assert from "node:assert/strict";
import { DAY_FILE, PHOTO, WRITE, assertKept, base, both, checksWaiting, clear, holdChecks, moveToLocalEdition, noteOn, putPhoto, read, releaseChecks, restoreFile, started, undoRestore, update } from "./helpers/sample-page.mjs";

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
  await page.locator("#restoreImport").click();
  await settled(page);
  await releaseChecks(page, 0, 1);
  await settled(page);
  await releaseChecks(page);
  await settled(page);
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
  await releaseChecks(page, 0, 1);
  await page.waitForFunction(() => !document.querySelector("#exportDialog").open);
  await releaseChecks(page);
  await settled(page);
  assert.equal(await noteOn(page, "2020-02-02"), "From the backup");
  await undoRestore(page);
  await assertSampleBack(page);
});

const slowStorage = page => page.evaluate(() => {
  const { flush } = LifeLedgerStateStore;
  LifeLedgerStateStore.flush = async (...args) => { await new Promise(done => setTimeout(done, 400)); return flush.apply(LifeLedgerStateStore, args); };
});

both("a language switch during a restore waits for it", async page => {
  await holdChecks(page);
  await slowStorage(page);
  await pick(page, DAY_FILE);
  await page.locator("#restoreImport").click();
  await checksWaiting(page, 1);
  await page.evaluate(() => LifeLedgerPage.changeLanguage("de"));
  await settled(page);
  await releaseChecks(page, 0, 1); // the restore goes on and writes its undo copy
  await page.waitForTimeout(100);
  await releaseChecks(page);
  await page.waitForTimeout(1500);
  assert.deepEqual([await noteOn(page, "2020-02-02"), await read(page)], ["From the backup", { active: false, logs: 1, mine: undefined }]);
});

both("the sample photos leave the wall when the sample is dropped at start after the wall has shown them", async (page, mac) => {
  // The test's WebKit stores no files in IndexedDB: there the picture is added to the row when it is read.
  if (mac) await page.addInitScript(base64 => {
    const { getAll } = IDBObjectStore.prototype, blob = new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], { type: "image/jpeg" });
    IDBObjectStore.prototype.getAll = function (...args) {
      const real = getAll.apply(this, args);
      return this.transaction.db.name.startsWith("life-ledger-wall") ? { get result() { return real.result.map(photo => ({ ...photo, blob })); } } : real;
    };
  }, PHOTO.buffer.toString("base64"));
  await page.goto(`${base}?mode=local`);
  await started(page);
  await page.evaluate(async mac => {
    LifeLedgerTodayCards.show("wall");
    const blob = mac ? null : await (await fetch("./assets/demo-memories/run-park.jpg")).blob();
    await new Promise((resolve, reject) => {
      const request = indexedDB.open("life-ledger-wall", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("photos", { keyPath: "id" });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const tx = request.result.transaction("photos", "readwrite");
        tx.objectStore("photos").put({ id: "demo-run-park", name: "run-park", type: "image/jpeg", blob, created: 0, x: 50, y: 50 });
        tx.oncomplete = () => { request.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    });
  }, mac);
  await moveToLocalEdition(page);
  await holdChecks(page, true);
  await page.goto(`${base}?mode=local&again`);
  await started(page);
  const photo = page.locator('#todayView > [data-card="wall"] .tw-wall-stage img');
  await photo.waitFor();
  assert.ok(await photo.evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }), "the wall shows the sample photo");
  await releaseChecks(page);
  await page.waitForFunction(() => !LifeLedgerData.read().meta.demo?.active);
  await settled(page);
  assert.equal(await photo.count(), 0);
  assert.equal(await page.evaluate(() => new Promise(done => {
    const request = indexedDB.open("life-ledger-wall", 1);
    request.onsuccess = () => { request.result.transaction("photos").objectStore("photos").getAllKeys().onsuccess = event => done(event.target.result.length); };
  })), 0);
});

both("an entry made while the check at start is running keeps the sample", async page => {
  await moveToLocalEdition(page);
  await holdChecks(page, true);
  await page.goto(`${base}?mode=local`);
  await started(page);
  await checksWaiting(page, 1);
  await update(page, WRITE);
  await releaseChecks(page);
  await settled(page);
  assert.deepEqual({ ...await read(page), logs: 0 }, { active: true, logs: 0, mine: "My own example" });
  await assertKept(page);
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
  await slowStorage(page);
  await page.evaluate(() => {
    window.said = [];
    new MutationObserver(() => window.said.push(document.querySelector("#toast").textContent)).observe(document.querySelector("#toast"), { childList: true, subtree: true, characterData: true });
    LifeLedgerPage.openBackupDialog("import");
    const button = document.querySelector("#undoRestore");
    button.click(); button.click();
  });
  await page.waitForTimeout(2500);
  await assertSampleBack(page);
  assert.ok(!(await page.evaluate(() => window.said)).some(text => /could not be undone/.test(text)));
});

both("photo storage that never answers counts as the user's own and holds nothing up", async page => {
  const { logs } = await read(page);
  await holdChecks(page);
  await restoreFile(page, DAY_FILE);
  assert.deepEqual([(await read(page)).logs, (await read(page)).active], [logs + 1, true]);
});
