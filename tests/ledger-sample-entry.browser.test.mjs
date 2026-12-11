import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5291;
const base = `http://127.0.0.1:${port}/index.html?mode=local`;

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
  "Money onboarding sample entry adds one transaction",
  { skip: !hasPlaywright },
  async () => {
    const server = await startStaticServer();
    const { chromium } = await import(join(playwrightRoot, "index.mjs"));
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await page.addInitScript(() => {
        localStorage.setItem("life-ledger-language", "zh");
        localStorage.removeItem("life-ledger-ledger-onboarding-dismissed");
        localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
      });
      await page.goto(base, { waitUntil: "networkidle" });
      await page.evaluate(() => {
        const key = [...Object.keys(localStorage), ...(window.LifeLedgerStateStore?.keys?.() ?? [])].find(k => k === "life-ledger-v1" || k.startsWith("life-ledger-v1"));
        if (!key || !window.LifeLedgerLedger) return;
        let state;
        try {
          state = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem(key));
        } catch {
          return;
        }
        state.ledger = window.LifeLedgerLedger.emptyLedger();
        (window.LifeLedgerStateStore ?? localStorage).setItem(key, JSON.stringify(state));
      });
      await page.reload({ waitUntil: "networkidle" });
      await openView(page, "ledger");
      await page.click("[data-money-add]");
      await page.fill("#moneySheetRoot input[name=amount]", "1,00");
      await page.fill("#moneySheetRoot input[name=note]", "示例");
      await page.locator("#moneySheetRoot button[type=submit]").click();
      await page.waitForSelector(".money-tx", { timeout: 12000 });

      const count = await page.evaluate(() => {
        const key = [...Object.keys(localStorage), ...(window.LifeLedgerStateStore?.keys?.() ?? [])].find(k => k === "life-ledger-v1" || k.startsWith("life-ledger-v1"));
        const state = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem(key));
        return state.ledger?.transactions?.length ?? 0;
      });
      assert.equal(count, 1);

      const onboarding = await page.locator("[data-ledger-onboarding]").count();
      assert.equal(onboarding, 0);
    } finally {
      await browser.close();
      server.kill("SIGTERM");
    }
  },
);
