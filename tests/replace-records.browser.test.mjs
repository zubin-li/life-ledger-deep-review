// What every replacement of the whole records has in common (ui/replace-records.js): the cover, a write that fails,
// saves that come too late, and the second half of "Clear this device" at the next start. Everything is fictional.
import assert from "node:assert/strict";
import { DAY_FILE, WRITE, base, both, checksWaiting, holdChecks, noteOn, open, read, releaseChecks, reload, replaces, restoreFile, showcase, update } from "./helpers/sample-page.mjs";
import { clearDevice } from "./helpers/sample-ends.mjs";

const LOCAL = `${base}?mode=local`;
const setting = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
const settings = (page, values) => page.evaluate(values => Object.entries(values).forEach(([key, value]) => localStorage.setItem(key, value)), values);
const pick = async page => {
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ format: "life-ledger-backup", schemaVersion: 4, exportedAt: "2026-12-30T12:00:00.000Z", ...DAY_FILE })) });
  await page.locator("#restoreImport").waitFor();
};
// An entry saved by something in the old page after the write, before the page is loaded again.
const saveTooLate = page => page.evaluate(() => {
  const { replaceAll } = LifeLedgerStateStore;
  LifeLedgerStateStore.replaceAll = async build => {
    const done = await replaceAll(build);
    LifeLedgerData.update(data => { data.logs["2020-05-05"] = { completed: [], note: "Too late" }; });
    await LifeLedgerStateStore.flush();
    return done;
  };
});

both("while the records are replaced nothing on the page answers: mouse, keyboard, Mac menu", async (page, mac) => {
  await holdChecks(page);
  await pick(page);
  await page.locator("#restoreImport").click();
  await checksWaiting(page, 1);
  assert.equal(await page.locator(".page-cover").isVisible(), true);
  const state = () => page.evaluate(() => [document.body.inert, document.querySelectorAll("dialog[open]").length, document.body.dataset.activeView]);
  const before = await state();
  assert.deepEqual(before.slice(0, 2), [true, 0]);
  await page.mouse.click(120, 300);
  for (const key of ["m", "n", "Escape", "Escape", "Enter"]) await page.keyboard.press(key);
  if (mac) await page.evaluate(() => ["settings", "new-habit", "view:week", "import"].forEach(action => LifeLedgerMac.handle(action)));
  await page.waitForTimeout(300);
  assert.deepEqual(await state(), before);
  await replaces(page, () => releaseChecks(page));
  assert.equal(await noteOn(page, "2020-02-02"), "From the backup");
  assert.equal(await page.evaluate(() => document.body.inert), false);
  await page.locator("#toast").getByText("restored", { exact: false }).waitFor();
});

both("a write that fails: nothing is replaced, it is said, and the page goes on", async page => {
  await open(page, LOCAL);
  await update(page, WRITE);
  await page.evaluate(() => LifeLedgerStateStore.flush());
  await pick(page);
  const said = await page.evaluate(() => new Promise(done => {
    window.appAlert = async text => done(text);
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.transaction.db.name !== "life-ledger-store") return put.apply(this, args);
      IDBObjectStore.prototype.put = put;
      this.transaction.abort();
    };
    document.querySelector("#restoreImport").click();
  }));
  assert.match(said, /your records are unchanged/);
  assert.deepEqual([(await read(page)).mine, await noteOn(page, "2020-02-02")], ["My own example", undefined]);
  await update(page, 'data.logs["2020-01-02"] = { completed: [], note: "Afterwards" };');
  await page.evaluate(() => LifeLedgerStateStore.flush());
  await reload(page);
  assert.deepEqual([(await read(page)).mine, await noteOn(page, "2020-01-02"), await noteOn(page, "2020-02-02")], ["My own example", "Afterwards", undefined]);
  assert.equal(await page.evaluate(() => LifeLedgerStateStore.getItem("life-ledger-restore-safety-v1")), null, "no undo copy is left either");
});

both("a save that comes after the write does not bring the old records back: clearing and restoring", async page => {
  await open(page, LOCAL);
  await update(page, WRITE);
  await saveTooLate(page);
  await restoreFile(page, { ...DAY_FILE, scope: "all" });
  assert.deepEqual([(await read(page)).logs, await noteOn(page, "2020-05-05")], [1, undefined]);
  await saveTooLate(page);
  await clearDevice(page);
  await reload(page);
  assert.equal((await read(page)).logs, 0);
});

const PERSONAL = { "life-ledger-device-profile": '{"name":"Example"}', "ll-device-deepseek-key": "example-key", "life-ledger-focus-active": '{"status":"paused"}', "life-ledger-weather-city": '{"name":"Lisbon","latitude":1,"longitude":2}', "life-ledger-week-collapsed": '["review","goals"]' };

both("Clear this device takes name, key, timer, copies and undo archive; the look of the app stays", async page => {
  await open(page, LOCAL);
  await update(page, WRITE);
  await settings(page, { ...PERSONAL, "life-ledger-theme": "dark" });
  await page.evaluate(async () => {
    for (const key of ["life-ledger-restore-safety-v1-history", "life-ledger-sync-base-v1-local", "life-ledger-earlier-records"]) LifeLedgerStateStore.setItem(key, "[]");
    await LifeLedgerStateStore.flush();
    await new Promise(done => { // what an early move into IndexedDB left behind
      const request = indexedDB.open("life-ledger-store");
      request.onsuccess = () => { const tx = request.result.transaction("kv", "readwrite"); tx.objectStore("kv").put("{}", "life-ledger-v1-superseded"); tx.oncomplete = () => { request.result.close(); done(); }; };
    });
  });
  await reload(page);
  const asked = await clearDevice(page);
  assert.match(asked, /day photos.*stay on this device/);
  assert.deepEqual(await page.evaluate(() => LifeLedgerStateStore.keys()), []);
  for (const key of Object.keys(PERSONAL)) assert.equal(await setting(page, key), null, key);
  assert.equal(await setting(page, "life-ledger-theme"), "dark");
  assert.equal((await read(page)).logs, 0);
  await settings(page, PERSONAL); // and again, with no records there at all
  await clearDevice(page);
  for (const key of Object.keys(PERSONAL)) assert.equal(await setting(page, key), null, `again: ${key}`);
  await page.evaluate(() => LifeLedgerPage.switchToView("week"));
  assert.equal(await page.locator('#weekView [aria-expanded="false"]').count(), 0, "nothing still goes by a setting read before it went");
});

both("a clear that was cut off is finished at the next start, once", async page => {
  await open(page, LOCAL);
  await settings(page, PERSONAL);
  const mark = step => page.evaluate(async step => { LifeLedgerStateStore.setItem("life-ledger-clearing", step); await LifeLedgerStateStore.flush(); }, step);
  await mark("1");
  await reload(page);
  await page.waitForFunction(() => window.LifeLedgerData?.read());
  for (const key of Object.keys(PERSONAL)) assert.equal(await setting(page, key), null, key);
  assert.equal(await page.evaluate(() => LifeLedgerStateStore.getItem("life-ledger-clearing")), null);
  await settings(page, PERSONAL); // chosen since; only the stores of other features were left to do
  await mark("2");
  await reload(page);
  for (const key of Object.keys(PERSONAL)) assert.notEqual(await setting(page, key), null, key);
});

both("clearing behind the sample link leaves the real workspace alone", async page => {
  await open(page, LOCAL);
  await update(page, WRITE);
  await settings(page, PERSONAL);
  await page.evaluate(async () => { LifeLedgerStateStore.setItem("life-ledger-restore-safety-v1-history", "[]"); await LifeLedgerStateStore.flush(); });
  await open(page, showcase);
  await page.evaluate(async () => { LifeLedgerStateStore.setItem("life-ledger-restore-safety-v1-demo-showcase-v1-history", "[]"); await LifeLedgerStateStore.flush(); });
  await clearDevice(page);
  assert.equal((await read(page)).logs, 0);
  await open(page, LOCAL);
  assert.equal((await read(page)).mine, "My own example");
  for (const key of Object.keys(PERSONAL)) assert.notEqual(await setting(page, key), null, key);
  assert.deepEqual(await page.evaluate(() => LifeLedgerStateStore.keys().filter(key => key.endsWith("-history"))), ["life-ledger-restore-safety-v1-history"]);
});
