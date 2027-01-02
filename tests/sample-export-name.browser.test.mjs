// The way a user does it: a name and photo of one's own, "All history" exported behind the sample link, and that file
// restored in the own workspace. Everything is made up.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PHOTO, base, both, open, replaces } from "./helpers/sample-page.mjs";

const OWN = `${base}?mode=local`, NAME = "Alex Example";
const profile = page => page.evaluate(() => JSON.parse(localStorage.getItem("life-ledger-device-profile") || "{}"));
const dialog = async page => { await page.locator("#settingsButton").click(); await page.locator("#settingsBackup").click(); };
async function exportAll(page) {
  await dialog(page);
  const download = page.waitForEvent("download");
  await page.locator("#exportConfirm").click();
  const text = await readFile(await (await download).path(), "utf8");
  return { text, file: JSON.parse(text) };
}
async function setNameAndPhoto(page) {
  await page.addInitScript(() => localStorage.setItem("life-ledger-demo-dismissed-v1", "1"));
  await open(page, OWN);
  await page.locator("#profileEditButton").click();
  await page.locator("#profileDisplayName").fill(NAME);
  await page.locator("#profilePhotoFile").setInputFiles(PHOTO);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("life-ledger-device-profile") || "{}").avatar);
}

both("a file exported from the sample has no name and photo of the user's own, and restoring it leaves them", async page => {
  const before = await profile(page);
  assert.equal(before.name, NAME);
  const sample = await exportAll(page);
  assert.ok(Object.keys(sample.file.data.logs).length > 30, "the fictional records are in it");
  assert.equal(sample.file.preferences.values.deviceProfile, undefined);
  assert.ok(!sample.text.includes(NAME) && !sample.text.includes(before.avatar));

  await open(page, OWN);
  const own = (await exportAll(page)).file.preferences.values.deviceProfile;
  assert.deepEqual([own.name, own.avatar], [NAME, before.avatar], "the own workspace keeps both in its file");

  await page.evaluate(() => { window.appConfirm = async () => true; });
  await page.locator("#backupImportTab").click();
  await page.locator("#importFile").setInputFiles({ name: "sample.json", mimeType: "application/json", buffer: Buffer.from(sample.text) });
  await replaces(page, () => page.locator("#restoreImport").click());
  const after = await profile(page);
  assert.deepEqual([after.name, after.avatar], [NAME, before.avatar]);
}, setNameAndPhoto);
