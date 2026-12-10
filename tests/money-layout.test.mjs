import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let serial = 0;
function setup() {
  const host = { innerHTML: '', classList: { add() {} }, querySelector() { return null; }, querySelectorAll() { return []; } };
  const root = { crypto: { randomUUID: () => `sample-${++serial}` }, document: { querySelector: () => host, addEventListener() {} }, addEventListener() {}, dispatchEvent() {}, CustomEvent: class {}, localStorage: { getItem() { return null; } } };
  root.globalThis = root;
  for (const path of ['ledger-core.js', 'money-ui.js']) vm.runInNewContext(readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8'), root);
  const L = root.LifeLedgerLedger, UI = root.LifeLedgerMoneyUI;
  UI._testRoot = root;
  const ledger = L.normalize(null, { lang: 'en' });
  const id = slug => ledger.categories.find(c => c.defaultSlug === slug).id;
  const row = (date, slug, amountMinor, note, extra = {}) => ({ id: `row-${++serial}`, accountId: ledger.accounts[0].id, categoryId: id(slug), currency: 'EUR', date, amountMinor, note, ...extra });
  const text = (zh, en) => en;
  const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  return { L, UI, ledger, row, id, host, text, escape };
}
const plain = value => JSON.parse(JSON.stringify(value));

test('one recurring group rule covers essentials, cancellable subscriptions and overrides', () => {
  const { L, ledger, id } = setup();
  for (const [slug, note, expected] of [
    ['housing', 'Example Homes — Miete', 'fixed'],
    ['insurance', 'Sample Cover — Rechtsschutz', 'fixed'],
    ['health-insurance', 'AOK — Beitrag', 'fixed'],
    ['subscriptions', 'ChatGPT', 'subscription'],
    ['transport', 'Deutschlandticket', 'subscription'],
    ['transport', 'DB monthly ticket', 'subscription'],
    ['telecom', 'Sample Mobile', 'subscription'],
  ]) {
    const item = { id: 'template', categoryId: id(slug), note, amountMinor: -5000, currency: 'EUR' };
    assert.equal(L.recurringGroup(ledger, item), expected, note);
    const overridden = L.setRecurringGroup(ledger, item, expected === 'fixed' ? 'subscription' : 'fixed');
    assert.notEqual(L.recurringGroup(L.normalize(overridden), item), expected, `${note}: override survives normalize`);
  }
});

test('varying monthly essentials remain candidates and varying transport differs from a ticket', () => {
  const { L, ledger, row } = setup();
  ledger.transactions = [row('2026-10-10', 'housing', -60000, 'Example Homes — Miete'), row('2026-11-10', 'housing', -75000, 'Example Homes — Miete'),
    row('2026-10-10', 'transport', -4200, 'Metro Transport'), row('2026-11-10', 'transport', -8300, 'Metro Transport')];
  const candidates = L.detectRecurringCandidates(ledger, { today: '2026-12-09' });
  assert.equal(candidates.length, 2);
  for (const candidate of candidates) assert.equal(L.recurringGroup(ledger, candidate), 'fixed');
});

test('candidate preference survives confirmation, template normalization and backup merge', () => {
  const { L, ledger, row, id } = setup();
  ledger.transactions = [row('2026-10-10', 'subscriptions', -1200, 'Sample Service'), row('2026-11-10', 'subscriptions', -1200, 'Sample Service')];
  const candidate = L.detectRecurringCandidates(ledger, { today: '2026-12-09' })[0];
  assert.ok(candidate);
  const changed = L.setRecurringGroup(ledger, candidate, 'fixed');
  const confirmed = L.configureMoneySource(changed, { kind: 'subscription', transactionId: candidate.transactionIds.at(-1) });
  assert.equal(L.recurringGroup(confirmed, L.subscriptionSources(confirmed)[0]), 'fixed');
  const movedConfirmed = L.setRecurringGroup(confirmed, L.subscriptionSources(confirmed)[0], 'subscription');
  assert.equal(L.recurringGroup(L.normalize(movedConfirmed), L.subscriptionSources(movedConfirmed)[0]), 'subscription');
  const merged = L.mergeLedgerForBackup(ledger, confirmed);
  assert.equal(L.recurringGroup(merged, L.subscriptionSources(merged)[0]), 'fixed');
  const template = { id: 'manual-source', label: 'Sample Cover', accountId: ledger.accounts[0].id, categoryId: id('insurance'), amountMinor: -3000, currency: 'EUR', expenseGroup: 'subscription' };
  ledger.recurring = [template];
  assert.equal(L.normalize(ledger).recurring[0].expenseGroup, 'subscription');
  const moved = L.setRecurringGroup(ledger, template, 'fixed');
  assert.equal(moved.recurring[0].expenseGroup, 'fixed');
});

test('income breakdown groups categories, ranks fictional payers and isolates refunds and transfers', () => {
  const { L, ledger, row, id } = setup();
  ledger.transactions = [
    row('2026-11-10', 'salary', 200000, 'Sample Employer'),
    row('2026-11-11', 'salary', 10000, 'Example Employer'),
    row('2026-11-12', 'other-income', 2000, 'Sample Reward'),
    row('2026-11-13', 'shopping', 3000, 'Example Store — refund'),
    row('2026-11-14', 'other-income', 99999, 'Own account', { transfer: true }),
    row('2026-11-14', 'other-income', 99999, 'Own account', { accountTransfer: true }),
    row('2026-10-10', 'salary', 55555, 'Other Month'),
    row('2026-11-14', 'salary', 99999, 'Foreign', { currency: 'USD' }),
  ];
  const groups = L.incomeBreakdown(ledger, '2026-11');
  assert.equal(groups.length, 3);
  assert.equal(groups[0].categoryId, id('salary'));
  assert.equal(groups[0].amountMinor, 210000);
  assert.deepEqual(plain(groups[0].payers.map(p => p.name)), ['Sample Employer', 'Example Employer']);
  assert.equal(groups.find(g => g.categoryId === 'refunds').amountMinor, 3000);
  assert.equal(L.moneyMonth(ledger, '2026-11').expenseMinor, -3000);
});

test('monthly category amounts change with selection; monthly averages include empty months', () => {
  const { L, ledger, row, id } = setup();
  ledger.transactions = [row('2026-09-10', 'housing', -60000, 'Sample Homes'), row('2026-11-10', 'housing', -90000, 'Sample Homes'), row('2026-11-10', 'groceries', -3000, 'Sample Grocer')];
  const sep = L.moneyMonthComparison(ledger, '2026-09').find(c => c.categoryId === id('housing'));
  const nov = L.moneyMonthComparison(ledger, '2026-11').find(c => c.categoryId === id('housing'));
  assert.equal(sep.amountMinor, 60000);
  assert.equal(nov.amountMinor, 90000);
  assert.equal(nov.averageMinor, 50000);
  assert.equal(nov.differenceMinor, 40000);
  assert.equal(L.moneyMonthComparison(ledger, '2026-10').find(c => c.categoryId === id('housing')).amountMinor, 0);
});

test('Money renders compact history, both breakdown faces and separate recurring blocks; hides empty account chips', () => {
  const { L, UI, ledger, row, host, text, escape } = setup();
  ledger.accounts.push({ ...ledger.accounts[0], id: 'used', name: 'Sample Bank' }, { ...ledger.accounts[0], id: 'empty', name: 'Empty Cash' });
  ledger.transactions = [row('2026-10-10', 'housing', -60000, 'Sample Homes', { accountId: 'used' }), row('2026-11-10', 'housing', -60000, 'Sample Homes', { accountId: 'used' })];
  const state = { ledger };
  const context = { state: () => state, text, escape, lang: () => 'en', locale: () => 'en-GB', monthName: () => 'November 2026', iso: () => '2026-11-20', save() {} };
  UI.render(host, context, { month: '2026-11', setMonth() {} });
  assert.equal(L.moneyAccounts(ledger).length, 1);
  assert.doesNotMatch(host.innerHTML, /data-money-account|money-daily|moneyDaily|data-history-category|data-history-range/);
  for (const module of ['money-overview', 'money-history', 'money-categories', 'money-fixed', 'money-subscriptions', 'money-list']) assert.ok(host.innerHTML.includes(`data-module="${module}"`), module);
  assert.match(host.innerHTML, /data-category-face="income"/);
  assert.doesNotMatch(host.innerHTML, /data-money-analysis|money-budget-off|Reference median/);
  assert.match(host.innerHTML, /<path class="spend" d="M/);
  state.ledger.transactions.push(row('2026-11-11', 'salary', 200000, 'Sample Employer'));
  UI.render(host);
  assert.match(host.innerHTML, /data-money-account="used"/);
  assert.doesNotMatch(host.innerHTML, /data-money-account="empty"/);
});

test('Review daily chart uses labelled axes and the fixed-cost switch changes the series', () => {
  const { UI, ledger, row, host, text, escape } = setup();
  ledger.transactions = [row('2026-11-10', 'housing', -60000, 'Example Homes'), row('2026-11-11', 'groceries', -2500, 'Sample Grocer')];
  const listeners = new Map(), chartOptions = [];
  const chartEl = {};
  const toggle = { addEventListener(name, fn) { listeners.set(name, fn); }, focus() {} };
  host.querySelector = selector => selector === '.money-review-daily-chart' ? chartEl : selector === '[data-review-toggle-fixed]' ? toggle : null;
  const root = UI._testRoot;
  // The VM sandbox receives only the browser surfaces the renderer needs.
  root.echarts = { init: () => ({ setOption(value) { chartOptions.push(value); }, on() {}, dispose() {} }) };
  root.getComputedStyle = () => ({ getPropertyValue: () => '#123456' });
  root.matchMedia = () => ({ matches: true });
  root.document.documentElement = { classList: { contains: () => false } };
  UI.renderReviewAnalysis(host, ledger, '2026-11', { text, escape, lang: 'en', locale: 'en-GB', today: '2026-12-09' });
  assert.equal(chartOptions[0].xAxis.name, 'Day of month');
  assert.equal(chartOptions[0].yAxis.name, 'EUR');
  assert.equal(chartOptions[0].animationDuration, 0);
  assert.equal(chartOptions[0].series[0].data[9].value, 0);
  listeners.get('click')();
  assert.equal(chartOptions[1].series[0].data[9].value, 600);
  assert.equal(chartOptions[1].series[0].data[10].value, 25);
});

test('Review analysis renders the selected category amounts and translated axes controls without Money initialization', () => {
  const { UI, ledger, row, host, text, escape } = setup();
  ledger.transactions = [row('2026-10-10', 'housing', -60000, 'Sample Homes'), row('2026-11-10', 'housing', -90000, 'Sample Homes')];
  const options = { text, escape, lang: 'en', locale: 'en-GB', today: '2026-12-09', onMonth() {} };
  UI.renderReviewAnalysis(host, ledger, '2026-10', options);
  assert.match(host.innerHTML, /October|2026-10/);
  assert.match(host.innerHTML, /600[.,]00/);
  UI.renderReviewAnalysis(host, ledger, '2026-11', options);
  assert.match(host.innerHTML, /900[.,]00/);
  assert.match(host.innerHTML, /Monthly average/);
  assert.match(host.innerHTML, /Difference/);
  assert.match(host.innerHTML, /data-review-toggle-fixed/);
  assert.match(host.innerHTML, /data-review-money-day="2026-11-30"/);
});
