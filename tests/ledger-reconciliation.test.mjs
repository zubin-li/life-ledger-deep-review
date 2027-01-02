import test from 'node:test';
import assert from 'node:assert/strict';
import { auditLedger } from '../scripts/ledger-audit.mjs';

const L = globalThis.LifeLedgerLedger, B = globalThis.LifeLedgerBankImport;
let serial = 0;
function fixture() {
  const ledger = L.normalize(null);
  const category = slug => ledger.categories.find(c => c.defaultSlug === slug).id;
  const row = (date, slug, amountMinor, note, extra = {}) => ({ id: `round4-${++serial}`, accountId: ledger.accounts[0].id, categoryId: category(slug), currency: 'EUR', source: 'import', date, amountMinor, note, ...extra });
  return { ledger, category, row };
}

test('refunds, insurer reimbursements and historical fixed charges reconcile through the UI functions', () => {
  const { ledger, row } = fixture();
  ledger.transactions = [
    row('2026-03-01', 'health-insurance', -1000, 'DKV — Beitrag'),
    row('2026-04-01', 'housing', -70000, 'Example Homes — Miete'),
    row('2026-04-01', 'health-insurance', -1500, 'DKV — Beitrag'),
    row('2026-04-02', 'salary', 80000, 'Alex Muster'),
    row('2026-04-02', 'salary', 20000, 'Kim Beispiel'),
    row('2026-04-03', 'shopping', -10000, 'Example Shop'),
    row('2026-04-04', 'shopping', 3000, 'Example Shop — Refund'),
    row('2026-04-04', 'health', -2000, 'Example Clinic'),
    row('2026-04-05', 'health-insurance', 7500, 'DAK — Erstattung'),
    row('2026-04-05', 'education', 33800, 'Example University — tuition refund'),
    row('2026-04-05', 'salary', 999999, 'Own transfer', { transfer: true }),
    row('2026-04-05', 'shopping', 999999, 'Foreign refund', { currency: 'USD' }),
  ];
  let saved = L.configureMoneySource(ledger, { kind: 'subscription', transactionId: ledger.transactions[0].id });
  saved = L.configureMoneySource(saved, { kind: 'subscription', transactionId: ledger.transactions[1].id });
  const month = L.moneyMonth(saved, '2026-04'), ring = L.spendingBreakdown(saved, month.categories);
  assert.equal(month.incomeMinor, 100000);
  assert.equal(L.incomeBreakdown(saved, '2026-04').reduce((sum, c) => sum + c.amountMinor, 0), 100000);
  assert.equal(month.refundMinor, 44300);
  assert.equal(month.fixedMinor, 71500);
  assert.equal(month.variableMinor, 12000);
  assert.equal(month.expenseMinor, 39200);
  assert.equal(ring.totalMinor, 39200);
  assert.equal(ring.positiveMinor, 77000);
  assert.equal(ring.refundMinor, 37800);
  const fixed = L.fixedMonth(saved, '2026-04');
  assert.equal(fixed.actualMinor, 71500);
  assert.equal(fixed.items.find(r => r.note.includes('DKV')).actualMinor, 1500);
  assert.equal(fixed.items.find(r => r.note.includes('DKV')).configuredMinor, 1000);
  assert.deepEqual(auditLedger(saved).violations, []);
  for (const note of ['Unknown Shop — reimbursement', 'Kim Beispiel — 退款', 'Alex Muster — 报销']) {
    const guess = L.guessCategory(ledger, note, 1000, { bankImport: true });
    assert.equal(ledger.categories.find(c => c.id === guess.categoryId).kind, 'expense', note);
  }
});

test('fixed source assignment is exclusive for two contracts from one insurer and category-based fixed expenses', () => {
  const { ledger, row, category } = fixture();
  ledger.transactions = [row('2026-04-01', 'insurance', -2500, 'ALLIANZ — Rechtsschutz'), row('2026-04-01', 'pets', -2100, 'ALLIANZ — Tierkrankenversicherung'), row('2026-04-01', 'transport', -5000, 'Sample Transit')];
  let saved = ledger;
  for (const tx of ledger.transactions.slice(0, 2)) saved = L.configureMoneySource(saved, { kind: 'subscription', transactionId: tx.id });
  saved.settings.fixedCategoryIds = [category('transport')];
  const fixed = L.fixedMonth(saved, '2026-04');
  assert.equal(fixed.items.length, 3);
  assert.equal(fixed.actualMinor, 9600);
  assert.equal(new Set(fixed.items.flatMap(r => r.transactionIds)).size, 3);
  assert.deepEqual(auditLedger(saved).violations, []);
});

test('missing statements name only repayment months without imported card rows and retain interim spending', () => {
  const { ledger, row } = fixture();
  ledger.accounts.push({ id: 'card', name: 'American Express', kind: 'credit', currency: 'EUR' });
  ledger.transactions = ['01', '02', '03', '04'].map(m => row(`2026-${m}-20`, 'credit-card', -1000, 'AMEX — Abrechnung', { categoryReason: 'issuer: card statement missing' }));
  ledger.transactions.push(row('2026-03-05', 'shopping', -800, 'Example Shop', { accountId: 'card' }));
  assert.deepEqual(B.missingCardStatements(ledger).map(g => [g.name, g.start, g.end]), [['American Express', '2026-01', '2026-02'], ['American Express', '2026-04', '2026-04']]);
  const repaired = B.repairCardRepayments(ledger).ledger;
  assert.equal(L.moneyMonth(repaired, '2026-01').expenseMinor, 1000);
  assert.equal(L.moneyMonth(repaired, '2026-03').expenseMinor, 800);
});

test('merchant icons share the remembered-name key and survive reload, backup scope and a partial restore', () => {
  const { ledger, row } = fixture();
  const note = 'Example Store — invoice 123';
  ledger.transactions = [row('2026-04-01', 'shopping', -100, note)];
  const key = L.aiMerchantKey(note);
  ledger.meta.merchantNames[key] = 'Example Store';
  let saved = L.setMerchantIcon(ledger, note, 'brand:bosch');
  saved = L.normalize(JSON.parse(JSON.stringify(L.scopeLedgerForBackup(saved))));
  saved = L.mergeLedgerForBackup(saved, ledger); // an older file without the icon, restored here
  assert.equal(saved.meta.merchantIcons[key], 'brand:bosch');
  assert.equal(L.rememberedName(saved, { note: 'Example Store — invoice 456' }), 'Example Store');
  assert.equal(L.rememberedIcon(saved, { note: 'Example Store — invoice 456' }), 'brand:bosch');
  assert.equal(L.rememberedIcon(L.setMerchantIcon(saved, note, 'initials'), { note }), 'initials');
  assert.equal(L.rememberedIcon(L.setMerchantIcon(saved, note, ''), { note }), '');
  assert.equal(L.rememberedIcon(L.setMerchantIcon(saved, note, 'javascript:alert(1)'), { note }), 'brand:bosch');
});
