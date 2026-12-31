// Quick record (hosted edition) right after midnight, before the page has looked at the clock again.
import assert from "node:assert/strict";
import { both, fakeRecorder, openView } from "./helpers/midnight-page.mjs";

async function record(page) {
  await page.locator("#voiceReflectionButton").click();
  await page.locator("#voicePrimary").click();
  await page.locator("#voicePause").waitFor({ state: "visible" });
  await page.locator("#voicePrimary").click();
  await page.locator("#voiceSave").click();
  await page.waitForFunction(() => Object.values(LifeLedgerData.read().logs).some(log => /Spoken example/.test(log.note || "")));
  return page.evaluate(() => Object.entries(LifeLedgerData.read().logs).filter(([, log]) => /Spoken/.test(log.note || "")).map(([date]) => date));
}
async function begin(page) {
  await fakeRecorder(page);
  await page.route("**/api/state*", route => route.fulfill({ json: { ok: true, revision: 1 } }));
  await openView(page, "today");
}
const LATE = "2026-12-28T23:59:40", day = page => page.evaluate(() => LifeLedgerPage.page.selectedPlanningDate);

both("the recording belongs to the new day", LATE, async page => {
  await begin(page);
  await page.clock.fastForward("00:30");
  assert.equal(await day(page), "2026-12-28", "the page has not noticed yet");
  assert.deepEqual(await record(page), ["2026-12-29"]);
}, "mode=cloudflare");

both("with another day open on Today it belongs to that day", LATE, async page => {
  await begin(page);
  await page.evaluate(() => LifeLedgerPage.selectPlanningDate("2026-12-20"));
  await page.clock.fastForward("00:30");
  assert.deepEqual(await record(page), ["2026-12-20"]);
}, "mode=cloudflare");

both("yesterday, chosen right after midnight, stays chosen", LATE, async page => {
  await begin(page);
  await page.clock.fastForward("00:30");
  await page.evaluate(() => LifeLedgerPage.selectPlanningDate("2026-12-28"));
  assert.deepEqual(await record(page), ["2026-12-28"]);
  await page.clock.fastForward("02:00");
  assert.equal(await day(page), "2026-12-28");
}, "mode=cloudflare");
