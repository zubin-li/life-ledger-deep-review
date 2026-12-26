import { spawn } from "node:child_process";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

// Hermes runs this alongside the existing Mac-shell navigation and visual gates.
test("Week React click toggles once; goals and reflection survive rerender, week switch and reload", { skip: !hasPlaywright, timeout: 60000 }, async () => {
  const server = spawn("python3", ["-m", "http.server", "5298", "--bind", "127.0.0.1"], { cwd: new URL("../public", import.meta.url), stdio: "ignore" });
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  let browser;
  try {
    await new Promise(resolve => setTimeout(resolve, 400));
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    await page.goto("http://127.0.0.1:5298/index.html?mode=local");
    await openView(page, "week");
    await page.locator("#weeklyGoalInput").fill("S5 fictional regression goal");
    await page.locator("#weeklyGoalInput").press("Enter");
    const row = page.locator(".weekly-goal", { hasText: "S5 fictional regression goal" });
    await row.waitFor();
    await page.evaluate(() => {
      const bridge = globalThis.LifeLedgerFoundation.week;
      const original = bridge.act;
      window.s5Toggles = 0;
      bridge.act = (...args) => { if (args[2] === "toggle") window.s5Toggles++; return original(...args); };
    });
    await row.locator(".weekly-goal-check").click();
    assert.equal(await page.evaluate(() => window.s5Toggles), 1);
    assert.equal(await row.evaluate(node => node.classList.contains("done")), true);
    if (await page.locator("#weekEmptyStartReview").isVisible()) await page.locator("#weekEmptyStartReview").click();
    await page.locator("#weeklyOutputText").fill("S5 fictional reflection\n第二行");
    await page.evaluate(() => LifeLedgerPage.renderWeeklyWorkspace());
    assert.equal(await page.locator("#weeklyOutputText").inputValue(), "S5 fictional reflection\n第二行");
    await page.locator("#nextWorkspaceWeek").click();
    await page.locator("#previousWorkspaceWeek").click();
    assert.equal(await page.locator("#weeklyOutputText").inputValue(), "S5 fictional reflection\n第二行");
    await page.reload();
    await openView(page, "week");
    assert.equal(await row.evaluate(node => node.classList.contains("done")), true);
    assert.equal(await page.locator("#weeklyOutputText").inputValue(), "S5 fictional reflection\n第二行");
    // Voice input appends from code and fires an input event (appendToField in ui/today-actions.js); it must be saved too.
    await page.evaluate(() => {
      const field = document.querySelector("#weeklyOutputText");
      field.value = `${field.value.trimEnd()}\n语音一句`;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    assert.equal(await page.evaluate(() => LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek]), "S5 fictional reflection\n第二行\n语音一句");
    await page.evaluate(() => LifeLedgerPage.renderWeeklyWorkspace());
    assert.equal(await page.locator("#weeklyOutputText").inputValue(), "S5 fictional reflection\n第二行\n语音一句");
    await row.locator(".weekly-goal-delete").click();
    assert.equal(await row.count(), 0);
    await page.reload();
    await openView(page, "week");
    assert.equal(await row.count(), 0);
  } finally { await browser?.close(); server.kill("SIGTERM"); }
});
