import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPlaywright, playwrightRoot, openView } from './playwright-resolve.mjs';
const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const shell = readFileSync(join(repo, 'desktop/mac/shell.js'), 'utf8');
const shellCss = readFileSync(join(repo, 'desktop/mac/shell.css'), 'utf8');

test('monthly review: choose category, row leaves, count drops, bulk action and settings on web and Mac shell', { skip: !hasPlaywright }, async () => {
  const port = 5321;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: join(repo, 'public'), stdio: 'ignore' });
  const pw = await import(join(playwrightRoot, 'index.mjs'));
  await new Promise(resolve => setTimeout(resolve, 400));
  // Chromium only. Hermes/CI owns real Mac WebKit acceptance; never launch WebKit locally.
  const browser = await pw.chromium.launch({ headless: true });
  try {
    for (const mac of [false, true]) {
      const page = await browser.newPage({ viewport: mac ? { width: 1440, height: 1000 } : { width: 390, height: 844 } });
      await page.clock.setFixedTime(new Date('2026-12-08T12:00:00Z'));
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
      await page.addInitScript(() => { localStorage.setItem('life-ledger-language', 'en'); localStorage.setItem('life-ledger-demo-dismissed-v1', '1'); localStorage.setItem('life-ledger-ledger-onboarding-dismissed', '1'); });
      if (mac) await page.addInitScript(({ shell, shellCss }) => {
        window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async () => () => {} }, app: { getVersion: async () => '3.1.2' }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
        new Function(shell)();
        document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = shellCss; document.head.append(s); });
      }, { shell, shellCss });
      const url = `http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`;
      await page.goto(url, { waitUntil: 'load' });
      await page.waitForFunction(() => window.LifeLedgerLedger && (window.LifeLedgerStateStore ?? localStorage).getItem('life-ledger-preview-demo-showcase-v1'));
      await page.evaluate(() => {
        const key = 'life-ledger-preview-demo-showcase-v1';
        const state = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem(key));
        const L = window.LifeLedgerLedger;
        const ledger = L.normalize(null);
        const cat = slug => ledger.categories.find(c => c.defaultSlug === slug).id;
        const date = new Date();
        const ym = date.toISOString().slice(0, 7);
        const row = (id, note, amountMinor, day, categoryReason) => ({ id, note, amountMinor, date: `${ym}-${day}`, currency: 'EUR', accountId: ledger.accounts[0].id, categoryId: cat(amountMinor > 0 ? 'salary' : 'other'), source: 'import', ...(categoryReason ? { categoryReason } : {}) });
        ledger.transactions = [row('review1', 'Example Zentrum — invoice 1', -1200, '01', 'fallback: no matching category rule'), row('review2', 'Example Zentrum — invoice 2', -1800, '02', 'fallback: no matching category rule'), { ...row('known', 'PAYPAL *JOYBUY', -900, '03'), displayName: 'Old AI shop' }];
        ledger.transactions.push({ ...row('earlier', 'Earlier shop', -1000, '01', 'fallback: no matching category rule'), date: `${L.shiftYm(ym, -6)}-01` });
        for (let i = 0; i < 3; i++) {
          const month = L.shiftYm(ym, -i);
          ledger.transactions.push({ ...row(`income${i}`, 'Acme GmbH', 200000, '01'), date: `${month}-01` });
          ledger.transactions.push({ ...row(`sub${i}`, 'Example Streaming', -1500, '03'), date: `${month}-03` });
        }
        state.ledger = ledger;
        (window.LifeLedgerStateStore ?? localStorage).setItem(key, JSON.stringify(state));
      });
      await page.reload({ waitUntil: 'load' });
      await openView(page, 'ledger');
      assert.match(await page.locator('[data-money-review]').first().textContent(), /2/);
      await page.locator('[data-money-review]').first().click();
      const earlier = page.locator('[data-review-earlier]');
      assert.equal(await earlier.getAttribute('open'), null);
      assert.match(await earlier.locator('summary').textContent(), /Earlier · 1/);
      assert.equal(await page.locator('[data-review-row]:visible').count(), 2);
      await earlier.locator('summary').click();
      assert.ok(await page.locator('[data-review-row="earlier"]').isVisible());
      await earlier.locator('summary').click();
      await page.locator('[data-review-row="review1"] [data-picker-btn]').click();
      await page.locator('[data-picker-search]').fill('Dining');
      await page.locator('[data-picker-item]').first().click();
      await page.waitForFunction(() => !document.querySelector('[data-review-row="review1"]'));
      assert.match(await page.locator('#moneyReviewTitle').textContent(), /1/);
      assert.match(await page.locator('[data-money-review]').first().textContent(), /1/);
      await page.locator('[data-review-apply]').click();
      assert.equal(await page.locator('[data-review-row]:visible').count(), 0);
      assert.match(await page.locator('[data-review-earlier] summary').textContent(), /Earlier · 1/);
      assert.match(await page.locator('[data-money-review]').first().textContent(), /0/);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !window.LifeLedgerMoneyUI._ui.sheetHost);
      const fixedCard = page.locator('[data-module="money-fixed"]');
      assert.match(await fixedCard.textContent(), /No confirmed items yet/);
      assert.ok(await page.locator('[data-tx-row][data-id="known"] .is-logo img').evaluate(img => img.complete && img.naturalWidth > 0));
      await page.locator('[data-tx-row][data-id="known"]').click();
      assert.equal(await page.locator('[name="merchantName"]').inputValue(), 'Old AI shop');
      await page.locator('[name="merchantName"]').fill('My shop');
      await page.locator('[data-edit-form] button[type="submit"]').click();
      assert.match(await page.locator('[data-tx-row][data-id="known"]').textContent(), /My shop/);
      await page.locator('[data-tx-row][data-id="known"]').click();
      await page.locator('[name="merchantName"]').fill('');
      await page.locator('[data-edit-form] button[type="submit"]').click();
      assert.match(await page.locator('[data-tx-row][data-id="known"]').textContent(), /Joybuy/);
      await page.locator('[data-money-settings]').first().click();
      const income = page.locator('[data-source-toggle][data-source-kind="income"]');
      assert.equal(await income.getAttribute('aria-checked'), 'true');
      await income.click();
      assert.equal(await income.getAttribute('aria-checked'), 'false');
      const subscription = page.locator('[data-source-toggle][data-source-kind="subscription"]');
      await subscription.click();
      assert.equal(await subscription.getAttribute('aria-checked'), 'true');
      assert.equal(await page.evaluate(() => JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem('life-ledger-preview-demo-showcase-v1')).ledger.recurring.length), 0);
      assert.equal(await page.evaluate(() => window.LifeLedgerLedger.autoPostDueMonthlyRecurring(JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem('life-ledger-preview-demo-showcase-v1')).ledger)), null);
      await page.locator('#moneySheetRoot [data-close-sheet]').last().click();
      await page.waitForFunction(() => !window.LifeLedgerMoneyUI._ui.sheetHost);
      assert.ok(await page.locator('[data-income-kind="other"]').isVisible());
      assert.ok(await page.locator('.money-page').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      if (mac) {
        assert.equal(await page.locator('html.ll-mac').count(), 1);
        assert.equal(await page.locator('.ll-drag').count(), 1);
        await page.locator('[data-month="-1"]').click();
        await page.keyboard.press('m');
        await page.waitForSelector('#moneySheetRoot form.money-sheet-form');
        await page.keyboard.press('Escape');
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); server.kill(); }
});
