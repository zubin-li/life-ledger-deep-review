// Two quick taps (or a tap then a mood pick) inside the 420 ms check-in pop must both be kept.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5299;

test("quick taps inside the check-in pop are all saved", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(r => setTimeout(r, 400));
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.addInitScript(() => localStorage.setItem("life-ledger-demo-dismissed-v1", "1"));
    await page.goto(`http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`, { waitUntil: "networkidle" });
    await page.waitForSelector("#todayHabits .habit-card");
    while (await page.locator("#todayHabits .habit-card.completed").count()) {
      await page.locator("#todayHabits .habit-card.completed").first().click();
      await page.waitForTimeout(500);
    }
    const ids = await page.locator("#todayHabits .habit-card").evaluateAll(cards => cards.slice(0, 2).map(card => card.dataset.id));
    assert.equal(ids.length, 2);
    const mood = await page.evaluate(async ids => {
      const tap = id => document.querySelector(`#todayHabits .habit-card[data-id="${id}"]`).click();
      tap(ids[0]);
      await new Promise(r => setTimeout(r, 120));
      tap(ids[1]);
      await new Promise(r => setTimeout(r, 120));
      const option = document.querySelector("[data-mood], .mood-option, #moodOptions button");
      option?.click();
      await new Promise(r => setTimeout(r, 900));
      return option ? LifeLedgerPage.getLog(LifeLedgerPage.isoDate(new Date())).mood : null;
    }, ids);
    const completed = await page.evaluate(() => LifeLedgerPage.getLog(LifeLedgerPage.isoDate(new Date())).completed);
    for (const id of ids) assert.ok(completed.includes(id), `habit ${id} lost after a quick second tap`);
    if (mood !== null) assert.ok(mood, "mood picked during the pop was overwritten");
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
