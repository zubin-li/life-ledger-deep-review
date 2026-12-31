// Journal, calendar layout: the note field of a day stays the same field while the page is drawn again around it.
import assert from "node:assert/strict";
import { both, comeBack, compose, leaveWindow, openView } from "./helpers/midnight-page.mjs";
import { NOTE, DAY, NOON, saved, shown, arrives, open, redraw, writeAtEnd } from "./helpers/timeline-page.mjs";

both("typing goes on over a redraw", NOON, async page => {
  await open(page);
  await writeAtEnd(page, " one");
  await page.evaluate(field => document.querySelector(field).setSelectionRange(2, 4), NOTE);
  await redraw(page);
  assert.deepEqual(await page.evaluate(field => { const el = document.querySelector(field); return [el === window.sameField, document.activeElement === el, el.selectionStart, el.selectionEnd]; }, NOTE), [true, true, 2, 4]);
  await writeAtEnd(page, " two");
  assert.equal((await saved(page))[DAY], "Before one two");
});

both("a word being composed is still there after a redraw", NOON, async page => {
  await open(page, "");
  await page.locator(NOTE).click();
  await compose(page, NOTE, [["start"], ["insert", "ni"]]);
  await redraw(page);
  assert.equal(await shown(page), "ni");
  await compose(page, NOTE, [["delete"], ["insert", "你"], ["end", "你"]]);
  assert.equal((await saved(page))[DAY], "你");
});

both("a word left unfinished in another window is not overwritten by what arrives", NOON, async page => {
  await open(page);
  await writeAtEnd(page, " ");
  await compose(page, NOTE, [["start"], ["insert", "ni"]]);
  await leaveWindow(page);
  assert.equal(await shown(page), "Before ni");
  await arrives(page, "Before from the phone");
  assert.equal(await shown(page), "Before ni");
  await comeBack(page);
  await compose(page, NOTE, [["end", "ni"]]);
  const note = (await saved(page))[DAY];
  assert.ok(note.includes("from the phone") && note.includes("ni"), note);
});

both("what arrives is shown as soon as the cursor leaves, and merged when the user writes on", NOON, async page => {
  await open(page);
  await page.locator(NOTE).click();
  await arrives(page, "Before and after");
  assert.equal(await shown(page), "Before", "not under the cursor");
  await page.locator(NOTE).evaluate(field => field.blur());
  assert.equal(await shown(page), "Before and after");
  await writeAtEnd(page, " mine");
  assert.equal(await page.locator("#timelineDetail .tl-note-status").textContent(), "Saved");
  await arrives(page, "Before and after mine, theirs");
  await writeAtEnd(page, "!");
  const note = (await saved(page))[DAY];
  assert.ok(note.includes("theirs") && note.includes("mine") && note.includes("!"), note);
  await page.locator(NOTE).evaluate(field => field.blur());
  await arrives(page, "All new");
  assert.equal(await shown(page), "All new");
  assert.equal(await page.locator("#timelineDetail .tl-note-status").textContent(), "", "that text was not saved here");
});

both("another day has a field of its own; mood and habits leave the note alone", NOON, async page => {
  await open(page);
  await writeAtEnd(page, " one");
  await page.locator('#timelineDetail [data-tl-mood]').first().click();
  await page.locator('#timelineDetail [data-tl-habit]').first().click();
  assert.equal(await page.evaluate(day => { const log = LifeLedgerData.read().logs[day]; return Boolean(log.mood) && log.completed.length === 1; }, DAY), true);
  assert.equal(await shown(page), "Before one");
  for (const [day, text] of [["2026-12-15", "The day before"], [DAY, "Before one"]]) {
    await page.evaluate(day => { LifeLedgerPage.page.selectedTimelineDate = day; LifeLedgerViews.render("timelineDetail"); }, day);
    assert.equal(await shown(page), text);
    assert.equal(await page.evaluate(field => document.querySelector(field) === window.sameField, NOTE), false, "not the field of the day before it");
    await page.locator(NOTE).evaluate(field => { window.sameField = field; });
  }
  assert.deepEqual(await saved(page), { "2026-12-15": "The day before", [DAY]: "Before one" });
});

both("a photo that has loaded appears beside the note being written", NOON, async page => {
  await open(page);
  await writeAtEnd(page, " one");
  await page.evaluate(day => {
    LifeLedgerPage.page.photoMemories.listRange = async () => [{ date: day, url: "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=" }];
    LifeLedgerPage.renderAll();
  }, DAY);
  await page.locator("#timelineDetailPhotos img").waitFor({ state: "attached" });
  await page.keyboard.type(" two");
  assert.equal((await saved(page))[DAY], "Before one two");
});

both("typing goes on over midnight, also into another month", "2026-12-31T23:58:30", async page => {
  await openView(page, "timeline");
  await page.locator("#journalModeCalendar").click();
  await page.evaluate(() => { LifeLedgerPage.page.selectedTimelineDate = "2026-12-31"; LifeLedgerViews.render("timelineDetail"); });
  await page.locator(NOTE).click();
  await page.keyboard.type("Old year");
  await page.clock.fastForward("03:00");
  await page.keyboard.type(", still");
  assert.deepEqual(await saved(page), { "2026-12-31": "Old year, still" });
});

both("a note that arrives while the cursor is in the empty field is neither shown there nor doubled", NOON, async page => {
  await open(page, "");
  await page.locator(NOTE).click();
  await arrives(page, "From the phone");
  assert.equal(await shown(page), "", "not under the cursor");
  await page.keyboard.type("x");
  const note = (await saved(page))[DAY];
  assert.equal(note.split("From the phone").length, 2, note);
  assert.ok(note.includes("x"), note);
});
