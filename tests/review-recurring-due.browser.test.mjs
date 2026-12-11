import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5275;
const base = `http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`;

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
      cwd: join(repoRoot, "public"),
      stdio: "ignore",
    });
    proc.on("error", reject);
    setTimeout(() => resolve(proc), 400);
  });
}

test(
  "Review Money panel shows recurring due strip and opens ledger banner",
  { skip: !hasPlaywright },
  async () => {
    const server = await startStaticServer();
    const { chromium } = await import(join(playwrightRoot, "index.mjs"));
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.clock.install({ time: new Date("2026-11-26T10:00:00") }); // demo month has data; month-start runs were flaky
    try {
      await page.addInitScript(() => {
        localStorage.setItem("life-ledger-language", "zh");
        localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
      });
      await page.goto(base, { waitUntil: "networkidle" });
      await page.evaluate(() => {
        const key = [...Object.keys(localStorage), ...(window.LifeLedgerStateStore?.keys?.() ?? [])].find(k => k === "life-ledger-v1" || k === "life-ledger-preview-demo-showcase-v1");
        if (!key || !window.LifeLedgerLedger) return;
        let state;
        try {
          state = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem(key));
        } catch {
          return;
        }
        const now = new Date("2026-11-18T12:00:00");
        state.ledger = window.LifeLedgerLedger.buildDemoSample({ now, lang: "zh", contentSeed: 42 });
        state.meta = state.meta || {};
        state.meta.demo = { active: false };
        (window.LifeLedgerStateStore ?? localStorage).setItem(key, JSON.stringify(state));
      });
      await page.reload({ waitUntil: "networkidle" });
      await openView(page, "review");
      await page.waitForSelector("#reviewLedgerSummary:not([hidden]) .review-ledger-recurring-due", { timeout: 12000 });
      const copy = await page.locator(".review-ledger-recurring-due-copy").textContent();
      assert.match(copy || "", /固定收支|尚未记入|笔固定/);
      await page.locator('[data-rv-month="-1"]').click();
      await page.waitForSelector(".review-ledger-recurring-due", { state: "detached", timeout: 8000 });
      await page.locator('[data-rv-month="1"]').click();
      await page.waitForSelector(".review-ledger-recurring-due", { timeout: 8000 });
      await page.locator("[data-open-ledger-recurring]").click();
      await page.waitForSelector(".money-page", { timeout: 8000 });
      await openView(page, "review");
      await page.waitForSelector("#reviewView.active #reviewLedgerSummary:not([hidden])", { timeout: 8000 });
      await page.waitForSelector(".review-ledger-recurring-due", { state: "detached", timeout: 8000 });
    } finally {
      await browser.close();
      server.kill("SIGTERM");
    }
  },
);
