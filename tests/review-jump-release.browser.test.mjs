// Review, phone width: what ends the hold on a tapped "jump to chart" chip, and what does not.
import assert from "node:assert/strict";
import { openView } from "./playwright-resolve.mjs";
import { HABIT, FOCUS, INSIGHTS, serve, each, chip, lit, drawn, byPosition, settle, onScreen, openReview, tapHeld } from "./helpers/review-jump-page.mjs";

serve(5292);

each("a scroll animation of 1.5 seconds changes nothing", async page => {
  await openReview(page);
  await page.evaluate(() => {
    Element.prototype.scrollIntoView = function () {
      const from = scrollY, way = Math.max(0, this.getBoundingClientRect().bottom - innerHeight), start = performance.now();
      const step = () => { const part = Math.min(1, (performance.now() - start) / 1500); window.scrollTo({ top: from + way * part, behavior: "instant" }); if (part < 1) requestAnimationFrame(step); };
      step();
    };
  });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await chip(page, FOCUS).click();
  await page.waitForTimeout(1700);
  await settle(page);
  assert.notEqual(await byPosition(page), FOCUS);
  assert.equal(await lit(page), FOCUS);
}, { engines: ["chromium"] });

each("the keyboard and a finger follow the page again", async page => {
  await openReview(page);
  await tapHeld(page, HABIT);
  await page.keyboard.press("End");
  await settle(page);
  assert.equal(await lit(page), await byPosition(page));
  await tapHeld(page, FOCUS);
  await page.evaluate(() => { document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" })); window.scrollBy({ top: 40, behavior: "instant" }); });
  await settle(page);
  assert.notEqual(await byPosition(page), FOCUS);
  assert.equal(await lit(page), await byPosition(page));
}, { engines: ["chromium"] });

each("the hold ends when the section has left the screen, as with the scroll bar", async page => {
  await openReview(page);
  await tapHeld(page, FOCUS);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.evaluate(id => window.scrollBy({ top: document.getElementById(id).getBoundingClientRect().top - innerHeight - 5, behavior: "instant" }), FOCUS);
  assert.equal(await onScreen(page, FOCUS), false);
  await settle(page);
  assert.equal(await lit(page), await byPosition(page));
  assert.notEqual(await lit(page), FOCUS);
});

// Charts are drawn once the browser is idle; the test decides when that is.
async function openWaiting(page) {
  await page.evaluate(() => { const held = window.heldIdle = []; window.requestIdleCallback = fn => held.push(fn); });
  await openView(page, "review");
  await chip(page, HABIT).waitFor();
  assert.ok(await page.locator(".review-scatter-grid.is-scatter-pending").count());
}
const draw = async page => { await page.evaluate(() => window.heldIdle.splice(0).forEach(fn => fn({ didTimeout: false, timeRemaining: () => 50 }))); await drawn(page); };
each("a chip tapped before the charts are drawn is jumped to afterwards", async page => {
  await openWaiting(page);
  await chip(page, INSIGHTS).click();
  await page.evaluate(() => window.LifeLedgerViews.render("review")); // a redraw must not use the jump up
  await page.waitForTimeout(200);
  await draw(page);
  await settle(page);
  assert.equal(await lit(page), INSIGHTS);
  assert.ok(await page.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.top < innerHeight - 100 && r.bottom > 100; }, INSIGHTS), "the section is in view");
}, { engines: ["chromium"] });
each("someone who scrolls on while the charts wait is not pulled back", async page => {
  await openWaiting(page);
  await chip(page, FOCUS).click();
  await page.mouse.move(195, 400);
  await page.mouse.wheel(0, -4000);
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => scrollY);
  await draw(page);
  await settle(page);
  assert.equal(await page.evaluate(() => scrollY), before);
  assert.equal(await lit(page), await byPosition(page));
}, { engines: ["chromium"] });

each("another month, or another page and back, does not keep the chip", async page => {
  await openReview(page);
  await tapHeld(page, FOCUS);
  await page.evaluate(() => document.querySelector('.rv-month-step[data-rv-month="-1"]').click()); // no finger, no key
  await page.waitForTimeout(600);
  await drawn(page);
  await settle(page);
  assert.equal(await onScreen(page, FOCUS), true, "only the month can end the hold here");
  assert.notEqual(await byPosition(page), FOCUS);
  assert.equal(await lit(page), await byPosition(page));
  await tapHeld(page, FOCUS);
  const at = await page.evaluate(() => scrollY);
  await page.evaluate(() => window.LifeLedgerPage.switchToView("today"));
  await page.evaluate(() => window.LifeLedgerPage.switchToView("review"));
  await drawn(page);
  await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), at);
  await settle(page);
  assert.equal(await lit(page), await byPosition(page));
}, { engines: ["chromium"] });

each("leaving the page while the charts wait gives the jump up", async page => {
  await openWaiting(page);
  await chip(page, FOCUS).click();
  await page.evaluate(() => window.LifeLedgerPage.switchToView("today")); // no finger, no key
  await page.evaluate(() => window.LifeLedgerPage.switchToView("review"));
  await draw(page);
  await settle(page);
  assert.equal(await page.evaluate(() => scrollY), 0);
  assert.equal(await lit(page), await byPosition(page));
}, { engines: ["chromium"] });
