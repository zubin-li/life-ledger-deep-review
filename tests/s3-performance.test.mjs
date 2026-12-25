import { appSource, uiSource } from './helpers/app-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { focusSessionsIn } from '../core/model.js';

const read = file => readFileSync(new URL(`../${/^(ledger-core|habit-analytics|focus-timer|media-backup|health-import)\.js$/.test(file) ? "core" : "public"}/${file}`, import.meta.url), 'utf8');
const app = `${appSource()}\n${uiSource().replace(/^export /gm, '')}`;
const fn = name => {
  const start = app.indexOf(`function ${name}(`);
  return app.slice(start, app.indexOf('\n}', start) + 2);
};
function fixture() {
  let id = 0;
  const root = {};
  vm.runInNewContext(read('ledger-core.js'), { window: root, globalThis: root, crypto: { randomUUID: () => `s3-${++id}` } });
  const L = root.LifeLedgerLedger;
  const ledger = L.normalize(null);
  const expense = ledger.categories.find(c => c.kind === 'expense' && !c.isGroup);
  const draft = { accountId: ledger.accounts[0].id, categoryId: expense.id, amountMinor: -100, currency: 'EUR', date: '2026-11-02', note: 'fixture' };
  const state = { ledger };
  const context = {
    state, window: root, globalThis: root, currentLang: 'en', pageState: { currentLang: 'en', cursor: new Date(2026, 10, 15, 12) },
    syncGate: { shouldTouchUpdatedAt: () => false, afterLocalSave() {} },
    writeLocal() {}, requestPersistentStorage() {}, onSaveError(e) { throw e; }, notify() {},
  };
  vm.createContext(context);
  // The data core's save (core/store.js), run against this fixture's state.
  vm.runInContext(fn('save'), context);
  context.saveState = context.save;
  return { L, state, draft, context };
}

test('S3 cached reads stay fresh after quick entry, edit, import, delete, undo, backup and sync merge', () => {
  const { L, state, draft, context } = fixture();
  const amount = () => L.spendingTodayMinor(state.ledger, draft.date);
  const write = (ledger, expected) => { state.ledger = ledger; context.saveState(); assert.equal(amount(), expected); };
  L.withReadCache(() => {
    assert.equal(amount(), 0);
    const parsed = L.parseQuickEntry('-1 coffee', state.ledger, { today: draft.date, lang: 'en' });
    assert.ok(parsed.ok);
    const added = L.addTransaction(state.ledger, parsed.draft);
    write(added.ledger, 100);
    write(L.updateTransaction(state.ledger, added.transaction.id, { amountMinor: -250 }).ledger, 250);
    const imported = L.importGermanBankCsv('Datum;Verwendungszweck;Betrag\n02.11.2026;REWE;-3,00', state.ledger);
    assert.equal(imported.imported, 1);
    write(imported.ledger, 550);
    const removed = L.removeTransaction(state.ledger, added.transaction.id);
    write(removed.ledger, 300);
    write(L.restoreTransaction(state.ledger, removed.removed, removed.index), 550);
    const incoming = L.addTransaction(L.normalize(null), { ...draft, amountMinor: -400 }).ledger;
    write(L.mergeLedgerForBackup(state.ledger, incoming), 950);
    vm.runInContext(`${fn('validCloudApplicationPayload')}\n${fn('mergeRemoteCloudPayload')}`, context);
    const merged = context.mergeRemoteCloudPayload({ habits: [], logs: {}, ledger: incoming, revision: 3 }, { habits: [], logs: {} }, v => structuredClone(v), state.ledger);
    write(merged.ledger, 400);
    // Real saveState invalidation also covers writes that keep the same ledger identity.
    state.ledger.transactions[0].amountMinor = -725;
    context.saveState();
    assert.equal(amount(), 725);
  });
  state.ledger.transactions[0].amountMinor = -900;
  assert.equal(amount(), 900, 'cache cannot survive a render');
});

test('S3 normalizer remains a copy for writers; cache releases on exceptions and separates languages', () => {
  const { L, state } = fixture();
  L.withReadCache(() => {
    const cached = L.readNormalized(state.ledger);
    assert.equal(L.readNormalized(state.ledger), cached);
    const copy = L.normalize(cached);
    copy.settings.monthlyBudgetMinor = 123;
    assert.equal(cached.settings.monthlyBudgetMinor, 0);
    assert.notEqual(L.readNormalized(state.ledger, { lang: 'de' }), L.readNormalized(state.ledger, { lang: 'zh' }));
  });
  assert.throws(() => L.withReadCache(() => { L.readNormalized(state.ledger); throw Error('test'); }));
  assert.notEqual(L.readNormalized(state.ledger), L.readNormalized(state.ledger));
});

test('S3 daily rows equal old per-day calculation, including refund, transfer, foreign currency and focus minutes', () => {
  const { L, state, draft, context } = fixture();
  for (const patch of [{}, { amountMinor: 40 }, { amountMinor: -300, transfer: true }, { amountMinor: -600, currency: 'USD' }, { date: '2026-10-31' }, { date: '2026-11-30', amountMinor: -87 }]) {
    state.ledger = L.addTransaction(state.ledger, { ...draft, ...patch }).ledger;
  }
  state.focusSessions = [{ date: '2026-11-02', actualMinutes: 12.5 }, { date: '2026-11-02', actualMinutes: 0 }, { date: '2026-10-31', actualMinutes: 60 }];
  Object.assign(context, {
    ledgerViewMonthDates: () => Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`),
    dailyHabits: () => [], getLog: () => ({ completed: [], mood: 'calm' }), readData: () => state, focusSessionsIn,
  });
  vm.runInContext(`${fn('focusSessionMinutes')}\n${fn('focusSessionsBetween')}\n${fn('buildLedgerMonthDailyRows')}`, context);
  const rows = L.withReadCache(() => context.buildLedgerMonthDailyRows('2026-11'));
  assert.equal(rows.length, 30);
  for (const row of rows) {
    assert.equal(row.spendMinor, L.spendingTodayMinor(state.ledger, row.date));
    assert.equal(row.focusMinutes, context.focusSessionsBetween(row.date, row.date).reduce((sum, s) => sum + context.focusSessionMinutes(s), 0));
  }
  const history = L.moneyHistory(state.ledger, '12'), month = L.moneyMonth(state.ledger, '2026-11');
  assert.deepEqual(L.moneyMonthComparison(state.ledger, '2026-11', '12', { history, month }), L.moneyMonthComparison(state.ledger, '2026-11', '12'));
});

test('S3 lazy script loader shares concurrent and completed loads, retries failures and keeps offline URLs', async () => {
  const root = {}, scripts = [];
  const code = read('state-store.js');
  vm.runInNewContext(code.slice(code.indexOf('  const scriptLoads'), code.indexOf('  const DB_NAME')), {
    root, document: { createElement: () => ({ remove() {} }), head: { appendChild: s => scripts.push(s) } },
  });
  const one = root.LifeLedgerLoadScript('test.js');
  assert.equal(root.LifeLedgerLoadScript('test.js'), one);
  assert.equal(scripts.length, 1);
  scripts[0].onload(); await one;
  assert.equal(root.LifeLedgerLoadScript('test.js'), one);
  const fail = root.LifeLedgerLoadScript('retry.js'); scripts[1].onerror();
  await assert.rejects(fail);
  const retry = root.LifeLedgerLoadScript('retry.js'); scripts[2].onload(); await retry;
  const pending = root.LifeLedgerLoadMoney();
  scripts.slice(3).forEach(s => s.onload()); await pending;
  const html = read('index.html'), sw = read('sw.js');
  for (const src of [...scripts.slice(3).map(s => s.src), './vendor/sortable.min.js']) {
    assert.ok(sw.includes(`"${src}"`));
    assert.ok(!html.includes(`src="${src}"`));
  }
});

test('S3 version lookup keeps stable duplicate-date precedence without sorting or changing input', () => {
  const context = {}; vm.createContext(context); vm.runInContext(fn('versionFor'), context);
  const habit = { versions: [{ effectiveDate: '2026-10-01', id: 1 }, { effectiveDate: '2026-12-01', id: 2 }, { effectiveDate: '2026-10-01', id: 3 }] };
  for (const date of ['2026-01-01', '2026-10-02', '2026-12-30']) {
    assert.equal(context.versionFor(habit, date), [...habit.versions].filter(v => v.effectiveDate <= date).sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))[0]);
  }
  assert.deepEqual(habit.versions.map(v => v.id), [1, 2, 3]);
});

test('S3 Money waits for dependencies once and does not render after leaving the view', async () => {
  const code = read('ledger-ui.js');
  const start = code.indexOf('  let moneyLoading = null;');
  const end = code.indexOf('    const host =', start);
  let resolve, loads = 0, renders = 0, active = false;
  const root = { LifeLedgerLoadMoney: () => { loads++; return new Promise(r => resolve = r); } };
  const context = { root, document: { querySelector: () => active }, ctx: { toast: assert.fail } };
  vm.createContext(context);
  // Exercise the real early-return guard; replace only the full-page rendering below it.
  vm.runInContext(`${code.slice(start, end)} renders(); }`, Object.assign(context, { renders: () => renders++ }));
  context.render(); context.render();
  assert.equal(loads, 1); assert.equal(renders, 0);
  root.echarts = {}; root.BRAND_LOGOS = {}; root.LifeLedgerBankImport = {};
  resolve(); await Promise.resolve(); await Promise.resolve();
  assert.equal(renders, 0);
  active = true; context.render();
  assert.equal(renders, 1);
});

test('S3 cancelling Today edit during loading cannot reopen the editor', async () => {
  const code = read('today-cards.js');
  const start = code.indexOf('  let editRequest = 0;');
  const end = code.indexOf('    const wasEditing = editing;', start);
  let resolve, reads = 0;
  const context = {
    window: { LifeLedgerLoadScript: () => new Promise(r => resolve = r) },
    view: { classList: { contains: () => true } }, console,
    opened: () => reads++,
  };
  vm.createContext(context);
  vm.runInContext(`let editing = false;\n${code.slice(start, end)} opened(); }`, context);
  const pending = context.setEditing(true);
  await context.setEditing(false);
  context.window.Sortable = {};
  resolve(); await pending;
  assert.equal(reads, 0);
});
