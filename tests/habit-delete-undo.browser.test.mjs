// Deleting a habit from the Habits inspector and taking it back with the toast's Undo, in the real page.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, openView, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5341;
const base = `http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`;

test("Habits: delete removes the habit and its ticks; Undo puts both back in place and selects it", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 400));
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.clock.install({ time: new Date("2026-11-26T10:00:00") });
  const confirms = [];
  page.on("dialog", dialog => { confirms.push(dialog.message()); return confirms.length === 1 ? dialog.dismiss() : dialog.accept(); });
  try {
    await page.addInitScript(() => {
      localStorage.setItem("life-ledger-language", "en");
      localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await openView(page, "habits");
    await page.waitForSelector("#habitsView .habit-settings-main", { timeout: 15000 });
    const snapshot = () => page.evaluate(() => {
      const data = LifeLedgerData.read();
      return {
        ids: data.habits.map(habit => habit.id),
        logs: Object.fromEntries(Object.entries(data.logs).map(([date, log]) => [date, [...(log.completed || [])]])),
      };
    });
    const before = await snapshot();
    const target = before.ids[1];
    const tickedDays = Object.entries(before.logs).filter(([, ids]) => ids.includes(target)).length;
    assert.ok(tickedDays > 0, "the demo habit has ticks to remove and restore");

    await page.locator(`#habitsView .habit-settings-main[data-id="${target}"]`).click();
    // Cancelling the confirmation changes nothing.
    await page.locator("#inspectorDeleteHabitButton").click();
    while (confirms.length < 1) await page.waitForTimeout(20);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.deepEqual(await snapshot(), before);
    assert.equal(await page.locator("#toast.show").count(), 0);

    await page.locator("#inspectorDeleteHabitButton").click();
    await page.waitForSelector("#toast.show.has-action #toastAction:not([hidden])");
    const after = await snapshot();
    assert.deepEqual(after.ids, before.ids.filter(id => id !== target));
    assert.ok(Object.values(after.logs).every(ids => !ids.includes(target)), "every tick of the habit is gone");
    assert.equal(await page.locator(`#habitsView .habit-settings-main[data-id="${target}"]`).count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset?.id), before.ids[2], "focus moves to the next habit");

    await page.locator("#toastAction").press("Enter");
    await page.waitForSelector("#toast:not(.show)");
    assert.deepEqual(await snapshot(), before, "habit, position and the order of every day's ticks are back");
    assert.equal(await page.evaluate(() => LifeLedgerPage.page.selectedHabitSettingsId), target);
    assert.equal(await page.locator("#toastAction").isHidden(), true);
    assert.equal(confirms.length, 2);
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
