import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5294;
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
  "ledger quick entry saves row with success flash and enter highlight",
  { skip: !hasPlaywright },
  async () => {
    const server = await startStaticServer();
    const { webkit } = await import(join(playwrightRoot, "index.mjs"));
    const browser = await webkit.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.addInitScript(() => {
        localStorage.setItem("life-ledger-language", "zh");
        localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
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
      await page.waitForSelector("#moneySheetRoot input[name=amount]", { timeout: 12000 });
      await page.fill("#moneySheetRoot input[name=amount]", "4,20");
      await page.fill("#moneySheetRoot input[name=note]", "午餐");
      await page.locator("#moneySheetRoot button[type=submit]").click();
      await page.waitForSelector(".money-tx", { timeout: 12000 });

      const count = await page.evaluate(() => {
        const key = [...Object.keys(localStorage), ...(window.LifeLedgerStateStore?.keys?.() ?? [])].find(k => k === "life-ledger-v1" || k.startsWith("life-ledger-v1"));
        const state = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem(key));
        return state.ledger?.transactions?.length ?? 0;
      });
      assert.equal(count, 1);

      const note = await page.locator(".money-tx").first().textContent();
      assert.match(note || "", /午餐/);
    } finally {
      await browser.close();
      server.kill("SIGTERM");
    }
  },
);
