import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prepare } from '../scripts/android-prepare.mjs';
import { hasPlaywright, playwrightRoot } from './playwright-resolve.mjs';

let dist, server, browser;
const url = 'http://127.0.0.1:5319/index.html';
before(async () => {
  if (!hasPlaywright) return;
  dist = await mkdtemp(join(tmpdir(), 'll-android-batch-a-'));
  await prepare(dist);
  server = spawn('python3', ['-m', 'http.server', '5319', '--bind', '127.0.0.1'], { cwd: dist, stdio: 'ignore' });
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

// A1: exercise actual bridge, storage failures and post-swap media failures.
test('A1 restore requires safety copy, supports undo and rolls records back on media failure', opts, async t => {
  const page = await open(t);
  const result = await page.evaluate(async () => {
    const c = window.LifeLedgerAndroidCore;
    const tx = c.addLedgerTransaction({ date: c.getTodayIso(), amountMinor: -100, note: 'Before restore', currency: 'EUR', categoryId: c.getLedger().categories.find(x => !x.isGroup && x.kind === 'expense').id });
    const before = structuredClone(c.getState());
    const candidate = { scope: 'all', data: structuredClone(before) };
    candidate.data.ledger.transactions = [];
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k, v) { if (k === 'life-ledger-restore-safety-v1') throw Error('quota'); return set.call(this, k, v); };
    let quotaRejected = false;
    try { await c.applyAndroidImport({ candidate }); } catch { quotaRejected = true; }
    Storage.prototype.setItem = set;
    const quotaIntact = c.getLedger().transactions.some(x => x.id === tx.id);
    Object.assign(c.getState(), structuredClone(before));
    await c.applyAndroidImport({ candidate });
    const swapped = c.getLedger().transactions.length === 0;
    const undo = c.undoLastRestore?.();
    const undone = c.getLedger().transactions.some(x => x.id === tx.id);
    const savePhoto = window.LifeLedgerSplashMedia.restoreFromBackup;
    window.LifeLedgerSplashMedia.restoreFromBackup = async () => { throw Error('media read failed'); };
    const storedBefore = localStorage.getItem('life-ledger-v1');
    let mediaError = '';
    try { await c.applyAndroidImport({ candidate, media: { entries: [{ photo: { date: '__splash_image__' }, blob: new Blob(['bad']) }] } }); } catch (e) { mediaError = e.message; }
    window.LifeLedgerSplashMedia.restoreFromBackup = savePhoto;
    return { quotaRejected, quotaIntact, swapped, undo, undone, mediaError, rolledBack: c.getLedger().transactions.some(x => x.id === tx.id), storedEqual: storedBefore === localStorage.getItem('life-ledger-v1') };
  });
  assert.equal(result.quotaRejected, true);
  assert.equal(result.quotaIntact, true);
  assert.equal(result.swapped, true);
  assert.equal(result.undo, true);
  assert.equal(result.undone, true);
  assert.match(result.mediaError, /restore-rolled-back/);
  assert.equal(result.rolledBack, true);
  assert.equal(result.storedEqual, true);
});

test('A2 failed chunks and CRC/length mismatch never mark export successful', opts, async t => {
  const page = await open(t);
  const result = await page.evaluate(async () => {
    const c = window.LifeLedgerAndroidCore;
    c.getState().logs[c.getTodayIso()] = { note: 'x'.repeat(150000) };
    localStorage.setItem('life-ledger-android-last-backup', 'before');
    window.__export.failChunk = 2;
    let chunkRejected = false;
    try { await c.exportAndroidBackup(); } catch { chunkRejected = true; }
    const preserved = window.__export.target === 'previous backup';
    const firstStamp = localStorage.getItem('life-ledger-android-last-backup');
    window.__export.failChunk = 0;
    window.__export.mismatch = true;
    let mismatchRejected = false;
    try { await c.exportAndroidBackup(); } catch { mismatchRejected = true; }
    const secondStamp = localStorage.getItem('life-ledger-android-last-backup');
    window.__export.mismatch = false;
    await c.exportAndroidBackup();
    return { chunkRejected, preserved, firstStamp, mismatchRejected, secondStamp, success: localStorage.getItem('life-ledger-android-last-backup') !== 'before' };
  });
  assert.deepEqual(result, { chunkRejected: true, preserved: true, firstStamp: 'before', mismatchRejected: true, secondStamp: 'before', success: true });
});

test('A3 saved transaction add/delete and restore persist with RAF suspended', opts, async t => {
  const page = await open(t);
  assert.deepEqual(await page.evaluate(async () => {
    window.requestAnimationFrame = () => 0;
    const c = window.LifeLedgerAndroidCore;
    const tx = c.addLedgerTransaction({ date: c.getTodayIso(), amountMinor: -123, note: 'Durable', currency: 'EUR', categoryId: c.getLedger().categories.find(x => !x.isGroup && x.kind === 'expense').id });
    const stored = () => JSON.parse(localStorage.getItem('life-ledger-v1')).ledger.transactions;
    const added = stored().some(x => x.id === tx.id);
    c.removeLedgerTransaction(tx.id);
    const removed = !stored().some(x => x.id === tx.id);
    const candidate = { scope: 'all', data: structuredClone(c.getState()) };
    candidate.data.ledger.transactions.push(tx);
    await c.applyAndroidImport({ candidate });
    return { added, removed, restored: stored().some(x => x.id === tx.id) };
  }), { added: true, removed: true, restored: true });
});

test('A4 today entry follows midnight while explicitly selected past date remains', opts, async t => {
  const page = await open(t);
  for (const [chosen, expected] of [['2026-11-30', '2026-12-01'], ['2026-11-29', '2026-11-29']]) {
    await page.evaluate(date => { window.LifeLedgerAndroidCore.getTodayIso = () => '2026-11-30'; window.LifeLedgerAndroidFace.openKeypadSheet({ date }); }, chosen);
    await page.locator('[data-kp-key="5"]').click();
    await page.evaluate(() => { window.LifeLedgerAndroidCore.getTodayIso = () => '2026-12-01'; });
    await page.locator('#androidKpSubmit').click();
    assert.equal(await page.evaluate(() => window.LifeLedgerAndroidCore.getLedger().transactions.at(-1).date), expected);
  }
});

test('A5 native back leaves no history guards and immediately disables interception on Today', opts, async t => {
  const page = await open(t);
  assert.deepEqual(await page.evaluate(() => {
    const f = window.LifeLedgerAndroidFace;
    const before = history.length;
    f.openKeypadSheet();
    const open = window.__nativeBack.at(-1);
    const handled = f.handleBack();
    return { unchanged: history.length === before, open, handled, enabled: window.__nativeBack.at(-1), next: f.handleBack() };
  }), { unchanged: true, open: true, handled: true, enabled: false, next: false });
});

test('A6 Android reminder finishes without serviceWorker.ready and says when app opens', opts, async t => {
  const page = await open(t);
  assert.equal(await page.evaluate(async () => {
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: new Promise(() => {}) } });
    Object.defineProperty(window, 'Notification', { configurable: true, value: Object.assign(function() {}, { permission: 'granted' }) });
    window.LifeLedgerAndroidCore.setReminderSettings({ enabled: true, time: '00:00', lastSent: '' });
    return Promise.race([maybeSendDailyReminder().then(() => true), new Promise(r => setTimeout(() => r(false), 200))]);
  }), true);
  await page.evaluate(() => window.LifeLedgerAndroidFace.openSettings());
  await page.locator('#androidSetReminderBtn').click();
  assert.match(await page.locator('#androidSheetBody').innerText(), /open the app/i);
});

test('A7 Currency settings updates default and multi-currency without opening bank import', opts, async t => {
  const page = await open(t);
  await page.evaluate(() => window.LifeLedgerAndroidFace.openSettings());
  await page.locator('#androidSetCurrencyBtn').click();
  assert.equal(await page.locator('#androidBankImportBtn').count(), 0);
  await page.locator('#androidCurrencySelect').selectOption('USD');
  await page.locator('#androidMultiCurrency').uncheck();
  await page.locator('#androidMultiCurrency').check();
  await page.locator('#androidCurrencySave').click();
  assert.deepEqual(await page.evaluate(() => { const s = window.LifeLedgerAndroidCore.getLedger().settings; return [s.defaultCurrency, s.perEntryCurrency]; }), ['USD', true]);
});

async function ledgerFixture(page) {
  await page.evaluate(() => {
    const c = window.LifeLedgerAndroidCore, L = window.LifeLedgerLedger;
    const l = c.getLedger(), cat = l.categories.find(c => c.defaultSlug === 'groceries');
    const base = { accountId: l.accounts[0].id, categoryId: cat.id, currency: 'EUR', amountMinor: -299, source: 'import' };
    l.transactions = [
      { ...base, id: 'lidl', date: c.getTodayIso(), note: 'LIDL — LIDL' },
      { ...base, id: 'fixed', recurringId: 'rec', date: c.getTodayIso(), note: 'PAYPAL *JOYBUY 10667788' },
      ...[0, 1, 2].map((offset, i) => {
        const d = new Date(`${c.getTodayIso().slice(0, 7)}-01T12:00:00`); d.setMonth(d.getMonth() - offset);
        const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
        return { ...base, id: `cand-${i}`, date, note: 'PAYPAL *JOYBUY 10667788' };
      }),
    ];
    c.commitLedger(l); c.switchToView('ledger');
    window.LifeLedgerAndroidFace.setMoneyMonth(c.getTodayIso().slice(0, 7));
  });
  await page.locator('[data-tx-id="lidl"]').waitFor();
}

test('A8 ledger list and detail share desktop merchant names and brand icons', opts, async t => {
  const page = await open(t); await ledgerFixture(page);
  assert.equal(await page.locator('[data-tx-id="lidl"] .a-tx-title').innerText(), 'Lidl');
  assert.equal(await page.locator('[data-tx-id="lidl"] .money-ico.is-brand').count(), 1);
  await page.locator('[data-tx-id="fixed"]').click();
  assert.equal(await page.locator('.a-sub-detail-title').innerText(), 'Joybuy');
  assert.equal(await page.locator('.a-sub-detail-card .money-ico').count(), 1); // Joybuy uses the same category fallback as desktop.
  assert.doesNotMatch(await page.locator('.a-sub-detail-card').innerText(), /PAYPAL|10667788| — /);
});

test('final review: fresh account first entry keeps its category; manual notes keep the user words', opts, async t => {
  const page = await open(t);
  const r = await page.evaluate(() => {
    const c = window.LifeLedgerAndroidCore;
    const cat = c.getLedger().categories.find(x => !x.isGroup && x.kind === 'expense');
    const tx = c.addLedgerTransaction({ date: c.getTodayIso(), amountMinor: -250, note: 'Lidl 买苹果 2kg', currency: 'EUR', categoryId: cat.id });
    c.switchToView('ledger');
    return { id: tx.id, known: c.getLedger().categories.some(x => x.id === tx.categoryId && x.id === cat.id) };
  });
  assert.equal(r.known, true);
  await page.locator(`[data-tx-id="${r.id}"] .a-tx-title`).waitFor();
  assert.equal(await page.locator(`[data-tx-id="${r.id}"] .a-tx-title`).innerText(), 'Lidl 买苹果 2kg');
  // No note: the title is the category name, so the category pill is not repeated (desktop money-ui rule).
  const bare = await page.evaluate(() => { const c = window.LifeLedgerAndroidCore; const cat = c.getLedger().categories.find(x => !x.isGroup && x.kind === 'expense'); return c.addLedgerTransaction({ date: c.getTodayIso(), amountMinor: -100, note: '', currency: 'EUR', categoryId: cat.id }).id; });
  await page.evaluate(() => window.LifeLedgerAndroidCore.switchToView('ledger'));
  await page.locator(`[data-tx-id="${bare}"]`).waitFor();
  assert.equal(await page.locator(`[data-tx-id="${bare}"] .a-tx-cat-pill`).count(), 0);
  assert.equal(await page.locator(`[data-tx-id="${r.id}"] .a-tx-cat-pill`).count(), 1);
});

test('A9 detected subscription candidates add/link and dismiss with desktop keys', opts, async t => {
  const page = await open(t); await ledgerFixture(page);
  await page.locator('[data-cand-add]').first().waitFor();
  await page.locator('[data-cand-add]').first().click();
  assert.deepEqual(await page.evaluate(() => { const l = window.LifeLedgerAndroidCore.getLedger(); return [l.recurring.length, l.transactions.filter(x => x.id.startsWith('cand-')).every(x => !!x.recurringId)]; }), [1, true]);
  await page.evaluate(() => {
    const c = window.LifeLedgerAndroidCore, l = c.getLedger();
    l.recurring = []; l.transactions.forEach(x => delete x.recurringId); c.commitLedger(l);
  });
  const key = await page.locator('[data-cand-dismiss]').first().getAttribute('data-cand-dismiss');
  await page.locator('[data-cand-dismiss]').first().click();
  assert.equal(await page.evaluate(key => window.LifeLedgerAndroidCore.getLedger().meta.dismissedRecurringKeys.includes(key), key), true);
  await page.locator('[data-cand-add]').first().waitFor({ state: 'detached', timeout: 3000 });
  assert.equal(await page.locator('[data-cand-add]').count(), 0);
});

test('A10 imported/manual entries can edit/delete and fixed transactions remain read only', opts, async t => {
  const page = await open(t); await ledgerFixture(page);
  assert.equal(await page.locator('[data-tx-id="lidl"][data-tx-ro="0"] [data-tx-del]').count(), 1);
  assert.equal(await page.locator('[data-tx-id="fixed"] [data-tx-del]').count(), 0);
  await page.locator('[data-tx-id="lidl"] .a-tx-title').click();
  await page.locator('#androidKpNote').fill('Edited note');
  await page.locator('#androidKpSubmit').click();
  assert.equal(await page.evaluate(() => window.LifeLedgerAndroidCore.getLedger().transactions.find(x => x.id === 'lidl').note), 'Edited note');
  const manualId = await page.evaluate(() => {
    const c = window.LifeLedgerAndroidCore;
    return c.addLedgerTransaction({ date: c.getTodayIso(), amountMinor: -100, note: 'Manual entry', currency: 'EUR', categoryId: c.getLedger().categories.find(x => !x.isGroup && x.kind === 'expense').id }).id;
  });
  await page.locator(`[data-tx-id="${manualId}"] .a-tx-title`).click();
  await page.locator('#androidKpNote').fill('Edited manual');
  await page.locator('#androidKpSubmit').click();
  assert.equal(await page.evaluate(id => window.LifeLedgerAndroidCore.getLedger().transactions.find(x => x.id === id).note, manualId), 'Edited manual');
  await page.locator(`[data-tx-del="${manualId}"]`).click();
  assert.equal(await page.evaluate(id => window.LifeLedgerAndroidCore.getLedger().transactions.some(x => x.id === id), manualId), false);
});

test('A13 keyboard viewport keeps the sheet input in view and native icons follow theme', opts, async t => {
  const page = await open(t);
  await page.evaluate(() => window.LifeLedgerAndroidFace.openKeypadSheet());
  await page.locator('#androidKpNote').focus();
  const result = await page.evaluate(async () => {
    let centered = false;
    document.activeElement.scrollIntoView = options => { centered = options.block === 'center'; };
    Object.defineProperty(window.visualViewport, 'height', { configurable: true, value: 400 });
    window.visualViewport.dispatchEvent(new Event('resize'));
    await new Promise(resolve => requestAnimationFrame(resolve));
    return { centered, height: document.documentElement.style.getPropertyValue('--a-visual-viewport-height') };
  });
  assert.deepEqual(result, { centered: true, height: '400px' });
  await page.evaluate(() => { window.LifeLedgerAndroidFace.closeSheet(); window.LifeLedgerAndroidCore.setThemeChoice('dark'); });
  await page.waitForFunction(() => window.__systemBarsDark === true);
  await page.evaluate(() => window.LifeLedgerAndroidCore.setThemeChoice('light'));
  await page.waitForFunction(() => window.__systemBarsDark === false);
});
