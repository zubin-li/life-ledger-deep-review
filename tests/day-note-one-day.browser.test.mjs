// A text belongs to the day its field shows: typed, dictated or in the larger window, and also when a sync brings the
// same words for another day. Web and Mac shell as in day-note-input-method. All text is fictional.
import assert from "node:assert/strict";
import { TODAY, YESTERDAY, both, note, write } from "./helpers/day-note-page.mjs";

const put = (page, day, text) => page.evaluate(([day, text]) => { LifeLedgerData.update(data => { data.logs[day] = { completed: [], note: text }; }); LifeLedgerPage.renderAll(); }, [day, text]);
const show = (page, day) => page.evaluate(day => LifeLedgerPage.selectPlanningDate(day), day);
// Another day is selected, and the card is not drawn again yet.
const selectOnly = (page, day) => page.evaluate(day => { LifeLedgerPage.page.selectedPlanningDate = day; }, day);

both("words saved for one day do not hide the same words that a sync brings for another", async (page, ime) => {
  await show(page, YESTERDAY);
  await page.locator("#homeDayNote").click();
  await page.keyboard.type("Good");
  await show(page, TODAY);
  await page.locator("#homeDayNote").click();
  await ime.begin("hen hao");
  await put(page, TODAY, "Good");
  await ime.finish("很好");
  assert.deepEqual([await note(page), await note(page, YESTERDAY)], ["Good\n\n很好", "Good"]);
});

both("nor when the day changes in the middle of a word", async (page, ime) => {
  await put(page, YESTERDAY, "");
  await page.keyboard.type("Good");
  await ime.begin("jin tian");
  await show(page, YESTERDAY); // today's text is saved here, as today's
  await page.waitForTimeout(100);
  assert.equal(await note(page), "Goodjin tian");
  await page.locator("#homeDayNote").click();
  await ime.finish("今天"); // whatever the browser still makes of the old word
  await put(page, YESTERDAY, "");
  await ime.begin("zuo tian");
  await put(page, YESTERDAY, "Good");
  await ime.finish("昨天");
  assert.equal(await note(page, YESTERDAY), "Good\n\n昨天");
});

both("an own save that comes back late is still recognised, also after another day in between", async page => {
  await page.keyboard.type("Plan");
  await show(page, YESTERDAY);
  await show(page, TODAY);
  await page.locator("#homeDayNote").click();
  await page.keyboard.press("End");
  await page.keyboard.type(" B");
  await page.evaluate(day => LifeLedgerData.update(data => { data.logs[day].note = "Plan"; }), TODAY); // no redraw
  await page.keyboard.type("!");
  assert.equal(await note(page), "Plan B!");
});

both("the day drawer: the same words for another day are not lost either", async page => {
  const write = async (day, text) => {
    await page.evaluate(day => LifeLedgerPage.openDrawer(day), day);
    await page.waitForTimeout(400);
    await page.locator("#dayNote").click();
    await text();
  };
  await write(YESTERDAY, () => page.keyboard.type("Good"));
  await write(TODAY, async () => { await put(page, TODAY, "Good"); await page.keyboard.type("X"); });
  assert.deepEqual([await note(page), await note(page, YESTERDAY)], ["Good\n\nX", "Good"]);
});

both("dictation stays with the day it began on, before and after the card is drawn again", async page => {
  await put(page, YESTERDAY, "Before");
  await page.locator("#journalDictate").click();
  await selectOnly(page, YESTERDAY);
  await page.evaluate(() => window.speech.say("one"));
  await page.evaluate(() => LifeLedgerPage.renderAll());
  await page.evaluate(() => window.speech.say("two"));
  assert.deepEqual([await note(page), await note(page, YESTERDAY)], ["one\ntwo", "Before"]);
});

both("dictation begun before the card is drawn again belongs to the day on screen", async page => {
  await put(page, YESTERDAY, "Before");
  await selectOnly(page, YESTERDAY);
  await page.locator("#journalDictate").evaluate(button => button.click());
  await page.evaluate(() => window.speech.say("one"));
  await page.evaluate(() => LifeLedgerPage.renderAll());
  await page.evaluate(() => window.speech.say("two"));
  assert.deepEqual([await note(page), await note(page, YESTERDAY)], ["one\ntwo", "Before"]);
});

both("the larger window shows, names and saves the day of the card, with its newest note", async (page, ime) => {
  await put(page, YESTERDAY, "昨天");
  await write(ime, ["jin tian", "今天"]);
  const day = await page.locator("#journalPlanDate").textContent();
  await page.evaluate(day => LifeLedgerData.update(data => { data.logs[day].note = "手机上写的"; }), TODAY); // the card still shows the old one
  await selectOnly(page, YESTERDAY);
  await page.locator("#journalPopoutButton").evaluate(button => button.click());
  assert.deepEqual([await page.locator("#journalPopoutText").inputValue(), await page.locator("#journalPopoutDate").textContent()], ["手机上写的", day]);
  await write(ime, ["xie xie", "谢谢"]);
  assert.deepEqual([await note(page), await note(page, YESTERDAY)], ["手机上写的谢谢", "昨天"]);
});
