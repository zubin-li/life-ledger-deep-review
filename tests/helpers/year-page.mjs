// Shared by the browser cases of year-writing*.
import { openView } from "./midnight-page.mjs";

export const FIELD = '[data-year-text="2026"]', OTHER = '[data-year-text="2025"]', NOON = "2026-12-16T12:00:00";
export const reviews = page => page.evaluate(() => ({ ...LifeLedgerData.read().reviews }));
export const shown = (page, field = FIELD) => page.locator(field).inputValue();
export const redraw = page => page.evaluate(() => LifeLedgerPage.renderAll());
export const kept = page => page.evaluate(field => { const el = document.querySelector(field); return [el === window.sameField, document.activeElement === el, el.selectionStart, el.selectionEnd]; }, FIELD);
// Another device's text arrives: another state object, and the page is drawn again.
export const arrives = (page, text) => page.evaluate(text => {
  const next = structuredClone(LifeLedgerData.read());
  next.reviews = { ...next.reviews, 2026: text };
  LifeLedgerCore.store.replaceState(next);
  LifeLedgerPage.renderAll();
}, text);
export async function open(page, seed = {}) {
  await page.evaluate(seed => LifeLedgerData.update(data => { data.reviews = { ...data.reviews, ...seed }; }), seed);
  await openView(page, "timeline");
  await page.locator("#journalModeYears").click();
  await page.locator(FIELD).click();
  await page.locator(FIELD).evaluate(field => { window.sameField = field; field.setSelectionRange(field.value.length, field.value.length); });
}

export const revealed = (page, selector) => page.waitForFunction(selector => {
  const entry = document.querySelector(selector);
  return entry?.classList.contains("is-visible") && getComputedStyle(entry).opacity === "1";
}, selector);
export const entryOf = year => `#journalFeed article[data-key="${year}"]`;
export async function reveal(page, year) {
  await page.locator(entryOf(year)).evaluate(entry => entry.scrollIntoView({ block: "center" }));
  await revealed(page, entryOf(year));
}
