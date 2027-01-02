// Restoring an old day through the dialog leaves the ledger as it was and adds the entries of that day; Money posts
// nothing a second time, and Undo brings back the start. Everything is made up.
import assert from "node:assert/strict";
import { base, both, open, openView, restoreFile, undoRestore, update } from "./helpers/sample-page.mjs";
import { devices } from "./helpers/partial-ledger.mjs";

// What Money shows: opened first, so that it has posted what it considers due.
async function money(page) {
  await openView(page, "ledger");
  await page.locator("#ledgerView .money-card").first().waitFor({ state: "attached" });
  return page.evaluate(() => {
    const ledger = LifeLedgerLedger.normalize(LifeLedgerData.read().ledger, { lang: "en" });
    const { accounts, categories, budgets, recurring, settings } = ledger;
    return { kept: { accounts, categories, budgets, recurring, settings }, entries: Object.fromEntries(ledger.transactions.map(t => [t.id, t])) };
  });
}

both("an old day file only adds its entries to the ledger, and Undo takes them back", async page => {
  const { before, mine, file } = devices();
  await open(page, `${base}?mode=local`);
  await update(page, `data.ledger = ${JSON.stringify(mine)}`);
  const start = await money(page);
  assert.deepEqual(Object.keys(start.entries).sort(), ["auto-rent-2026-10", "coffee"]);
  await restoreFile(page, file);
  const lunch = before.transactions.find(t => t.id === "lunch");
  assert.deepEqual(await money(page), { kept: start.kept, entries: { ...start.entries, lunch } });
  await undoRestore(page);
  assert.deepEqual(await money(page), start);
}, async page => {
  await page.clock.setFixedTime(new Date("2026-10-15T12:00:00"));
  await page.addInitScript(() => localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1"));
});
