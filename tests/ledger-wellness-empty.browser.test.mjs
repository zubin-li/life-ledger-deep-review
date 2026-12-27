import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, openView, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5295;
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

async function seedScatterEmptyLedger(page) {
  await page.evaluate(() => {
    const key = [...Object.keys(localStorage), ...(window.LifeLedgerStateStore?.keys?.() ?? [])].find(k => k === "life-ledger-v1" || k === "life-ledger-preview-demo-showcase-v1");
    if (!key || !window.LifeLedgerLedger) return;
    let state;
    try {
      state = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem(key));
    } catch {
      return;
    }
    const L = window.LifeLedgerLedger;
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10); // local day, like the app (M8-32)
    state.meta = { ...(state.meta || {}), demo: { active: false } };
    state.habits = [];
    state.focusSessions = [];
    state.logs = {};
    let ledger = L.normalize({}, { lang: (window.LifeLedgerStateStore ?? localStorage).getItem("life-ledger-language") || "zh" });
    const expenseCat = ledger.categories.find(c => c.kind === "expense" && !c.archived);
    const account = ledger.accounts.find(a => !a.archived);
    if (!expenseCat || !account) return;
    ledger.transactions.push({
      id: "ledger-wellness-empty-seed-tx",
      accountId: account.id,
      categoryId: expenseCat.id,
      amountMinor: -1250,
      currency: ledger.settings.defaultCurrency || "EUR",
      date: today,
      note: "Ledger wellness empty QA",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    state.ledger = ledger;
    (window.LifeLedgerStateStore ?? localStorage).setItem(key, JSON.stringify(state));
  });
}

test(
  "Review scatter empty checklist when month has spend but not enough scatter days",
  { skip: !hasPlaywright },
  async () => {
    const server = await startStaticServer();
    const { webkit } = await import(join(playwrightRoot, "index.mjs"));
    try {
      const browser = await webkit.launch({ headless: true });
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await page.clock.install({ time: new Date("2026-11-26T10:00:00") }); // demo month has data; month-start runs were flaky
      try {
        await page.addInitScript(() => {
          localStorage.setItem("life-ledger-language", "de");
          localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
          localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
          document.documentElement.dataset.theme = "dark";
        });
        await page.goto(base, { waitUntil: "domcontentloaded" });
        await seedScatterEmptyLedger(page);
        await page.reload({ waitUntil: "domcontentloaded" });
        await openView(page, "review");
        await page.waitForSelector("#reviewLedgerSummary .review-scatter-empty", { timeout: 15000 });
        const stepCount = await page.locator("#reviewLedgerSummary .review-scatter-empty-step").count();
        assert.equal(stepCount, 3, "expected three scatter empty checklist chips on Review");
        await page.evaluate(() => {
          document.querySelector('#reviewLedgerSummary [data-scatter-empty-target="today"]')?.click();
        });
        await page.waitForFunction(() => document.getElementById("todayView")?.classList.contains("active"), null, {
          timeout: 5000,
        });
      } finally {
        await browser.close();
      }
    } finally {
      server.kill("SIGTERM");
    }
  },
);
