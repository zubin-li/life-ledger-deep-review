// #113: what is written on the Week page goes to the week it was started in.
import assert from "node:assert/strict";
import { both, cardWeeks, goals, openEditor, openView, outputs, shownWeek, write } from "./helpers/midnight-page.mjs";

both("a text left open overnight is still that text; leaving the window ends it", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await page.clock.fastForward("08:00:00");
  await page.keyboard.type(" evening");
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday evening" });
  await page.evaluate(() => { document.activeElement.blur(); window.dispatchEvent(new Event("focus")); });
  assert.equal(await shownWeek(page), "2026-W53");
});

both("an unsubmitted goal stays with its week", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await page.locator("#weeklyGoalInput").fill("Sunday goal");
  await page.locator("#weekPageTitle").click();
  await page.clock.fastForward("08:00:00");
  await page.locator("#weeklyGoalInput").click();
  assert.equal(await page.locator("#weeklyGoalInput").inputValue(), "");
  await page.keyboard.type("Monday goal");
  await page.keyboard.press("Enter");
  await page.locator("#previousWorkspaceWeek").click();
  assert.equal(await page.locator("#weeklyGoalInput").inputValue(), "Sunday goal");
  await page.locator("#weeklyGoalInput").press("Enter");
  assert.deepEqual(await goals(page), { "2026-W52": ["Sunday goal"], "2026-W53": ["Monday goal"] });
});

for (const [field, week] of [["#weeklyGoalInput", "goal"], ["#weeklyOutputText", "reflection"]]) both(`"This week" brings a ${week} card held over midnight along`, "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await openEditor(page);
  await page.locator(field).click();
  await page.keyboard.type("Sunday");
  await page.clock.fastForward("02:00");
  assert.equal(await shownWeek(page), "2026-W53");
  await page.locator("#currentWorkspaceWeek").click();
  assert.deepEqual(await cardWeeks(page), ["2026-W53", "2026-W53"]);
  if (week === "reflection") {
    await write(page, "Monday");
    assert.deepEqual(await outputs(page), { "2026-W52": "Sunday", "2026-W53": "Monday" });
  } else {
    await page.locator(field).click();
    await page.keyboard.type("Monday");
    await page.keyboard.press("Enter");
    assert.deepEqual(await goals(page), { "2026-W53": ["Monday"] });
  }
});

both("opening Week right after midnight shows the new week at once", "2026-12-27T23:59:50", async page => {
  await openView(page, "today");
  await page.clock.pauseAt(new Date("2026-12-28T00:00:05"));
  await openView(page, "week");
  assert.deepEqual([await shownWeek(page), ...await cardWeeks(page)], ["2026-W53", "2026-W53", "2026-W53"]);
  assert.equal(await page.evaluate(() => document.body.dataset.activeView), "week");
  assert.equal(await page.locator("#weekCalendar .is-today").count(), 1, "the calendar shows the new week too");
});

both("going back into a reflection just before midnight goes on with it", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await page.locator("#weekPageTitle").click();
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.clock.fastForward("02:00");
  await page.keyboard.type(" evening");
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday evening" });
});

both("going back into an unsubmitted goal just before midnight goes on with it", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await page.locator("#weeklyGoalInput").fill("Sunday");
  await page.locator("#weekPageTitle").click();
  await page.locator("#weeklyGoalInput").click();
  await page.clock.fastForward("02:00");
  assert.equal(await page.locator("#weeklyGoalInput").inputValue(), "Sunday");
  await page.keyboard.type(" goal");
  await page.keyboard.press("Enter");
  assert.deepEqual(await goals(page), { "2026-W52": ["Sunday goal"] });
});

both("text started just after midnight, before the first check, goes to the new week", "2026-12-27T23:59:40", async page => {
  await openView(page, "week");
  await page.locator("#weekEmptyStartReview").click();
  await page.locator("#weeklyOutputText").click();
  await page.clock.fastForward("00:30");
  await page.keyboard.type("Plan for the new week");
  assert.deepEqual(await outputs(page), { "2026-W53": "Plan for the new week" });
  await page.reload();
  await openView(page, "week");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "Plan for the new week");
});

both("last week opened on purpose after midnight stays open", "2026-12-27T23:58:00", async page => {
  await openView(page, "week");
  await write(page, "Example");
  await page.clock.fastForward("03:00");
  await page.locator("#currentWorkspaceWeek").click();
  assert.equal(await shownWeek(page), "2026-W53");
  await page.locator("#previousWorkspaceWeek").click();
  await page.clock.fastForward("08:00");
  assert.equal(await shownWeek(page), "2026-W52");
});

both("typing right after opening a week from the Journal goes to that week", "2026-12-23T10:00:00", async page => {
  await page.evaluate(() => LifeLedgerData.update(data => { data.weeklyOutputs = { "2026-W51": "Last week", "2026-W52": "This week" }; }));
  await openView(page, "timeline");
  await page.locator("#journalModeWeeks").click();
  await page.locator('[data-feed-open="2026-W51"]').click();
  await page.waitForFunction(() => document.activeElement?.id === "weeklyOutputText");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "Last week");
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(", more");
  assert.deepEqual(await outputs(page), { "2026-W51": "Last week, more", "2026-W52": "This week" });
  assert.equal(await shownWeek(page), "2026-W51");
});

// A card that stays behind names its week. For the goals that is part of the heading, so a screen reader gets it there.
both("a goals card that stays on last week names that week in its heading", "2026-12-27T23:58:30", async page => {
  const named = week => page.getByRole("heading", { level: 3, name: week }).count();
  const header = () => page.locator("#weekPageTitle").textContent();
  await openView(page, "week");
  const sunday = await header();
  await page.locator("#weeklyGoalInput").click();
  await page.keyboard.type("Half a");
  assert.equal(await named(sunday), 0, "the same week as the header");
  await page.clock.fastForward("02:00");
  assert.notEqual(await header(), sunday);
  assert.equal(await named(sunday), 1);
  await page.keyboard.type(" goal");
  await page.keyboard.press("Enter");
  assert.deepEqual(await goals(page), { "2026-W52": ["Half a goal"] });
  await page.keyboard.type("M"); // the next goal is started in the new week
  assert.deepEqual([await named(sunday), await named(await header())], [0, 0]);
});

both("a reflection card that stays on last week names that week above its text", "2026-12-27T23:58:30", async page => {
  const header = () => page.locator("#weekPageTitle").textContent();
  await openView(page, "week");
  const sunday = await header();
  await write(page, "Sunday");
  await page.clock.fastForward("02:00");
  assert.notEqual(await header(), sunday);
  assert.equal(await page.locator("#inspectorWeekRange").textContent(), sunday);
});
