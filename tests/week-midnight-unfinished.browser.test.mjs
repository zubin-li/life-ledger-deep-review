// #113: a word from an input method that is still unfinished when the user leaves the window, midnight passes, or
// dictation writes into its field.
import assert from "node:assert/strict";
import { both, comeBack, compose, dictate, goals, leaveWindow, openEditor, openView, outputs, shownWeek, write } from "./helpers/midnight-page.mjs";

// Left in the middle of a word, back after midnight. Browsers differ in when they finish the word, so both orders.
const FINISH = {
  "at once": [["end", "ni"]],
  "with the chosen characters, as WebKit does": [["delete"], ["insert", "你"], ["end", "你"]],
};
for (const [order, steps] of Object.entries(FINISH)) for (const [name, field] of Object.entries({ reflection: "#weeklyOutputText", goal: "#weeklyGoalInput" })) {
  both(`${name}: a word left unfinished over midnight belongs to its week, finished ${order}`, "2026-12-27T23:58:30", async page => {
    await openView(page, "week");
    await openEditor(page);
    await page.locator(field).click();
    await compose(page, field, [["start"], ["insert", "ni"]]);
    await leaveWindow(page);
    await page.clock.fastForward("02:00");
    for (const step of steps) await compose(page, field, [step]);
    const word = order === "at once" ? "ni" : "你";
    if (name === "goal") {
      assert.equal(await page.locator(field).inputValue(), word);
      await comeBack(page); // the page is on the new week now; a goal that was not submitted waits in its own
      assert.equal(await page.locator(field).inputValue(), "");
      await page.locator("#previousWorkspaceWeek").click();
      assert.equal(await page.locator(field).inputValue(), word);
      await page.locator(field).press("Enter");
      assert.deepEqual(await goals(page), { "2026-W52": [word] });
      return;
    }
    assert.deepEqual(await outputs(page), { "2026-W52": word });
    await page.clock.fastForward("02:00");
    assert.equal(await page.locator(field).inputValue(), "", "then the card goes on to the new week");
  });
}

both("dictated text in the middle of a word is saved, ends the word and does not hold the card on the old week", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Text ");
  await compose(page, "#weeklyOutputText", [["start"], ["insert", "ni"]]);
  await dictate(page).evaluate(button => button.click());
  await page.evaluate(() => speech.say("spoken"));
  assert.deepEqual(await outputs(page), { "2026-W52": "Text ni\nspoken" });
  await page.keyboard.type("!");
  assert.deepEqual(await outputs(page), { "2026-W52": "Text ni\nspoken!" });
  await page.evaluate(() => speech.end());
  await leaveWindow(page);
  await page.clock.fastForward("02:00");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "");
  await comeBack(page);
  await openEditor(page);
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type("Monday");
  assert.deepEqual(await outputs(page), { "2026-W52": "Text ni\nspoken!", "2026-W53": "Monday" });
});

both("a word still being composed when the page is left belongs to its week", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await openEditor(page);
  await page.locator("#weeklyOutputText").click();
  await compose(page, "#weeklyOutputText", [["start"], ["insert", "ni"]]);
  await page.evaluate(() => LifeLedgerPage.switchToView("today")); // the Mac menu: the cursor stays where it is
  await page.clock.fastForward("02:00");
  await compose(page, "#weeklyOutputText", [["end", "ni"]]);
  assert.deepEqual(await outputs(page), { "2026-W52": "ni" });
});

both("a word still being composed when dictation starts belongs to its week", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await openEditor(page);
  await page.locator("#weeklyOutputText").click();
  await compose(page, "#weeklyOutputText", [["start"], ["insert", "ni"]]);
  await dictate(page).evaluate(button => button.click()); // no real click, which could finish the word first
  await page.evaluate(() => speech.end());
  await page.clock.fastForward("02:00");
  await compose(page, "#weeklyOutputText", [["end", "ni"]]);
  assert.deepEqual(await outputs(page), { "2026-W52": "ni" });
});

both("choosing a week forgets a word whose end the browser never reported", "2026-12-27T23:55:00", async page => {
  await openView(page, "week");
  await openEditor(page);
  await page.locator("#weeklyOutputText").click();
  await compose(page, "#weeklyOutputText", [["start"], ["insert", "ni"]]);
  for (const button of ["#previousWorkspaceWeek", "#nextWorkspaceWeek"]) await page.evaluate(button => document.querySelector(button).click(), button);
  await openEditor(page);
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type("Sunday");
  await page.locator("#weeklyOutputText").evaluate(field => field.blur());
  await page.clock.fastForward("06:00");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "");
  assert.equal(await shownWeek(page), "2026-W53");
});
