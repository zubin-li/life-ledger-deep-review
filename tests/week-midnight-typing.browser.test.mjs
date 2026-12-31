// #113: a word from an input method that is started before and finished after midnight, and another window over midnight.
import assert from "node:assert/strict";
import { both, goals, openEditor, openView, outputs, write } from "./helpers/midnight-page.mjs";

const midnightPasses = page => page.clock.setSystemTime(new Date("2026-12-28T00:00:10")); // no timer has run yet

// execCommand gives real input events in both engines; the events of the input method itself are sent by hand.
const compose = (page, selector, steps) => page.evaluate(([selector, steps]) => {
  const field = document.querySelector(selector);
  for (const [step, text] of steps) {
    if (step === "start" || step === "end") field.dispatchEvent(new CompositionEvent(`composition${step}`, { bubbles: true, data: text }));
    else {
      field.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, inputType: step === "delete" ? "deleteCompositionText" : "insertFromComposition", data: text }));
      if (step === "delete") { field.select(); document.execCommand("delete"); } else document.execCommand("insertText", false, text);
    }
  }
}, [selector, steps]);
const CHECKS = { "before the next check": midnightPasses, "after it": page => page.clock.fastForward("02:00") };
for (const [when, wait] of Object.entries(CHECKS)) for (const [name, field] of Object.entries({ reflection: "#weeklyOutputText", goal: "#weeklyGoalInput" })) {
  both(`${name}: a word composed across midnight stays in its week, finished ${when}`, "2026-12-27T23:59:20", async page => {
    await openView(page, "week");
    await openEditor(page);
    await page.locator(field).click();
    await compose(page, field, [["start"], ["insert", "ni hao"]]);
    await wait(page);
    await compose(page, field, [["delete"]]); // one step at a time: the page may draw in between
    await compose(page, field, [["insert", "你好"], ["end", "你好"]]);
    if (name === "goal") await page.locator(field).press("Enter");
    assert.deepEqual(name === "goal" ? await goals(page) : await outputs(page), { "2026-W52": name === "goal" ? ["你好"] : "你好" });
  });
}

// What every engine sends then: blur, and focus on the way back. The field stays document.activeElement.
const leaveWindow = page => page.evaluate(() => { document.activeElement.dispatchEvent(new FocusEvent("blur")); window.dispatchEvent(new FocusEvent("blur")); });
const comeBack = page => page.evaluate(() => { document.activeElement.dispatchEvent(new FocusEvent("focus")); window.dispatchEvent(new FocusEvent("focus")); });
const LEAVE = {
  "the cursor has left": page => page.locator("#weeklyOutputText").blur(),
  "the user has gone to another window": page => leaveWindow(page),
};
for (const [name, leave] of Object.entries(LEAVE)) both(`a word finished only after ${name} does not hold its card back`, "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await openEditor(page);
  await page.locator("#weeklyOutputText").click();
  await compose(page, "#weeklyOutputText", [["start"], ["insert", "你好"]]);
  await leave(page);
  await compose(page, "#weeklyOutputText", [["end", "你好"]]);
  assert.deepEqual(await outputs(page), { "2026-W52": "你好" });
  await page.clock.fastForward("02:00");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "", "the card is on the new week");
  await page.locator("#weeklyOutputText").blur();
  await write(page, "Monday");
  assert.deepEqual(await outputs(page), { "2026-W52": "你好", "2026-W53": "Monday" });
});

for (const [name, wait] of Object.entries(CHECKS)) both(`another window over midnight ends a text with the cursor still in it, back ${name}`, "2026-12-27T23:59:20", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await leaveWindow(page);
  await wait(page);
  await comeBack(page);
  await page.keyboard.type("Monday");
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday", "2026-W53": "Monday" });
  await leaveWindow(page);
  await comeBack(page);
  await page.keyboard.type(" goes on");
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday", "2026-W53": "Monday goes on" });
});
