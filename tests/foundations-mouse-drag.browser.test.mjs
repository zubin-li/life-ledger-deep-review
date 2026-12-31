// Owner pain point (2026-12-31): in the Mac app the Daily Foundations strip could not be dragged.
// Cards fill every page, and a mouse drag that started on a card was ignored, so the only way to reach
// page 2 was to tick off page 1. A drag must page the strip from anywhere; a plain click still toggles.
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5298;
const SHELL_JS = readFileSync(join(repoRoot, "desktop/mac/shell.js"), "utf8");
const SHELL_CSS = readFileSync(join(repoRoot, "desktop/mac/shell.css"), "utf8");

test("mouse drag on a foundation card pages the strip without toggling it", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(r => setTimeout(r, 400));
  const { webkit } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await webkit.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.addInitScript(() => localStorage.setItem("life-ledger-demo-dismissed-v1", "1"));
    await page.addInitScript(({ js, css }) => {
      window.__TAURI__ = {
        core: { invoke: async () => null },
        event: { listen: async () => () => {} },
        window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) },
        app: { getVersion: async () => "3.1.0" },
      };
      new Function(js)();
      document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = css; document.head.append(s); });
    }, { js: SHELL_JS, css: SHELL_CSS });
    await page.goto(`http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`, { waitUntil: "networkidle" });
    await page.waitForSelector("#todayHabits .habit-card");
    const pages = Number(await page.locator("#todayHabitCarousel").getAttribute("data-page-count"));
    assert.ok(pages > 1, `demo needs more than one foundations page, got ${pages}`);

    const viewport = page.locator("#todayHabitViewport");
    const card = page.locator('#todayHabits .habit-page[data-page="0"] .habit-card').first();
    const id = await card.getAttribute("data-id");
    const before = await card.getAttribute("aria-pressed");
    const v = await viewport.boundingBox(), c = await card.boundingBox();
    const y = c.y + c.height / 2;
    await page.mouse.move(c.x + c.width - 8, y);
    await page.mouse.down();
    for (let x = c.x + c.width - 8; x > v.x - 40; x -= 30) await page.mouse.move(x, y);
    await page.mouse.up();
    await page.waitForTimeout(800);

    const scrolled = await viewport.evaluate(n => Math.round(n.scrollLeft / n.clientWidth));
    assert.equal(scrolled, 1, "drag from a card should land on page 2");
    assert.equal(await page.locator(`#todayHabits .habit-card[data-id="${id}"]`).getAttribute("aria-pressed"), before, "drag must not toggle the card");
    assert.equal(await page.locator(".habit-carousel-page.active").getAttribute("data-page"), "1");

    // Page dots must not bounce back mid-scroll (they used to snap back to page 1).
    await page.locator('.habit-carousel-page[data-page="0"]').click();
    await page.waitForTimeout(800);
    assert.equal(await viewport.evaluate(n => n.scrollLeft), 0, "dot 1 goes back to page 1");
    await page.locator('.habit-carousel-page[data-page="1"]').click();
    await page.waitForTimeout(800);
    assert.equal(await viewport.evaluate(n => Math.round(n.scrollLeft / n.clientWidth)), 1, "dot 2 stays on page 2");

    // A plain click on a page-2 card still toggles it.
    const second = page.locator('#todayHabits .habit-page[data-page="1"] .habit-card').first();
    const secondId = await second.getAttribute("data-id");
    const pressed = await second.getAttribute("aria-pressed");
    await second.click();
    await page.waitForTimeout(500);
    assert.notEqual(await page.locator(`#todayHabits .habit-card[data-id="${secondId}"]`).getAttribute("aria-pressed"), pressed, "click should still toggle");
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
