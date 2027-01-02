// #141: a typed exchange rate that cannot be used stops the save with a message; only an empty field falls back to
// the stored rate. Real Web page in headless Chromium, local edition, fictional data.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5350;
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
  "a typed exchange rate that cannot be read stops the save; an empty one uses the stored rate",
  { skip: !hasPlaywright },
  async () => {
    const server = await startStaticServer();
    const { chromium } = await import(join(playwrightRoot, "index.mjs"));
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.addInitScript(() => {
        localStorage.setItem("life-ledger-language", "en");
        localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
        localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
      });
      await page.goto(base, { waitUntil: "networkidle" });
      // A fresh workspace holds no records until the first edit, so the page's own data layer writes the ledger.
      await page.evaluate(async () => {
        const ledger = window.LifeLedgerLedger.emptyLedger();
        ledger.settings.defaultCurrency = "EUR";
        ledger.settings.autoFx = false;
        // A stored USD rate for every recent day, so the form has one to fall back to without the network.
        for (let i = 0; i < 14; i++) ledger.meta.fxCache[`USD:${new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)}`] = 0.5;
        LifeLedgerData.update(data => { data.ledger = ledger; });
        await LifeLedgerStateStore.flush();
      });
      await page.reload({ waitUntil: "networkidle" });
      await openView(page, "ledger");
      await page.click("[data-money-add]");
      const sheet = "#moneySheetRoot";
      await page.waitForSelector(`${sheet} input[name=amount]`, { timeout: 12000 });
      await page.selectOption(`${sheet} select[name=currency]`, "USD");
      await page.waitForFunction(() => /0\.5000/.test(document.querySelector("#moneySheetRoot [data-fx-text]")?.textContent || ""));
      await page.fill(`${sheet} input[name=amount]`, "100");
      await page.fill(`${sheet} input[name=note]`, "Example shop");
      const entries = () => page.evaluate(() => LifeLedgerData.read().ledger?.transactions ?? []);

      for (const typed of ["0,9.", "1,0,2", "0"]) {
        await page.fill(`${sheet} input[name=rate]`, typed);
        assert.match(await page.locator(`${sheet} [data-fx-text]`).textContent(), /can't be read/, `${typed}: the stored rate is not shown as used`);
        await page.locator(`${sheet} button[type=submit]`).click();
        assert.match(await page.locator(`${sheet} [data-error]`).textContent(), /can't be read/, typed);
        assert.equal(await page.evaluate(() => document.activeElement?.name), "rate");
        assert.equal((await entries()).length, 0, `${typed}: nothing is booked`);
      }

      await page.fill(`${sheet} input[name=rate]`, "");
      assert.equal(await page.locator(`${sheet} [data-error]`).textContent(), "", "editing the rate clears the message");
      await page.locator(`${sheet} button[type=submit]`).click();
      await page.waitForSelector(".money-tx", { timeout: 12000 });
      const [entry] = await entries();
      assert.equal(entry.fxRate, 0.5);
      assert.equal(entry.amountMinor, -5000);
    } finally {
      await browser.close();
      server.kill("SIGTERM");
    }
  },
);
