import { appSource, uiSource, moneySource, markupGlobals } from "./helpers/app-source.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let serial = 0;
function setup() {
  const host = { innerHTML: '', classList: { add() {} }, querySelector() { return null; }, querySelectorAll() { return []; } };
  const root = { crypto: { randomUUID: () => `sample-${++serial}` }, document: { querySelector: () => host, addEventListener() {} }, addEventListener() {}, dispatchEvent() {}, CustomEvent: class {}, localStorage: { getItem() { return null; } } };
  root.globalThis = root;
  vm.runInNewContext(readFileSync(new URL('../core/ledger-core.js', import.meta.url), 'utf8'), root);
  Object.assign(root, markupGlobals);
  vm.runInNewContext(moneySource({ markup: true }), root);
  const L = root.LifeLedgerLedger, M = root.LifeLedgerMoneyModule;
  // The page body is React: render it to static markup in host.innerHTML (the old string renderer's output).
  const UI = { ...root.LifeLedgerMoneyUI,
    // Review "History analysis" (ui/views/MoneyPage.jsx ReviewAnalysis) as static markup.
    renderReviewAnalysis(target, ledger, ym, { text, lang, locale, onMonth, today, range = 'all' }) { target.innerHTML = M.html(M.createElement(M.ReviewAnalysis, { ledger, ym, text, lang, locale, onMonth, todayIso: today, initialRange: range })); },
    render(target, ctx, nav) { if (ctx) M.setContext(ctx); if (nav) M.setNav(nav); target.innerHTML = M.html(M.MoneyPage(M.pageModel())); return true; } };
  UI._testRoot = root;
  const ledger = L.normalize(null, { lang: 'en' });
  const id = slug => ledger.categories.find(c => c.defaultSlug === slug).id;
  const row = (date, slug, amountMinor, note, extra = {}) => ({ id: `row-${++serial}`, accountId: ledger.accounts[0].id, categoryId: id(slug), currency: 'EUR', date, amountMinor, note, ...extra });
  const text = (zh, en) => en;
  const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  return { L, UI, ledger, row, id, host, text, escape };
}
const plain = value => JSON.parse(JSON.stringify(value));

test('Round 4 April and October render unsigned refund rows, exact totals and actual fixed charges in zh/en/de', () => {
  for (const [index, lang, locale] of [[0, 'zh', 'zh-CN'], [1, 'en', 'en-GB'], [2, 'de', 'de-DE']]) {
    const { L, UI, ledger, row, host, escape } = setup();
    ledger.transactions = ['04', '10'].flatMap(month => [
      row(`2026-${month}-01`, 'housing', -70000, 'Example Homes — Miete'),
      row(`2026-${month}-02`, 'salary', 100003, 'Alex Muster'),
      row(`2026-${month}-03`, 'health', 7500, 'Example Clinic — reimbursement'),
      row(`2026-${month}-03`, 'education', 33800, 'Example University — refund'),
      row(`2026-${month}-03`, 'shopping', -10000, 'Kim Beispiel'),
    ]);
    const saved = L.configureMoneySource(ledger, { kind: 'subscription', transactionId: ledger.transactions[0].id });
    const state = { ledger: saved }, text = (...words) => words[index];
    for (const month of ['04', '10']) {
      UI.render(host, { state: () => state, text, escape, lang: () => lang, locale: () => locale, iso: () => '2026-12-10', monthName: () => `2026-${month}`, save() {} }, { month: `2026-${month}`, setMonth() {} });
      const monthData = L.moneyMonth(saved, `2026-${month}`);
      const overview = host.innerHTML.split('data-module="money-overview"')[1].split('</article>')[0];
      const face = host.innerHTML.split('data-category-face="income"')[1].split('</section>')[0];
      const fixed = host.innerHTML.split('data-module="money-fixed"')[1].split('</article>')[0];
      for (const amount of [100003, 38700, 61303, 41300, 70000, 10000]) assert.ok(overview.includes(L.formatMoney(amount, 'EUR', locale)), `${lang}: ${amount}`);
      assert.equal(monthData.expenseMinor, 38700);
      assert.ok(face.includes(L.formatMoney(100003, 'EUR', locale)));
      assert.doesNotMatch(face, /data-drill="refunds"/);
      assert.ok(fixed.includes(L.formatMoney(70000, 'EUR', locale)));
      const refunds = [...host.innerHTML.matchAll(/<li class="money-refund-row">(.*?)<\/li>/g)].map(m => m[1]);
      assert.equal(refunds.length, 2);
      assert.ok(refunds.every(html => !html.includes('money-cat-bar') && !html.includes('data-idx') && !html.includes('-€')));
      assert.match(fixed, /aria-haspopup="dialog"/);
    }
  }
});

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

test('income breakdown excludes refunds and matches overview including scoped account movements', () => {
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
  assert.equal(groups.length, 2);
  assert.equal(groups[0].categoryId, id('salary'));
  assert.equal(groups[0].amountMinor, 210000);
  assert.deepEqual(plain(groups[0].payers.map(p => p.name)), ['Sample Employer', 'Example Employer']);
  assert.equal(groups.some(g => g.categoryId === 'refunds'), false);
  assert.equal(groups.reduce((sum, g) => sum + g.amountMinor, 0), L.moneyMonth(ledger, '2026-11').incomeMinor);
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
  assert.doesNotMatch(host.innerHTML, /data-money-account|money-daily|moneyDaily|data-history-category/);
  assert.match(host.innerHTML, /data-history-range/);
  for (const module of ['money-overview', 'money-history', 'money-categories', 'money-fixed', 'money-subscriptions', 'money-list']) assert.ok(host.innerHTML.includes(`data-module="${module}"`), module);
  assert.match(host.innerHTML, /data-category-face="income"/);
  assert.doesNotMatch(host.innerHTML, /data-money-analysis|money-budget-off|Reference median/);
  assert.match(host.innerHTML, /<path class="spend" d="M/);
  state.ledger.transactions.push(row('2026-11-11', 'salary', 200000, 'Sample Employer'));
  UI.render(host);
  assert.match(host.innerHTML, /data-money-account="used"/);
  assert.doesNotMatch(host.innerHTML, /data-money-account="empty"/);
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
  assert.match(host.innerHTML, /<details class="money-review-compare">/);
  assert.doesNotMatch(host.innerHTML, /data-review-toggle-fixed|data-review-money-day|money-review-daily/);
});

test('confirmed fixed and subscription row tags agree with columns, including transit and phone overrides', () => {
  const { L, UI, ledger, row, id, host, text, escape } = setup();
  ledger.transactions = [row('2026-11-02', 'housing', -70000, 'Meadow Homes — Miete'), row('2026-11-03', 'health-insurance', -25000, 'Willow Krankenkasse'), row('2026-11-04', 'transport', -6300, 'River Transit — Deutschlandticket'), row('2026-11-05', 'insurance', -1900, 'Cedar Cover — Haftpflicht'), row('2026-11-06', 'insurance', -2000, 'Cedar Cover — Rechtsschutz'), row('2026-11-07', 'telecom', -1800, 'Quartz Mobile')];
  ledger.settings.subscriptionSources = ledger.transactions.map(tx => ({ ...tx, id: `source-${tx.id}`, label: tx.note, merchantKey: L.recurringMerchantGroupKey(tx.note), enabled: true }));
  const normalized = L.normalize(ledger);
  const coverSources = L.subscriptionSources(normalized).filter(s => s.label.startsWith('Cedar Cover'));
  const legal = normalized.transactions.find(tx => tx.note.includes('Rechtsschutz'));
  assert.equal(L.matchesSubscription(legal, coverSources[0]), false);
  assert.equal(L.matchesSubscription(legal, coverSources[1]), true);
  const movedPhone = L.setRecurringGroup(normalized, L.subscriptionSources(normalized).at(-1), 'fixed');
  assert.equal(L.recurringTxGroup(movedPhone, movedPhone.transactions.at(-1)), 'fixed');
  for (const tx of normalized.transactions) {
    const source = L.subscriptionSources(normalized).find(s => L.matchesSubscription(tx, s));
    assert.equal(L.recurringTxGroup(normalized, tx), L.recurringGroup(normalized, source));
    assert.equal(L.recurringTxGroup(normalized, tx), ['housing', 'health-insurance', 'insurance'].includes(normalized.categories.find(c => c.id === tx.categoryId).defaultSlug) ? 'fixed' : 'subscription');
  }
  const state = { ledger: normalized };
  UI.render(host, { state: () => state, text, escape, lang: () => 'en', locale: () => 'en-GB', iso: () => '2026-12-10', monthName: () => 'November 2026', save() {} }, { month: '2026-11', setMonth() {} });
  assert.match(host.innerHTML, /Rent · Fixed cost/);
  assert.match(host.innerHTML, /Phone &amp; internet · Subscription|Phone & internet · Subscription/);
  assert.match(host.innerHTML, /Actual charges in the selected month/);
  assert.doesNotMatch(host.innerHTML, /Monthly · Dec/);
  const css = readFileSync(new URL('../public/money.css', import.meta.url), 'utf8');
  assert.match(css, /\.money-recurring-name \{[^}]*overflow-wrap: normal; word-break: normal/);
  assert.match(css, /\.money-fixed-open \{[^}]*flex: 1 1 0/);
});

test('Round 2 coverage uses bank boundaries, preserves sparse months and marks the current month running', () => {
  const { L, UI, ledger, row, host, text, escape } = setup();
  UI._testRoot.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-10T12:00:00Z'])); }
    static now() { return Date.parse('2026-12-10T12:00:00Z'); }
  };
  ledger.accounts.push({ ...ledger.accounts[0], id: 'card', name: 'Sample Card', kind: 'credit' },
    { ...ledger.accounts[0], id: 'cash', name: 'Sample Cash', kind: 'cash' },
    { ...ledger.accounts[0], id: 'manual', name: 'Sample Manual' });
  ledger.transactions = [row('2025-01-03', 'housing', -100, 'Sample Bank', { source: 'import' }),
    row('2026-12-02', 'housing', -100, 'Sample Bank', { source: 'import' }),
    row('2025-01-01', 'shopping', -100, 'Sample Card', { source: 'import', accountId: 'card' }),
    row('2026-11-13', 'shopping', -100, 'Sample Card', { source: 'import', accountId: 'card' }),
    row('2026-12-31', 'shopping', -100, 'Sample Card', { accountId: 'card' }),
    row('2026-09-10', 'groceries', -10000, 'Sample Grocer', { source: 'import' }),
    row('2026-10-10', 'groceries', -10000, 'Sample Grocer', { source: 'import' }),
    row('2026-12-01', 'groceries', -100, 'Sample Manual', { accountId: 'manual' }),
    row('2026-12-01', 'groceries', -100, 'Sample Cash', { source: 'import', accountId: 'cash' })];
  const coverage = L.moneyCoverage(ledger), history = L.moneyHistory(ledger, '12');
  assert.equal(coverage.start, '2025-01-03'); assert.equal(coverage.end, '2026-11-13');
  assert.equal(history.completeMonths, 10);
  assert.ok(history.months.slice(0, 10).every(m => m.complete));
  assert.equal(history.months[10].complete, false);
  assert.equal(history.months[11].running, true);
  assert.equal(history.categories.find(c => c.categoryId === ledger.transactions[5].categoryId).averageMinor, 2000);
  UI.render(host, { state: () => ({ ledger }), text, escape, lang: () => 'en', locale: () => 'en-GB', iso: () => '2026-12-10', monthName: () => 'January 2026', save() {} }, { month: '2026-01', setMonth() {} });
  assert.doesNotMatch(host.innerHTML, /class="money-coverage"/);
  assert.match(host.innerHTML, /2026-12 · Running/);
  assert.doesNotMatch(host.innerHTML, /2026-12 · Incomplete/);
});

test('Round 2 one known charge reuses recurring candidates, confirmation, dismissal and grouping on both cards', () => {
  const { L, UI, ledger, row, host, text, escape } = setup();
  ledger.transactions = [
    ...['OPENAI *CHATGPT SUBSCR', 'ANTHROPIC *CLAUDE', 'CURSOR', 'PAYPAL *GOOGLE'].map(note => row('2026-11-03', 'subscriptions', -2000, note)),
    row('2026-11-04', 'other', -1500, 'ExampleService SUBSCRIPTION'),
    row('2026-11-04', 'shopping', -1600, 'DemoStore SUBSCR'),
    row('2026-11-05', 'housing', -70000, 'HomeCo — Miete'),
    row('2026-11-05', 'insurance', -2500, 'CoverCo — Rechtsschutz'),
    row('2026-11-05', 'other', -2000, 'Unknown Oneoff'),
    row('2026-11-05', 'subscriptions', -2000, 'Example Cafe'),
    row('2026-12-11', 'subscriptions', -2000, 'Spotify'),
    row('2026-11-05', 'subscriptions', -2000, 'Netflix', { transfer: true })];
  const candidates = L.detectRecurringCandidates(ledger, { today: '2026-12-10' });
  assert.equal(candidates.length, 8);
  assert.ok(candidates.every(c => c.transactionIds.length === 1));
  const fixed = candidates.find(c => c.categoryId === ledger.transactions[6].categoryId);
  const moved = L.setRecurringGroup(ledger, fixed, 'subscription');
  assert.equal(L.detectRecurringCandidates(moved, { today: '2026-12-10' }).length, 8);
  const confirmed = L.configureMoneySource(moved, { kind: 'subscription', transactionId: fixed.transactionIds[0] });
  assert.equal(L.subscriptionSources(confirmed)[0].cadence, 'monthly');
  assert.equal(L.recurringGroup(confirmed, L.subscriptionSources(confirmed)[0]), 'subscription');
  assert.equal(L.detectRecurringCandidates(confirmed, { today: '2026-12-10' }).length, 7);
  confirmed.meta.dismissedRecurringKeys.push(candidates[0].id);
  assert.equal(L.detectRecurringCandidates(L.normalize(plain(confirmed)), { today: '2026-12-10' }).length, 6);
  UI.render(host, { state: () => ({ ledger }), text, escape, lang: () => 'en', locale: () => 'en-GB', iso: () => '2026-12-10', monthName: () => 'November 2026', save() {} }, { month: '2026-11', setMonth() {} });
  for (const module of ['money-fixed', 'money-subscriptions']) {
    const card = host.innerHTML.split(`data-module="${module}"`)[1].split('</article>')[0];
    assert.match(card, /To confirm/); assert.match(card, /data-cand-add/); assert.match(card, /data-cand-dismiss/);
  }
  assert.equal((host.innerHTML.match(/data-cand-add=/g) || []).length, 8);
});

test('Round 2 Ledger and Review axes use nonnegative whole euros while tooltips and daily data keep exact values', () => {
  const { UI, ledger, row, host, text, escape } = setup();
  ledger.transactions = [row('2026-01-10', 'salary', 322897, 'Sample Employer'),
    row('2026-01-11', 'groceries', 10014, 'Sample Refund'),
    row('2026-02-10', 'salary', 200000, 'Sample Employer'), row('2026-02-11', 'groceries', -2000, 'Sample Grocer')];
  const assertPlot = html => {
    const axis = html.match(/class="money-month-axis">([\s\S]*?)<\/span><\/span>/)[1];
    assert.match(axis, /3,229/); assert.doesNotMatch(axis, /\.\d\d|-/);
    assert.match(html, /title="2026-01[^\"]*Net refunds: €100\.14[^\"]*€3,228\.97/);
    const paths = [...html.matchAll(/<path class="income" d="([^"]+)"/g)].map(m => m[1]);
    assert.equal(paths[0].match(/L100 ([\d.]+)/)[1], paths[1].match(/M0 ([\d.]+)/)[1]);
    for (const m of html.matchAll(/style="bottom:([\d.-]+)%"/g)) assert.ok(+m[1] >= 0 && +m[1] <= 100);
  };
  UI.render(host, { state: () => ({ ledger }), text, escape, lang: () => 'en', locale: () => 'en-GB', iso: () => '2026-12-10', monthName: () => 'January 2026', save() {} }, { month: '2026-01', setMonth() {} });
  assertPlot(host.innerHTML);
  host.querySelector = () => null;
  UI.renderReviewAnalysis(host, ledger, '2026-01', { text, escape, lang: 'en', locale: 'en-GB', today: '2026-12-10' });
  assertPlot(host.innerHTML);
  const css = readFileSync(new URL('../public/money.css', import.meta.url), 'utf8');
  assert.match(css, /\.money-history-month \{[^}]*display: flex; flex-direction: column;[^}]*justify-content: flex-start/);
  assert.match(css, /\.money-history-pair \{[^}]*flex: none; width: 100%/);
});

test('Round 2 Review hides zero-current zero-average categories and uses the correct spending direction', () => {
  const { UI, L, ledger, row, host, text, escape, id } = setup();
  ledger.transactions = [row('2026-01-10', 'housing', -70000, 'Sample Homes'),
    row('2026-01-11', 'shopping', -14528, 'Sample Store'),
    row('2026-01-12', 'health', -2000, 'Sample Pharmacy'), row('2026-01-13', 'health', 2000, 'Sample Pharmacy Refund'),
    row('2026-02-10', 'groceries', -1000, 'Sample Grocer')];
  UI.renderReviewAnalysis(host, ledger, '2026-01', { text, escape, lang: 'en', locale: 'en-GB', today: '2026-12-10' });
  assert.doesNotMatch(host.innerHTML, new RegExp(`data-review-category="${id('health')}"`));
  assert.match(host.innerHTML, new RegExp(`data-review-category="${ledger.categories.find(c => c.id === id('groceries')).parentId}"`));
  // Review panel (ui/views/ReviewLedgerSummary.jsx): money(minor) = L.formatMoney(minor, cur, locale).
  const panel = uiSource();
  const money = minor => L.formatMoney(minor, 'EUR', 'en-GB');
  const spend = panel.match(/stats: \[money\(([^)]+)\)/)[1];
  assert.equal(vm.runInNewContext(spend, { summary: L.monthSummary(ledger, '2026-01') }), -L.monthSummary(ledger, '2026-01').expenseMinor);
  assert.equal(money(vm.runInNewContext(spend, { summary: L.monthSummary(ledger, '2026-01') })), '€845.28');
  const top = panel.match(/amount: money\(([^)]+)\)/)[1];
  assert.equal(money(vm.runInNewContext(top, { top: L.categoryBreakdown(ledger, '2026-01', 'expense')[0] })), '€700.00');
  assert.doesNotMatch(panel, /money\(-(greatAvg|lowAvg|high|low|total)/);
});

test('Round 2 short category bars have a six-pixel floor without stretching their rounded ends', () => {
  const { UI, ledger, row, host, text, escape } = setup();
  ledger.transactions = [row('2026-10-10', 'housing', -70000, 'Sample Homes'), row('2026-10-11', 'other', -2700, 'Sample Other'),
    row('2026-10-12', 'pets', -2100, 'Sample Pet'), row('2026-10-13', 'health', 1000, 'Sample Refund')];
  UI.render(host, { state: () => ({ ledger }), text, escape, lang: () => 'en', locale: () => 'en-GB', iso: () => '2026-12-10', monthName: () => 'October 2026', save() {} }, { month: '2026-10', setMonth() {} });
  const bars = [...host.innerHTML.matchAll(/class="money-cat-bar"><i style="([^"]+)"/g)].map(m => m[1]);
  assert.ok(bars.includes('width:max(6px, 3.857%)'));
  assert.ok(bars.includes('width:max(6px, 3.000%)'));
  assert.ok(bars.every(b => b !== 'width:0'));
  assert.match(host.innerHTML, /money-refund-row/);
  assert.match(host.innerHTML, /Refunds €10.00/);
  assert.ok(bars.every(b => !b.includes('scaleX')));
});

test('Round 2 narrow CSS keeps readable month targets and gives long names and amounts separate rows', () => {
  const css = readFileSync(new URL('../public/money.css', import.meta.url), 'utf8');
  const mobile = css.slice(css.indexOf('@media (max-width: 650px)', css.indexOf('.money-review-compare')));
  // A chosen year always has 12 months; on a phone they share the row instead of hiding January behind a scroll.
  assert.match(mobile, /\.money-history-month, \.money-review-analysis \.money-history-month \{ flex: 1 1 0/);
  assert.match(mobile, /\.money-tx--calm \{ grid-template-columns: 36px minmax\(0, 1fr\)/);
  assert.match(mobile, /\.money-tx--calm \.money-tx-amt \{ grid-column: 2/);
  assert.match(mobile, /\.money-cand > \.money-num \{ grid-column: 2/);
  assert.match(mobile, /\.money-fixed-open \{ flex-wrap: wrap/);
  assert.match(css, /\.money-history-months \{[^}]*overflow-x: auto/);
  assert.match(css, /\.money-overview \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});

test('Round 3 Review rolls leaves into Ledger groups and keeps ungrouped categories', () => {
  const { UI, ledger, row, id, host, text, escape } = setup();
  ledger.transactions = [row('2026-10-01', 'groceries', -1000, 'Sample Grocer'), row('2026-10-02', 'shopping', -2000, 'Sample Store'),
    row('2026-10-03', 'health', -500, 'Sample Pharmacy'), row('2026-10-04', 'insurance', -1500, 'Sample Cover'),
    row('2026-10-05', 'subscriptions', -700, 'Sample Software'), row('2026-10-06', 'entertainment', -300, 'Sample Cinema'),
    row('2026-11-30', 'housing', -60000, 'Sample Homes')];
  UI.renderReviewAnalysis(host, ledger, '2026-10', { text, escape, lang: 'en', locale: 'en-GB', today: '2026-12-10', onMonth() {} });
  const table = host.innerHTML.match(/<table class="money-comparison">[\s\S]*?<\/table>/)[0];
  for (const [slug, amount] of [['groceries', '30.00'], ['health', '20.00'], ['subscriptions', '10.00']]) {
    const parentId = ledger.categories.find(c => c.id === id(slug)).parentId;
    assert.match(table, new RegExp(`data-review-category="${parentId}"[^]*?<td>€${amount.replace('.', '\\.')}</td>`));
    assert.doesNotMatch(table, new RegExp(`data-review-category="${id(slug)}"`));
  }
  assert.match(table, new RegExp(`data-review-category="${id('housing')}"`));
  assert.match(table, /Difference/);
});

test('Round 3 Review omits unavailable differences and labels negative group averages as refunds in all languages', () => {
  const { UI, ledger, row, host, escape } = setup();
  ledger.transactions = [row('2026-10-01', 'shopping', 112, 'Sample Refund'), row('2026-11-30', 'shopping', 112, 'Sample Refund')];
  const ym = new Date().toISOString().slice(0, 7);
  for (const [lang, word] of [['en', 'Refund'], ['zh', '退款'], ['de', 'Erstattung']]) {
    const text = (zh, en, de) => ({ zh, en, de })[lang];
    UI.renderReviewAnalysis(host, ledger, ym, { text, escape, lang, locale: 'en-GB', today: `${ym}-10`, onMonth() {} });
    const table = host.innerHTML.match(/<table class="money-comparison">[\s\S]*?<\/table>/)[0];
    assert.match(table, new RegExp(`${word} €1\\.12`));
    assert.doesNotMatch(table, /Difference|差额|Differenz|-€1\.12/);
    assert.equal((table.match(/scope="col"/g) || []).length, 3);
    assert.equal((table.match(/<td>/g) || []).length, 2);
  }
});

test('Review spending defaults to this month day by day; last 3 months goes week by week (owner 2026-12-31)', () => {
  const { UI, ledger, row, host, text, escape } = setup();
  ledger.transactions = [row('2026-10-03', 'groceries', -1500, 'Sample Grocer'), row('2026-12-02', 'groceries', -4200, 'Sample Grocer'),
    row('2026-12-09', 'groceries', -800, 'Sample Grocer')];
  host.querySelector = () => null;
  UI.renderReviewAnalysis(host, ledger, '2026-12', { text, escape, lang: 'en', locale: 'en-GB', today: '2026-12-10', range: 'month' });
  const days = host.innerHTML.match(/class="money-spend-bar[" ]/g) || [];
  assert.equal(days.length, 31);
  assert.match(host.innerHTML, /data-spend-bars="day"/);
  assert.match(host.innerHTML, /title="2026-12-02 · €42\.00"/);
  assert.equal((host.innerHTML.match(/money-spend-bar is-future/g) || []).length, 21);
  assert.match(host.innerHTML, /data-review-money-range="month" aria-pressed="true"/);
  UI.renderReviewAnalysis(host, ledger, '2026-12', { text, escape, lang: 'en', locale: 'en-GB', today: '2026-12-10', range: '3' });
  assert.match(host.innerHTML, /data-spend-bars="week"/);
  const weeks = host.innerHTML.match(/class="money-spend-bar[" ]/g) || [];
  assert.ok(weeks.length >= 13 && weeks.length <= 14, `weeks: ${weeks.length}`);
  assert.match(host.innerHTML, /title="2026-09-28 – 2026-10-04 · €15\.00"|title="2026-10-01 – 2026-10-04 · €15\.00"/);
});
