// Week module collapse: the header button hides the body, the choice survives a reload, expanding restores it.
// Also the Week calendar dialog opens and Escape/× close it (handlers now live in the JSX).
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5346;
const base = `http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`;

test("Week modules collapse, remember it across a reload and expand again", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 400));
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const card = '#weekView .module-card[data-module="goals"]';
  const open = async () => {
    await page.waitForFunction(() => globalThis.LifeLedgerData?.read && typeof globalThis.LifeLedgerPage?.switchToView === "function");
    await page.evaluate(() => LifeLedgerPage.switchToView("week"));
    await page.locator(`${card} .module-collapse-toggle`).waitFor();
  };
  try {
    await page.addInitScript(() => {
      localStorage.setItem("life-ledger-language", "en");
      localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await open();
    assert.equal(await page.locator(`${card} .module-body`).isVisible(), true);
    await page.locator(`${card} .module-collapse-toggle`).click();
    assert.equal(await page.locator(card).getAttribute("class"), "module-card is-collapsed");
    assert.equal(await page.locator(`${card} .module-body`).isHidden(), true);
    assert.equal(await page.locator(`${card} .module-collapse-toggle`).getAttribute("aria-expanded"), "false");
    assert.equal(await page.evaluate(() => localStorage.getItem("life-ledger-week-collapsed")), '["goals"]');

    await page.reload({ waitUntil: "domcontentloaded" });
    await open();
    assert.equal(await page.locator(`${card} .module-body`).isHidden(), true, "collapse is remembered");
    await page.locator(`${card} .module-collapse-toggle`).click();
    assert.equal(await page.locator(`${card} .module-body`).isVisible(), true);
    assert.equal(await page.evaluate(() => localStorage.getItem("life-ledger-week-collapsed")), "[]");

    // The connect button is hidden without a calendar backend; its click handler still opens the dialog.
    await page.locator("#weekCalendarConnect").dispatchEvent("click");
    await page.waitForFunction(() => document.querySelector("#calendarSettingsDialog")?.open);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("#calendarSettingsDialog").open);
    await page.locator("#weekCalendarConnect").dispatchEvent("click");
    await page.waitForFunction(() => document.querySelector("#calendarSettingsDialog")?.open);
    await page.locator("#calendarSettingsDialog .close-calendar-settings").first().click();
    await page.waitForFunction(() => !document.querySelector("#calendarSettingsDialog").open);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
