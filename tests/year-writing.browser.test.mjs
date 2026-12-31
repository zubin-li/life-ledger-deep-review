// Timeline, Yearly: the box of a year stays the same box while the page is drawn again around it.
import assert from "node:assert/strict";
import { both, compose, openView } from "./helpers/midnight-page.mjs";

const FIELD = '[data-year-text="2026"]', OTHER = '[data-year-text="2025"]', NOON = "2026-12-16T12:00:00";
const reviews = page => page.evaluate(() => ({ ...LifeLedgerData.read().reviews }));
const shown = (page, field = FIELD) => page.locator(field).inputValue();
const redraw = page => page.evaluate(() => LifeLedgerPage.renderAll());
const kept = page => page.evaluate(field => { const el = document.querySelector(field); return [el === window.sameField, document.activeElement === el, el.selectionStart, el.selectionEnd]; }, FIELD);
// Another device's text arrives: another state object, and the page is drawn again.
const arrives = (page, text) => page.evaluate(text => {
  const next = structuredClone(LifeLedgerData.read());
  next.reviews = { ...next.reviews, 2026: text };
  LifeLedgerCore.store.replaceState(next);
  LifeLedgerPage.renderAll();
}, text);
async function open(page, seed = {}) {
  await page.evaluate(seed => LifeLedgerData.update(data => { data.reviews = { ...data.reviews, ...seed }; }), seed);
  await openView(page, "timeline");
  await page.locator("#journalModeYears").click();
  await page.locator(FIELD).click();
  await page.locator(FIELD).evaluate(field => { window.sameField = field; field.setSelectionRange(field.value.length, field.value.length); });
}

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
  await redraw(page);
  assert.equal(await shown(page), "ni");
  assert.equal((await reviews(page))["2026"], undefined);
  await compose(page, FIELD, [["delete"], ["insert", "你"], ["end", "你"]]);
  assert.equal((await reviews(page))["2026"], "你");
});

both("what arrives while writing is merged with the next character", NOON, async page => {
  await open(page, { 2026: "Before" });
  await arrives(page, "Before and theirs");
  assert.equal(await shown(page), "Before", "not under the cursor");
  await page.keyboard.type("!");
  const text = (await reviews(page))["2026"];
  assert.ok(text.includes("theirs") && text.includes("!"), text);
});

both("what arrives while writing is shown after leaving the field", NOON, async page => {
  await open(page, { 2026: "Before" });
  await arrives(page, "All new");
  assert.deepEqual(await kept(page), [true, true, 6, 6]);
  await page.locator(FIELD).evaluate(field => field.blur());
  assert.equal(await shown(page), "All new");
});

both("over New Year the same box still writes to the old year", "2026-12-31T23:58:30", async page => {
  await open(page);
  await page.keyboard.type("Old year");
  await page.clock.fastForward("03:00");
  assert.equal(await page.locator("[data-year-text]").first().getAttribute("data-year-text"), "2027");
  assert.deepEqual(await kept(page), [true, true, 8, 8]);
  await page.keyboard.type(", still");
  const saved = await reviews(page);
  assert.equal(saved["2026"], "Old year, still");
  assert.equal("2027" in saved, false);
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
