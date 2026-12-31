// A big bank file must not hold up the page: nothing may look at every other row for each row. This counts how often
// each piece of the import code runs, with 400 and with 1,600 rows, so the speed of the machine plays no part.
// In a file of its own: Node only gives the counts for code that was first compiled after the counting began.
//
// Not covered: a search inside a built-in without a callback (array.includes); work that is slower by a fixed factor;
// a ledger that already holds many entries, or many of one day; and rows that name their file (sourceId), for which
// detectTransfers compares every pair today.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { Session } from "node:inspector/promises";

const LIMIT = 6; // four times the rows: 4 is right, 16 is every row against every row
const session = new Session();
session.connect();
await session.post("Profiler.enable");
await session.post("Profiler.startPreciseCoverage", { callCount: true, detailed: true });

function rowsOver(days) {
  return Array.from({ length: days * 4 }, (_, i) => {
    const date = new Date(Date.UTC(2020, 0, 1 + i % days)).toISOString().slice(0, 10);
    return { date, bookingDate: date, amountMinor: -100 - (i % 50), currency: "EUR", payee: `Shop ${i % 200}`, text: `Item ${i}`, pending: false, accountId: "bank" };
  });
}

// The functions of one import with their blocks: Map "file function@start" → [{ start, end, count }]
async function countImport(run, days, change = source => source) {
  const root = {};
  let id = 0;
  const load = (folder, name, edit, extra) => vm.runInNewContext(edit(fs.readFileSync(new URL(`../${folder}/${name}`, import.meta.url), "utf8")), { window: root, globalThis: root, ...extra }, { filename: `${run}/${days}/${name}` });
  load("core", "ledger-core.js", source => source, { crypto: { randomUUID: () => `id-${++id}` } });
  load("public", "bank-import.js", change, { module: { exports: {} }, TextDecoder, Blob, DecompressionStream });
  const ledger = root.LifeLedgerLedger.normalize(undefined, { lang: "de" });
  ledger.accounts.push({ id: "bank", name: "Bank", currency: "EUR", kind: "checking", icon: "wallet", color: "sage", archived: false, openingBalanceMinor: 0, openingDate: "2020-01-01" });
  const rows = rowsOver(days), B = root.LifeLedgerBankImport;
  await session.post("Profiler.takePreciseCoverage"); // starts again at zero
  const plan = B.planImport(ledger, "bank", rows, { skipPending: true });
  const out = B.commitImport(ledger, plan, { accountId: "bank", includeNew: true, newIndices: plan.new.map(x => x.index) });
  const { result } = await session.post("Profiler.takePreciseCoverage");
  assert.equal(out.ledger.transactions.length, rows.length);
  const counts = new Map();
  for (const script of result) {
    if (!script.url.startsWith(`${run}/${days}/`)) continue;
    for (const f of script.functions) {
      if (["planImport", "commitImport"].includes(f.functionName)) assert.ok(f.isBlockCoverage && f.ranges.length > 1, `no counts inside ${f.functionName}: this test would pass without looking`);
      counts.set(`${script.url.split("/").pop()} ${f.functionName || "(unnamed)"}@${f.ranges[0].startOffset}`, f.ranges.map(r => ({ start: r.startOffset, end: r.endOffset, count: r.count })));
    }
  }
  for (const name of ["planImport", "commitImport"]) assert.ok([...counts.keys()].some(key => key.includes(` ${name}@`)), `${name} was not counted`);
  return counts;
}

async function growsTooFast(run, change) {
  const few = await countImport(run, 100, change), many = await countImport(run, 400, change), found = [];
  for (const [name, blocks] of many) {
    const before = few.get(name) || [];
    for (const { start, end, count } of blocks) {
      if (count <= 1600) continue;
      // A block that ran as often as the one around it is not listed: take the smallest one around it.
      const around = before.filter(b => b.start <= start && b.end >= end).sort((a, b) => (a.end - a.start) - (b.end - b.start))[0]?.count || 0;
      if (count > LIMIT * Math.max(1, around)) found.push(`${name} at ${start}: ${around} → ${count}`);
    }
  }
  return found;
}

test("four times the rows are about four times the work", async () => {
  assert.deepEqual(await growsTooFast("as it is"), []);
});

test("a search through all rows for each row is found, with its function", async () => {
  const place = "const slotKey = JSON.stringify([fp, slot]);";
  const found = await growsTooFast("planted", source => {
    assert.equal(source.split(place).length, 2);
    return source.replace(place, `${place} for (const other of annotated) { if (other.text === fp) break; }`);
  });
  assert.ok(found.length && found.every(line => line.includes("planImport@")), found.join("\n"));
});
