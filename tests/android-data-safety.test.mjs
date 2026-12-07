import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const sinkCode = app.slice(app.indexOf('const androidCrcTable ='), app.indexOf('async function androidReadSource'));

function sinkHarness({ corrupt = '', failChunk = 0 } = {}) {
  let target = 'previous backup', count = 0, staging = [];
  const context = vm.createContext({
    window: {
      LifeLedgerMediaBackup: { STREAM_CHUNK_BYTES: 4 },
      LifeLedgerAndroidBackup: {
        openWrite: async () => ({ handle: 1 }),
        writeChunk: async (_handle, data) => {
          if (++count === failChunk) throw Error('failed chunk');
          const bytes = Buffer.from(data, 'base64'); staging.push(bytes);
          return { written: bytes.length };
        },
        closeWrite: async (_handle, length, checksum) => {
          if (length === undefined) { staging = []; return {}; }
          target = Buffer.concat(staging).toString();
          assert.equal(length, 9); assert.equal(checksum, '3421780262'); // Standard CRC32 check vector.
          return { length: corrupt === 'length' ? length - 1 : length, checksum: corrupt === 'crc' ? '1' : checksum };
        },
      },
    },
    bytesToBase64: b => Buffer.from(b).toString('base64'),
  });
  vm.runInContext(sinkCode, context);
  return { open: () => context.androidWriteSink('content://fixture'), target: () => target };
}

test('A2 Android export checks the standard CRC32 vector and length before reporting success', async () => {
  for (const corrupt of ['', 'crc', 'length']) {
    const h = sinkHarness({ corrupt }), sink = await h.open();
    await sink.write(new TextEncoder().encode('123456789'));
    if (corrupt) await assert.rejects(sink.close(), /backup-verification-failed/);
    else { await sink.close(); assert.equal(h.target(), '123456789'); }
  }
});

test('A2 abort after a failed second chunk leaves the destination intact', async () => {
  const h = sinkHarness({ failChunk: 2 }), sink = await h.open();
  await assert.rejects(sink.write(new TextEncoder().encode('123456789')), /failed chunk/);
  await sink.abort();
  assert.equal(h.target(), 'previous backup');
});

test('A5 Android has no synthetic browser history and keyboard delegates to handleBack', async () => {
  const face = await readFile(new URL('../public/android-face.js', import.meta.url), 'utf8');
  assert.doesNotMatch(face, /history\.pushState/);
  assert.match(face, /if \(handleBack\(\)\) e\.preventDefault\(\)/);
});

test('A8 shared merchant glyphs preserve desktop brand naming and clean repeated notes', async () => {
  const context = vm.createContext({});
  vm.runInContext(await readFile(new URL('../public/ledger-core.js', import.meta.url), 'utf8'), context);
  vm.runInContext(await readFile(new URL('../public/money-merchant.js', import.meta.url), 'utf8'), context);
  const ledger = context.LifeLedgerLedger.normalize();
  const merchant = context.LifeLedgerMoneyMerchant.merchantOf(ledger, 'LIDL — LIDL', ledger.categories[0].id);
  assert.equal(merchant.name, 'Lidl');
  assert.match(merchant.icon, /money-ico is-brand/);
  assert.equal(context.LifeLedgerMoneyMerchant.merchantOf(ledger, 'Custom — Custom', '', false).name, 'Custom');
});

test('A1 actual Android restore aborts before mutation and rolls back records on media failure', async () => {
  const safetyKey = 'life-ledger-restore-safety-v1';
  const stored = new Map();
  let rejectSafety = false;
  const context = vm.createContext({
    state: { habits: [], logs: {}, ledger: { transactions: [{ id: 'old' }] }, meta: { updatedAt: 123 } },
    androidDemoActive: false, selectedAnalyticsHabitIds: [], RESTORE_SAFETY_KEY: safetyKey, RESTORE_SAFETY_VERSION: 1,
    window: {},
    localStorage: {
      getItem: key => stored.get(key) || null,
      setItem: (key, value) => { if (rejectSafety && key === safetyKey) throw Error('quota'); stored.set(key, value); },
      removeItem: key => stored.delete(key),
    },
    cloneData: structuredClone,
    importedPayload: raw => ({ data: raw }),
    isRecord: value => value !== null && typeof value === 'object' && !Array.isArray(value),
    encodeBackupPreferences: () => ({ version: 1, values: {} }),
    decodeBackupPreferences: value => value,
    restoreBackupPreferences: () => false,
    keepCloudWallMedia() {}, renderAll() {}, showToast() {}, tr: value => value, $: () => null,
    isAndroidAppFace: () => true, cloudMode: false,
    console: { warn() {} },
    photoMemories: { restorePhoto: async () => { throw Error('media read failed'); } },
  });
  context.saveState = () => stored.set('life-ledger-v1', JSON.stringify(context.state));
  const snapshot = app.slice(app.indexOf('function createRestoreSafetySnapshot('), app.indexOf('/* life-ledger-backup-preferences-end */'));
  const undo = app.slice(app.indexOf('function undoLastRestore()'), app.indexOf('async function installApp()'));
  // Web/Mac cloud: undo must bump updatedAt and push, or the next pull restores the undone backup.
  assert.match(undo, /saveState\(\{ immediate: true, preserveUpdatedAt: !cloudMode \}\)/);
  const restore = app.slice(app.indexOf('  applyAndroidImport: async preview => {'), app.indexOf('  clearAllLocalData:')).trim().replace('applyAndroidImport:', 'globalThis.apply =').replace(/,$/, ';');
  vm.runInContext(`${snapshot}\n${undo}\n${restore}`, context);
  context.saveState();
  const before = stored.get('life-ledger-v1');
  const candidate = { scope: 'all', data: { habits: [], logs: {}, ledger: { transactions: [] } } };
  rejectSafety = true;
  await assert.rejects(context.apply({ candidate }), /quota/);
  assert.equal(JSON.stringify(context.state), before);
  rejectSafety = false;
  await context.apply({ candidate });
  assert.equal(context.state.ledger.transactions.length, 0);
  assert.equal(context.undoLastRestore(), true);
  assert.equal(stored.get('life-ledger-v1'), before);
  await assert.rejects(context.apply({ candidate, media: { entries: [{ photo: { date: '2026-12-01' }, blob: {} }] } }), /restore-rolled-back/);
  assert.equal(stored.get('life-ledger-v1'), before);
});
