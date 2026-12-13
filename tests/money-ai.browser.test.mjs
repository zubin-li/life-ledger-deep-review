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

test('AI tidy: device key → review → preview → apply checked row on web and Mac shell', { skip: !hasPlaywright }, async () => {
  const port = 5322;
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
      await page.addInitScript(() => {
        const nativeFetch = window.fetch;
        window.fetch = async (url, init) => {
          if (url === 'https://api.deepseek.com/models') return { ok: true, json: async () => ({ data: [{ id: 'deepseek-flash' }, { id: 'deepseek-v4-pro' }] }) };
          if (url !== 'https://api.deepseek.com/chat/completions') return nativeFetch(url, init);
          const sent = JSON.parse(JSON.parse(init.body).messages[1].content);
          window.__aiSent = init.body;
          const items = sent.items.map(item => ({ id: item.id, name: 'Example Zentrum GmbH', category: 'dining' }));
          return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ items }) } }] }) };
        };
      });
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
        const state = JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem(key)), L = window.LifeLedgerLedger;
        const ledger = L.normalize(null), categoryId = ledger.categories.find(c => c.defaultSlug === 'other').id;
        ledger.transactions = ['a', 'b'].map(id => ({ id, note: id === 'a' ? 'PAYPAL *Example Zentrum GmbH — ref 4029357733' : 'Example Halle GmbH — ref 4029357733', amountMinor: -1500, date: '2026-12-01', currency: 'EUR', accountId: ledger.accounts[0].id, categoryId, source: 'import', categoryReason: 'fallback: no matching category rule' }));
        state.ledger = ledger; (window.LifeLedgerStateStore ?? localStorage).setItem(key, JSON.stringify(state));
      });
      await page.reload({ waitUntil: 'load' });
      await openView(page, 'ledger');
      await page.locator('[data-money-settings]').first().click();
      assert.equal(await page.locator('[data-ai-key]').getAttribute('type'), 'password');
      // No default provider: saving a key alone is refused until a provider is chosen.
      await page.locator('[data-ai-key]').fill('synthetic-device-key');
      await page.locator('[data-ai-key-form] button[type=submit]').click();
      await page.waitForFunction(() => document.querySelector('[data-ai-status]')?.textContent.includes('Choose a provider'));
      await page.locator('[data-ai-preset]').selectOption('deepseek');
      assert.equal(await page.locator('[data-ai-endpoint]').inputValue(), 'https://api.deepseek.com');
      assert.equal(await page.locator('[data-ai-model]').inputValue(), 'deepseek-flash');
      await page.locator('[data-ai-key-form] button[type=submit]').click();
      await page.locator('[data-ai-test]').click();
      await page.waitForFunction(() => document.querySelector('[data-ai-status]')?.textContent.includes('lists 2 models'));
      assert.equal(await page.locator('[data-ai-models] option').count(), 2);
      await page.locator('#moneySheetRoot [data-close-sheet]').last().click();
      await page.locator('[data-money-review]').first().click();
      await page.locator('[data-ai-suggest]').click();
      await page.waitForSelector('[data-ai-apply]');
      assert.equal(await page.locator('[data-ai-row]').count(), 2);
      await page.locator('[data-ai-selected="1"]').uncheck();
      await page.locator('[data-ai-apply]').click();
      const state = await page.evaluate(() => JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem('life-ledger-preview-demo-showcase-v1')));
      assert.equal(state.ledger.transactions[0].displayName, 'Example Zentrum GmbH');
      assert.equal(state.ledger.transactions[0].note, 'PAYPAL *Example Zentrum GmbH — ref 4029357733');
      assert.equal(Object.values(state.ledger.meta.merchantNames).length, 1);
      assert.equal(state.ledger.transactions[1].displayName, undefined);
      assert.ok(!JSON.stringify(state).includes('synthetic-device-key'));
      assert.ok(!(await page.evaluate(() => window.__aiSent)).includes('4029357733'));
      await page.locator('[data-money-review]').first().click();
      assert.equal(await page.locator('[data-review-row]').count(), 1);
      assert.equal(await page.locator('[data-review-row="a"]').count(), 0);
      assert.ok(await page.locator('.money-sheet').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); server.kill(); }
});
