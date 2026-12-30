// #112, #113 and #114 in the running app, as the web page and with the Mac shell. All records are fictional.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const port = 5347;
const shell = readFileSync(new URL("../desktop/mac/shell.js", import.meta.url), "utf8");
const shellCss = readFileSync(new URL("../desktop/mac/shell.css", import.meta.url), "utf8");

let server;
before(async () => {
  server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: new URL("../public", import.meta.url), stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`http://127.0.0.1:${port}/index.html`).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("test server did not start");
});
after(() => server.kill("SIGTERM"));

function both(name, time, run) {
  for (const mac of [false, true]) test(`${name} (${mac ? "Mac shell" : "web"})`, { skip: !hasPlaywright, timeout: 90000 }, async () => {
    const pw = await import(join(playwrightRoot, "index.mjs"));
    let browser;
    try {
      browser = await pw[mac ? "webkit" : "chromium"].launch({ headless: true });
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      if (time) await page.clock.install({ time: new Date(time) });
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
      await page.goto(`http://127.0.0.1:${port}/index.html?mode=local`);
      await page.locator(".main-nav > .nav-item").first().waitFor({ state: "attached" });
      await run(page);
    } finally { await browser?.close(); }
  });
}

const habit = id => ({ id, name: `Example ${id}`, icon: "book", color: "blue", active: true, versions: [{ trackingMode: "check", target: 1, unit: "", frequency: "daily", countsTowardDaily: true, effectiveDate: "2026-01-01" }] });
const LEGACY = ["wake", "move", "protein", "example-custom"];
const habitIds = page => page.evaluate(() => LifeLedgerData.read().habits.map(item => item.id));

async function restore(page, habits, logs) {
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles({
    name: "backup.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ format: "life-ledger-backup", schemaVersion: 4, scope: "all", exportedAt: "2026-01-10T09:00:00.000Z", data: { habits: habits.map(habit), logs } })),
  });
  await page.locator("#restoreImport").click();
  await page.waitForFunction(() => !document.querySelector("#exportDialog").open);
}

both("restored starter habits survive a reload", null, async page => {
  const logs = { "2026-01-08": { completed: ["wake", "move", "protein", "example-custom"] } };
  await restore(page, LEGACY, logs);
  assert.deepEqual(await habitIds(page), LEGACY);
  await page.reload();
  assert.deepEqual(await habitIds(page), LEGACY);
  assert.deepEqual(await page.evaluate(() => LifeLedgerData.read().logs), logs);
});

both("starter habits put back by undoing a restore survive a reload", null, async page => {
  await page.evaluate(habits => LifeLedgerData.update(data => { data.habits = habits; data.logs = {}; }), LEGACY.map(habit));
  await restore(page, ["example-other"], {});
  assert.deepEqual(await habitIds(page), ["example-other"]);
  await page.evaluate(() => LifeLedgerPage.openBackupDialog("import"));
  await page.locator("#undoRestore").click();
  await page.waitForFunction(() => LifeLedgerData.read().habits.length === 4);
  await page.reload();
  assert.deepEqual(await habitIds(page), LEGACY);
});

const SUNDAY_NIGHT = "2026-12-27T23:50:00"; // 2026-W52; Monday 28 December starts 2026-W53
const outputs = page => page.evaluate(() => ({ ...LifeLedgerData.read().weeklyOutputs }));
const shownWeek = page => page.evaluate(() => LifeLedgerFoundation.week.read().key);
async function write(page, text) {
  const start = page.locator("#weekEmptyStartReview");
  if (await start.isVisible()) await start.click();
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type(text);
}

for (const view of ["week", "today"]) both(`a reflection written on Monday goes to the new week, app left open on ${view}`, SUNDAY_NIGHT, async page => {
  await openView(page, view);
  await page.clock.fastForward("15:00");
  await openView(page, "week");
  await write(page, "Plan for the new week");
  assert.deepEqual(await outputs(page), { "2026-W53": "Plan for the new week" });
  await page.reload();
  await openView(page, "week");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "Plan for the new week");
});

both("another week opened on purpose stays open past midnight", SUNDAY_NIGHT, async page => {
  await openView(page, "week");
  await page.locator("#previousWorkspaceWeek").click();
  await page.clock.fastForward("15:00");
  assert.equal(await shownWeek(page), "2026-W51");
});

both("a reflection being written at midnight stays in its week, then the page follows", "2026-12-27T23:58:00", async page => {
  await openView(page, "week");
  await write(page, "Half a ");
  await page.clock.fastForward("03:00");
  await page.keyboard.type("sentence");
  assert.deepEqual(await outputs(page), { "2026-W52": "Half a sentence" });
  await page.clock.fastForward("08:00");
  assert.equal(await shownWeek(page), "2026-W53");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "");
  assert.deepEqual(await outputs(page), { "2026-W52": "Half a sentence" });
});

both("text started just after midnight, before the first check, goes to the new week", "2026-12-27T23:59:40", async page => {
  await openView(page, "week");
  await page.locator("#weekEmptyStartReview").click();
  await page.locator("#weeklyOutputText").click();
  await page.clock.fastForward("00:30");
  await page.keyboard.type("Plan for the new week");
  assert.deepEqual(await outputs(page), { "2026-W53": "Plan for the new week" });
  await page.reload();
  await openView(page, "week");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "Plan for the new week");
});

both("last week opened on purpose while the page waits stays open", "2026-12-27T23:58:00", async page => {
  await openView(page, "week");
  await write(page, "Example");
  await page.clock.fastForward("03:00");
  await page.locator("#currentWorkspaceWeek").click();
  assert.equal(await shownWeek(page), "2026-W53");
  await page.locator("#previousWorkspaceWeek").click();
  await page.clock.fastForward("08:00");
  assert.equal(await shownWeek(page), "2026-W52");
});

const seedOldImport = page => page.evaluate(() => LifeLedgerData.update(data => {
  const L = LifeLedgerLedger, ledger = L.normalize(L.emptyLedger(), { lang: "en" });
  const category = slug => ledger.categories.find(item => item.defaultSlug === slug).id;
  const now = new Date(), date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const shared = { accountId: ledger.accounts[0].id, amountMinor: -2500, currency: "EUR", note: "Example Fahrschule" };
  ledger.recurring = [{ ...shared, id: "rec-lessons", label: "Example Fahrschule", categoryId: category("education"), dayOfMonth: 1, cadence: "monthly" }];
  ledger.transactions = [{ ...shared, id: "imported", categoryId: category("other"), date, source: "import" }];
  data.ledger = ledger;
}));
async function openMoney(page) {
  await openView(page, "ledger");
  await page.locator("#ledgerView .money-page").waitFor();
  return page.evaluate(() => {
    const { transactions, categories } = LifeLedgerData.read().ledger;
    return transactions.map(tx => [tx.id, categories.find(item => item.id === tx.categoryId).defaultSlug]);
  });
}

both("an old import that pays a fixed item is not posted again", null, async page => {
  await seedOldImport(page);
  await page.reload();
  assert.deepEqual(await openMoney(page), [["imported", "education"]]);
});

both("the same holds for records replaced after Money was already open", null, async page => {
  await openMoney(page);
  await openView(page, "today");
  await seedOldImport(page);
  assert.deepEqual(await openMoney(page), [["imported", "education"]]);
});
