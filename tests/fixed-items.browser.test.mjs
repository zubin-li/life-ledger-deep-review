// #114: an old import that pays a fixed item is not posted again.
import assert from "node:assert/strict";
import { FIRST_WEDNESDAY, both, openMoney, openView, seedOldImport } from "./helpers/midnight-page.mjs";

for (const cadence of ["monthly", "weekly"]) both(`an old import that pays a ${cadence} fixed item is not posted again`, FIRST_WEDNESDAY, async page => {
  await seedOldImport(page, { cadence });
  await page.reload();
  assert.deepEqual(await openMoney(page), [["imported", "education"]]);
});

both("a fixed item that nothing has paid is still posted when Money opens", FIRST_WEDNESDAY, async page => {
  await seedOldImport(page, { paid: false });
  await page.reload();
  assert.deepEqual(await openMoney(page), [["auto-rec-lessons-2026-12", "education"]]);
});

both("records replaced after Money was already open get today's categories, also when nothing is due", FIRST_WEDNESDAY, async page => {
  await openMoney(page);
  await openView(page, "today");
  await seedOldImport(page, { replace: true });
  await page.evaluate(() => { LifeLedgerData.read().ledger.recurring = []; });
  assert.deepEqual(await openMoney(page), [["imported", "education"]]);
});

// The payee is enough to see that it was paid. Without that, the categories are looked at again before posting.
for (const [name, payee] of Object.entries({ "": undefined, ", under another name in the bank": "Example GmbH Fahrschule" })) both(`nor is one that comes into the same records after Money was already open${name}`, FIRST_WEDNESDAY, async page => {
  await openMoney(page);
  await openView(page, "today");
  await seedOldImport(page, { payee });
  assert.deepEqual((await openMoney(page)).map(([id]) => id), ["imported"]);
});

both("the same holds for records replaced after Money was already open", null, async page => {
  await openMoney(page);
  await openView(page, "today");
  await seedOldImport(page, { replace: true });
  assert.deepEqual(await openMoney(page), [["imported", "education"]]);
});
