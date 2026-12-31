// The monthly reflection keeps its month while someone is writing it, and a month chosen by hand stays.
import assert from "node:assert/strict";
import { both, comeBack, compose, leaveWindow, openView } from "./helpers/midnight-page.mjs";

const FIELD = "#reviewText", LAST_NIGHT = "2026-12-31T23:58:30";
const state = page => page.evaluate(() => ({ month: LifeLedgerPage.monthKey(LifeLedgerPage.page.cursor), day: LifeLedgerPage.page.selectedPlanningDate, text: Object.fromEntries(Object.entries(LifeLedgerData.read().reviews).filter(([, value]) => typeof value === "string" && value.trim())) }));
const midnight = page => page.clock.fastForward("02:00");
const nextCheck = page => page.clock.fastForward("01:01");
const leaveField = page => page.locator(FIELD).evaluate(field => field.blur());
async function begin(page, text) {
  await openView(page, "review");
  await page.locator(FIELD).click();
  if (text) await page.keyboard.type(text);
}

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

both("choosing a month while the page waits is the user's last word", LAST_NIGHT, async page => {
  await begin(page, "December");
  await midnight(page);
  const step = by => page.evaluate(by => document.querySelector(`[data-rv-month="${by}"]`).click(), by); // the cursor stays in the field
  await step(-1); await step(1);
  await leaveField(page);
  await nextCheck(page);
  assert.equal((await state(page)).month, "2026-12", "there and back is a choice, too");
  await page.evaluate(() => LifeLedgerPage.goToTodayIn("review"));
  assert.equal((await state(page)).month, "2027-01");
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
