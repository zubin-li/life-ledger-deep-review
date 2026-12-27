// P1 batch 2: fixed charges and the Today page.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const root = {};
let n = 0;
vm.runInNewContext(read("core/ledger-core.js"), { window: root, globalThis: root, crypto: { randomUUID: () => `id-${++n}` } });
vm.runInNewContext(read("public/bank-import.js"), { window: root, globalThis: root, module: { exports: {} }, TextDecoder, Blob, DecompressionStream });
const L = root.LifeLedgerLedger, B = root.LifeLedgerBankImport;
const plain = v => JSON.parse(JSON.stringify(v));

function ledgerWith(recurring) {
  const ledger = plain(L.normalize(undefined, { lang: "en" }));
  ledger.accounts.push({ id: "giro", name: "Giro", currency: "EUR", kind: "checking", archived: false, openingBalanceMinor: 0, openingDate: "2026-01-01" });
  const cat = ledger.categories.find(c => c.kind === "expense" && !c.isGroup).id;
  ledger.recurring = recurring.map(r => ({ accountId: "giro", categoryId: cat, currency: "EUR", cadence: "monthly", dayOfMonth: 5, note: r.id, ...r }));
  return ledger;
}

test("M3-20: two equal fixed charges in one category are both posted", () => {
  const out = L.autoPostDueMonthlyRecurring(ledgerWith([{ id: "a", amountMinor: -1000 }, { id: "b", amountMinor: -1000 }]), { today: "2026-11-06" });
  assert.deepEqual(plain(out.transactions).map(t => t.recurringId).sort(), ["a", "b"]);
});

test("M3-19: an automatic entry has the same id on every device, so sync merges it into one", () => {
  const ledger = ledgerWith([{ id: "a", amountMinor: -1000 }]);
  const one = plain(L.autoPostDueMonthlyRecurring(ledger, { today: "2026-11-06" }).transactions)[0];
  const two = plain(L.autoPostDueMonthlyRecurring(ledger, { today: "2026-11-07" }).transactions)[0];
  assert.equal(one.id, "auto-a-2026-11");
  assert.equal(two.id, one.id);
});

test("M3-18: a deleted automatic entry stays deleted this month and comes back with undo", () => {
  const first = L.autoPostDueMonthlyRecurring(ledgerWith([{ id: "a", amountMinor: -1000 }]), { today: "2026-11-06" });
  const tx = plain(first.transactions)[0];
  const removed = L.removeTransaction(first.ledger, tx.id);
  assert.equal(L.autoPostDueMonthlyRecurring(removed.ledger, { today: "2026-11-20" }), null, "not re-posted this month");
  assert.ok(L.autoPostDueMonthlyRecurring(removed.ledger, { today: "2026-12-06" }), "next month still posts");
  const undone = plain(L.restoreTransaction(removed.ledger, removed.removed, removed.index));
  assert.deepEqual(undone.recurring[0].skippedMonths || [], []);
});

test("M3-45: the bank row for an auto-posted fixed charge a week later replaces it", () => {
  const posted = L.autoPostDueMonthlyRecurring(ledgerWith([{ id: "a", amountMinor: -1299, note: "Netflix" }]), { today: "2026-11-06" });
  const row = { accountId: "giro", date: "2026-11-12", amountMinor: -1299, currency: "EUR", payee: "NETFLIX.COM", text: "Netflix" };
  const plan = plain(B.planImport(posted.ledger, "giro", [row]));
  assert.equal((plan.new || []).length, 0, "not a second Netflix charge");
  assert.equal(plan.matched.length, 1);
});

test("M5-2/M5-16/M5-22/M5-27: Today follows the new day, saves pending check-ins, opens today's journal, keeps the mood reason", () => {
  assert.match(read("ui/page-events.js"), /setInterval\(followNewDay, 60000\)/);
  const actions = read("ui/today-actions.js");
  assert.match(actions, /addEventListener\?\.\("pagehide", flushHabitCommits\)/);
  assert.match(actions, /moodReason: current\.moodReason \|\| ""/);
  assert.match(read("ui/week-journal.js"), /export function goTodayJournal\(\) \{[\s\S]{0,200}pageState\.selectedPlanningDate = isoDate\(pageState\.cursor\)/);
  assert.match(read("ui/views/DailyToolCard.jsx"), /text\.value = log\.moodReason \|\| "";/);
});
