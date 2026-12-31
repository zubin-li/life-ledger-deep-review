// Timeline, Yearly: over New Year and across the other timeline tabs.
import assert from "node:assert/strict";
import { both, compose } from "./helpers/midnight-page.mjs";
import { FIELD, reviews, shown, kept, open, reveal, NOON } from "./helpers/year-page.mjs";

both("over New Year the same box still writes to the old year", "2026-12-31T23:58:30", async page => {
  await open(page);
  await page.keyboard.type("Old year");
  await page.clock.fastForward("03:00");
  assert.equal(await page.locator("[data-year-text]").first().getAttribute("data-year-text"), "2027");
  assert.deepEqual(await kept(page), [true, true, 8, 8]);
  await page.keyboard.type(", still");
  const saved = await reviews(page);
  assert.equal(saved["2026"], "Old year, still");
  assert.equal("2027" in saved, false);
});

both("at New Year the new year appears and an unfinished word stays with the old one", "2026-12-31T23:58:30", async page => {
  await open(page);
  await compose(page, FIELD, [["start"], ["insert", "ni"]]);
  await page.clock.fastForward("03:00");
  await reveal(page, "2027");
  assert.deepEqual(await kept(page), [true, true, 2, 2]);
  assert.equal(await shown(page), "ni");
  await compose(page, FIELD, [["delete"], ["insert", "你"], ["end", "你"]]);
  const saved = await reviews(page);
  assert.equal(saved["2026"], "你");
  assert.equal("2027" in saved, false);
});

both("leaving Yearly and coming back gives one box per year, still saving", NOON, async page => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await open(page, { 2026: "Saved" });
  const boxes = () => page.locator("[data-year-text]").evaluateAll(fields => fields.map(field => field.dataset.yearText));
  let text = "Saved";
  for (const away of ["Timeline", "Weeks", "YearStats"]) {
    await page.locator(`#journalMode${away}`).click();
    await page.waitForFunction(() => !document.querySelector("[data-year-text]"));
    await page.locator("#journalModeYears").click();
    await page.locator(FIELD).waitFor();
    assert.deepEqual(await boxes(), ["2026", "2025"], away);
    assert.equal(await shown(page), text, away);
    await page.locator(FIELD).click();
    await page.locator(FIELD).evaluate(field => field.setSelectionRange(field.value.length, field.value.length));
    await page.keyboard.type("!");
    text += "!";
    assert.equal((await reviews(page))["2026"], text, away);
  }
  assert.deepEqual(errors, []);
});
