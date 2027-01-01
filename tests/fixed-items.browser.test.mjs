// #114: an old import that pays a fixed item is not posted again, in the real app: as the web page (Chromium) and
// with the Mac shell (WebKit). All records are fictional.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test, { after, before } from "node:test";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const shell = readFileSync(new URL("../desktop/mac/shell.js", import.meta.url), "utf8");
const shellCss = readFileSync(new URL("../desktop/mac/shell.css", import.meta.url), "utf8");
const base = "http://127.0.0.1:5347/index.html";
const FIRST_WEDNESDAY = "2026-12-02T12:00:00"; // the first one of the month, so a weekly item is due once
const PAID = [["imported", "education"]];

let server;
const browsers = {};
before(async () => {
  server = spawn("python3", ["-m", "http.server", "5347", "--bind", "127.0.0.1"], { cwd: new URL("../public", import.meta.url), stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(base).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("test server did not start");
});
after(async () => {
  await Promise.all(Object.values(browsers).map(browser => browser.close()));
  server.kill("SIGTERM");
});

function both(name, run) {
  for (const mac of [false, true]) test(`${name} (${mac ? "Mac shell" : "web"})`, { skip: !hasPlaywright, timeout: 60000 }, async () => {
    const engine = mac ? "webkit" : "chromium", pw = await import(join(playwrightRoot, "index.mjs"));
    const browser = browsers[engine] ??= await pw[engine].launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await page.clock.install({ time: new Date(FIRST_WEDNESDAY) });
      await page.addInitScript(() => {
        localStorage.setItem("life-ledger-language", "en");
        localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
        localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
      });
      if (mac) await page.addInitScript(({ shell, shellCss }) => {
        window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async () => () => {} }, app: { getVersion: async () => "3.1.2" }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
        new Function(shell)();
        document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = shellCss; document.head.append(s); });
      }, { shell, shellCss });
      await page.goto(`${base}?mode=local`);
      await page.locator(".main-nav > .nav-item").first().waitFor({ state: "attached" });
      await run(page);
    } finally { await page.context().close(); }
  });
}

// One fixed item, monthly or weekly, and what is there for it: an import still in its old category, or nothing.
const seedOldImport = (page, { cadence = "monthly", paid = true, replace = false } = {}) => page.evaluate(({ cadence, paid, replace }) => {
  const L = LifeLedgerLedger, ledger = L.normalize(L.emptyLedger(), { lang: "en" });
  const category = slug => ledger.categories.find(item => item.defaultSlug === slug).id;
  const now = new Date(), date = LifeLedgerPage.isoDate(cadence === "weekly" ? now : new Date(now.getFullYear(), now.getMonth(), 1));
  const shared = { accountId: ledger.accounts[0].id, amountMinor: -2500, currency: "EUR", note: "Example Fahrschule" };
  ledger.recurring = [{ ...shared, id: "rec-lessons", label: "Example Fahrschule", categoryId: category("education"), dayOfMonth: 1, weekday: now.getDay(), cadence }];
  ledger.transactions = paid ? [{ ...shared, id: "imported", categoryId: category("other"), date, source: "import" }] : [];
  if (!replace) { LifeLedgerData.update(data => { data.ledger = ledger; }); return; }
  // As a restore or a sync does it: the whole state is another object from now on.
  LifeLedgerCore.store.replaceState({ ...structuredClone(LifeLedgerData.read()), ledger });
  LifeLedgerCore.store.save();
}, { cadence, paid, replace });

async function openMoney(page) {
  await openView(page, "ledger");
  await page.locator("#ledgerView .money-page").waitFor();
  return page.evaluate(() => {
    const { transactions, categories } = LifeLedgerData.read().ledger;
    return transactions.map(tx => [tx.id, categories.find(item => item.id === tx.categoryId).defaultSlug]);
  });
}

for (const cadence of ["monthly", "weekly"]) both(`an old import that pays a ${cadence} fixed item is not posted again`, async page => {
  await seedOldImport(page, { cadence });
  await page.reload();
  assert.deepEqual(await openMoney(page), PAID);
});

both("a fixed item that nothing has paid is still posted when Money opens", async page => {
  await seedOldImport(page, { paid: false });
  await page.reload();
  assert.deepEqual(await openMoney(page), [["auto-rec-lessons-2026-12", "education"]]);
});

both("records replaced after Money was already open get today's categories, also when nothing is due", async page => {
  await openMoney(page);
  await openView(page, "today");
  await seedOldImport(page, { replace: true });
  await page.evaluate(() => { LifeLedgerData.read().ledger.recurring = []; });
  assert.deepEqual(await openMoney(page), PAID);
});

// An import, or a category rule learned meanwhile, changes the ledger without a new set of records.
both("nor is one that comes into the same records after Money was already open", async page => {
  await openMoney(page);
  await openView(page, "today");
  await seedOldImport(page);
  assert.deepEqual(await openMoney(page), PAID);
});

both("the same holds for records replaced after Money was already open", async page => {
  await openMoney(page);
  await openView(page, "today");
  await seedOldImport(page, { replace: true });
  assert.deepEqual(await openMoney(page), PAID);
});
