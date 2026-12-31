// Timeline, Yearly: the box of a year stays the same box while the page is drawn again around it.
import assert from "node:assert/strict";
import { both, compose } from "./helpers/midnight-page.mjs";
import { FIELD, reviews, shown, redraw, kept, open, entryOf, OTHER, NOON } from "./helpers/year-page.mjs";

both("typing goes on over a redraw", NOON, async page => {
  await open(page);
  await page.keyboard.type("one");
  await page.locator(FIELD).evaluate(field => field.setSelectionRange(1, 3));
  await redraw(page);
  assert.deepEqual(await kept(page), [true, true, 1, 3]);
  await page.keyboard.type("ld");
  assert.equal((await reviews(page))["2026"], "old");
});

both("a word being composed is still there after a redraw and is stored once", NOON, async page => {
  await open(page);
  await compose(page, FIELD, [["start"], ["insert", "ni"]]);
  const [, , from, to] = await kept(page);
  await redraw(page);
  assert.deepEqual(await kept(page), [true, true, from, to]);
  assert.equal(await shown(page), "ni");
  assert.equal((await reviews(page))["2026"], undefined);
  await compose(page, FIELD, [["delete"], ["insert", "你"], ["end", "你"]]);
  assert.equal((await reviews(page))["2026"], "你");
});

both("the box of another year is not touched", NOON, async page => {
  await open(page, { 2025: "Sentinel of another year" });
  await page.keyboard.type("This");
  await redraw(page);
  await page.keyboard.type(" year");
  const saved = await reviews(page);
  assert.deepEqual([saved["2025"], saved["2026"]], ["Sentinel of another year", "This year"]);
  assert.equal(await shown(page, OTHER), "Sentinel of another year");
});

both("entries read further back stay visible over a redraw", NOON, async page => {
  await open(page, { 1995: "A year long ago" });
  // Yearly hides this button today (public/pages-858.css); the class of an entry must stay fixed all the same.
  await page.evaluate(() => document.querySelector("#journalLoadMore").click());
  const years = await page.locator("#journalFeed article").evaluateAll(entries => entries.map(entry => entry.dataset.key));
  assert.equal(years.length, 32);
  for (const year of years) { // the class is what counts here, not the end of its transition
    await page.locator(entryOf(year)).evaluate(entry => entry.scrollIntoView({ block: "center" }));
    await page.locator(`${entryOf(year)}.is-visible`).waitFor({ state: "attached" });
  }
  const field = '[data-year-text="1996"]';
  await page.locator(field).click();
  await page.keyboard.type("Then");
  await page.locator(field).evaluate(el => { window.sameField = el; });
  // Read in the same task as the redraw, before the observer could reveal an entry again.
  const after = await page.evaluate(field => {
    LifeLedgerPage.renderAll();
    const entries = [...document.querySelectorAll("#journalFeed article")], el = document.querySelector(field);
    return { entries: entries.length, hidden: entries.filter(entry => !entry.classList.contains("is-visible")).map(entry => entry.dataset.key), same: el === window.sameField, focused: document.activeElement === el };
  }, field);
  assert.deepEqual(after, { entries: 32, hidden: [], same: true, focused: true });
});
