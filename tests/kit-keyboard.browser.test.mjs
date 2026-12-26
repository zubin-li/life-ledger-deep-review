// The React Aria kit: tab bars follow arrow keys with one tab stop; menus take focus, cycle and close on Escape.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5281;

test("journal tabs and the habit menu follow the keyboard", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 400));
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.addInitScript(() => localStorage.setItem("life-ledger-demo-dismissed-v1", "1"));
    await page.goto(`http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`, { waitUntil: "domcontentloaded" });
    await openView(page, "timeline");
    const daily = page.locator("#journalModeTimeline");
    await daily.click();
    assert.equal(await daily.getAttribute("tabindex"), "0");
    assert.equal(await page.locator("#journalModeWeeks").getAttribute("tabindex"), "-1");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("#journalModeWeeks").getAttribute("aria-selected") === "true");
    assert.equal(await page.evaluate(() => document.activeElement.id), "journalModeWeeks");
    assert.match(await page.locator("#journalModeWeeks").getAttribute("class"), /\bactive\b/);

    await openView(page, "habits");
    const card = page.locator("#habitsView article[data-id]").first();
    await card.click({ button: "right" });
    await page.waitForSelector("#habitContextMenu:not([hidden])");
    await page.waitForFunction(() => document.activeElement?.id === "habitContextToggle");
    await page.keyboard.press("ArrowDown");
    assert.equal(await page.evaluate(() => document.activeElement.id), "habitContextEdit");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    assert.equal(await page.evaluate(() => document.activeElement.id), "habitContextDelete");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#habitContextMenu[hidden]", { state: "attached" });
    await card.click({ button: "right" });
    await page.waitForSelector("#habitContextMenu:not([hidden])");
    await page.mouse.click(5, 5);
    await page.waitForSelector("#habitContextMenu[hidden]", { state: "attached" });

    // Icon picker inside the habit dialog: Escape closes the picker only, focus returns to its trigger.
    await page.click("#addHabitButton");
    await page.waitForSelector("#habitDialog[open]");
    await page.click("#iconPickerTrigger");
    await page.waitForSelector("#iconPickerPopover:not([hidden])");
    await page.locator("#iconPickerPopover .icon-choice").first().focus();
    await page.keyboard.press("Escape");
    await page.waitForSelector("#iconPickerPopover[hidden]", { state: "attached" });
    assert.equal(await page.evaluate(() => document.activeElement.id), "iconPickerTrigger");
    assert.ok(await page.locator("#habitDialog[open]").count(), "the dialog stays open");
    await page.click("#colorPickerTrigger");
    await page.waitForSelector("#colorPickerPopover:not([hidden])");
    await page.click("#habitDialog input[name=name]");
    await page.waitForSelector("#colorPickerPopover[hidden]", { state: "attached" });

  } finally {
    await browser.close();
    server.kill();
  }
});
