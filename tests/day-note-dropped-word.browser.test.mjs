// A word an input method has not finished when the day changes and changes back: its late end saves nothing (#132).
// Web and Mac shell, see the helper. All text is fictional.
import assert from "node:assert/strict";
import { TODAY, YESTERDAY, both, note, open } from "./helpers/day-note-page.mjs";

const field = page => page.locator("#homeDayNote");
const seed = async (page, text, day = TODAY) => {
  await page.evaluate(([day, text]) => { LifeLedgerData.update(data => { data.logs[day] = { completed: [], note: text }; }); LifeLedgerPage.renderAll(); }, [day, text]);
  await page.waitForTimeout(100);
};
const shown = async (page, target) => [await note(page), await target.inputValue()];

both("a replacing word, another day and back, then WebKit's late end of the word", async (page, ime) => {
  await seed(page, "原来的内容");
  await seed(page, "昨天", YESTERDAY);
  await field(page).evaluate(el => el.setSelectionRange(0, 5));
  await ime.begin("xin");
  for (const amount of [-1, 1]) {
    await page.evaluate(amount => LifeLedgerPage.shiftPlanningDay(amount), amount);
    await page.waitForTimeout(100);
  }
  // Sent by hand in both engines: Chromium itself sends no end here.
  await field(page).evaluate(el => {
    for (const [inputType, data, end] of [["deleteCompositionText", "", 3], ["insertFromComposition", "新", 0]]) {
      el.setRangeText(data, 0, end, "end");
      const event = new InputEvent("input", { bubbles: true, data });
      Object.defineProperty(event, "inputType", { value: inputType }); // Chromium's constructor blanks WebKit's types
      el.dispatchEvent(event);
    }
    el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "新" }));
  });
  await page.waitForTimeout(100);
  assert.deepEqual(await shown(page, field(page)), ["原来的内容", "原来的内容"]);
  await field(page).press("End");
  await page.keyboard.type("!");
  assert.deepEqual(await shown(page, field(page)), ["原来的内容!", "原来的内容!"]);
  await open(page);
  assert.deepEqual(await shown(page, field(page)), ["原来的内容!", "原来的内容!"]);
  assert.equal(await note(page, YESTERDAY), "昨天");
});
