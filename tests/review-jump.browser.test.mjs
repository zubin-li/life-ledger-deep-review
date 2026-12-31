// Review, phone width: the "jump to chart" chip that was tapped stays lit until the user scrolls.
import assert from "node:assert/strict";
import { HABIT, serve, each, chip, lit, byPosition, onScreen, settle, openReview, tapHeld } from "./helpers/review-jump-page.mjs";

serve(5391);

async function everyChipThenWheel(page) {
  await openReview(page);
  const ids = await page.locator("[data-review-scatter-jump]").evaluateAll(all => all.map(c => c.dataset.reviewScatterJump));
  assert.equal(ids.length, 3); // mood, habits, insights (focus removed 2026-12-31)
  for (const from of ["top", "chips"]) for (const id of ids) {
    await page.evaluate(from => from === "top" ? window.scrollTo({ top: 0, behavior: "instant" }) : document.querySelector(".review-scatter-jump").scrollIntoView({ behavior: "instant", block: "start" }), from);
    await chip(page, id).click();
    await settle(page);
    assert.equal(await lit(page), id, `${id} from ${from}`);
  }
  await tapHeld(page, HABIT);
  await page.mouse.move(195, 400);
  await page.mouse.wheel(0, 260);
  await settle(page);
  const now = await byPosition(page);
  assert.notEqual(now, HABIT);
  assert.equal(await onScreen(page, HABIT), true, "only the wheel can end the hold here");
  assert.equal(await lit(page), now);
}
each("the tapped chip stays lit, the wheel follows the page again", everyChipThenWheel);
each("the same with reduced motion", everyChipThenWheel, { engines: ["chromium"], reducedMotion: "reduce" });
