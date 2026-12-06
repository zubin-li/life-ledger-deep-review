import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prepare } from '../scripts/android-prepare.mjs';
import { hasPlaywright, playwrightRoot } from './playwright-resolve.mjs';

let dist, server, browser;
const url = 'http://127.0.0.1:5320/index.html';
before(async () => {
  if (!hasPlaywright) return;
  dist = await mkdtemp(join(tmpdir(), 'll-android-batch-b-'));
  await prepare(dist);
  server = spawn('python3', ['-m', 'http.server', '5320', '--bind', '127.0.0.1'], { cwd: dist, stdio: 'ignore' });
  const { chromium } = await import(join(playwrightRoot, 'index.mjs'));
  browser = await chromium.launch();
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(url)).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
});
after(async () => { await browser?.close(); server?.kill(); if (dist) await rm(dist, { recursive: true, force: true }); });

async function open(t, { fresh = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce', locale: 'en-GB' });
  t.after(() => context.close());
  await context.addInitScript(({ fresh }) => {
    if (!fresh) localStorage.setItem('life-ledger-android-onboarded-v1', '1');
    localStorage.setItem('life-ledger-language', 'en');
    window.__nativeBack = [];
    window.__export = { target: 'previous backup', chunks: [], failChunk: 0, mismatch: false };
    window.__TAURI__ = { core: { invoke: async () => ({}) } };
    window.LifeLedgerAndroidBackup = {
      setBackEnabled: enabled => { window.__nativeBack.push(enabled); },
      getRingerMode: async () => ({ silent: true }),
      setSystemBars: async dark => { window.__systemBarsDark = dark; },
      pickImport: async () => ({ cancelled: true }),
      pickExport: async () => ({ uri: 'content://fixture' }),
      openWrite: async () => { window.__export.chunks = []; return { handle: 1 }; },
      writeChunk: async (handle, data) => {
        const e = window.__export;
        if (e.failChunk === e.chunks.length + 1) throw Error('chunk failed');
        e.chunks.push(data);
        return { written: atob(data).length };
      },
      closeWrite: async (handle, length, checksum) => {
        const e = window.__export;
        if (length == null) return {};
        e.target = e.chunks.join('');
        return { length: e.mismatch ? length + 1 : length, checksum: e.mismatch ? 'wrong' : checksum };
      },
    };
  }, { fresh });
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.LifeLedgerAndroidCore && window.LifeLedgerAndroidFace);
  if (!fresh) { await page.evaluate(() => window.LifeLedgerAndroidFace.dismissSplash()); await page.locator('#androidTopbar').waitFor(); }
  return page;
}
const opts = { skip: !hasPlaywright, timeout: 30000 };

test('B2 daily timeline arrows change the calendar month and return to it', opts, async t => {
  const page = await open(t);
  await page.evaluate(() => { window.LifeLedgerAndroidCore.switchToView('timeline'); window.LifeLedgerAndroidFace.sync(); });
  const label = page.locator('#androidPeriodLabel');
  await page.locator('#androidPeriodPill').waitFor({ state: 'visible' });
  const initial = await label.textContent();
  await page.locator('#androidPeriodPrev').click();
  await page.waitForFunction(initial => document.querySelector('#androidPeriodLabel').textContent !== initial, initial);
  assert.equal(await page.locator('.a-cal-month').textContent(), await label.textContent());
  await page.locator('#androidPeriodNext').click();
  await page.waitForFunction(initial => document.querySelector('#androidPeriodLabel').textContent === initial, initial);
  assert.equal(await page.locator('.a-cal-month').textContent(), initial);
});

test('B3/B4 calendar fits seven columns at 360px with large type', opts, async t => {
  const page = await open(t);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => {
    // Same path as the in-app setting: persisted prefs, re-applied on every sync.
    localStorage.setItem('life-ledger-android-display-v1', JSON.stringify({ fontScale: 'large' }));
    window.LifeLedgerAndroidCore.switchToView('timeline'); window.LifeLedgerAndroidFace.sync();
  });
  await page.reload(); await page.locator('#androidTopbar').waitFor();
  await page.evaluate(() => { window.LifeLedgerAndroidCore.switchToView('timeline'); window.LifeLedgerAndroidFace.sync(); });
  await page.locator('.a-cal-grid').waitFor();
  const sizes = await page.evaluate(() => {
    const grid = document.querySelector('.a-cal-grid');
    const cells = [...grid.querySelectorAll('button')].map(e => e.getBoundingClientRect());
    const bounds = grid.getBoundingClientRect();
    return { columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
      fits: cells.every(c => c.left >= bounds.left - 1 && c.right <= bounds.right + 1),
      rootSize: parseFloat(getComputedStyle(document.documentElement).fontSize) };
  });
  assert.equal(sizes.columns, 7); assert.equal(sizes.fits, true); assert.ok(sizes.rootSize >= 19);
});

test('B23 timeline subpages share title and settings rule', opts, async t => {
  const page = await open(t);
  for (const view of ['timeline', 'week', 'review', 'longrange']) {
    await page.evaluate(view => { window.LifeLedgerAndroidCore.switchToView(view); window.LifeLedgerAndroidFace.sync(); }, view);
    await page.waitForFunction(() => document.querySelector('#androidPageTitle').textContent === 'History' && !document.querySelector('#androidSettingsBtn').hidden);
    assert.equal(await page.locator('#androidPageTitle').textContent(), 'History');
    assert.equal(await page.locator('#androidSettingsBtn').isVisible(), true);
  }
});
