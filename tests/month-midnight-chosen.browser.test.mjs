// A month chosen by hand against the change of month at midnight.
import assert from "node:assert/strict";
import { both, openView } from "./helpers/midnight-page.mjs";
import { FIELD, LAST_NIGHT, state, midnight, nextCheck, leaveField, begin } from "./helpers/month-page.mjs";

both("a month chosen by hand stays, with what is written there", LAST_NIGHT, async page => {
  await openView(page, "review");
  await page.locator('[data-rv-month="-1"]').click();
  await page.locator('[data-rv-month="-1"]').click();
  await midnight(page);
  await page.locator(FIELD).click();
  await page.keyboard.type("October");
  await leaveField(page);
  await nextCheck(page);
  assert.deepEqual(await state(page), { month: "2026-10", day: "2027-01-01", text: { "2026-10": "October" } });
});

both("arrows pressed while the page waits are the user's last word", LAST_NIGHT, async page => {
  await begin(page, "December");
  await midnight(page);
  for (const by of [-1, 1]) await page.evaluate(by => document.querySelector(`[data-rv-month="${by}"]`).click(), by); // the cursor stays in the field
  assert.equal((await state(page)).month, "2026-12");
  await leaveField(page);
  await nextCheck(page);
  assert.equal((await state(page)).month, "2026-12", "there and back is a choice, too");
});

both("Today pressed while the page waits goes to the new month and stays", LAST_NIGHT, async page => {
  await begin(page, "December");
  await midnight(page);
  assert.equal((await state(page)).month, "2026-12", "still waiting");
  await page.evaluate(() => LifeLedgerPage.goToTodayIn("review"));
  assert.equal((await state(page)).month, "2027-01");
  await leaveField(page);
  await nextCheck(page);
  assert.equal((await state(page)).month, "2027-01");
});

both("asleep from the 15th into the next month: there and back is a choice there, too", "2026-11-15T12:00:00", async page => {
  await begin(page, "November");
  await page.clock.setFixedTime(new Date("2026-12-01T08:00:00"));
  await page.evaluate(() => window.dispatchEvent(new FocusEvent("focus")));
  assert.deepEqual(await state(page), { month: "2026-11", day: "2026-12-01", text: { "2026-11": "November" } });
  for (const by of [-1, 1]) await page.evaluate(by => document.querySelector(`[data-rv-month="${by}"]`).click(), by);
  await leaveField(page);
  await page.evaluate(() => window.dispatchEvent(new FocusEvent("focus")));
  assert.equal((await state(page)).month, "2026-11");
});
