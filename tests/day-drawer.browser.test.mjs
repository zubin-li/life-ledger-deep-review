// The day panel (React, ui/views/DayDrawer.jsx) in the real page: open a day, tick a habit, write the note,
// close with the backdrop; the data is saved and the panel follows the language.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5342;
const base = `http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`;

test("Day panel: open, tick a habit, write the note, close; saved data and language follow", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 400));
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.clock.install({ time: new Date("2026-11-26T10:00:00") });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      localStorage.setItem("life-ledger-language", "en");
      localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof globalThis.LifeLedgerPage?.openDrawer === "function" && globalThis.LifeLedgerData?.read);
    const day = "2026-11-24";
    await page.evaluate(date => LifeLedgerPage.openDrawer(date), day);
    await page.waitForSelector("#dayDrawer.open[aria-hidden=false]");
    assert.equal(await page.locator("#drawerBackdrop.open").count(), 1);
    assert.match(await page.locator("#drawerDate").innerText(), /24/);
    assert.equal(await page.locator("#closeDrawer").getAttribute("aria-label"), await page.evaluate(() => LifeLedgerPage.tr("drawer.close")));

    const read = () => page.evaluate(date => {
      const log = LifeLedgerData.read().logs[date] || { completed: [] };
      return { completed: [...log.completed], note: log.note || "", mood: log.mood || "" };
    }, day);
    const before = await read();
    const first = page.locator("#drawerHabits .drawer-habit").first();
    const habitId = await first.getAttribute("data-id");
    await first.locator("summary").click();
    await first.locator(".drawer-habit-toggle").click();
    await page.waitForFunction(([date, id, was]) => (LifeLedgerData.read().logs[date]?.completed || []).includes(id) !== was,
      [day, habitId, before.completed.includes(habitId)]);
    assert.equal((await read()).completed.includes(habitId), !before.completed.includes(habitId));
    assert.match(await page.locator("#drawerProgress").innerText(), /^\d+ \/ \d+$/);

    await page.locator("#dayNote").fill("A quiet day by the river");
    assert.equal((await read()).note, "A quiet day by the river");
    assert.equal(await page.locator("#saveState").innerText(), await page.evaluate(() => LifeLedgerPage.tr("drawer.saved")));

    // Mood buttons show the localized label and mark the chosen mood.
    const labels = await page.locator("#drawerMood button").allInnerTexts();
    assert.equal(labels.length, 3);
    assert.ok(labels.every(text => text.trim() && !/[很平低]/.test(text)), `English mood labels: ${labels}`);

    await page.mouse.click(20, 450); // backdrop, left of the panel
    await page.waitForSelector("#dayDrawer:not(.open)");
    assert.equal(await page.locator("#drawerBackdrop.open").count(), 0);

    // Reopening shows the saved note.
    await page.evaluate(date => LifeLedgerPage.openDrawer(date), day);
    await page.waitForSelector("#dayDrawer.open");
    assert.equal(await page.locator("#dayNote").inputValue(), "A quiet day by the river");
    await page.locator("#closeDrawer").click();
    await page.waitForSelector("#dayDrawer:not(.open)");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
