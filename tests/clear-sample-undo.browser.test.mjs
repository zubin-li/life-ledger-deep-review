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
  await page.evaluate(() => document.querySelector("#exportDialog").close());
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
  await page.evaluate(() => document.querySelector("#exportDialog").close());
  await clear(page).waitFor({ state: "visible", timeout: 5000 });
  await update(page, WRITE);
  await assertKept(page);
});

both("a name and photo that exist only in the synced records survive a complete restore and its undo", async page => {
  await page.evaluate(() => { LifeLedgerPage.page.cloudMode = true; LifeLedgerData.update(data => { data.profile = { name: "Example Name", avatar: "data:image/png;base64,iVBORw0KGgo=", updatedAt: 5 }; }); });
  assert.equal(await page.evaluate(() => localStorage.getItem("life-ledger-device-profile")), null);
  const profile = () => page.evaluate(() => { const { name, avatar } = LifeLedgerData.read().profile || {}; return [name, avatar]; });
  const before = await profile();
  assert.equal(before[0], "Example Name");
  await restoreFile(page, { ...DAY_FILE, scope: "all" });
  assert.deepEqual(await profile(), before, "restore");
  await undoRestore(page);
  await page.waitForFunction(() => Object.keys(LifeLedgerData.read().logs).length > 1);
  assert.deepEqual(await profile(), before, "undo");
});

// What undo leaves of a name, for every way it can have been there: in the synced records, on this device, in the file.
const NAMES = {
  "none before, one in the file": { file: "From the file", expected: undefined },
  "none before, one set elsewhere after the restore": { later: "Set later", expected: "Set later" },
  "an older one on this device than in the synced records": { local: "Old here", synced: "New synced", expected: "New synced" },
  "one before, another in the file": { local: "Mine", synced: "Mine", file: "From the file", expected: "Mine" },
};
for (const [label, { local, synced, file, later, expected }] of Object.entries(NAMES)) both(`undoing a complete restore gives back the name: ${label}`, async page => {
  const name = () => page.evaluate(() => LifeLedgerData.read().profile?.name);
  await page.evaluate(({ local, synced }) => {
    LifeLedgerPage.page.cloudMode = true;
    if (local) localStorage.setItem("life-ledger-device-profile", JSON.stringify({ name: local, avatar: "", updatedAt: 1 }));
    LifeLedgerPage.page.deviceProfileCache = null;
    if (synced) LifeLedgerData.update(data => { data.profile = { name: synced, avatar: "", updatedAt: 9 }; });
  }, { local, synced });
  await restoreFile(page, { ...DAY_FILE, scope: "all", ...(file ? { preferences: { version: 1, values: { deviceProfile: { name: file, avatar: "" } } } } : {}) });
  assert.equal(await name(), file ?? synced, "restored");
  if (later) await page.evaluate(later => LifeLedgerData.update(data => { data.profile = { name: later, avatar: "", updatedAt: Date.now() + 1 }; }), later);
  await undoRestore(page);
  await page.waitForFunction(() => Object.keys(LifeLedgerData.read().logs).length > 1);
  assert.equal(await name(), expected, "undone");
});
