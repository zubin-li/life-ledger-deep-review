// Daily reminder in the real page: open from the Habits card, enable + set a time with permission granted,
// the dialog closes, the card and dialog status read "on", and the choice survives a reload.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5343;
const base = `http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`;

test("Reminder: enable from the Habits card, status follows, survives reload", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 400));
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      localStorage.setItem("life-ledger-language", "en");
      localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
      // Headless Chromium always reports "denied"; the page sees a user who allowed notifications.
      const Allowed = function Notification() {};
      Allowed.permission = "granted";
      Allowed.requestPermission = async () => "granted";
      window.Notification = Allowed;
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof globalThis.LifeLedgerPage?.switchToView === "function" && globalThis.LifeLedgerData?.read);
    await page.evaluate(() => LifeLedgerPage.switchToView("habits"));
    const card = page.locator("#habitReminderCard");
    await card.waitFor();
    assert.equal(await page.locator("#habitReminderStatus").innerText(), await page.evaluate(() => LifeLedgerPage.tr("reminder.cardOff")));
    await card.click();
    await page.waitForSelector("#reminderDialog[open]");
    assert.equal(await page.locator("#reminderEnabled").isChecked(), false);
    await page.locator("#reminderEnabled").check();
    await page.locator("#reminderTime").fill("23:59");
    await page.locator("#saveReminderButton").click();
    await page.waitForFunction(() => !document.querySelector("#reminderDialog").open);
    const onText = await page.evaluate(() => LifeLedgerPage.tr("reminder.cardOn", { time: "23:59" }));
    assert.equal(await page.locator("#habitReminderStatus").innerText(), onText);
    assert.match(await card.getAttribute("class"), /\bready\b/);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("life-ledger-reminder"))),
      { enabled: true, time: "23:59", lastSent: "" });

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof globalThis.LifeLedgerPage?.switchToView === "function" && globalThis.LifeLedgerData?.read);
    await page.evaluate(() => LifeLedgerPage.switchToView("habits"));
    await page.waitForFunction(text => document.querySelector("#habitReminderStatus")?.textContent === text, onText);
    await page.locator("#habitReminderCard").click();
    await page.waitForSelector("#reminderDialog[open]");
    assert.equal(await page.locator("#reminderEnabled").isChecked(), true);
    assert.equal(await page.locator("#reminderTime").inputValue(), "23:59");
    assert.equal(await page.locator("#reminderStatusTitle").innerText(), await page.evaluate(() => LifeLedgerPage.tr("reminder.ready")));
    await page.locator("#reminderCancel").click();
    await page.waitForFunction(() => !document.querySelector("#reminderDialog").open);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
