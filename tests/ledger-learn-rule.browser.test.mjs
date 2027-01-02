// #143: "Always use this category" belongs to the note and category it was ticked for. A changed note or category
// clears the tick, so a rule is never saved for another merchant. Real Web page in headless Chromium, fictional data.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5351;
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
  "the 'always use this category' tick is cleared when the note or category changes",
  { skip: !hasPlaywright },
  async () => {
    const server = await startStaticServer();
    const { chromium } = await import(join(playwrightRoot, "index.mjs"));
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const sheet = "#moneySheetRoot", learn = `${sheet} [data-learn]`;
    const ledger = () => page.evaluate(() => LifeLedgerData.read().ledger);
    const categoryId = async name => (await ledger()).categories.find(c => c.name === name).id;
    const open = async () => {
      await page.click("[data-money-add]");
      await page.waitForSelector(`${sheet} input[name=amount]`, { timeout: 12000 });
      await page.fill(`${sheet} input[name=amount]`, "4,20");
    };
    const pick = async name => {
      await page.click(`${sheet} [data-picker-btn]`);
      await page.fill("#moneyPickerPanel [data-picker-search]", name);
      await page.keyboard.press("Enter");
      await page.waitForFunction(n => document.querySelector("#moneySheetRoot [data-picker-btn]")?.textContent === n, name);
    };
    const save = async () => {
      const before = (await ledger()).transactions.length;
      await page.locator(`${sheet} button[type=submit]`).click();
      await page.waitForFunction(n => LifeLedgerData.read().ledger.transactions.length > n, before);
    };
    const hints = async () => (await ledger()).meta.noteCategoryHints;
    try {
      await page.addInitScript(() => {
        localStorage.setItem("life-ledger-language", "en");
        localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
        localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
      });
      await page.goto(base, { waitUntil: "networkidle" });
      // A fresh workspace holds no records until the first edit, so the page's own data layer writes the ledger.
      await page.evaluate(async () => {
        LifeLedgerData.update(data => { data.ledger = LifeLedgerLedger.emptyLedger(); });
        await LifeLedgerStateStore.flush();
      });
      await page.reload({ waitUntil: "networkidle" });
      await openView(page, "ledger");

      // 1. Cleared, then another note typed: the option asks again for the new merchant, unticked.
      await open();
      await page.fill(`${sheet} input[name=note]`, "Bude am Eck");
      await pick("Dining");
      await page.check(`${learn} input`);
      await page.fill(`${sheet} input[name=note]`, "");
      assert.equal(await page.locator(learn).isHidden(), true);
      await page.fill(`${sheet} input[name=note]`, "Train");
      assert.equal(await page.locator(learn).isVisible(), true);
      assert.match(await page.locator(learn).textContent(), /train/i);
      assert.equal(await page.isChecked(`${learn} input`), false);
      await save();
      assert.deepEqual(await hints(), {}, "no rule for Train");

      // 2. The note replaced in one go.
      await open();
      await page.fill(`${sheet} input[name=note]`, "Bude am Eck");
      await pick("Dining");
      await page.check(`${learn} input`);
      await page.fill(`${sheet} input[name=note]`, "Train");
      assert.equal(await page.isChecked(`${learn} input`), false);
      await save();
      assert.deepEqual(await hints(), {}, "no rule after replacing the note");

      // 3. Another category picked after ticking.
      await open();
      await page.fill(`${sheet} input[name=note]`, "Bude am Eck");
      await pick("Dining");
      await page.check(`${learn} input`);
      await pick("Transport");
      assert.equal(await page.isChecked(`${learn} input`), false);
      await save();
      assert.deepEqual(await hints(), {}, "no rule after changing the category");

      // 4. Ticked for an unchanged note: the rule is saved.
      await open();
      await page.fill(`${sheet} input[name=note]`, "Bude am Eck");
      await pick("Dining");
      await page.check(`${learn} input`);
      await save();
      const rules = await hints();
      assert.deepEqual(Object.values(rules), [await categoryId("Dining")]);
      assert.match(Object.keys(rules)[0], /bude/i);
    } finally {
      await browser.close();
      server.kill("SIGTERM");
    }
  },
);
