// Journal, calendar layout: a text the note field saved earlier, arriving from elsewhere, against its own echo.
import assert from "node:assert/strict";
import { both } from "./helpers/midnight-page.mjs";
import { NOTE, DAY, NOON, saved, shown, arrives, open, writeAtEnd } from "./helpers/timeline-page.mjs";

const bothKept = async (page, mine, theirs) => {
  const note = (await saved(page))[DAY];
  assert.ok(note.includes(mine) && note.includes(theirs), note);
};
const blur = page => page.locator(NOTE).evaluate(field => field.blur());
const selectAll = page => page.locator(NOTE).evaluate(field => { field.focus(); field.select(); });

both("another device's return to a text once saved here is kept, after the cursor had left", NOON, async page => {
  await open(page, "");
  await writeAtEnd(page, "Run");
  await selectAll(page);
  await page.keyboard.press("Backspace");
  await blur(page);
  await arrives(page, "Walk");
  await page.locator(NOTE).focus();
  await arrives(page, "Run");
  await writeAtEnd(page, "!");
  await bothKept(page, "Walk!", "Run");
});

both("another device's return to a text once saved here is kept, with the cursor still there", NOON, async page => {
  await open(page, "");
  await writeAtEnd(page, "Paris");
  await selectAll(page);
  await page.keyboard.type("Berlin");
  await arrives(page, "Paris");
  await page.keyboard.type("!");
  await bothKept(page, "Berlin!", "Paris");
});

both("what was just saved here and comes back is not doubled", NOON, async page => {
  await open(page, "");
  await page.locator(NOTE).click();
  for (const text of ["Run ", "and ", "walk"]) {
    await page.keyboard.type(text);
    await arrives(page, (await saved(page))[DAY]);
  }
  await page.keyboard.type("!");
  assert.equal((await saved(page))[DAY], "Run and walk!");
});

both("\"Saved\" is gone once another device's text has arrived under the cursor", NOON, async page => {
  const status = () => page.locator("#timelineDetail .tl-note-status").textContent();
  await open(page, "");
  await writeAtEnd(page, "Run");
  assert.equal(await status(), "Saved");
  await arrives(page, "Walk");
  assert.deepEqual([await shown(page), await status()], ["Run", ""]);
  await page.keyboard.type("!");
  await bothKept(page, "Run!", "Walk");
  assert.equal(await status(), "Saved");
});
