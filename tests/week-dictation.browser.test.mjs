// #113: dictation keeps its week and day, and the microphone is on only while its stop button can be seen.
import assert from "node:assert/strict";
import { both, dictate, goals, openEditor, openView, outputs, shownWeek, write } from "./helpers/midnight-page.mjs";

both("dictation started before midnight is written to that week, also when its first words come later", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await openEditor(page);
  await page.locator(".week-review-content .field-voice-button").click();
  await page.clock.fastForward("02:00");
  await page.evaluate(() => speech.say("First words"));
  await page.locator("#nextWorkspaceWeek").click();
  await page.evaluate(() => { speech.say("Last words"); speech.end(); });
  assert.deepEqual(await outputs(page), { "2026-W52": "First words\nLast words" });
  await page.locator("#currentWorkspaceWeek").click();
  await write(page, "Monday");
  assert.deepEqual(await outputs(page), { "2026-W52": "First words\nLast words", "2026-W53": "Monday" });
});

both("dictation started after midnight goes to the new week, even right after typing", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await page.clock.fastForward("02:00");
  await page.locator(".week-review-content .field-voice-button").click();
  await page.evaluate(() => { speech.say("Monday"); speech.end(); });
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday", "2026-W53": "Monday" });
});

both("while the browser listens, the editor and its stop button stay in sight, also in a new empty week", "2026-12-27T23:58:30", async page => {
  const visible = async label => {
    assert.equal(await page.locator("#weeklyOutputText").isVisible(), true, `${label}: editor`);
    assert.match(await dictate(page).innerText(), /Listening/, label);
  };
  await openView(page, "week");
  await openEditor(page);
  await dictate(page).click();
  await page.clock.fastForward("02:00");
  assert.equal(await shownWeek(page), "2026-W53", "dictation does not hold the page back");
  await visible("across midnight");
  await dictate(page).click();
  assert.equal(await dictate(page).isVisible(), false, "nothing to stop: the new week is empty again");
  await page.clock.fastForward(((6 * 24 + 23) * 60 + 57) * 60000); // Sunday 3 January, 23:57:30
  await openEditor(page);
  await page.locator("#weeklyOutputText").click(); // the editor with the cursor in it moves along to the empty week
  await page.clock.fastForward("02:50");
  await dictate(page).click();
  await visible("started after midnight");
  await page.evaluate(() => { window.stopped = 0; const { stop } = SpeechRecognition.prototype; SpeechRecognition.prototype.stop = function () { stopped++; stop.call(this); }; });
  await openView(page, "today");
  await page.clock.fastForward(1000);
  assert.equal(await page.evaluate(() => stopped), 1, "the microphone goes off with the page");
  await openView(page, "week");
  await openEditor(page);
  await dictate(page).click();
  await page.locator('[data-module="review"] .module-collapse-toggle').click();
  await page.clock.fastForward(1000);
  assert.equal(await page.evaluate(() => stopped), 2, "and with the collapsed card");
});

both("dictation going on since Sunday does not hold back a goal or a text started on Monday", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await openEditor(page);
  await dictate(page).click();
  await page.clock.fastForward("02:00");
  await page.locator("#weeklyGoalInput").fill("Monday goal");
  await page.locator("#weeklyGoalInput").press("Enter");
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type("Monday text");
  await page.evaluate(() => { speech.say("Sunday words"); speech.end(); });
  await page.keyboard.type(" goes on");
  assert.deepEqual(await goals(page), { "2026-W53": ["Monday goal"] });
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday words", "2026-W53": "Monday text goes on" });
});

both("the dictation into the day note ends as soon as its stop button is out of sight, whatever hides it", "2026-12-27T10:00:00", async page => {
  const listening = page.locator("#journalDictate.is-listening");
  const ways = {
    "nothing": null,
    "the focus tab": () => page.evaluate(() => LifeLedgerPage.setDailyToolPage("focus")),
    "the larger window": () => page.locator("#journalPopoutButton").click(),
    "Settings": () => page.locator("#settingsButton").click(),
    "another page": () => openView(page, "week"),
    "the card taken off Today": async () => {
      await page.locator("#tcEditToggle").click();
      await page.locator('#todayView > [data-card="tools"] [data-tc="hide"]').click();
    },
  };
  for (const [way, hide] of Object.entries(ways)) {
    await page.locator("#journalDictate").click();
    await listening.waitFor();
    await hide?.();
    await page.clock.fastForward(1000);
    assert.equal(await listening.count(), hide ? 0 : 1, way);
    if (!hide) await page.locator("#journalDictate").click();
    await page.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close()); LifeLedgerPage.setDailyToolPage("journal", { smooth: false }); });
    await openView(page, "today");
  }
});
