// The month the calendar shows (Review, Today) over midnight: only the month of the old day moves on.
import assert from "node:assert/strict";
import { both, openView } from "./helpers/midnight-page.mjs";

const LAST_NIGHT = "2026-12-31T23:58:30";
const state = page => page.evaluate(() => ({ month: LifeLedgerPage.monthKey(LifeLedgerPage.page.cursor), day: LifeLedgerPage.page.selectedPlanningDate }));
const midnight = page => page.clock.fastForward("02:00");
const arrows = async (page, ...steps) => { for (const by of steps) await page.locator(`[data-rv-month="${by}"]`).click(); };

both("the month moves on by itself at the end of the month", LAST_NIGHT, async page => {
  await openView(page, "review");
  await midnight(page);
  assert.deepEqual(await state(page), { month: "2027-01", day: "2027-01-01" });
});

both("within a month the calendar goes on to the new day", "2026-12-30T23:58:30", async page => {
  await openView(page, "review");
  await midnight(page);
  assert.equal(await page.evaluate(() => LifeLedgerPage.isoDate(LifeLedgerPage.page.cursor)), "2026-12-31");
});

both("another month opened by hand stays", LAST_NIGHT, async page => {
  await openView(page, "review");
  await arrows(page, -1, -1);
  await midnight(page);
  assert.deepEqual(await state(page), { month: "2026-10", day: "2027-01-01" });
});

both("an earlier day chosen on Today leaves the day and the month alone", LAST_NIGHT, async page => {
  await page.evaluate(() => LifeLedgerPage.selectPlanningDate("2026-12-10"));
  await midnight(page);
  assert.deepEqual(await state(page), { month: "2026-12", day: "2026-12-10" });
});

both("the month just ended, chosen by hand before the first check, still moves on", LAST_NIGHT, async page => {
  await openView(page, "review");
  await page.clock.setSystemTime(new Date("2027-01-01T00:00:10"));
  await arrows(page, -1, 1);
  assert.deepEqual(await state(page), { month: "2026-12", day: "2026-12-31" }, "no check yet");
  await page.clock.fastForward("01:01");
  assert.deepEqual(await state(page), { month: "2027-01", day: "2027-01-01" });
});
