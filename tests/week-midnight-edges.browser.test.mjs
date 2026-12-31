// #113: the minute between midnight and the page's next check, and the Mac menu, which leaves the cursor in its field.
import assert from "node:assert/strict";
import { both, openEditor, openView, outputs, shownWeek, write } from "./helpers/midnight-page.mjs";

const midnightPasses = page => page.clock.setSystemTime(new Date("2026-12-28T00:00:10")); // no timer has run yet

both("the first word from an input method after midnight goes to the new week", "2026-12-27T23:59:40", async page => {
  await openView(page, "week");
  await openEditor(page);
  await page.locator("#weeklyOutputText").click();
  await midnightPasses(page);
  // The order of WebKit: the composition starts before beforeinput and the key.
  const send = (type, init, value) => page.evaluate(async ([type, init, value]) => {
    const field = document.querySelector("#weeklyOutputText"), Kind = type.startsWith("composition") ? CompositionEvent : InputEvent;
    if (value) Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field, value);
    field.dispatchEvent(new Kind(type, { bubbles: true, ...init }));
    const { port1, port2 } = new MessageChannel(); // the page's clock stands still: let React draw
    await new Promise(done => { port1.onmessage = done; port2.postMessage(0); });
  }, [type, init, value]);
  const typed = { inputType: "insertCompositionText", data: "你好", isComposing: true };
  await send("compositionstart", {});
  await send("beforeinput", typed);
  await send("input", typed, "你好");
  await send("compositionend", { data: "你好" });
  assert.deepEqual(await outputs(page), { "2026-W53": "你好" });
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "你好");
});

both("a week picked between midnight and the next check stays open", "2026-12-27T23:59:40", async page => {
  await openView(page, "week");
  await midnightPasses(page);
  await page.evaluate(() => { document.querySelector("#currentWorkspaceWeek").click(); document.querySelector("#previousWorkspaceWeek").click(); });
  const picked = await shownWeek(page);
  await page.clock.fastForward("02:00");
  assert.deepEqual([picked, await shownWeek(page)], ["2026-W52", "2026-W52"]);
});

both("leaving the Week page ends an edit, also when the cursor stays in the field", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await page.evaluate(() => LifeLedgerPage.switchToView("today"));
  await page.clock.fastForward("02:00");
  await page.evaluate(() => LifeLedgerPage.switchToView("week"));
  assert.equal(await shownWeek(page), "2026-W53");
  await write(page, "Monday");
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday", "2026-W53": "Monday" });
});

both("a week chosen in the Mac menu with the cursor in its text: the text stays in its week", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await page.evaluate(() => document.querySelector("#currentWorkspaceWeek").click()); // from code, as the menu does
  await page.clock.fastForward(100);
  await page.clock.fastForward("02:00");
  await page.keyboard.type(" goes on");
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday goes on" });
});
