import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root = {};
vm.runInNewContext(fs.readFileSync(new URL('../public/ledger-core.js', import.meta.url), 'utf8'), { globalThis: root });
vm.runInNewContext(fs.readFileSync(new URL('../public/bank-import.js', import.meta.url), 'utf8'), { globalThis: root });
const L = root.LifeLedgerLedger, B = root.LifeLedgerBankImport;
const plain = v => JSON.parse(JSON.stringify(v));
function fixture() {
  const ledger = L.normalize(null);
  const cat = slug => ledger.categories.find(c => c.defaultSlug === slug).id;
  let n = 0;
  const row = (date, amountMinor, note, extra = {}) => ({ id: `row-${++n}`, accountId: ledger.accounts[0].id, categoryId: cat(amountMinor > 0 ? 'salary' : 'other'), currency: 'EUR', date, amountMinor, note, source: 'import', ...extra });
  return { ledger, cat, row };
}
const fallback = 'fallback: no matching category rule';
test('review queue contains only fallback non-transfers, account scope, calendar months and currency totals', () => {
  const { ledger, row } = fixture();
  ledger.accounts.push({ ...ledger.accounts[0], id: 'card', name: 'Card' });
  ledger.transactions = [row('2026-11-30', -100, 'Mystery', { categoryReason: fallback }), row('2026-12-06', -200, 'Mystery', { categoryReason: fallback }), row('2026-12-07', -300, 'Mystery', { categoryReason: fallback }), row('2026-12-07', -400, 'Dollar', { categoryReason: fallback, currency: 'USD' }), row('2026-12-01', -100, 'Transfer', { transfer: true, transferAccountId: 'card', categoryReason: fallback }), row('2026-12-01', -100, 'Manual'), row('2026-12-01', -100, 'Known', { categoryReason: "matched 'shop'" }), row('2026-12-01', -100, 'Card mystery', { accountId: 'card', categoryReason: fallback })];
  const groups = L.reviewQueue(ledger, [ledger.accounts[0].id]);
  assert.deepEqual(plain(groups.map(g => [g.month, g.rows.length])), [['2026-12', 3], ['2026-11', 1]]);
  assert.equal(groups[0].totals.find(t => t.currency === 'EUR').amountMinor, -500);
  assert.equal(L.reviewQueue(ledger).flatMap(g => g.rows).length, 5);
});
test('keeping Other clears review and learns the payer despite changing import purpose', () => {
  const { ledger, cat, row } = fixture();
  ledger.transactions = [row('2026-11-30', -100, 'Mystery Shop — invoice 123', { categoryReason: fallback }), row('2026-12-01', -200, 'Mystery Shop — invoice 456', { categoryReason: fallback })];
  let result = L.reviewCategory(ledger, ledger.transactions[0].id, cat('other'));
  assert.equal(L.reviewQueue(result.ledger).flatMap(g => g.rows).length, 1);
  assert.equal(result.peerIds.length, 1);
  assert.equal(result.ledger.transactions[0].categoryReason, undefined);
  const mapped = { accountId: ledger.accounts[0].id, date: '2026-12-03', amountMinor: -300, currency: 'EUR', payee: 'Mystery Shop', text: 'invoice 999' };
  const plan = B.planImport(result.ledger, mapped.accountId, [mapped]);
  const imported = B.commitImport(result.ledger, plan, { accountId: mapped.accountId, includeNew: true });
  assert.equal(imported.ledger.transactions.at(-1).categoryId, cat('other'));
  assert.equal(imported.ledger.transactions.at(-1).categoryReason, 'saved category rule');
  result = L.reviewCategory(result.ledger, ledger.transactions[1].id, cat('dining'));
  assert.equal(L.reviewQueue(result.ledger).length, 0);
});
test('bulk review touches only explicit peer IDs still queued and preserves amounts/accounts', () => {
  const { ledger, cat, row } = fixture();
  ledger.transactions = [row('2026-12-01', -100, 'Mystery Shop — 1', { categoryReason: fallback }), row('2026-12-02', -200, 'Mystery Shop — 2', { categoryReason: fallback }), row('2026-12-03', -300, 'Mystery Shop — 3')];
  const first = L.reviewCategory(ledger, ledger.transactions[0].id, cat('dining'));
  const second = L.reviewCategory(first.ledger, first.peerIds[0], cat('dining'));
  assert.equal(second.ledger.transactions[2].categoryId, cat('other'));
  assert.deepEqual(plain(second.ledger.transactions.map(t => t.amountMinor)), [-100, -200, -300]);
});
test('fixed income requires similar credits in three of four latest booked months; irregular and refunds excluded', () => {
  const { ledger, cat, row } = fixture();
  ledger.transactions = ['09', '10', '11'].flatMap((m, i) => [row(`2026-${m}-28`, [200000, 205000, 198000][i], `Acme GmbH — salary ${m}`), row(`2026-${m}-20`, [5000, 25000, 90000][i], 'Irregular payer', { categoryId: cat('other-income') })]);
  ledger.transactions.push(row('2026-11-15', 120000, 'Tax refund', { categoryId: cat('other-income') }), row('2026-11-16', 5000, 'Shop refund', { categoryId: cat('shopping') }), row('2026-11-17', 999999, 'Own account', { transfer: true }));
  const sources = L.fixedIncomeSources(ledger, { today: '2026-12-08' });
  assert.equal(sources.length, 1); assert.equal(sources[0].merchantKey, 'acme gmbh');
  const mm = L.moneyMonth(ledger, '2026-11');
  assert.equal(mm.fixedIncomeMinor, 198000); assert.equal(mm.otherIncomeMinor, 210000);
  assert.equal(mm.incomeMinor, mm.fixedIncomeMinor + mm.otherIncomeMinor);
  const scope = L.scopeMoneyAccounts(ledger, [ledger.accounts[0].id]);
  assert.equal(L.moneyMonth(scope, '2026-11').incomeMinor, mm.incomeMinor);
});
test('fixed income needs distinct months, keeps currencies separate, and ignores future/transfers', () => {
  const { ledger, row } = fixture();
  ledger.transactions = [row('2026-11-01', 10000, 'One payer'), row('2026-11-02', 10000, 'One payer'), row('2026-11-03', 10000, 'One payer'), row('2026-10-03', 10000, 'One payer', { currency: 'USD' }), row('2026-09-03', 10000, 'One payer', { transfer: true }), row('2027-01-03', 10000, 'One payer')];
  assert.equal(L.fixedIncomeSources(ledger, { today: '2026-12-08' }).length, 0);
});
test('income settings support switch, merchant add, remove/dismiss and explicit re-add after reload', () => {
  const { ledger, row } = fixture();
  ledger.transactions = ['09', '10', '11'].map(m => row(`2026-${m}-28`, 200000, 'Acme GmbH'));
  const id = ledger.transactions[0].id;
  let next = L.configureMoneySource(ledger, { kind: 'income', transactionId: id, enabled: false });
  assert.equal(L.moneyMonth(next, '2026-11').fixedIncomeMinor, 0);
  assert.equal(L.moneyMonth(next, '2026-11').otherIncomeMinor, 200000);
  next = L.configureMoneySource(next, { kind: 'income', transactionId: id, enabled: true });
  assert.equal(L.moneyMonth(next, '2026-11').fixedIncomeMinor, 200000);
  next = L.configureMoneySource(next, { kind: 'income', transactionId: id, remove: true });
  next = L.normalize(plain(next));
  assert.equal(L.fixedIncomeSources(next).length, 0);
  assert.equal(L.moneyMonth(next, '2026-11').fixedIncomeMinor, 0);
  next = L.configureMoneySource(next, { kind: 'income', transactionId: id });
  assert.equal(L.fixedIncomeSources(next).length, 1);
  assert.equal(L.configureMoneySource(next, { kind: 'income', transactionId: 'missing' }), null);
});
test('confirmed subscriptions match later imports and never generate duplicate transactions on any posting path', () => {
  const { ledger, row } = fixture();
  ledger.transactions = ['09', '10', '11'].map(m => row(`2026-${m}-03`, -1500, 'Example Streaming'));
  const candidate = L.detectRecurringCandidates(ledger)[0];
  assert.ok(candidate);
  const next = L.configureMoneySource(ledger, { kind: 'subscription', transactionId: ledger.transactions[0].id });
  assert.equal(next.transactions.length, 3); assert.equal(next.recurring.length, 0);
  assert.equal(next.settings.subscriptionSources.length, 1);
  assert.equal(L.applyRecurringTemplate(next, next.settings.subscriptionSources[0].id), null);
  assert.equal(L.applyAllRecurringPending(next, '2026-12', { today: '2026-12-20' }), null);
  assert.equal(L.autoPostDueMonthlyRecurring(next, { today: '2026-12-20' }), null);
  assert.equal(L.recurringPendingForMonth(next, '2026-12').length, 0);
  next.transactions.push(row('2026-12-03', -1550, 'Example Streaming — invoice new'));
  assert.equal(L.isSubscriptionTx(next, next.transactions.at(-1)), true);
  assert.equal(L.moneyMonth(next, '2026-12').fixedMinor, 1550);
  assert.equal(L.detectRecurringCandidates(next).length, 0);
});
test('subscription switch/remove/dismiss persists, different merchants never match by category/amount alone', () => {
  const { ledger, row } = fixture();
  ledger.transactions = ['09', '10', '11'].map(m => row(`2026-${m}-03`, -1500, 'Example Streaming'));
  const id = ledger.transactions[0].id;
  let next = L.configureMoneySource(ledger, { kind: 'subscription', transactionId: id });
  assert.equal(L.isSubscriptionTx(next, row('2026-11-05', -1500, 'Another Merchant')), false);
  next = L.configureMoneySource(next, { kind: 'subscription', transactionId: id, enabled: false });
  assert.equal(L.isSubscriptionTx(next, next.transactions[0]), false);
  assert.equal(L.moneyMonth(next, '2026-11').fixedMinor, 0);
  assert.equal(L.autoPostDueMonthlyRecurring(next, { today: '2026-12-20' }), null);
  next = L.configureMoneySource(next, { kind: 'subscription', transactionId: id, remove: true });
  next = L.normalize(plain(next));
  assert.equal(next.recurring.length, 0); assert.equal(L.detectRecurringCandidates(next).length, 0);
  next = L.configureMoneySource(next, { kind: 'subscription', transactionId: id });
  assert.equal(next.settings.subscriptionSources.length, 1); assert.equal(L.isSubscriptionTx(next, next.transactions[0]), true);
});
test('existing recurring templates retain their posting flow, including templates linked to past imports', () => {
  const { ledger, row, cat } = fixture();
  ledger.recurring = [{ id: 'legacy', label: 'Example Streaming', amountMinor: -1500, accountId: ledger.accounts[0].id, categoryId: cat('other'), cadence: 'monthly', dayOfMonth: 3 }];
  ledger.transactions = [row('2026-11-03', -1500, 'Example Streaming', { recurringId: 'legacy' })];
  assert.equal(L.autoPostDueMonthlyRecurring(ledger, { today: '2026-12-20' }).transactions.length, 1);
  ledger.transactions = [];
  assert.equal(L.autoPostDueMonthlyRecurring(ledger, { today: '2026-12-20' }).transactions.length, 1);
});

test('manual merchant addition works without detection; saved decisions survive large rule/dismissal sets', () => {
  const { ledger, row, cat } = fixture();
  ledger.transactions = [row('2026-11-15', 12345, 'One-off payer', { categoryId: cat('other-income') })];
  assert.equal(L.fixedIncomeSources(ledger).length, 0);
  let next = L.configureMoneySource(ledger, { kind: 'income', transactionId: ledger.transactions[0].id });
  assert.equal(L.moneyMonth(next, '2026-11').fixedIncomeMinor, 12345);
  assert.equal(L.moneyMonth(next, '2026-11').incomeMinor, 12345);
  next.meta.noteCategoryHints = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`merchant ${i}`, cat('shopping')]));
  next.meta.dismissedRecurringKeys = Array.from({ length: 250 }, (_, i) => `dismissed ${i}`);
  next = L.rememberCategoryHint(next, 'Mystery Shop — purpose changed', cat('dining'));
  next = L.normalize(plain(next));
  assert.equal(L.guessCategory(next, 'Mystery Shop — another purpose', -500).categoryId, cat('dining'));
  assert.equal(next.meta.dismissedRecurringKeys.length, 250);
});
test('subscription settings do not change an existing manual template or its posting flow', () => {
  const { ledger, row, cat } = fixture();
  ledger.transactions = [row('2026-11-03', -1500, 'Example Streaming', { source: 'manual' })];
  ledger.recurring = [{ id: 'manual', label: 'Example Streaming', amountMinor: -1500, accountId: ledger.accounts[0].id, categoryId: cat('other'), currency: 'EUR', cadence: 'monthly', dayOfMonth: 3 }];
  assert.ok(L.applyRecurringTemplate(ledger, 'manual'));
  const next = L.configureMoneySource(ledger, { kind: 'subscription', transactionId: ledger.transactions[0].id });
  assert.ok(L.applyRecurringTemplate(next, 'manual'));
  assert.deepEqual(plain(next.recurring), plain(L.normalize(ledger).recurring));
});
test('fixed-income four-month window allows one missing month and excludes old streams', () => {
  const { ledger, row } = fixture();
  ledger.transactions = ['09', '11', '12'].map(m => row(`2026-${m}-01`, 200000, 'Acme GmbH'));
  ledger.transactions.push(...['05', '06', '07'].map(m => row(`2026-${m}-01`, 200000, 'Former Employer')));
  assert.deepEqual(plain(L.fixedIncomeSources(ledger, { today: '2026-12-08' }).map(s => s.merchantKey)), ['acme gmbh']);
});

test('H1: historical salary is fixed around each credit, but a stopped stream is absent from current Settings', () => {
  const { ledger, row } = fixture();
  for (let ym = '2023-04'; ym <= '2024-12'; ym = L.shiftYm(ym, 1)) {
    ledger.transactions.push(row(`${ym}-28`, 200000, 'Acme GmbH — salary'));
    if (ym.endsWith('06')) ledger.transactions.push(row(`${ym}-29`, 200000, 'Acme GmbH — second credit'));
  }
  ledger.transactions.push(row('2026-11-03', -1000, 'Recent shop'));
  for (let ym = '2023-04'; ym <= '2024-12'; ym = L.shiftYm(ym, 1)) {
    const mm = L.moneyMonth(ledger, ym, { today: '2026-12-08' });
    assert.ok(mm.fixedIncomeMinor > 0, ym);
    assert.equal(mm.fixedIncomeMinor + mm.otherIncomeMinor, mm.incomeMinor);
  }
  assert.equal(L.fixedIncomeSources(ledger, { today: '2026-12-08' }).length, 0);
  const noClockRoot = {};
  vm.runInNewContext(fs.readFileSync(new URL('../public/ledger-core.js', import.meta.url), 'utf8'), {
    globalThis: noClockRoot,
    Date: class extends Date { constructor(...args) { assert.ok(args.length, 'moneyMonth must not read the wall clock'); super(...args); } },
  });
  assert.equal(noClockRoot.LifeLedgerLedger.moneyMonth(ledger, '2023-04', { today: '2026-12-08' }).fixedIncomeMinor, 200000);
  assert.equal(noClockRoot.LifeLedgerLedger.moneyMonth(ledger, '2023-04').fixedIncomeMinor, 200000);
});

test('H2: review defaults to the latest two populated months; older weeks form one collapsed count', () => {
  const { ledger, row } = fixture();
  ledger.transactions = ['2022-01-03', '2022-01-10', '2026-08-03', '2026-10-05', '2026-12-07'].map(date => row(date, -100, 'Mystery', { categoryReason: fallback }));
  const groups = L.reviewQueue(ledger);
  assert.equal(groups.reduce((n, g) => n + g.rows.length, 0), 2);
  const earlier = groups.filter(g => g.earlier);
  assert.equal(earlier.length, 1);
  assert.equal(earlier[0].count, 3);
  assert.equal(earlier[0].groups.flatMap(g => g.rows).length, 3);
  // The newest month still anchors the routine when none of its rows need review.
  ledger.transactions.push(row('2027-01-02', -100, 'Known'));
  assert.equal(L.reviewQueue(ledger).reduce((n, g) => n + g.rows.length, 0), 1);
});

test('H3: dismissing a suggestion never removes fixed-category spending', () => {
  const { ledger, row, cat } = fixture();
  const rent = row('2026-11-01', -70000, 'Example landlord', { categoryId: cat('housing') });
  ledger.transactions = [rent];
  ledger.meta.dismissedRecurringKeys = [L.recurringMerchantGroupKey(rent.note)];
  assert.equal(L.isFixedTx(ledger, rent), true);
  assert.equal(L.moneyMonth(ledger, '2026-11', { today: '2026-12-08' }).fixedMinor, 70000);
});

test('G1: bank subscription choices stay in settings and cannot become posting templates in the old app', () => {
  const { ledger, row } = fixture();
  ledger.transactions = ['09', '10', '11'].map(m => row(`2026-${m}-03`, -1500, 'Example Streaming'));
  const next = L.configureMoneySource(ledger, { kind: 'subscription', transactionId: ledger.transactions[0].id, enabled: false });
  assert.equal(next.recurring.length, 0);
  assert.equal(next.settings.subscriptionSources.length, 1);
  assert.equal(L.normalize(plain(next)).settings.subscriptionSources[0].enabled, false);
  // An old build discards the new settings; no recurring entry may remain for it to post.
  const oldLedger = { ...plain(next), settings: { defaultCurrency: 'EUR' } };
  assert.equal(L.autoPostDueMonthlyRecurring(oldLedger, { today: '2026-12-20' }), null);
});

test('G2: backup merge retains source choices, merges matching keys and unions rules and dismissals', () => {
  const { ledger, cat, row } = fixture();
  ledger.transactions = [row('2026-11-01', -1500, 'Example Streaming')];
  const base = L.configureMoneySource(ledger, { kind: 'subscription', transactionId: ledger.transactions[0].id });
  base.settings.fixedIncomeSources = [{ merchantKey: 'payer one', currency: 'EUR', label: 'One', enabled: true }, { merchantKey: 'payer two', currency: 'USD', label: 'Two', enabled: true }];
  base.meta.noteCategoryHints = { first: cat('dining'), shared: cat('other') };
  base.meta.dismissedRecurringKeys = ['income:EUR:old', 'shared'];
  const add = L.normalize(null);
  add.settings.fixedIncomeSources = [{ merchantKey: 'payer one', currency: 'EUR', label: 'Changed', enabled: false }];
  add.meta.noteCategoryHints = { second: cat('shopping'), shared: cat('dining') };
  add.meta.dismissedRecurringKeys = ['shared', 'subscription:USD:old:100'];
  const merged = L.normalize(L.mergeLedgerForBackup(base, add));
  assert.equal(merged.settings.fixedIncomeSources.length, 2);
  assert.equal(merged.settings.fixedIncomeSources.find(s => s.currency === 'EUR').enabled, false);
  assert.equal(merged.settings.subscriptionSources.length, 1);
  assert.deepEqual(plain(merged.meta.noteCategoryHints), { first: cat('dining'), shared: cat('dining'), second: cat('shopping') });
  assert.equal(new Set(merged.meta.dismissedRecurringKeys).size, 3);
  const updated = plain(base);
  updated.settings.subscriptionSources[0].enabled = false;
  assert.equal(L.mergeLedgerForBackup(base, updated).settings.subscriptionSources.length, 1);
  assert.equal(L.mergeLedgerForBackup(base, updated).settings.subscriptionSources[0].enabled, false);
});

test('G3: small reimbursements from a salary payer do not contaminate the salary amount band', () => {
  const { ledger, cat, row } = fixture();
  ledger.transactions = ['09', '10', '11'].flatMap((m, i) => [row(`2026-${m}-28`, 200000, 'Acme GmbH — salary'), row(`2026-${m}-10`, (i + 1) * 1000, 'Acme GmbH — reimbursement', { categoryId: cat('other-income') }), row(`2026-${m}-15`, (i + 5) * 1000, 'Acme GmbH — reimbursement', { categoryId: cat('other-income') })]);
  const mm = L.moneyMonth(ledger, '2026-11', { today: '2026-12-08' });
  assert.equal(mm.fixedIncomeMinor, 200000);
  assert.equal(mm.incomeMinor, 210000);
  assert.equal(mm.fixedIncomeMinor + mm.otherIncomeMinor, mm.incomeMinor);
  assert.equal(L.fixedIncomeSources(ledger, { today: '2026-12-08' }).length, 1);
});

test('G4: subscription plans and dismissals are independent by amount/currency; empty-key templates remove by id', () => {
  const { ledger, row, cat } = fixture();
  ledger.transactions = ['09', '10', '11'].flatMap(m => [row(`2026-${m}-03`, -1500, 'Example Streaming'), row(`2026-${m}-10`, -4000, 'Example Streaming'), row(`2026-${m}-03`, -1500, 'Example Streaming', { currency: 'USD' })]);
  const candidates = L.detectRecurringCandidates(ledger, { today: '2026-12-08' });
  assert.equal(candidates.length, 3);
  const ids = ledger.transactions.slice(0, 3).map(tx => tx.id);
  let next = L.configureMoneySource(ledger, { kind: 'subscription', transactionId: ids[0] });
  next = L.configureMoneySource(next, { kind: 'subscription', transactionId: ids[1] });
  assert.equal(next.settings.subscriptionSources.length, 2);
  const first = next.settings.subscriptionSources.find(s => s.amountMinor === -1500);
  next = L.configureMoneySource(next, { kind: 'subscription', id: first.id, remove: true });
  assert.equal(next.settings.subscriptionSources.length, 1);
  assert.equal(next.settings.subscriptionSources[0].amountMinor, -4000);
  assert.deepEqual(plain(L.detectRecurringCandidates(next, { today: '2026-12-08' }).map(c => c.currency)), ['USD']);
  next.recurring.push({ id: 'empty-key', label: '', note: '', amountMinor: -100, currency: 'EUR', accountId: ledger.accounts[0].id, categoryId: cat('other') });
  next = L.configureMoneySource(next, { kind: 'subscription', id: 'empty-key', remove: true });
  assert.ok(next);
  assert.equal(next.recurring.some(r => r.id === 'empty-key'), false);
});

test('G5: bulk peers have the same sign, and a new merchant choice replaces the old exact-note hint', () => {
  const { ledger, row, cat } = fixture();
  ledger.transactions = [row('2026-12-01', -100, 'Mystery Shop — invoice 123', { categoryReason: fallback }), row('2026-12-02', -200, 'Mystery Shop — invoice 456', { categoryReason: fallback }), row('2026-12-03', 300, 'Mystery Shop — invoice 789', { categoryReason: fallback })];
  const note = ledger.transactions[0].note;
  ledger.meta.noteCategoryHints = { [L.normalizeNoteHintKey(note)]: cat('shopping') };
  const result = L.reviewCategory(ledger, ledger.transactions[0].id, cat('dining'));
  assert.deepEqual(plain(result.peerIds), [ledger.transactions[1].id]);
  assert.equal(L.guessCategory(result.ledger, note, -100).categoryId, cat('dining'));
  assert.equal(L.inferCategoryFromNote(note, result.ledger, -100).id, cat('dining'));
});
test('salary stays fixed across truncated payer names and varying pay; non-salary still needs similar amounts', () => {
  const { ledger, cat, row } = fixture();
  ledger.transactions = [
    row('2026-01-10', 10000, 'CAMPUS SERVICE BEISPIELSTADT'), row('2026-02-10', 10000, 'CAMPUS SERVICE BEISPIELS'),
    row('2026-03-10', 11600, 'CAMPUS SERVICE BEISPIELSTADT'),
    row('2026-06-25', 61700, 'Acme Payroll'), row('2026-07-25', 116800, 'Acme Payroll'), row('2026-08-25', 144400, 'Acme Payroll'),
    ...['06', '07', '08'].map((m, i) => row(`2026-${m}-12`, [5000, 25000, 90000][i], 'Side gig', { categoryId: cat('other-income') })),
  ];
  for (const ym of ['2026-01', '2026-02', '2026-03']) assert.equal(L.moneyMonth(ledger, ym, { today: '2026-12-08' }).otherIncomeMinor, 0, ym);
  for (const ym of ['2026-06', '2026-07', '2026-08']) {
    const mm = L.moneyMonth(ledger, ym, { today: '2026-12-08' });
    assert.equal(mm.otherIncomeMinor, [5000, 25000, 90000][Number(ym.slice(5)) - 6], ym);
    assert.equal(mm.fixedIncomeMinor + mm.otherIncomeMinor, mm.incomeMinor);
  }
});

test('automatic AI pass asks each merchant once: uncategorized or unnamed rows only, brands and tried merchants skipped', () => {
  const { ledger, row } = fixture();
  ledger.transactions = [row('2026-12-01', -100, 'Mystery Halle GmbH', { categoryReason: fallback }), row('2026-12-02', -200, 'REWE MARKT 123', {}), row('2026-12-03', -300, 'Kleiner Laden GmbH', {})];
  assert.deepEqual(L.aiAutoRows(ledger).map(tx => tx.note).sort(), ['Kleiner Laden GmbH', 'Mystery Halle GmbH']);
  const tried = L.markAiTried(ledger, L.aiAutoRows(ledger).map(tx => L.aiTidyBatches(ledger, [tx])[0]?.items[0]?.key));
  assert.equal(L.aiAutoRows(tried).length, 0);
  assert.equal(L.normalize(JSON.parse(JSON.stringify(tried))).meta.aiTried.length, 2);
});

test('PayPal handles with dots stay on device', () => {
  const { ledger, row } = fixture();
  ledger.transactions = [row('2026-12-01', -100, 'PAYPAL *anna.lee8', { categoryReason: fallback })];
  assert.equal(L.aiTidyBatches(ledger, ledger.transactions).length, 0);
});
