// Shared by the browser cases of timeline-writing.
import { openView } from "./midnight-page.mjs";

export const NOTE = "#timelineDetail .tl-note", DAY = "2026-12-16", NOON = "2026-12-16T12:00:00";
export const saved = page => page.evaluate(() => Object.fromEntries(Object.entries(LifeLedgerData.read().logs).filter(([, log]) => log.note).map(([day, log]) => [day, log.note])));
export const shown = page => page.locator(NOTE).inputValue();
// Another device's note arrives: another state object, and the page is drawn again.
export const arrives = (page, note) => page.evaluate(([day, note]) => {
  const next = structuredClone(LifeLedgerData.read());
  next.logs[day] = { completed: [], ...next.logs[day], note };
  LifeLedgerCore.store.replaceState(next);
  LifeLedgerPage.renderAll();
  LifeLedgerViews.render("timelineDetail"); // renderAll gets there only once the photos are read
}, [DAY, note]);
export async function open(page, note = "Before") {
  await page.evaluate(([day, note]) => LifeLedgerData.update(data => { data.logs = { [day]: { completed: [], note }, "2026-12-15": { completed: [], note: "The day before" } }; }), [DAY, note]);
  await openView(page, "timeline");
  await page.locator("#journalModeCalendar").click();
  await page.locator(`${NOTE}[data-tl-note="${DAY}"]`).waitFor();
  await page.locator(NOTE).evaluate(field => { window.sameField = field; });
}
export const redraw = page => page.evaluate(() => { LifeLedgerPage.renderAll(); LifeLedgerViews.render("timelineDetail"); });
export const writeAtEnd = async (page, text) => { await page.locator(NOTE).evaluate(field => { field.focus(); field.setSelectionRange(field.value.length, field.value.length); }); await page.keyboard.type(text); };
