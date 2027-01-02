// #113: what is written on the Week page goes to the week it was started in.
import assert from "node:assert/strict";
import { SUNDAY_NIGHT, both, goals, openView, outputs, shownWeek, write } from "./helpers/midnight-page.mjs";

for (const view of ["week", "today"]) both(`a reflection written on Monday goes to the new week, app left open on ${view}`, SUNDAY_NIGHT, async page => {
  await openView(page, view);
  await page.clock.fastForward("15:00");
  await openView(page, "week");
  await write(page, "Plan for the new week");
  assert.deepEqual(await outputs(page), { "2026-W53": "Plan for the new week" });
  await page.reload();
  await openView(page, "week");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "Plan for the new week");
});

both("another week opened on purpose stays open past midnight", SUNDAY_NIGHT, async page => {
  await openView(page, "week");
  await page.locator("#previousWorkspaceWeek").click();
  await page.clock.fastForward("15:00");
  assert.equal(await shownWeek(page), "2026-W51");
});

both("a reflection written straight through midnight stays in its week, then the page follows", "2026-12-27T23:58:00", async page => {
  await openView(page, "week");
  await write(page, "One");
  for (const word of [" long", " example", " sentence"]) {
    await page.clock.fastForward("04:00");
    await page.keyboard.type(word);
  }
  assert.deepEqual(await outputs(page), { "2026-W52": "One long example sentence" });
  await page.locator("#weekPageTitle").click(); // leaves the field: the edit is over
  await page.clock.fastForward("01:01");
  assert.equal(await shownWeek(page), "2026-W53");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "");
  assert.deepEqual(await outputs(page), { "2026-W52": "One long example sentence" });
});

both("a goal submitted before midnight does not hold back the reflection after it", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await page.locator("#weeklyGoalInput").fill("Example goal");
  await page.locator("#weeklyGoalInput").press("Enter");
  await page.clock.fastForward("02:00");
  await write(page, "Monday");
  assert.deepEqual(await outputs(page), { "2026-W53": "Monday" });
  assert.deepEqual(await goals(page), { "2026-W52": ["Example goal"] });
});

both("a goal typed across midnight belongs to the week it was started in, the next one to the new week", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await page.locator("#weeklyGoalInput").click();
  await page.keyboard.type("First");
  await page.clock.fastForward("02:00");
  await page.keyboard.type(" goal");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second goal");
  await page.keyboard.press("Enter");
  assert.deepEqual(await goals(page), { "2026-W52": ["First goal"], "2026-W53": ["Second goal"] });
});

for (const [how, end] of Object.entries({
  "left the field": page => page.locator("#weekPageTitle").click(),
  "cleared the text": page => page.locator("#weeklyOutputText").press("ControlOrMeta+a").then(() => page.keyboard.press("Backspace")),
})) both(`writing again after midnight, having ${how}, goes to the new week`, "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await page.clock.fastForward("02:00");
  await end(page);
  await write(page, "Monday");
  const { "2026-W52": sunday = "", ...rest } = await outputs(page);
  assert.equal(sunday, how === "left the field" ? "Sunday" : "");
  assert.deepEqual(rest, { "2026-W53": "Monday" });
});
