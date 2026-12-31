// The Review page at phone width with its "jump to chart" chips, for the review-jump tests.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "../playwright-resolve.mjs";

// MIDDLE: the chart between the first and the last (was Focus, removed 2026-12-31; now Habits).
export const HABIT = "review-scatter-habit", MIDDLE = HABIT, INSIGHTS = "review-ledger-insights";
let server, pw, base;
export const serve = port => {
before(async () => {
  if (!hasPlaywright) return;
  base = `http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`;
  server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(dirname(fileURLToPath(import.meta.url)), "..", "..", "public"), stdio: "ignore" });
  pw = await import(join(playwrightRoot, "index.mjs"));
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base)).ok) return; } catch { /* not up yet */ } await new Promise(done => setTimeout(done, 250)); }
  throw new Error("server did not start");
});
after(() => server?.kill("SIGTERM"));
};

export function each(name, run, { engines = ["chromium", "webkit"], ...options } = {}) {
  for (const engine of engines) test(`${name} (${engine})`, { skip: !hasPlaywright }, async () => {
    const browser = await pw[engine].launch({ headless: true });
    try {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference", ...options });
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      await page.clock.install({ time: new Date("2026-11-26T10:00:00") }); // the sample has data for the whole month
      await page.addInitScript(() => { localStorage.setItem("life-ledger-language", "en"); localStorage.setItem("life-ledger-language-preference-set", "true"); });
      await page.goto(base, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.LifeLedgerData?.read() && window.LifeLedgerPage && window.LifeLedgerLedger);
      await run(page);
    } finally { await browser.close(); }
  });
}
export const chip = (page, id) => page.locator(`[data-review-scatter-jump="${id}"]`);
export const lit = page => page.evaluate(() => [...document.querySelectorAll(".review-scatter-jump-chip.is-active")].map(c => c.dataset.reviewScatterJump).join());
export const drawn = page => page.waitForFunction(() => document.querySelector(".review-scatter-grid:not(.is-scatter-pending)") && document.querySelector(".review-scatter-jump-chip.is-active"));
// The section the page shows at the line the chips follow, by position alone.
export const byPosition = page => page.evaluate(() => {
  const line = innerHeight * 0.36, all = [...document.querySelectorAll("[data-review-scatter-jump]")].map(c => { const r = document.getElementById(c.dataset.reviewScatterJump).getBoundingClientRect(); return { id: c.dataset.reviewScatterJump, r }; });
  return (all.filter(x => x.r.top <= line && x.r.bottom >= line).at(-1) || all.sort((a, b) => Math.abs((a.r.top + a.r.bottom) / 2 - line) - Math.abs((b.r.top + b.r.bottom) / 2 - line))[0]).id;
});
// Standing still, well past the time a scroll animation takes, and one more scroll event as a slow phone sends it.
export async function settle(page) {
  await page.waitForTimeout(850);
  await page.evaluate(() => new Promise(done => { let last = -1, since = performance.now(); const look = () => { if (scrollY !== last) { last = scrollY; since = performance.now(); } performance.now() - since > 200 ? done() : setTimeout(look, 30); }; look(); }));
  await page.evaluate(() => window.dispatchEvent(new Event("scroll")));
  await page.waitForTimeout(150);
}
export const onScreen = (page, id) => page.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }, id);
export async function openReview(page) { await openView(page, "review"); await chip(page, HABIT).waitFor(); await drawn(page); await page.waitForFunction(() => !document.querySelector("#reviewView").classList.contains("is-entering")); }
// Tap a chip whose section does not end up at the line, so that holding and following differ.
export async function tapHeld(page, id) {
  // The chips in the middle of the screen: brought there by the test, because Playwright picks one of two places.
  await page.evaluate(() => document.querySelector(".review-scatter-jump").scrollIntoView({ behavior: "instant", block: "center" }));
  await chip(page, id).click();
  await settle(page);
  assert.equal(await lit(page), id);
  assert.notEqual(await byPosition(page), id, "the case shows nothing when the position says the same");
}
