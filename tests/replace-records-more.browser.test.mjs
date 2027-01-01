// More of what holds for every replacement of the records: photos in the file, the user's own photos, questions and
// refusals. Everything is fictional.
import assert from "node:assert/strict";
import { DAY_FILE, WRITE, base, both, noteOn, open, putPhoto, read, reload, replaces, restoreFile, undoRestore, update } from "./helpers/sample-page.mjs";
import { clearDevice } from "./helpers/sample-ends.mjs";

const LOCAL = `${base}?mode=local`;
const FILE = { format: "life-ledger-backup", schemaVersion: 4, exportedAt: "2026-12-30T12:00:00.000Z", ...DAY_FILE, scope: "month", range: { start: "2020-02-01", end: "2020-02-29" } };
// A media backup of one month with one photo, made by the app's own code.
const mediaFile = page => page.evaluate(async file => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 8;
  canvas.getContext("2d").fillRect(0, 0, 8, 8);
  const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg"));
  const bundle = await LifeLedgerMediaBackup.createBundle(file, [{ id: "example", date: "2020-02-02", type: "image/jpeg", size: blob.size, width: 8, height: 8, created: 1, url: URL.createObjectURL(blob) }]);
  return [...new Uint8Array(await bundle.arrayBuffer())];
}, FILE);
const photoDays = (page, name) => page.evaluate(name => new Promise(done => {
  const request = indexedDB.open(name);
  request.onsuccess = () => { const db = request.result; db.transaction("photos").objectStore("photos").getAll().onsuccess = event => { db.close(); done(event.target.result.map(photo => photo.date)); }; };
}), name);

both("a month with photos over an unchanged sample: the sample gives way, the photos of the file are not taken for the user's", async page => {
  const buffer = Buffer.from(await mediaFile(page));
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles({ name: "backup.llmedia", mimeType: "application/octet-stream", buffer });
  await replaces(page, () => page.locator("#restoreImport").click());
  assert.deepEqual([await read(page), await noteOn(page, "2020-02-02")], [{ active: false, logs: 1, mine: undefined }, "From the backup"]);
  assert.deepEqual(await photoDays(page, "life-ledger-photos-preview-demo-showcase-v1"), ["2020-02-02"]);
});

// A month file with a photo over the unchanged sample, chosen the way a user does it.
const choose = async (page, buffer) => {
  await page.evaluate(() => { window.appConfirm = async () => true; document.querySelector("#settingsButton").click(); });
  await page.locator("#settingsBackup").click();
  await page.locator("#backupImportTab").click();
  await page.locator("#importFile").setInputFiles({ name: "backup.llmedia", mimeType: "application/octet-stream", buffer });
  await page.locator("#restoreImport").waitFor();
};
// The first try writes the photo and then fails to write the records; the message is read and dismissed.
const failFirstTry = async (page, buffer) => {
  await choose(page, buffer);
  await page.evaluate(() => {
    window.appAlert = async text => { window.said = text; };
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.transaction.db.name !== "life-ledger-store") return put.apply(this, args);
      IDBObjectStore.prototype.put = put;
      this.transaction.abort();
    };
    document.querySelector("#restoreImport").click();
  });
  await page.waitForFunction(() => window.said && !document.body.inert);
  assert.match(await page.evaluate(() => window.said), /your records are unchanged/);
  assert.deepEqual(await photoDays(page, "life-ledger-photos-preview-demo-showcase-v1"), ["2020-02-02"]);
};

both("a photo restore tried again over the unchanged sample: the sample still gives way", async page => {
  const buffer = Buffer.from(await mediaFile(page));
  await failFirstTry(page, buffer);
  await choose(page, buffer);
  await replaces(page, () => page.locator("#restoreImport").click());
  assert.deepEqual([await read(page), await noteOn(page, "2020-02-02")], [{ active: false, logs: 1, mine: undefined }, "From the backup"]);
  assert.deepEqual(await photoDays(page, "life-ledger-photos-preview-demo-showcase-v1"), ["2020-02-02"]);
});

both("an entry written into the sample between two tries keeps the sample, and the file is merged in", async page => {
  const buffer = Buffer.from(await mediaFile(page));
  await failFirstTry(page, buffer);
  await update(page, WRITE);
  await choose(page, buffer);
  await replaces(page, () => page.locator("#restoreImport").click());
  const { active, mine } = await read(page);
  assert.deepEqual([active, mine, await noteOn(page, "2020-02-02")], [true, "My own example", "From the backup"]);
  assert.deepEqual(await photoDays(page, "life-ledger-photos-preview-demo-showcase-v1"), ["2020-02-02"]);
});

both("Clear this device keeps day photos", async page => {
  await open(page, LOCAL);
  await update(page, WRITE);
  await putPhoto(page, "life-ledger-photos");
  await clearDevice(page);
  assert.deepEqual([(await read(page)).logs, await photoDays(page, "life-ledger-photos")], [0, ["2020-01-01"]]);
});

both("records that another window saved first: clearing is refused and says so, instead of leaving them", async page => {
  await open(page, LOCAL);
  await clearDevice(page);
  await page.evaluate(() => new Promise(done => { // another window, straight into the store
    const request = indexedDB.open("life-ledger-store");
    request.onsuccess = () => { const tx = request.result.transaction("kv", "readwrite"); tx.objectStore("kv").put("{}", "life-ledger-sync-base-v1"); tx.oncomplete = () => { request.result.close(); done(); }; };
  }));
  const said = await page.evaluate(() => new Promise(done => {
    window.appConfirm = async () => true;
    window.appAlert = async text => done(text);
    document.querySelector("#settingsClearLocal").click();
  }));
  assert.match(said, /changed in another window.*Reload the page/);
  await reload(page);
  await clearDevice(page);
  assert.deepEqual(await page.evaluate(() => LifeLedgerStateStore.keys()), []);
});

both("an older data core from a cache: undo and clearing change nothing and ask to reload", async page => {
  await open(page, LOCAL);
  await update(page, WRITE);
  await restoreFile(page, { ...DAY_FILE, scope: "all" });
  const stored = () => page.evaluate(async () => { await LifeLedgerStateStore.flush(); return JSON.stringify(LifeLedgerStateStore.keys().sort().map(key => [key, LifeLedgerStateStore.getItem(key)])); });
  const before = await stored();
  await page.evaluate(() => {
    window.LifeLedgerCore = { ...LifeLedgerCore, restore: undefined };
    LifeLedgerPage.page.coreCloud = { ...LifeLedgerPage.page.coreCloud, pause: undefined, resume: undefined };
    LifeLedgerPage.openBackupDialog("import");
  });
  for (const button of ["#undoRestore", "#settingsClearLocal"]) {
    const said = await page.evaluate(button => new Promise(done => { window.appConfirm = async () => true; window.appAlert = async text => done(text); document.querySelector(button).click(); }), button);
    assert.match(said, /just updated: reload the page first/, button);
    assert.equal(await page.evaluate(() => document.body.inert), false);
  }
  assert.equal(await stored(), before);
  await reload(page);
  await undoRestore(page);
  assert.equal((await read(page)).mine, "My own example");
});

both("Undo asks and does nothing on no; when its write fails, the settings are back too", async page => {
  await open(page, LOCAL);
  await update(page, WRITE);
  await page.evaluate(() => { localStorage.setItem("life-ledger-theme", "dark"); });
  await restoreFile(page, { ...DAY_FILE, scope: "all", preferences: { version: 1, values: { theme: "light" } } });
  await page.evaluate(() => {
    window.asked = [];
    window.appConfirm = async text => { asked.push(text); return asked.length > 1; };
    LifeLedgerPage.openBackupDialog("import");
  });
  await page.locator("#undoRestore").click();
  await page.waitForTimeout(300);
  assert.match(await page.evaluate(() => asked.join()), /Changes made since then.*are undone too.*name or photo changed since then stays/);
  assert.equal(await noteOn(page, "2020-02-02"), "From the backup");
  const said = await page.evaluate(() => new Promise(done => {
    window.appAlert = async text => done(text);
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.transaction.db.name !== "life-ledger-store") return put.apply(this, args);
      IDBObjectStore.prototype.put = put;
      this.transaction.abort();
    };
    document.querySelector("#undoRestore").click();
  }));
  assert.match(said, /could not be undone/);
  assert.deepEqual([await page.evaluate(() => localStorage.getItem("life-ledger-theme")), await noteOn(page, "2020-02-02")], ["light", "From the backup"]);
  await undoRestore(page);
  assert.deepEqual([await page.evaluate(() => localStorage.getItem("life-ledger-theme")), (await read(page)).mine], ["dark", "My own example"]);
});

both("an undo copy that cannot be read is removed only on yes", async page => {
  await open(page, LOCAL);
  await update(page, WRITE);
  await page.evaluate(async () => {
    LifeLedgerStateStore.setItem("life-ledger-restore-safety-v1", "{broken");
    await LifeLedgerStateStore.flush();
  });
  const press = answer => page.evaluate(answer => {
    window.asked = [];
    window.appConfirm = async text => { asked.push(text); return answer; };
    LifeLedgerPage.openBackupDialog("import");
    document.querySelector("#undoRestore").click();
  }, answer);
  const copy = () => page.evaluate(() => LifeLedgerStateStore.getItem("life-ledger-restore-safety-v1"));
  await press(false);
  await page.waitForTimeout(300);
  assert.match(await page.evaluate(() => asked.join()), /cannot be read.*current records stay.*restore again only after/);
  assert.equal(await copy(), "{broken");
  await press(true);
  await page.locator("#undoRestore").waitFor({ state: "hidden" });
  assert.deepEqual([await copy(), (await read(page)).mine], [null, "My own example"]);
});

both("a file is not restored while another window's restore can still be undone", async page => {
  await open(page, LOCAL);
  await update(page, WRITE);
  await page.evaluate(() => LifeLedgerPage.openBackupDialog("import"));
  await page.locator("#importFile").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(FILE)) });
  await page.locator("#restoreImport").waitFor();
  const said = await page.evaluate(() => new Promise(done => {
    window.appAlert = async text => done(text);
    window.appConfirm = async () => { LifeLedgerStateStore.setItem("life-ledger-restore-safety-v1", '{"example":1}'); return true; }; // while the question is open
    document.querySelector("#restoreImport").click();
  }));
  assert.match(said, /Undo the previous restore/);
  await page.evaluate(() => LifeLedgerStateStore.flush());
  await reload(page);
  assert.deepEqual([(await read(page)).mine, await noteOn(page, "2020-02-02")], ["My own example", undefined]);
  assert.equal(await page.evaluate(() => LifeLedgerStateStore.getItem("life-ledger-restore-safety-v1")), '{"example":1}');
});
