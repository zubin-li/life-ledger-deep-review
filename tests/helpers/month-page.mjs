// Shared by the browser cases of month-midnight.
import { openView } from "./midnight-page.mjs";

export const FIELD = "#reviewText", LAST_NIGHT = "2026-12-31T23:58:30";
export const state = page => page.evaluate(() => ({ month: LifeLedgerPage.monthKey(LifeLedgerPage.page.cursor), day: LifeLedgerPage.page.selectedPlanningDate, text: Object.fromEntries(Object.entries(LifeLedgerData.read().reviews).filter(([, value]) => typeof value === "string" && value.trim())) }));
export const midnight = page => page.clock.fastForward("02:00");
export const nextCheck = page => page.clock.fastForward("01:01");
export const leaveField = page => page.locator(FIELD).evaluate(field => field.blur());
export async function begin(page, text) {
  await openView(page, "review");
  await page.locator(FIELD).click();
  if (text) await page.keyboard.type(text);
}
