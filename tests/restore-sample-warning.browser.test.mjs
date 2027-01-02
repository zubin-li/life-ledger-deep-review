// #140: a complete backup without a ledger or plans, restored over the sample, would take the user's own entries in
// them too. The question says so first, and cancelling leaves everything as it was. Everything here is fictional.
import assert from "node:assert/strict";
import { ADD_ENTRY, base, both, ledgerNotes, open, update } from "./helpers/sample-page.mjs";

const OLD_FILE = { scope: "all", data: { habits: [], logs: { "2020-02-02": { completed: [], note: "From the backup" } } } };

// Picks the file and answers the question with no; returns the question.
async function askAndCancel(page, file) {
  await page.evaluate(() => { window.asked = []; window.appConfirm = async text => { window.asked.push(text); return false; }; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ format: "life-ledger-backup", schemaVersion: 4, exportedAt: "2026-12-30T12:00:00.000Z", ...file })) });
  await page.locator("#restoreImport").click();
  await page.waitForFunction(() => window.asked.length === 1);
  await page.waitForTimeout(200);
  return page.evaluate(() => window.asked[0]);
}
const undoCopies = page => page.evaluate(() => LifeLedgerStateStore.keys().filter(key => key.includes("restore-safety")));

both("restoring an old complete backup over the sample names the ledger and plans it removes; cancel keeps them", async page => {
  await update(page, ADD_ENTRY("mine-1", "My own coffee", 0));
  const before = await page.evaluate(() => JSON.stringify(LifeLedgerData.read()));
  const hasPlans = await page.evaluate(() => LifeLedgerData.read().planning !== undefined);
  const question = await askAndCancel(page, OLD_FILE);
  assert.match(question, /replace the records/);
  assert.match(question, hasPlans ? /no Money records and no Horizon plans/ : /no Money records\. /);
  assert.deepEqual(await undoCopies(page), [], "cancel writes no undo copy");
  assert.equal(await page.evaluate(() => JSON.stringify(LifeLedgerData.read())), before);
  assert.deepEqual(await ledgerNotes(page), ["My own coffee"]);

  // A file that brings both: nothing is lost beyond what the question already says.
  const full = await askAndCancel(page, { scope: "all", data: { ...OLD_FILE.data, ledger: await page.evaluate(() => LifeLedgerData.read().ledger), planning: { phases: [], currentPhaseId: "", note: "", updatedAt: 1 } } });
  assert.doesNotMatch(full, /Money records|Horizon plans/);
});

both("outside the sample the question stays as it was", async page => {
  await open(page, `${base}?mode=local`);
  const question = await askAndCancel(page, OLD_FILE);
  assert.doesNotMatch(question, /Money records|Horizon plans/);
  assert.deepEqual(await undoCopies(page), []);
});
