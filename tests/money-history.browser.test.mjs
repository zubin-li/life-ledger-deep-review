import { spawn } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5318;
const url = `http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`;
const shell = readFileSync(join(repo, "desktop/mac/shell.js"), "utf8");
const shellCss = readFileSync(join(repo, "desktop/mac/shell.css"), "utf8");
const first = ['"Booking Date","Value Date","Partner Name","Partner Iban","Type","Payment Reference","Account Name","Amount (EUR)"'];
const second = ["Datum;Beschreibung;Betrag;Weitere Details;Erscheint auf Ihrer Abrechnung als"];
for (let i = 0; i < 14; i++) {
  const date = new Date(Date.UTC(2025, i, 10)).toISOString().slice(0, 10);
  first.push(`${date},${date},PAYPAL *AMAZON,,Mastercard Payment,,Sample account,-100.00`);
  first.push(`${date},${date},Payroll,,Income,,Sample account,2000.00`);
  second.push(`${date.slice(8)}/${date.slice(5, 7)}/${date.slice(0, 4)};AMAZON;-25,00;;`);
}
first.push('2026-02-11,2026-02-11,Alex Beispiel — Fintiba,,Income,,Sample account,500.00');
first.push('2025-03-15,2025-03-15,REWE Markt,,Mastercard Payment,,Sample account,-40.00');
first.push('2026-02-20,2026-02-20,American Express Europe,,Direct Debit,Card bill,Sample account,-200.00');
second.push("20/02/2026;ZAHLUNG/ÜBERWEISUNG ERHALTEN BESTEN DANK;-200,00;;");

async function openEmpty(page, lang) {
  await page.addInitScript(lang => {
    localStorage.setItem("life-ledger-language", lang);
    localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
    localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
    // No sample wall photos: a reload would cut their downloads off, which WebKit logs as errors.
    localStorage.setItem("life-ledger-wall-demo-seeded-preview-demo-showcase-v1", "1");
  }, lang);
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    const key = "life-ledger-preview-demo-showcase-v1";
    const state = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem(key));
    state.ledger = window.LifeLedgerLedger.emptyLedger();
    (window.LifeLedgerStateStore ?? localStorage).setItem(key, JSON.stringify(state));
  });
  await page.reload({ waitUntil: "networkidle" });
  await openView(page, "ledger");
}

async function importHistory(page) {
  assert.equal(await page.locator(".money-history").count(), 0);
  await page.locator("[data-money-import]").first().click();
  await page.locator("[data-import-file]").setInputFiles([
    { name: "n26.csv", mimeType: "text/csv", buffer: Buffer.from(first.join("\n")) },
    { name: "amex.csv", mimeType: "text/csv", buffer: Buffer.from(second.join("\n")) },
  ]);
  await page.waitForFunction(() => window.LifeLedgerMoneyUI._ui.import.files.every(f => f.bytes));
  await page.locator("[data-import-next]").click();
  await page.waitForSelector("[data-import-commit]");
  await page.locator("[data-import-owner]").fill("Alex Beispiel");
  await page.locator("[data-import-owner]").dispatchEvent("change");
  await page.waitForSelector("[data-import-commit]");
  assert.match(await page.locator('[data-picker-token="imp-0"]').textContent(), /Shopping|购物|Einkauf/);
  assert.equal(await page.locator(".money-import-row.is-uncategorized").count(), 0);
  await page.locator("[data-import-commit]").click();
  await page.waitForSelector("#moneyImportTitle", { state: "detached" });
  await page.waitForSelector(".money-history");
}

test("two-file history: refunds, preview, holder input, compact history, Review analysis and month navigation on web and Mac WebKit", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repo, "public"), stdio: "ignore" });
  const pw = await import(join(playwrightRoot, "index.mjs"));
  await new Promise(resolve => setTimeout(resolve, 400));
  try {
    for (const mac of [false, true]) {
      const browser = await (mac ? pw.webkit : pw.chromium).launch({ headless: true });
      try {
        const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
        const errors = [];
        page.on("pageerror", e => errors.push(e.message));
        // net::ERR_FAILED = the external requests this test aborts below (Chromium logs them; WebKit does not).
        page.on("console", m => { if (m.type() === "error" && !m.text().includes("net::ERR_FAILED")) errors.push(m.text()); });
        await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
        if (mac) await page.addInitScript(({ shell, shellCss }) => {
          window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async (name, fn) => { (window.__testMenu ||= {})[name] = fn; return () => {}; } }, app: { getVersion: async () => "3.1.2" }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
          new Function(shell)();
          document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = shellCss; document.head.append(s); });
        }, { shell, shellCss });
        // The history strip opens on the current calendar year; pin "today" inside the fixture's year
        // so the suite does not depend on the real date (it broke on 2027-01-01).
        await page.clock.setFixedTime(new Date("2026-12-31T12:00:00"));
        await openEmpty(page, "en");
        await importHistory(page);
        assert.equal(await page.locator("[data-history-month]").count(), 12);
        assert.equal(await page.locator("[data-history-category], #moneyDaily").count(), 0);
        assert.equal(await page.locator('[data-history-month="2026-02"]').getAttribute("aria-current"), "true");
        const totals = await page.evaluate(() => {
          const ledger = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem("life-ledger-preview-demo-showcase-v1")).ledger;
          return { mm: window.LifeLedgerLedger.moneyMonth(ledger, "2026-02"), transfers: ledger.transactions.filter(t => t.transfer).length, names: ledger.settings.ownerNames };
        });
        assert.equal(totals.mm.expenseMinor, 7500); assert.equal(totals.mm.incomeMinor, 200000);
        assert.equal(totals.transfers, 3); assert.deepEqual(totals.names, ["Alex Beispiel"]);
        // The same scope must drive visible totals, category rows, history and entries on both shells.
        const accountIds = await page.evaluate(() => {
          const ledger = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem("life-ledger-preview-demo-showcase-v1")).ledger;
          return { bank: ledger.accounts.find(a => a.name === "N26").id, card: ledger.accounts.find(a => a.kind === "credit").id };
        });
        await page.locator(`[data-money-account="${accountIds.bank}"]`).click();
        assert.match(await page.locator('[data-list-kind="expense"] dd').textContent(), /300/);
        assert.match(await page.locator("#moneyListCard .module-title").textContent(), /4 entries/);
        assert.match(await page.locator('[data-module="money-categories"] .amt').first().textContent(), /200/);
        assert.equal(await page.locator("[data-history-month]").count(), 12);
        await page.reload({ waitUntil: "load" });
        await openView(page, "ledger");
        assert.equal(await page.locator(`[data-money-account="${accountIds.bank}"]`).getAttribute("aria-pressed"), "true");
        await page.locator('[data-history-month="2026-02"]').click();
        await page.locator(`[data-money-account="${accountIds.card}"]`).click();
        assert.match(await page.locator('[data-list-kind="expense"] dd').textContent(), /75/);
        assert.match(await page.locator("#moneyListCard .module-title").textContent(), /4 entries/);
        // Card alone shows the incoming repayment and merchant refund separately.
        await page.locator(`[data-money-account="${accountIds.bank}"]`).click();
        assert.match(await page.locator('[data-list-kind="expense"] dd').textContent(), /25/);
        assert.match(await page.locator("#moneyListCard .module-title").textContent(), /2 entries/);
        await page.locator("[data-tx-row]").filter({ hasText: "Amazon" }).first().click();
        assert.match(await page.locator("[data-category-reason]").textContent(), /Auto:.*refund.*amazon/i);
        await page.locator("#moneySheetRoot [data-picker-btn]").click();
        await page.locator("[data-picker-search]").fill("Shopping");
        await page.locator("[data-picker-item]").first().click();
        assert.equal(await page.locator("[data-category-reason]").count(), 0);
        await page.locator('#moneySheetRoot button[type="submit"]').click();
        // Net refunds are labelled as such and shown unsigned.
        assert.match(await page.locator('[data-list-kind="expense"]').textContent(), /Net refunds.*25/s);
        assert.match(await page.locator("[data-tx-row]").filter({ hasText: "Amazon" }).first().locator(".money-tx-amt").textContent(), /^\+/);
        await page.locator("[data-tx-row]").filter({ hasText: "Amazon" }).first().click();
        assert.equal(await page.locator("[data-category-reason]").count(), 0);
        await page.keyboard.press("Escape");
        await page.waitForFunction(() => !window.LifeLedgerMoneyUI._ui.sheetHost);
        await page.locator('[data-money-account=""]').click();
        assert.match(await page.locator("#moneyListCard .module-title").textContent(), /3 entries/);
        assert.match(await page.locator('[data-list-kind="income"] dd').textContent(), /2,?000/);
        await page.locator('[data-list-kind="income"]').click();
        assert.equal(await page.locator('[data-category-mode="income"]').getAttribute("aria-pressed"), "true");
        assert.equal(await page.locator('[data-category-face="expense"]').getAttribute("inert"), "");
        await page.locator('[data-list-kind="expense"]').focus();
        await page.keyboard.press("Enter");
        assert.equal(await page.locator('[data-category-mode="expense"]').getAttribute("aria-pressed"), "true");
        await page.locator("[data-history-range]").selectOption("2025");
        await page.locator('[data-history-month="2025-03"]').click();
        assert.equal(await page.locator('[data-history-month="2025-03"]').getAttribute("aria-current"), "true");
        assert.equal(await page.locator("#moneyListCard .kicker").textContent(), "All entries");
        await page.evaluate(() => dispatchEvent(new CustomEvent("money-open-analysis", { detail: { month: document.querySelector('[data-history-month][aria-current="true"]').dataset.historyMonth } })));
        await page.waitForSelector('#reviewView.view.active');
        await page.locator('[data-review-money-range="all"]').click();
        assert.equal(await page.locator('[data-review-money-month]').count(), 14);
        const marchAmounts = await page.locator('.money-comparison tbody').textContent();
        await page.locator('[data-review-money-month="2026-02"]').click();
        assert.match(await page.locator('[data-review-money-selected]').textContent(), /2026-02/);
        assert.notEqual(await page.locator('.money-comparison tbody').textContent(), marchAmounts);
        assert.equal(await page.locator('.money-review-daily-chart, [data-review-money-day]').count(), 0);
        assert.equal(await page.locator('details.money-review-compare[open]').count(), 0);
        await page.locator('[data-open-ledger]').click();
        await page.waitForSelector('#ledgerView.view.active');
        if (mac) {
          assert.equal(await page.locator("html.ll-mac").count(), 1);
          assert.equal(await page.locator(".ll-drag").count(), 1);
          assert.ok(await page.locator(".main-nav").evaluate(el => el.getBoundingClientRect().top >= 0));
          await page.keyboard.press("m");
          await page.waitForSelector("#moneySheetRoot .money-sheet");
          // Focus moves into the sheet one frame after it renders; Escape before that lands on <body>.
          await page.waitForFunction(() => document.activeElement?.closest("#moneySheetRoot"));
          await page.keyboard.press("Escape");
          await page.waitForFunction(() => !window.LifeLedgerMoneyUI._ui.sheetHost);
        }
        await page.locator("[data-history-range]").selectOption("2026");
        await page.locator('[data-history-month="2026-02"]').click();
        // Bounded 2,500-row render check in the real Mac engine; never touch owner's data.
        const duration = await page.evaluate(() => {
          const ui = window.LifeLedgerMoneyUI;
          const key = "life-ledger-preview-demo-showcase-v1";
          const state = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem(key));
          const sample = state.ledger.transactions[0];
          const ledger = structuredClone(state.ledger);
          while (ledger.transactions.length < 2500) ledger.transactions.push({ ...sample, id: `synthetic-${ledger.transactions.length}` });
          const t = performance.now(); window.LifeLedgerLedger.moneyHistory(ledger); return performance.now() - t;
        });
        assert.ok(duration < 1000, `history aggregate took ${duration}ms`);
        assert.equal(await page.locator('[data-money-account]').filter({ hasText: 'Cash' }).count(), 0);
        assert.ok(await page.locator('[data-module="money-history"]').evaluate(el => el.getBoundingClientRect().height < 380));
        assert.deepEqual(errors, []);
        if (!mac && process.env.LL_UPDATE_SHOWCASE === "1") {
          for (const lang of ["en", "zh", "de"]) for (const mobile of [false, true]) {
            await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 });
            await page.evaluate(lang => localStorage.setItem("life-ledger-language", lang), lang);
            await page.reload({ waitUntil: "networkidle" });
            await openView(page, "ledger");
            await page.waitForSelector(".money-history");
            await page.locator('[data-history-month="2026-02"]').click();
            // The compact chart and every required control fit at each language/viewport.
            assert.ok(await page.locator(".money-history").evaluate(el => el.scrollWidth <= el.clientWidth + 1));
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
            await page.emulateMedia({ reducedMotion: "reduce" });
            assert.equal(await page.locator('.money-category-flip').evaluate(el => getComputedStyle(el).transitionDuration), "0s");
            const folder = join(repo, "docs/images/demo-preview", `${lang}-${mobile ? "mobile" : "desktop"}`);
            mkdirSync(folder, { recursive: true });
            await page.locator("#ledgerView .money-page").screenshot({ path: join(folder, `${lang}-08-ledger-v21.png`), animations: "disabled" });
            await page.evaluate(() => dispatchEvent(new CustomEvent("money-open-analysis", { detail: { month: document.querySelector('[data-history-month][aria-current="true"]').dataset.historyMonth } })));
            await page.waitForSelector('#reviewView.view.active');
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
            await page.locator('#reviewView').screenshot({ path: join(folder, `${lang}-04-monthly-review-v6.png`), animations: "disabled" });
          }
        }
      } finally { await browser.close(); }
    }
  } finally { server.kill("SIGTERM"); }
});
