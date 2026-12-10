import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import '../public/ledger-core.js';
import '../public/bank-import.js';

const L = globalThis.LifeLedgerLedger;

// Match the Money page's load-time repair and all-account reporting scope.
export function auditLedger(raw, { from = '', to = '9999-12' } = {}) {
  const ledger = L.scopeMoneyAccounts(globalThis.LifeLedgerBankImport.refreshImportedRows(L.normalize(raw.ledger || raw)).ledger);
  const months = [...new Set(ledger.transactions.map(tx => tx.date.slice(0, 7)))].filter(ym => ym >= from && ym <= to).sort();
  const history = new Map(L.moneyHistory(ledger).months.map(m => [m.ym, m]));
  const violations = [];
  for (const ym of months) {
    const month = L.moneyMonth(ledger, ym);
    const ring = L.spendingBreakdown(ledger, month.categories);
    const fixed = L.fixedMonth(ledger, ym);
    const income = L.incomeBreakdown(ledger, ym);
    const equal = (check, actual, expected) => {
      if (actual !== expected) violations.push({ month: ym, check, actual, expected });
    };
    equal('overview income == income ring', month.incomeMinor, income.reduce((sum, c) => sum + c.amountMinor, 0));
    equal('spending == ring center', month.expenseMinor, ring.totalMinor);
    equal('spending == positive category nets minus refund rows', month.expenseMinor, ring.positiveMinor - ring.refundMinor);
    equal('breakdown pieces == spending', month.fixedMinor + month.variableMinor - month.refundMinor, month.expenseMinor);
    equal('fixed card actual == overview fixed & subscriptions', fixed.actualMinor, month.fixedMinor);
    equal('fixed row sum == fixed card actual', fixed.items.reduce((sum, item) => sum + item.actualMinor, 0), fixed.actualMinor);
    equal('nonnegative displayed spending/refund rows', [...ring.positive, ...ring.refunds, ...fixed.items.map(r => ({ amountMinor: r.actualMinor }))].filter(r => r.amountMinor < 0).length, 0);
    equal('nonnegative gross spending pieces', Number(month.fixedMinor < 0 || month.variableMinor < 0 || month.refundMinor < 0), 0);
    equal('refunds excluded from income ring', income.filter(r => r.categoryId === 'refunds' || ledger.categories.find(c => c.id === r.categoryId)?.kind === 'expense').length, 0);
    equal('history spending == overview', history.get(ym)?.expenseMinor ?? 0, month.expenseMinor);
    equal('history income == overview', history.get(ym)?.incomeMinor ?? 0, month.incomeMinor);
  }
  return { months, violations };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Usage: node scripts/ledger-audit.mjs <ledger.json> [from YYYY-MM] [to YYYY-MM]');
  const result = auditLedger(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), { from: process.argv[3], to: process.argv[4] });
  for (const violation of result.violations) console.log(JSON.stringify(violation));
  console.log(`Audited ${result.months.length} months: ${result.months[0] || 'none'} to ${result.months.at(-1) || 'none'}`);
  console.log(`${result.violations.length} violations`);
  process.exitCode = result.violations.length ? 1 : 0;
}
