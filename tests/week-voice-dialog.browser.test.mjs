// #113: the voice dialog keeps its week or day, and sends only the context it was opened with.
import assert from "node:assert/strict";
import { both, dictate, fakeRecorder, finishDialog, goals, habit, openEditor, openView, outputs, part, seedPrivate, shownWeek, startDialog, write } from "./helpers/midnight-page.mjs";

for (const [label, start, late] of [["opened before midnight", "2026-12-27T23:58:30", true], ["opened after midnight", "2026-12-27T23:59:40", false]])
both(`the voice dialog ${label} writes to its week and sends nothing of the day's context`, start, async page => {
  const sent = await fakeRecorder(page);
  await seedPrivate(page);
  await openView(page, "week");
  await openEditor(page);
  if (!late) await page.clock.fastForward("00:30"); // Monday, before the next check
  await startDialog(page);
  if (late) await page.clock.fastForward("02:00");
  await finishDialog(page);
  assert.deepEqual(await outputs(page), { [late ? "2026-W52" : "2026-W53"]: "Spoken example" });
  assert.equal(sent.length, 1);
  assert.equal(part(sent[0], "contextTerms"), "[]");
  assert.equal(part(sent[0], "date"), late ? "2026-12-27" : "2026-12-28");
  assert.doesNotMatch(sent[0], /Private/);
}, "mode=cloudflare");

both("the day's own recording keeps its day and its context when midnight passes", "2026-12-27T23:58:30", async page => {
  const sent = await fakeRecorder(page);
  await page.route("**/api/state*", route => route.fulfill({ json: { ok: true, revision: 1 } }));
  await seedPrivate(page);
  await openView(page, "today");
  await page.locator("#voiceReflectionButton").click();
  await page.locator("#voicePrimary").click();
  await page.locator("#voicePause").waitFor({ state: "visible" });
  await page.clock.fastForward("02:00");
  assert.equal(await page.evaluate(() => LifeLedgerPage.page.selectedPlanningDate), "2026-12-28", "Today itself moves on");
  await page.locator("#voicePrimary").click();
  await page.locator("#voiceSave").click();
  await page.waitForFunction(() => Object.values(LifeLedgerData.read().logs).some(log => /Spoken example/.test(log.note || "")));
  assert.equal(part(sent[0], "date"), "2026-12-27");
  assert.match(part(sent[0], "contextTerms"), /Private habit/);
  assert.deepEqual(await page.evaluate(() => Object.entries(LifeLedgerData.read().logs).filter(([, log]) => /Spoken/.test(log.note || "")).map(([date]) => date)), ["2026-12-27"]);
}, "mode=cloudflare");

both("a voice dialog closed from outside stops recording and sends nothing", "2026-12-27T10:00:00", async page => {
  const sent = await fakeRecorder(page);
  await openView(page, "week");
  await openEditor(page);
  await startDialog(page);
  await page.evaluate(() => { window.recorderStops = 0; const { stop } = MediaRecorder.prototype; MediaRecorder.prototype.stop = function () { window.recorderStops++; stop.call(this); }; });
  await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close())); // as the Mac menu does
  await page.waitForFunction(() => window.recorderStops === 1, null, { timeout: 5000 });
  await openView(page, "today");
  await page.clock.fastForward("11:00"); // past the ten minutes after which a recording is sent by itself
  assert.equal(sent.length, 0);
}, "mode=cloudflare");

both("the voice dialog opens after midnight although Today shows a future day", "2026-12-27T23:59:40", async page => {
  await fakeRecorder(page);
  await page.evaluate(() => LifeLedgerPage.selectPlanningDate("2027-01-09"));
  await openView(page, "week");
  await openEditor(page);
  await page.clock.fastForward("00:30");
  await startDialog(page);
  await finishDialog(page);
  assert.deepEqual(await outputs(page), { "2026-W53": "Spoken example" });
}, "mode=cloudflare");

both("a goal, a text, browser dictation and the voice dialog, all open across midnight, each keep their own week", "2026-12-27T23:58:30", async page => {
  await fakeRecorder(page);
  await openView(page, "week");
  await page.locator("#weeklyGoalInput").fill("Sunday goal");
  await openEditor(page);
  // An edition offers one kind of dictation; here both run, to show that neither depends on the other.
  await page.evaluate(() => { window.dialogVoice = LifeLedgerPage.page.voiceReflection; LifeLedgerPage.page.voiceReflection = null; });
  await dictate(page).click();
  await page.evaluate(() => { LifeLedgerPage.page.voiceReflection = window.dialogVoice; });
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type("Sunday text");
  await startDialog(page);
  await page.clock.fastForward("02:00");
  assert.equal(await shownWeek(page), "2026-W53");
  await page.evaluate(() => speech.say("Sunday words"));
  await finishDialog(page);
  await write(page, "Monday text");
  await page.evaluate(() => { speech.say("More words"); speech.end(); });
  await page.locator("#weeklyGoalInput").fill("Monday goal");
  await page.locator("#weeklyGoalInput").press("Enter");
  await page.locator("#previousWorkspaceWeek").click();
  await page.locator("#weeklyGoalInput").press("Enter");
  assert.deepEqual(await goals(page), { "2026-W52": ["Sunday goal"], "2026-W53": ["Monday goal"] });
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday text\nSunday words\nSpoken example\nMore words", "2026-W53": "Monday text" });
}, "mode=cloudflare");
