// #114: an old import that pays a fixed item is not posted again.
import assert from "node:assert/strict";
import test from "node:test";
import { moneyApp, oldImport, rows } from "./helpers/money-render.mjs";

const TODAY = "2026-12-02"; // the first Wednesday of the month, so a weekly item is due once
const PAID = [["imported", "education"]];

for (const cadence of ["monthly", "weekly"]) test(`an old import that pays a ${cadence} fixed item is not posted again`, () => {
  assert.deepEqual(rows(moneyApp(TODAY, { ledger: oldImport(TODAY, { cadence }) }).open()), PAID);
});

test("a fixed item that nothing has paid is still posted when Money opens", () => {
  assert.deepEqual(rows(moneyApp(TODAY, { ledger: oldImport(TODAY, { paid: false }) }).open()), [["auto-rec-lessons-2026-12", "education"]]);
});

test("records replaced after Money was already open get today's categories, also when nothing is due", () => {
  const app = moneyApp(TODAY, { ledger: oldImport(TODAY, { paid: false }) });
  app.open();
  app.state = { ledger: { ...oldImport(TODAY), recurring: [] } };
  assert.deepEqual(rows(app.open()), PAID);
});

// An import, or a category rule learned meanwhile, changes the ledger without a new set of records.
test("nor is one that comes into the same records after Money was already open", () => {
  const app = moneyApp(TODAY, { ledger: oldImport(TODAY, { paid: false }) });
  app.open();
  app.state.ledger = oldImport(TODAY);
  assert.deepEqual(rows(app.open()), PAID);
});

test("the same holds for records replaced after Money was already open", () => {
  const app = moneyApp(TODAY, { ledger: oldImport(TODAY, { paid: false }) });
  app.open();
  app.state = { ledger: oldImport(TODAY) };
  assert.deepEqual(rows(app.open()), PAID);
});
