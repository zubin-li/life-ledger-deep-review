// A complete restore while the sample is active, and undoing it. Everything here is fictional.
import assert from "node:assert/strict";
import { ADD_ENTRY, DAY_FILE, WRITE, assertKept, both, clear, ledgerNotes, read, reload, restoreFile, undoRestore, update } from "./helpers/sample-page.mjs";

both("a complete restore replaces a changed sample entirely, and undoing it brings back the entry and the notice", async page => {
  await update(page, ADD_ENTRY("mine-1", "My own entry", 0));
  // Neither plans nor a ledger in the file: nothing of the sample may slip into the restored records.
  await restoreFile(page, { ...DAY_FILE, scope: "all" });
  assert.deepEqual(await page.evaluate(() => { const data = LifeLedgerData.read(); return [Object.keys(data.logs), data.ledger?.transactions?.length || 0, data.planning?.phases?.length || 0]; }), [["2020-02-02"], 0, 0]);
  assert.equal((await read(page)).active, false);
  assert.equal(await page.locator("#demoWorkspaceNotice").isHidden(), true);
  await undoRestore(page);
  await page.waitForFunction(() => LifeLedgerData.read().meta?.demo?.active);
  assert.deepEqual(await ledgerNotes(page), ["My own entry"]);
  await assertKept(page);
  await page.reload();
  await assertKept(page);
});

both("undoing a restore over an unchanged sample offers to clear it again, until something is changed", async page => {
  await clear(page).waitFor({ state: "visible" });
  await restoreFile(page, { ...DAY_FILE, scope: "all" });
  await reload(page);
  await undoRestore(page);
  await page.waitForFunction(() => LifeLedgerData.read().meta?.demo?.active);
  await clear(page).waitFor({ state: "visible", timeout: 5000 });
  await update(page, WRITE);
  await assertKept(page);
});
