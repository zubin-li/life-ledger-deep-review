// The monthly reflection keeps its month while someone is writing it, and a month chosen by hand stays.
import assert from "node:assert/strict";
import { both, comeBack, compose, leaveWindow, openView } from "./helpers/midnight-page.mjs";
import { FIELD, LAST_NIGHT, state, midnight, nextCheck, leaveField, begin } from "./helpers/month-page.mjs";

both("a text written over the end of the month stays in its month, then the page moves on", LAST_NIGHT, async page => {
  await begin(page, "December");
  await midnight(page);
  await page.keyboard.type(" goes on");
  assert.deepEqual(await state(page), { month: "2026-12", day: "2027-01-01", text: { "2026-12": "December goes on" } });
  await page.clock.fastForward("24:00:00"); // a second midnight does not end the wait
  await page.keyboard.type("!");
  await leaveField(page);
  await nextCheck(page);
  assert.deepEqual(await state(page), { month: "2027-01", day: "2027-01-02", text: { "2026-12": "December goes on!" } });
  assert.equal(await page.locator(FIELD).inputValue(), "");
});

both("the cursor in the empty field is enough, also from another window", LAST_NIGHT, async page => {
  await begin(page);
  await leaveWindow(page);
  await midnight(page);
  await comeBack(page);
  await page.keyboard.type("December");
  assert.deepEqual((await state(page)).text, { "2026-12": "December" });
});

for (const [order, steps] of Object.entries({ "at once": [["end", "ni"]], "with the chosen characters": [["delete"], ["insert", "你"], ["end", "你"]] }))
both(`a word left unfinished in another window belongs to its month, finished ${order}`, LAST_NIGHT, async page => {
  await begin(page, "Text ");
  await page.locator(FIELD).evaluate(field => field.setSelectionRange(0, 5));
  await compose(page, FIELD, [["start"], ["insert", "ni"]]);
  await leaveWindow(page);
  await midnight(page);
  await compose(page, FIELD, steps);
  await comeBack(page);
  await page.keyboard.type("!");
  const { month, text } = await state(page);
  assert.equal(month, "2026-12");
  assert.deepEqual(text, { "2026-12": order === "at once" ? "ni!" : "你!" });
});

both("a word whose end comes after the cursor has left belongs to its month", LAST_NIGHT, async page => {
  await begin(page);
  await compose(page, FIELD, [["start"], ["insert", "ni"]]);
  await leaveField(page);
  await midnight(page);
  await compose(page, FIELD, [["end", "ni"]]);
  assert.deepEqual((await state(page)).text, { "2026-12": "ni" });
  await nextCheck(page);
  assert.equal((await state(page)).month, "2027-01");
});

both("nobody is writing: the month moves on at midnight", LAST_NIGHT, async page => {
  await openView(page, "review");
  await midnight(page);
  assert.equal((await state(page)).month, "2027-01");
});

both("leaving the page by the menu is the end of writing", LAST_NIGHT, async page => {
  await begin(page, "December");
  await page.evaluate(() => LifeLedgerPage.switchToView("today"));
  await midnight(page);
  assert.equal((await state(page)).month, "2027-01");
});

both("within a month nothing waits: the calendar goes on to the new day", "2026-12-30T23:58:30", async page => {
  await begin(page, "December");
  await midnight(page);
  assert.equal(await page.evaluate(() => LifeLedgerPage.isoDate(LifeLedgerPage.page.cursor)), "2026-12-31");
  await page.keyboard.type("!");
  assert.deepEqual((await state(page)).text, { "2026-12": "December!" });
});

both("another day chosen on Today leaves the calendar where it is", LAST_NIGHT, async page => {
  await page.evaluate(() => LifeLedgerPage.selectPlanningDate("2026-12-10"));
  await midnight(page);
  const { month, day } = await state(page);
  assert.deepEqual([month, day], ["2026-12", "2026-12-10"]);
});
