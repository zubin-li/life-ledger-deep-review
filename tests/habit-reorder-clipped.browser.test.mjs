// Owner pain point (2026-12-22): the Daily Foundations reorder animation flew out of its card.
// The React/Motion strip animates with transforms inside the clipped viewport: a moving card may
// leave the viewport box, but then it must be hidden (clipped), never painted over other content.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5297;

test("habit reorder animates and stays clipped inside the foundations strip", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(r => setTimeout(r, 400));
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.addInitScript(() => localStorage.setItem("life-ledger-demo-dismissed-v1", "1"));
    await page.goto(`http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`, { waitUntil: "networkidle" });
    await page.waitForSelector("#todayHabits .habit-card");
    // Uncheck everything so the first card has to travel to the end of the queue.
    while (await page.locator("#todayHabits .habit-card.completed").count()) {
      await page.locator("#todayHabits .habit-card.completed").first().click();
      await page.waitForTimeout(500);
    }
    const id = await page.locator("#todayHabits .habit-card").first().getAttribute("data-id");
    const samples = await page.evaluate(async id => {
      const viewport = document.querySelector("#todayHabitViewport");
      const out = [];
      document.querySelector(`#todayHabits .habit-card[data-id="${id}"]`).click();
      const start = performance.now();
      while (performance.now() - start < 1200) {
        await new Promise(r => requestAnimationFrame(r));
        const card = document.querySelector(`#todayHabits .habit-card[data-id="${id}"]`);
        const v = viewport.getBoundingClientRect(), c = card.getBoundingClientRect();
        const x = c.left + c.width / 2, y = c.top + c.height / 2;
        const outside = x < v.left || x > v.right || y < v.top || y > v.bottom;
        const hit = document.elementFromPoint(x, y);
        out.push({ moving: getComputedStyle(card).transform !== "none", outside, paintedOutside: outside && Boolean(hit?.closest(`.habit-card[data-id="${id}"]`)) });
      }
      return { out, overflow: getComputedStyle(viewport).overflowY, vt: document.getAnimations().some(a => String(a.effect?.pseudoElement || "").includes("view-transition")) };
    }, id);
    assert.notEqual(samples.overflow, "visible", "strip must clip its children");
    assert.equal(samples.vt, false, "no page-level view transition");
    assert.ok(samples.out.some(s => s.moving), "the card should animate to its new place");
    assert.equal(samples.out.filter(s => s.paintedOutside).length, 0, "card painted outside the strip");
    assert.equal(await page.locator("#todayHabits .habit-card").last().getAttribute("data-id"), id, "completed habit ends last");
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
