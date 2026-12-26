import { moneySource } from "./helpers/app-source.mjs";
import { renderedIndex } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { performance } from "node:perf_hooks";
import { deflateRawSync } from "node:zlib";

const fixtures = new URL("./fixtures/bank/", import.meta.url);
const readFixture = name => fs.readFileSync(new URL(name, fixtures));
const readTextFixture = name => readFixture(name).toString("latin1");

// Small, valid synthetic ZIPs, including Excel's optional data descriptors.
function zipXml(entries, { stored = false, descriptor = false } = {}) {
  const locals = [], directory = [];
  let offset = 0;
  for (const [path, xml] of Object.entries(entries)) {
    const name = Buffer.from(path), raw = Buffer.from(xml);
    const compressed = stored ? raw : deflateRawSync(raw);
    let crc = 0xffffffff;
    for (const byte of raw) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    crc = (crc ^ 0xffffffff) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(descriptor ? 8 : 0, 6);
    local.writeUInt16LE(stored ? 0 : 8, 8);
    local.writeUInt16LE(name.length, 26);
    if (!descriptor) {
      local.writeUInt32LE(crc, 14);
      local.writeUInt32LE(compressed.length, 18);
      local.writeUInt32LE(raw.length, 22);
    }
    const trailer = Buffer.alloc(descriptor ? 16 : 0);
    if (descriptor) {
      trailer.writeUInt32LE(0x08074b50);
      trailer.writeUInt32LE(crc, 4);
      trailer.writeUInt32LE(compressed.length, 8);
      trailer.writeUInt32LE(raw.length, 12);
    }
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(descriptor ? 8 : 0, 8);
    central.writeUInt16LE(stored ? 0 : 8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, compressed, trailer);
    directory.push(central, name);
    offset += local.length + name.length + compressed.length + trailer.length;
  }
  const end = Buffer.alloc(22), dir = Buffer.concat(directory);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(directory.length / 2, 8);
  end.writeUInt16LE(directory.length / 2, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

function amexXlsx(options) {
  const xmlEscape = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const csv = readFixture("amex-weitere-2026-10.csv").toString("utf8").trim().split("\n").map(r => r.split(","));
  const rows = [["Transaktionsdetails"], ["Erstellt für"], ["Alex Beispiel"], ["Konto #"], ["XXXX-XXXXXX-71"], [], ...csv];
  const strings = [];
  const sheet = `<worksheet><sheetData>${rows.map((row, i) => `<row r="${i + 1}">${row.map((value, j) => {
    const ref = `${String.fromCharCode(65 + j)}${i + 1}`;
    if (i > 6 && j === 2) return `<c r="${ref}"><v>${Number(value)}</v></c>`;
    strings.push(value);
    return `<c t="s" r="${ref}"><v>${strings.length - 1}</v></c>`;
  }).join("")}</row>`).join("")}</sheetData></worksheet>`;
  return zipXml({
    "xl/sharedStrings.xml": `<sst>${strings.map(s => `<si><t>${xmlEscape(s)}</t></si>`).join("")}</sst>`,
    "xl/worksheets/sheet1.xml": sheet,
  }, options);
}

function loadSandbox() {
  const root = {};
  let n = 0;
  const code = p => fs.readFileSync(new URL(`../${/^(ledger-core|habit-analytics|focus-timer|media-backup|health-import)\.js$/.test(p) ? "core" : "public"}/${p}`, import.meta.url), "utf8");
  vm.runInNewContext(code("ledger-core.js"), { window: root, globalThis: root, crypto: { randomUUID: () => `id-${++n}` } });
  vm.runInNewContext(code("bank-import.js"), { window: root, globalThis: root, module: { exports: {} }, TextDecoder, Blob, DecompressionStream });
  const plain = v => {
    // vm context: its Map is a different class, so instanceof fails
    if (Object.prototype.toString.call(v) === "[object Map]") return new Map(v);
    if (v === undefined) return v;
    return JSON.parse(JSON.stringify(v));
  };
  const L = Object.fromEntries(
    Object.entries(root.LifeLedgerLedger).map(([k, f]) => [k, typeof f === "function" ? (...a) => { const result = f(...a); return result?.then ? result.then(plain) : plain(result); } : f]),
  );
  const B = Object.fromEntries(
    Object.entries(root.LifeLedgerBankImport).map(([k, f]) => [k, typeof f === "function" ? (...a) => { const result = f(...a); return result?.then ? result.then(plain) : plain(result); } : f]),
  );
  return { L, B, root };
}

function ledgerWithAccounts() {
  const { L, B, root } = loadSandbox();
  const ledger = L.normalize(undefined, { lang: "de" });
  const addAcc = (name, kind, open) => {
    const id = `acc-${name}`;
    ledger.accounts.push({
      id,
      name,
      currency: "EUR",
      kind,
      icon: "wallet",
      color: "sage",
      archived: false,
      openingBalanceMinor: open,
      openingDate: "2026-09-01",
    });
    return id;
  };
  const acc = {
    sparkasse: addAcc("Sparkasse", "checking", 0),
    ing: addAcc("ING", "checking", 120000),
    dkb: addAcc("DKB", "checking", 300000),
    n26: addAcc("N26", "checking", 0),
    card: addAcc("Visa", "credit", -15000),
  };
  return { L, B, root, ledger, acc };
}

function rowsFromFile(B, filename, accountId) {
  const bytes = readFixture(filename);
  const text = B.decodeBytes(bytes);
  const parsed = B.parseStatement(text);
  return { parsed, rows: B.applyMapping(parsed, parsed.guessedMapping, accountId, { sourceId: filename }), text };
}

function commitBooked(B, ledger, accountId, plan) {
  const indices = [...(plan.new || []).map(x => x.index), ...(plan.possibleDuplicates || []).map(x => x.index)];
  return B.commitImport(ledger, plan, { accountId, includeNew: true, newIndices: (plan.new || []).map(x => x.index) }).ledger;
}

const PRESET_FILES = [
  { file: "sparkasse-2026-10.csv", preset: "sparkasse", booked: 8, sum: 140593 },
  { file: "ing-2026-10.csv", preset: "ing", booked: 6, sum: -55394, closing: 64606 },
  { file: "dkb-2026-10.csv", preset: "dkb", booked: 5, sum: 40882, closing: 340882 },
  { file: "n26-2026-10.csv", preset: "n26", booked: 4, sum: 7139 },
  { file: "kreditkarte-2026-10.csv", preset: "kreditkarte", booked: 5, sum: 3711, closing: -11289 },
];

for (const spec of PRESET_FILES) {
  test(`parse ${spec.preset}: row count + sum + preset`, () => {
    const { B, acc } = ledgerWithAccounts();
    const map = { sparkasse: acc.sparkasse, ing: acc.ing, dkb: acc.dkb, n26: acc.n26, kreditkarte: acc.card };
    const { parsed, rows } = rowsFromFile(B, spec.file, map[spec.preset]);
    assert.equal(parsed.presetId, spec.preset);
    assert.equal(rows.length, spec.booked + (spec.file.includes("sparkasse") ? 1 : spec.file.includes("ing") ? 1 : spec.file.includes("dkb") ? 1 : spec.file.includes("n26") ? 1 : spec.file.includes("kreditkarte") ? 1 : 0));
    assert.equal(B.sumBookedRows(rows), spec.sum);
    if (spec.closing !== undefined) {
      assert.equal(parsed.meta.closingBalanceMinor, spec.closing);
    }
  });
}

test("decodeBytes preserves Windows-1252 umlauts and € from fixtures", () => {
  const { B } = ledgerWithAccounts();
  const raw = readFixture("dkb-2026-10.csv");
  const text = B.decodeBytes(raw);
  assert.match(text, /Grünstraße/);
  assert.match(text, /Späti/);
  const ing = B.decodeBytes(readFixture("ing-2026-10.csv"));
  assert.match(ing, /Größenwahn/);
  const cc = B.decodeBytes(readFixture("kreditkarte-2026-10.csv"));
  assert.match(cc, /Zahlung – Danke/);
});

test("decodeBytes keeps UTF-8 dashes and quotes (no cp1252 mojibake)", () => {
  const { B } = ledgerWithAccounts();
  const text = "Booking Date,Partner Name\n2026-02-11,Alex Beispiel — Fintiba ‘Miete’ München";
  assert.equal(B.decodeBytes(new TextEncoder().encode(text)), text);
});

test("fingerprint occurrence count keeps two identical same-day rows", () => {
  const { B, acc } = ledgerWithAccounts();
  const { rows } = rowsFromFile(B, "sparkasse-2026-10.csv", acc.sparkasse);
  const dupes = rows.filter(r => r.payee.includes("Bäckerei") && r.date === "2026-10-27");
  assert.equal(dupes.length, 2);
  const fp = B.fingerprint({ ...dupes[0], accountId: acc.sparkasse });
  assert.equal(dupes[0].amountMinor, dupes[1].amountMinor);
  assert.equal(B.fingerprint({ ...dupes[1], accountId: acc.sparkasse }), fp);
  const counts = B.fingerprintCounts(dupes, acc.sparkasse);
  assert.equal(counts.get(fp), 2);
});

test("overlapping second-month import is idempotent on re-import", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  let state = ledger;
  const importFile = (name, accountId) => {
    const { rows } = rowsFromFile(B, name, accountId);
    const plan = B.planImport(state, accountId, rows, { skipPending: true });
    const before = state.transactions.length;
    const dupes = (plan.possibleDuplicates || []).length;
    const fresh = (plan.new || []).length;
    state = B.commitImport(state, plan, {
      accountId,
      includeNew: true,
      newIndices: (plan.new || []).map(x => x.index),
    }).ledger;
    return { before, after: state.transactions.length, added: state.transactions.length - before, dupes, fresh };
  };
  const october = rowsFromFile(B, "sparkasse-2026-10.csv", acc.sparkasse).rows;
  const preview = B.planImport(state, acc.sparkasse, october, { skipPending: true });
  assert.equal((preview.transfers || []).some(t => t.kind === "withinFile" || t.kind === "ledger"), false);
  assert.ok(preview.transfers.some(t => t.kind === "possible-own" && /visa kreditkarte/i.test(t.row?.payee || "")));
  const a = importFile("sparkasse-2026-10.csv", acc.sparkasse);
  assert.equal(a.added, 8);
  const b = importFile("sparkasse-2026-11.csv", acc.sparkasse);
  assert.equal(b.fresh, 4);
  assert.equal(b.added, 4);
  assert.ok(b.dupes >= 3);
  const c = importFile("sparkasse-2026-11.csv", acc.sparkasse);
  assert.equal(c.fresh, 0);
  assert.equal(c.added, 0);
  assert.ok(c.dupes >= 6);
});

test("exact amount within ±3 days merges manual entry; keeps user date and category", () => {
  let { L, B, ledger, acc } = ledgerWithAccounts();
  const groceries = ledger.categories.find(c => c.defaultSlug === "groceries" || c.name === "Groceries").id;
  const added = L.addTransaction(ledger, {
    accountId: acc.sparkasse,
    categoryId: groceries,
    amountMinor: -4567,
    currency: "EUR",
    date: "2026-10-03",
    note: "REWE manual",
  });
  ledger = added.ledger;
  const manual = added.transaction;
  const { rows } = rowsFromFile(B, "sparkasse-2026-10.csv", acc.sparkasse);
  const rewe = rows.find(r => r.payee.includes("REWE") && !r.pending);
  assert.ok(rewe);
  rewe.date = "2026-10-05";
  const plan = B.planImport(ledger, acc.sparkasse, rows, { skipPending: true });
  const match = (plan.matched || []).find(m => m.txId === manual.id);
  assert.ok(match, "expected auto match");
  const committed = B.commitImport(ledger, plan, { accountId: acc.sparkasse, merges: { [match.index]: manual.id } }).ledger;
  const tx = committed.transactions.find(t => t.id === manual.id);
  assert.equal(tx.date, "2026-10-03");
  assert.equal(tx.categoryId, groceries);
  assert.equal(tx.note, "REWE manual");
  assert.equal(tx.amountMinor, -4567);
  assert.equal(tx.bookingDate, rewe.bookingDate);
});

test("ambiguous manual match is not auto-merged", () => {
  let { L, B, ledger, acc } = ledgerWithAccounts();
  const cat = ledger.categories.find(c => c.kind === "expense").id;
  const ra = L.addTransaction(ledger, { accountId: acc.ing, categoryId: cat, amountMinor: -380, currency: "EUR", date: "2026-10-25", note: "A" });
  ledger = ra.ledger;
  const a = ra.transaction;
  const rb = L.addTransaction(ledger, { accountId: acc.ing, categoryId: cat, amountMinor: -380, currency: "EUR", date: "2026-10-26", note: "B" });
  ledger = rb.ledger;
  const b = rb.transaction;
  const { rows } = rowsFromFile(B, "ing-2026-10.csv", acc.ing);
  const cafe = rows.filter(r => r.payee.includes("Größenwahn") && !r.pending);
  assert.equal(cafe.length, 2);
  const plan = B.planImport(ledger, acc.ing, rows, { skipPending: true });
  assert.equal((plan.matched || []).length, 0);
  const amb = (plan.suggestions || []).filter(s => s.kind === "ambiguous");
  assert.ok(amb.length >= 1);
  const newCafe = (plan.new || []).filter(n => n.row.payee.includes("Größenwahn"));
  const still = B.commitImport(ledger, plan, {
    accountId: acc.ing,
    includeNew: true,
    newIndices: newCafe.map(n => n.index),
  }).ledger;
  assert.equal(still.transactions.filter(t => t.id === a.id).length, 1);
  assert.equal(still.transactions.filter(t => t.id === b.id).length, 1);
  assert.ok(still.transactions.filter(t => t.source === "import").length >= 2);
});

test("transfer pairing links ledger row after first side imported", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const { rows: dkbRows } = rowsFromFile(B, "dkb-2026-10.csv", acc.dkb);
  const dkbXfer = dkbRows.find(r => r.amountMinor === 50000);
  let state = ledger;
  const p0 = B.planImport(state, acc.dkb, [dkbXfer], { skipPending: true });
  state = B.commitImport(state, p0, { accountId: acc.dkb, includeNew: true, newIndices: [0] }).ledger;
  const dkbTx = state.transactions.at(-1);
  const { rows: ingRows } = rowsFromFile(B, "ing-2026-10.csv", acc.ing);
  const ingXfer = ingRows.find(r => r.amountMinor === -50000);
  const p1 = B.planImport(state, acc.ing, [ingXfer], { skipPending: true });
  const xfer = (p1.transfers || []).find(t => t.kind === "ledger");
  assert.ok(xfer);
  const out = B.commitImport(state, p1, { accountId: acc.ing, includeNew: true, newIndices: [0] });
  const ingTx = out.ledger.transactions.at(-1);
  const linked = B.commitImport(out.ledger, { transfers: [], new: [], matched: [], possibleDuplicates: [], skipped: [] }, {
    accountId: acc.ing,
    transfers: [{ txIds: [dkbTx.id, ingTx.id] }],
    linkTransfersOnly: true,
  });
  assert.equal(linked.ledger.transactions.find(t => t.id === dkbTx.id).transfer, true);
  assert.equal(linked.ledger.transactions.find(t => t.id === ingTx.id).transfer, true);
});

test("undoImport restores ledger deep-equal to pre-commit", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  const before = JSON.parse(JSON.stringify(ledger));
  const { rows } = rowsFromFile(B, "n26-2026-10.csv", acc.n26);
  const plan = B.planImport(ledger, acc.n26, rows, { skipPending: true });
  const { ledger: after, batchId } = B.commitImport(ledger, plan, {
    accountId: acc.n26,
    includeNew: true,
    newIndices: (plan.new || []).map(x => x.index),
  });
  assert.notDeepEqual(after.transactions, before.transactions);
  const undone = B.undoImport(after, batchId).ledger;
  assert.deepEqual(undone.transactions, before.transactions);
  assert.deepEqual(undone.meta.importBatches || [], before.meta.importBatches || []);
});

test("checkClosingBalance warns on statement mismatch", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  const { parsed, rows } = rowsFromFile(B, "ing-2026-10.csv", acc.ing);
  let state = ledger;
  const plan = B.planImport(state, acc.ing, rows, { skipPending: true });
  state = B.commitImport(state, plan, { accountId: acc.ing, includeNew: true, newIndices: (plan.new || []).map(x => x.index) }).ledger;
  const ok = B.checkClosingBalance(state, acc.ing, parsed.meta.closingBalanceMinor, "2026-10-31");
  assert.equal(ok.expected, 64606);
  assert.equal(ok.ok, true);
  const bad = B.checkClosingBalance(state, acc.ing, parsed.meta.closingBalanceMinor + 100, "2026-10-31");
  assert.equal(bad.warning, true);
  assert.notEqual(bad.diff, 0);
});

test("10k synthetic rows plan+commit under 2s", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const rows = [];
  for (let i = 0; i < 10000; i++) {
    rows.push({
      date: `2024-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`,
      bookingDate: `2024-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`,
      amountMinor: -100 - (i % 50),
      currency: "EUR",
      payee: `Shop ${i % 200}`,
      text: `Item ${i}`,
      pending: false,
      accountId: acc.sparkasse,
    });
  }
  // CPU time of this test process, not wall clock: node --test runs ~70 files at once, so wall time measured the
  // neighbours (565 ms alone, 2.2-2.8 s inside the full run, 2026-12-25).
  const t0 = process.cpuUsage();
  const plan = B.planImport(ledger, acc.sparkasse, rows, { skipPending: true });
  const { ledger: next } = B.commitImport(ledger, plan, {
    accountId: acc.sparkasse,
    includeNew: true,
    newIndices: (plan.new || []).map(x => x.index),
  });
  const used = process.cpuUsage(t0);
  const ms = (used.user + used.system) / 1000;
  assert.equal(next.transactions.length, 10000);
  // ~340 ms locally (main and branch alike, 2026-12-22); shared CI runners measured 2,088 ms once, so CI gets headroom.
  const budget = process.env.CI ? 5000 : 2000;
  assert.ok(ms < budget, `plan+commit took ${ms.toFixed(0)}ms (budget ${budget})`);
});

test("kreditkarte CSV is not mis-detected as DKB (High #1)", () => {
  const { B, acc } = ledgerWithAccounts();
  const { parsed, rows } = rowsFromFile(B, "kreditkarte-2026-10.csv", acc.card);
  assert.equal(parsed.presetId, "kreditkarte");
  assert.equal(rows.filter(r => !r.pending).length, 5);
});

test("one manual row cannot satisfy two identical bank rows (High #4)", () => {
  let { L, B, ledger, acc } = ledgerWithAccounts();
  const cat = ledger.categories.find(c => c.kind === "expense").id;
  const added = L.addTransaction(ledger, {
    accountId: acc.sparkasse,
    categoryId: cat,
    amountMinor: -320,
    currency: "EUR",
    date: "2026-10-27",
    note: "Bäckerei",
  });
  ledger = added.ledger;
  const rows = [
    {
      date: "2026-10-27",
      bookingDate: "2026-10-27",
      amountMinor: -320,
      currency: "EUR",
      payee: "Bäckerei Müller",
      text: "Kartenzahlung",
      pending: false,
      accountId: acc.sparkasse,
    },
    {
      date: "2026-10-27",
      bookingDate: "2026-10-27",
      amountMinor: -320,
      currency: "EUR",
      payee: "Bäckerei Müller",
      text: "Kartenzahlung",
      pending: false,
      accountId: acc.sparkasse,
    },
  ];
  const plan = B.planImport(ledger, acc.sparkasse, rows, { skipPending: true });
  assert.equal((plan.matched || []).length, 1);
  assert.equal((plan.new || []).length, 1);
  const committed = B.commitImport(ledger, plan, {
    accountId: acc.sparkasse,
    includeNew: true,
    newIndices: (plan.new || []).map(n => n.index),
  }).ledger;
  assert.equal(committed.transactions.length, 2);
});

test("user-confirmed merge on plan.new row updates manual tx (High #5)", () => {
  let { L, B, ledger, acc } = ledgerWithAccounts();
  const cat = ledger.categories.find(c => c.kind === "expense").id;
  const added = L.addTransaction(ledger, {
    accountId: acc.sparkasse,
    categoryId: cat,
    amountMinor: -6200,
    currency: "EUR",
    date: "2026-09-28",
    note: "Stadtwerke guess",
  });
  ledger = added.ledger;
  const manual = added.transaction;
  const row = {
    date: "2026-10-12",
    bookingDate: "2026-10-12",
    amountMinor: -6200,
    currency: "EUR",
    payee: "Stadtwerke München",
    text: "Strom",
    pending: false,
    accountId: acc.sparkasse,
  };
  const plan = B.planImport(ledger, acc.sparkasse, [row], { skipPending: true });
  assert.equal((plan.matched || []).length, 0);
  const neu = (plan.new || [])[0];
  assert.ok(neu);
  const committed = B.commitImport(ledger, plan, {
    accountId: acc.sparkasse,
    merges: { [neu.index]: manual.id },
    includeNew: true,
    newIndices: [],
  }).ledger;
  const tx = committed.transactions.find(t => t.id === manual.id);
  assert.equal(tx.bankFingerprint, B.fingerprint({ ...row, accountId: acc.sparkasse }));
  assert.equal(committed.transactions.filter(t => t.source === "import").length, 0);
});

test("transfer link in one commit via rowIndex + ledgerTxId (High #3)", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const { rows: dkbRows } = rowsFromFile(B, "dkb-2026-10.csv", acc.dkb);
  const dkbXfer = dkbRows.find(r => r.amountMinor === 50000);
  let state = ledger;
  const p0 = B.planImport(state, acc.dkb, [dkbXfer], { skipPending: true });
  state = B.commitImport(state, p0, { accountId: acc.dkb, includeNew: true, newIndices: [0] }).ledger;
  const dkbTx = state.transactions.find(t => t.accountId === acc.dkb && t.amountMinor === 50000);
  const { rows: ingRows } = rowsFromFile(B, "ing-2026-10.csv", acc.ing);
  const ingXfer = ingRows.find(r => r.amountMinor === -50000);
  const p1 = B.planImport(state, acc.ing, [ingXfer], { skipPending: true });
  const out = B.commitImport(state, p1, {
    accountId: acc.ing,
    includeNew: true,
    newIndices: [0],
    transfers: [{ rowIndex: 0, ledgerTxId: dkbTx.id }],
  });
  assert.equal(out.ledger.transactions.find(t => t.id === dkbTx.id).transfer, true);
  const ingTx = out.ledger.transactions.find(t => t.accountId === acc.ing && t.amountMinor === -50000);
  assert.equal(ingTx.transfer, true);
});

test("merge assigns account to manual row without accountId (Med #7)", () => {
  let { L, B, ledger, acc } = ledgerWithAccounts();
  const cat = ledger.categories.find(c => c.kind === "expense").id;
  const added = L.addTransaction(ledger, {
    accountId: "",
    categoryId: cat,
    amountMinor: -1235,
    currency: "EUR",
    date: "2026-11-10",
    note: "dm",
  });
  ledger = added.ledger;
  const manual = added.transaction;
  const row = {
    date: "2026-11-10",
    bookingDate: "2026-11-10",
    amountMinor: -1235,
    currency: "EUR",
    payee: "dm-drogerie markt",
    text: "Kartenzahlung",
    pending: false,
    accountId: acc.sparkasse,
  };
  const plan = B.planImport(ledger, acc.sparkasse, [row], { skipPending: true });
  const match = (plan.matched || [])[0];
  assert.ok(match?.auto);
  const committed = B.commitImport(ledger, plan, { accountId: acc.sparkasse, merges: { [match.index]: manual.id } }).ledger;
  assert.equal(committed.transactions.find(t => t.id === manual.id).accountId, acc.sparkasse);
});

test("undoImport restores pre-existing transfer flag (Med #11)", () => {
  let { L, B, ledger, acc } = ledgerWithAccounts();
  const cat = ledger.categories.find(c => c.kind === "expense").id;
  const a = L.addTransaction(ledger, {
    accountId: acc.sparkasse,
    categoryId: cat,
    amountMinor: -10000,
    currency: "EUR",
    date: "2026-10-01",
    note: "xfer A",
    transfer: true,
  });
  ledger = a.ledger;
  const b = L.addTransaction(ledger, {
    accountId: acc.n26,
    categoryId: cat,
    amountMinor: 10000,
    currency: "EUR",
    date: "2026-10-01",
    note: "xfer B",
  });
  ledger = b.ledger;
  const before = JSON.parse(JSON.stringify(ledger));
  const linked = B.commitImport(ledger, { matched: [], new: [], possibleDuplicates: [], skipped: [] }, {
    accountId: acc.sparkasse,
    linkTransfersOnly: true,
    transfers: [{ txIds: [a.transaction.id, b.transaction.id] }],
  });
  assert.equal(linked.ledger.transactions.find(t => t.id === a.transaction.id).transfer, true);
  const undone = B.undoImport(linked.ledger, linked.batchId).ledger;
  assert.equal(undone.transactions.find(t => t.id === a.transaction.id).transfer, true);
  assert.deepEqual(undone.transactions, before.transactions);
});

test("guessCategory does not fall back to first expense category", () => {
  const { B, ledger } = ledgerWithAccounts();
  const row = { payee: "Mystery shop", text: "", amountMinor: -999 };
  const g = B.guessCategory(ledger, row);
  assert.equal(g.categoryId, "");
  assert.equal(ledger.categories.find(c => c.kind === "expense" && !c.archived)?.id === g.categoryId, false);
});

test("German statement merchants map to expected default categories", () => {
  const { L, ledger } = ledgerWithAccounts();
  const samples = [
    ["Techniker Krankenkasse", "health-insurance"],
    ["GETEC PM MAGDEBURG", "housing"],
    ["HK Sachsen TUD", "education"],
    ["DKV KRANKENVERS. AG", "health-insurance"],
    ["ALLIANZ PRIVATE KRANKENVERSICHERUNGS AG", "health-insurance"],
    ["ALLIANZ VERSICHERUNGS-AG MUNCHEN", "insurance"],
    ["freenet DLS GmbH", "telecom"],
    ["DB Vertrieb GmbH", "transport"],
  ];
  for (const [payee, slug] of samples) {
    const cat = L.inferCategoryFromNote(payee, ledger, -100, "de");
    assert.ok(cat, payee);
    const match = ledger.categories.find(c => c.id === cat.id);
    assert.equal(match?.defaultSlug, slug, payee);
  }
});

function amexRow(accountId) {
  return {
    date: "2026-10-05",
    bookingDate: "2026-10-05",
    amountMinor: -120000,
    currency: "EUR",
    payee: "AMERICAN EXPRESS EUROPE S.A. (Germany branch)",
    text: "",
    pending: false,
    accountId,
  };
}

test("one-sided card bill stays expense without a card and becomes transfer with its card", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  ledger.accounts = ledger.accounts.filter(a => a.kind !== "credit");
  const row = amexRow(acc.sparkasse);
  assert.equal(B.isRepaymentTransferRow(row, ledger), false);
  const plan = B.planImport(ledger, acc.sparkasse, [row], { skipPending: true });
  assert.equal((plan.new || []).length, 1);
  assert.equal((plan.transfers || []).length, 0);
  const guessed = ledger.categories.find(c => c.id === B.guessCategory(ledger, row).categoryId);
  assert.equal(guessed?.defaultSlug, "credit-card");
  ledger.accounts.push({
    id: "acc-amex", name: "AMEX", currency: "EUR", kind: "credit", icon: "wallet", color: "coral",
    archived: false, openingBalanceMinor: 0, openingDate: "2026-09-01",
  });
  const again = B.planImport(ledger, acc.sparkasse, [row], { skipPending: true });
  assert.equal((again.new || []).length, 0);
  assert.equal(again.transfers[0].kind, "possible-own");
});

test("ownerNames pre-check a one-sided payee match and ignore account names and IBANs", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  ledger.settings.ownerNames = [" Alex Beispiel ", "", "Beispiel Alex"];
  const kept = L.normalize(ledger);
  assert.deepEqual(kept.settings.ownerNames, ["Alex Beispiel", "Beispiel Alex"]);
  ledger.settings.ownerNames = ["Alex Beispiel"];
  const row = (payee, amount = 95000) => ({
    date: "2026-10-02", bookingDate: "2026-10-02", amountMinor: amount, currency: "EUR",
    payee, text: "", pending: false, accountId: acc.n26, sourceId: "n26.csv",
  });
  for (const payee of ["Alex Beispiel", "Beispiel Alex", "ALEX BEISPIEL"]) {
    assert.equal(B.isRepaymentTransferRow(row(payee), ledger), true, payee);
    const plan = B.planImport(ledger, acc.n26, [row(payee)], { skipPending: true });
    assert.equal((plan.new || []).length, 0, payee);
    assert.equal((plan.transfers || []).filter(t => t.kind === "possible-own").length, 1, payee);
  }
  const miss = row("Alex Beispieln");
  assert.equal(B.isRepaymentTransferRow(miss, ledger), false);
  const missed = B.planImport(ledger, acc.n26, [miss], { skipPending: true });
  assert.equal((missed.new || []).length, 1);
  assert.equal((missed.transfers || []).filter(t => t.kind === "possible-own").length, 0);
  const n26 = ledger.accounts.find(a => a.id === acc.n26);
  n26.iban = "DE89 3704 0044 0532 0130 00";
  n26.name = "Alex Beispiel";
  const viaIban = { ...row("Someone else", 100), text: "Ref DE89370400440532013000" };
  assert.equal(B.isRepaymentTransferRow(viaIban, ledger), false);
  const ibanPlan = B.planImport(ledger, acc.n26, [viaIban], { skipPending: true });
  assert.equal((ibanPlan.transfers || []).length, 0);
  assert.equal((ibanPlan.new || []).length, 1);
  const unchecked = B.commitImport(ledger, B.planImport(ledger, acc.n26, [row("Alex Beispiel")], { skipPending: true }), {
    accountId: acc.n26, includeNew: true, newIndices: [], possibleOwnIndices: [],
  }).ledger;
  assert.equal(unchecked.transactions.length, 1);
  assert.notEqual(unchecked.transactions[0].transfer, true, "unticked owner proposal stays normal income");
});

test("AI account column pairs two sources onto the selected account", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const csv = `date,amount,currency,payee,description,category,type,account
2026-10-02,-950.00,EUR,Alex Muster,to n26,,expense,Sparkasse
2026-10-02,950.00,EUR,Alex Muster,from main,,income,N26`;
  const rows = B.applyMapping(B.parseStatement(csv), {}, acc.ing, { ledger, lang: "en" });
  assert.equal(rows[0].accountId, acc.ing);
  assert.equal(rows[1].accountId, acc.ing);
  assert.equal(rows[0].sourceId, "Sparkasse");
  assert.equal(rows[1].sourceId, "N26");
  const plan = B.planImport(ledger, acc.ing, rows, { skipPending: true });
  assert.equal((plan.new || []).length, 0);
  const pair = (plan.transfers || []).find(t => t.kind === "withinFile");
  assert.ok(pair);
  const out = B.commitImport(ledger, plan, {
    accountId: acc.ing,
    includeNew: true,
    newIndices: [],
    transfers: [{ rowAIndex: pair.rowA._index, rowBIndex: pair.rowB._index }],
  });
  const txs = out.ledger.transactions;
  assert.equal(txs.length, 2);
  assert.ok(txs.every(t => t.transfer === true && t.accountId === acc.ing));
  const batch = out.ledger.meta.importBatches.find(b => b.id === out.batchId);
  assert.equal(batch.transferLinks.length, 1);
  assert.equal(batch.transferLinks[0].txIds.length, 2);
});

test("AI account column is only a source; rows stay on the selected account", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const csv = `date,amount,currency,payee,description,category,type,account
2026-10-03,-1.50,EUR,Shop A,left,,expense,Sparkasse
2026-10-03,-2.50,EUR,Shop B,right,,expense,N26`;
  const rows = B.applyMapping(B.parseStatement(csv), {}, acc.ing, { ledger, lang: "en" });
  const plan = B.planImport(ledger, acc.ing, rows, { skipPending: true });
  const committed = B.commitImport(ledger, plan, {
    accountId: acc.ing,
    includeNew: true,
    newIndices: (plan.new || []).map(n => n.index),
  }).ledger;
  const byNote = note => committed.transactions.find(t => t.note.includes(note));
  assert.equal(byNote("Shop A").accountId, acc.ing);
  assert.equal(byNote("Shop B").accountId, acc.ing);
  assert.equal(byNote("Shop A").sourceId, "Sparkasse");
  assert.equal(byNote("Shop B").sourceId, "N26");
  assert.equal(byNote("Shop A").amountMinor, -150);
  const csv7 = `date,amount,currency,payee,description,category,type
2026-10-04,-3.00,EUR,Shop C,plain,,expense`;
  const rows7 = B.applyMapping(B.parseStatement(csv7), {}, acc.dkb, { ledger, lang: "en" });
  assert.equal(rows7.length, 1);
  assert.equal(rows7[0].accountId, acc.dkb);
  assert.equal(rows7[0].sourceId, "ai");
});

test("AI prompt asks for every statement and leaves pairing to the app", () => {
  const { B, ledger } = ledgerWithAccounts();
  ledger.settings.ownerNames = ["Alex Muster"];
  const zh = B.buildAiImportPrompt(ledger, { lang: "zh" });
  assert.match(zh, /这个月的全部账单/);
  assert.match(zh, /不要自行判断转账/);
  assert.match(zh, /信用卡还款/);
  assert.match(zh, /date,amount,currency,payee,description,category,type,account/);
  assert.doesNotMatch(zh, /我的姓名/);
  assert.doesNotMatch(zh, /checking/);
  const en = B.buildAiImportPrompt(ledger, { lang: "en" });
  assert.match(en, /Do not try to detect transfers/);
  assert.match(en, /Credit card bill/);
  assert.doesNotMatch(en, /My name/);
  const de = B.buildAiImportPrompt(ledger, { lang: "de" });
  assert.match(de, /nicht selbst erkennen/);
  assert.match(de, /Kreditkartenabrechnung/);
  assert.match(de, /American Express/);
  assert.doesNotMatch(de, /Mein Name/);
  assert.doesNotMatch(de, /checking/);
});

test("unified AI CSV: fence, categories zh/de, unknown → uncategorised, transfer, ROWS mismatch", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  const deCat = ledger.categories.find(c => c.defaultSlug === "groceries");
  const zhName = deCat.nameZh;
  const csv = `\`\`\`csv
date,amount,currency,payee,description,category,type
2026-10-01,-12.50,EUR,Shop,Tea,${zhName},expense
2026-10-02,-5.00,EUR,Bakery,Pay,${deCat.nameDe},expense
2026-10-03,100.00,EUR,Boss,Salary,Salary,income
2026-10-04,-80.00,EUR,Card,Repay,,transfer
2026-10-05,-1.00,EUR,X,Y,NotARealCategory,expense
\`\`\`
ROWS=99 TOTAL=-98.50`;
  const parsed = B.parseStatement(csv);
  assert.equal(parsed.presetId, "unified");
  assert.ok(parsed.meta.aiReport);
  assert.equal(parsed.meta.aiReport.rows, 99);
  const rows = B.applyMapping(parsed, {}, acc.sparkasse, { ledger, lang: "zh" });
  assert.equal(rows.length, 5);
  assert.equal(rows[0].categoryId, deCat.id);
  const rowsDe = B.applyMapping(parsed, {}, acc.sparkasse, { ledger, lang: "de" });
  assert.equal(rowsDe[1].categoryId, deCat.id);
  assert.notEqual(rows[3].importAsTransfer, true);
  assert.equal(rows[4].categoryId, "");
  const plan = B.planImport(ledger, acc.sparkasse, rows, { skipPending: true });
  assert.equal((plan.new || []).length, 5);
  assert.equal((plan.transfers || []).length, 0);
  assert.notEqual(parsed.meta.aiReport.rows, rows.length);
});

test("buildAiImportPrompt lists live categories and exact header", () => {
  const { B, ledger } = ledgerWithAccounts();
  const p = B.buildAiImportPrompt(ledger, { lang: "en" });
  assert.match(p, /date,amount,currency,payee,description,category,type,account/);
  assert.match(p, /Groceries/);
  assert.match(p, /Do not try to detect transfers/);
  assert.doesNotMatch(p, /Sparkasse/);
});

test("normalize twice adds new default categories once, no duplicates", () => {
  const { L } = loadSandbox();
  const old = {
    version: 1,
    settings: { defaultCurrency: "EUR", secondaryCurrency: "CNY", perEntryCurrency: true, autoFx: true, monthlyBudgetMinor: 0, fixedCategoryIds: [], hideTransfers: true },
    accounts: [{ id: "a1", name: "Cash", currency: "EUR", kind: "checking", icon: "wallet", color: "sage", archived: false, openingBalanceMinor: 0, openingDate: "" }],
    categories: [
      { id: "c-g", name: "Groceries", nameZh: "日用", nameDe: "Lebensmittel", kind: "expense", icon: "shopping", color: "sage", parentId: "", archived: false, defaultSlug: "groceries" },
      { id: "c-o", name: "Other", nameZh: "其他", nameDe: "Sonstiges", kind: "expense", icon: "more", color: "sage", parentId: "", archived: false, defaultSlug: "other" },
      { id: "c-s", name: "Salary", nameZh: "工资", nameDe: "Gehalt", kind: "income", icon: "wallet", color: "sage", parentId: "", archived: false, defaultSlug: "salary" },
    ],
    transactions: [],
    budgets: [],
    recurring: [],
    meta: { recentCategoryIds: [], lastEntryAt: 0, noteCategoryHints: {}, fxCache: {} },
  };
  const once = L.normalize(old, { lang: "de" });
  const insOnce = once.categories.filter(c => c.defaultSlug === "health-insurance").length;
  assert.equal(insOnce, 1);
  const twice = L.normalize(once, { lang: "de" });
  assert.equal(twice.categories.filter(c => c.defaultSlug === "health-insurance").length, 1);
  assert.ok(twice.categories.filter(c => c.defaultSlug === "telecom").length >= 1);
});

test("amex-de fixture: purchases negative, payment and refund positive, both date styles", () => {
  const { B, acc } = ledgerWithAccounts();
  const { parsed, rows } = rowsFromFile(B, "amex-de-2026-10.csv", acc.card);
  assert.equal(parsed.presetId, "amex-de");
  assert.equal(rows.length, 8);
  const hit = needle => rows.find(r => `${r.payee} ${r.text}`.includes(needle));
  assert.equal(hit("REWE").date, "2026-10-01");
  assert.equal(hit("REWE").amountMinor, -4567);
  assert.equal(hit("LUFTHANSA").date, "2026-10-03");
  assert.equal(hit("LUFTHANSA").amountMinor, -18900);
  assert.equal(hit("Baeckerei Mueller").amountMinor, -320);
  assert.equal(hit("ERSTATTUNG").date, "2026-10-18");
  assert.equal(hit("ERSTATTUNG").amountMinor, 645);
  assert.equal(hit("ZAHLUNG ERHALTEN").date, "2026-10-28");
  assert.equal(hit("ZAHLUNG ERHALTEN").amountMinor, 20183);
  assert.ok(rows.filter(r => !/ZAHLUNG ERHALTEN|ERSTATTUNG/.test(`${r.payee} ${r.text}`)).every(r => r.amountMinor < 0));
  const minimal = `Datum,Beschreibung,Betrag
"04/11/2026","KIOSK","2,50"
"05.11.2026","ZAHLUNG ERHALTEN. VIELEN DANK","-10,00"`;
  const parsedMin = B.parseStatement(minimal);
  assert.equal(parsedMin.presetId, "amex-de");
  const minRows = B.applyMapping(parsedMin, parsedMin.guessedMapping, acc.card);
  assert.deepEqual(minRows.map(r => [r.date, r.amountMinor]), [["2026-11-04", -250], ["2026-11-05", 1000]]);
});

test("unreadable csv rows are listed and counted, not dropped", () => {
  const { B, acc } = ledgerWithAccounts();
  const csv = "Datum;Partner;Betrag;Notiz\n01.10.2026;REWE;-12,50;food\nbogus;SHOP;-5,00;x\n02.10.2026;BAD;nope;x\n03.10.2026;LIDL;-3,00;food\n";
  const parsed = B.parseStatement(csv);
  assert.equal(parsed.presetId, "generic");
  assert.equal(parsed.rows.length, 4);
  const rows = B.applyMapping(parsed, parsed.guessedMapping, acc.sparkasse);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].amountMinor, -1250);
  assert.equal(rows[0].date, "2026-10-01");
  assert.equal(rows[1].date, "2026-10-03");
  assert.equal(rows[1].amountMinor, -300);
  assert.equal(parsed.unreadable.length, 2);
  assert.equal(rows.length + parsed.unreadable.length, parsed.rows.length);
  const raw = parsed.unreadable.map(u => u.raw).join("\n");
  assert.match(raw, /bogus/);
  assert.match(raw, /nope/);
});

test("n26 keeps the older Date/Payee header and maps Partner Iban", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const old = `"Date","Payee","Account number","Transaction type","Payment reference","Amount (EUR)","Amount (Foreign Currency)","Type Foreign Currency","Exchange Rate"
"2026-10-10","Taobao","DE12","Mastercard Payment","Bestellung","-13.61","-100.00","CNY","7.3475"`;
  const parsed = B.parseStatement(old);
  assert.equal(parsed.presetId, "n26");
  const rows = B.applyMapping(parsed, parsed.guessedMapping, acc.n26);
  assert.equal(rows[0].payee, "Taobao");
  assert.equal(rows[0].amountMinor, -1361);
  assert.equal(rows[0].originalAmountMinor, -10000);
  assert.equal(rows[0].originalCurrency, "CNY");
  const cur = `"Booking Date","Value Date","Partner Name","Partner Iban","Type","Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"
"2026-10-02","2026-10-02","Landlord","DE89 3704 0044 0532 0130 00","Credit Transfer","rent","Hauptkonto","-10.00","","",""`;
  const parsedCur = B.parseStatement(cur);
  assert.equal(parsedCur.presetId, "n26");
  ledger.accounts.find(a => a.id === acc.sparkasse).iban = "DE89370400440532013000";
  const viaIban = B.applyMapping(parsedCur, parsedCur.guessedMapping, acc.n26);
  assert.equal(viaIban[0].counterpartyIban, "DE89370400440532013000");
  assert.equal(B.isRepaymentTransferRow(viaIban[0], ledger), false);
});

test("bank-import assets wired in lazy loader and sw.js", () => {
  const html = renderedIndex();
  const sw = fs.readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.ok(!html.includes("./bank-import.js"));
  const loader = fs.readFileSync(new URL("../public/state-store.js", import.meta.url), "utf8");
  assert.ok(loader.includes("./bank-import.js"));
  assert.ok(sw.includes("./bank-import.js"));
  assert.ok(sw.includes("/bank-import.js"));
});

function bookkeepingLedger() {
  const { L, B } = loadSandbox();
  const ledger = L.normalize(undefined, { lang: "de" });
  assert.equal((ledger.settings.ownerNames || []).length, 0);
  assert.equal(ledger.accounts.filter(a => !a.archived).length, 1);
  return { L, B, ledger, accountId: ledger.accounts[0].id };
}

function mappedText(B, text, accountId, sourceId, ledger) {
  const parsed = B.parseStatement(text);
  return { parsed, rows: B.applyMapping(parsed, parsed.guessedMapping, accountId, { sourceId, ledger }) };
}

const MAIN_CSV = `"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Beguenstigter/Zahlungspflichtiger";"Betrag";"Waehrung";"Info"
"DE00";"02.10.26";"02.10.26";"UEBERWEISUNG";"to n26";"Own transfer";"-950,00";"EUR";"Umsatz gebucht"
"DE00";"06.10.26";"06.10.26";"LASTSCHRIFT";"rent";"Landlord";"-980,00";"EUR";"Umsatz gebucht"`;

const N26_CSV = `"Booking Date","Value Date","Partner Name","Partner Iban","Type","Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"
"2026-10-02","2026-10-02","Main account","","Credit Transfer","from main","Hauptkonto","950.00","","",""
"2026-10-28","2026-10-28","AMERICAN EXPRESS","","Direct Debit","card bill","Hauptkonto","-201.83","","",""
"2026-10-21","2026-10-21","Doener Koenig","","Mastercard","food","Hauptkonto","-7.50","","",""`;

function sourceRow(accountId, sourceId, date, amount, payee = "X") {
  return {
    date, bookingDate: date, amountMinor: amount, currency: "EUR",
    payee, text: "", pending: false, sourceId, accountId,
  };
}

test("three statements pair internal offsets with no account setup", () => {
  const { B, ledger, accountId } = bookkeepingLedger();
  const main = mappedText(B, MAIN_CSV, accountId, "main.csv", ledger);
  const n26 = mappedText(B, N26_CSV, accountId, "n26.csv", ledger);
  const amex = rowsFromFile(B, "amex-de-2026-10.csv", accountId);
  amex.rows.forEach(r => { r.sourceId = "amex-de-2026-10.csv"; r.accountId = accountId; });
  assert.equal(main.parsed.presetId, "sparkasse");
  assert.equal(n26.parsed.presetId, "n26");
  assert.equal(amex.parsed.presetId, "amex-de");
  const rows = [...main.rows, ...n26.rows, ...amex.rows];
  assert.ok(rows.every(r => r.accountId === accountId));
  const plan = B.planImport(ledger, accountId, rows, { skipPending: true });
  const pairs = (plan.transfers || []).filter(t => t.kind === "withinFile");
  assert.equal(pairs.length, 2);
  assert.equal((plan.transfers || []).filter(t => t.kind !== "withinFile").length, 0);
  const byAmount = Object.fromEntries(pairs.map(p => [p.amountMinor, [p.rowA.sourceId, p.rowB.sourceId].sort()]));
  assert.deepEqual(byAmount[95000], ["main.csv", "n26.csv"]);
  assert.deepEqual(byAmount[20183], ["amex-de-2026-10.csv", "n26.csv"]);
  const purchases = (plan.new || []).filter(n => n.row.sourceId === "amex-de-2026-10.csv" && n.row.amountMinor < 0);
  assert.equal(purchases.length, 6);
  assert.ok((plan.new || []).some(n => n.row.amountMinor === 645));
  assert.ok(!(plan.new || []).some(n => /ZAHLUNG ERHALTEN/.test(`${n.row.payee} ${n.row.text}`)));
});

test("opposite rows in one file are not an internal offset", () => {
  const { B, ledger, accountId } = bookkeepingLedger();
  const rows = [
    sourceRow(accountId, "card.csv", "2026-10-12", -2000, "Shop"),
    sourceRow(accountId, "card.csv", "2026-10-18", 2000, "Refund"),
  ];
  const plan = B.planImport(ledger, accountId, rows, { skipPending: true });
  assert.equal((plan.transfers || []).length, 0);
  assert.equal((plan.new || []).length, 2);
});

test("a single N26 statement keeps the card bill and the incoming transfer", () => {
  const { B, ledger, accountId } = bookkeepingLedger();
  const { rows } = mappedText(B, N26_CSV, accountId, "n26.csv", ledger);
  const plan = B.planImport(ledger, accountId, rows, { skipPending: true });
  assert.equal((plan.transfers || []).length, 0);
  const out = B.commitImport(ledger, plan, {
    accountId, includeNew: true, newIndices: (plan.new || []).map(n => n.index),
  }).ledger;
  const bill = out.transactions.find(t => /AMERICAN EXPRESS/i.test(t.note));
  const income = out.transactions.find(t => t.amountMinor === 95000);
  assert.equal(out.categories.find(c => c.id === bill.categoryId)?.defaultSlug, "credit-card");
  assert.notEqual(bill.transfer, true);
  assert.equal(bill.amountMinor, -20183);
  assert.ok(income);
  assert.notEqual(income.transfer, true);
  assert.equal(income.amountMinor, 95000);
});

test("offset window is ±4 days, closest date wins, each row once", () => {
  const { B, ledger, accountId } = bookkeepingLedger();
  const near = B.planImport(ledger, accountId, [
    sourceRow(accountId, "a", "2026-10-01", -1000),
    sourceRow(accountId, "b", "2026-10-05", 1000),
  ]);
  assert.equal((near.transfers || []).filter(t => t.kind === "withinFile").length, 1);
  const far = B.planImport(ledger, accountId, [
    sourceRow(accountId, "a", "2026-10-01", -1000),
    sourceRow(accountId, "b", "2026-10-06", 1000),
  ]);
  assert.equal((far.transfers || []).length, 0);
  const otherCurrency = B.planImport(ledger, accountId, [
    sourceRow(accountId, "a", "2026-10-01", -1000),
    { ...sourceRow(accountId, "b", "2026-10-01", 1000), currency: "USD" },
  ]);
  assert.equal((otherCurrency.transfers || []).length, 0);
  const plan = B.planImport(ledger, accountId, [
    sourceRow(accountId, "a", "2026-10-10", -5000),
    sourceRow(accountId, "b", "2026-10-12", 5000),
    sourceRow(accountId, "c", "2026-10-14", 5000),
  ]);
  const pairs = (plan.transfers || []).filter(t => t.kind === "withinFile");
  assert.equal(pairs.length, 1);
  assert.deepEqual([pairs[0].rowA.sourceId, pairs[0].rowB.sourceId].sort(), ["a", "b"]);
  assert.equal(plan.new.length, 1);
  assert.equal(plan.new[0].row.sourceId, "c");
});

test("unchecking an offset imports both rows as income and expense", () => {
  const { B, ledger, accountId } = bookkeepingLedger();
  const rows = [
    sourceRow(accountId, "main.csv", "2026-10-02", -95000, "N26"),
    sourceRow(accountId, "n26.csv", "2026-10-02", 95000, "Main"),
  ];
  const plan = B.planImport(ledger, accountId, rows);
  assert.equal((plan.transfers || []).length, 1);
  const out = B.commitImport(ledger, plan, { accountId, includeNew: true, newIndices: [], transfers: [] });
  assert.equal(out.ledger.transactions.length, 2);
  assert.ok(out.ledger.transactions.every(t => t.transfer !== true));
  assert.deepEqual(out.ledger.transactions.map(t => t.amountMinor).sort((a, b) => a - b), [-95000, 95000]);
});

test("AI paste pairs on the account column and not without it", () => {
  const { B, ledger, accountId } = bookkeepingLedger();
  const withAccount = `date,amount,currency,payee,description,category,type,account
2026-10-02,-950.00,EUR,N26,out,,expense,Main
2026-10-03,950.00,EUR,Main,in,,income,N26`;
  const rows = B.applyMapping(B.parseStatement(withAccount), {}, accountId, { ledger, lang: "en" });
  assert.deepEqual(rows.map(r => r.sourceId), ["Main", "N26"]);
  assert.ok(rows.every(r => r.accountId === accountId));
  const plan = B.planImport(ledger, accountId, rows);
  assert.equal((plan.transfers || []).filter(t => t.kind === "withinFile").length, 1);
  const without = `date,amount,currency,payee,description,category,type
2026-10-02,-950.00,EUR,N26,out,,expense
2026-10-03,950.00,EUR,Main,in,,income`;
  const rows2 = B.applyMapping(B.parseStatement(without), {}, accountId, { ledger, lang: "en" });
  assert.equal(rows2[0].sourceId, rows2[1].sourceId);
  const plan2 = B.planImport(ledger, accountId, rows2);
  assert.equal((plan2.transfers || []).length, 0);
  assert.equal((plan2.new || []).length, 2);
});

test("undo removes the batch including paired rows", () => {
  const { B, ledger, accountId } = bookkeepingLedger();
  const rows = [
    sourceRow(accountId, "main.csv", "2026-10-02", -95000, "N26"),
    sourceRow(accountId, "n26.csv", "2026-10-02", 95000, "Main"),
    sourceRow(accountId, "main.csv", "2026-10-08", -500, "Bakery"),
  ];
  const plan = B.planImport(ledger, accountId, rows);
  const pair = plan.transfers.find(t => t.kind === "withinFile");
  const out = B.commitImport(ledger, plan, {
    accountId,
    includeNew: true,
    newIndices: (plan.new || []).map(n => n.index),
    transfers: [{ rowAIndex: pair.rowA._index, rowBIndex: pair.rowB._index }],
  });
  assert.equal(out.ledger.transactions.length, 3);
  assert.equal(out.ledger.transactions.filter(t => t.transfer === true).length, 2);
  const undone = B.undoImport(out.ledger, out.batchId);
  assert.equal(undone.undone, true);
  assert.equal(undone.ledger.transactions.length, 0);
});

test("an already imported row pairs with a later statement from another source", () => {
  const { B, ledger, accountId } = bookkeepingLedger();
  const firstPlan = B.planImport(ledger, accountId, [sourceRow(accountId, "main.csv", "2026-10-01", -95000)]);
  let state = B.commitImport(ledger, firstPlan, { accountId, includeNew: true, newIndices: [0] }).ledger;
  assert.equal(state.transactions[0].sourceId, "main.csv");
  const second = B.planImport(state, accountId, [sourceRow(accountId, "n26.csv", "2026-10-04", 95000)]);
  assert.equal((second.transfers || []).filter(t => t.kind === "ledger").length, 1);
  const same = B.planImport(state, accountId, [sourceRow(accountId, "main.csv", "2026-10-03", 95000)]);
  assert.equal((same.transfers || []).length, 0);
  const late = B.planImport(state, accountId, [sourceRow(accountId, "n26.csv", "2026-10-06", 95000)]);
  assert.equal((late.transfers || []).length, 0);
});

test("transfers never count as spending today", () => {
  const { L } = loadSandbox();
  let led = L.normalize(undefined, { lang: "de" });
  const acc = led.accounts[0].id;
  const cat = led.categories.find(c => c.kind === "expense").id;
  led.transactions.push({ id: "t1", accountId: acc, categoryId: cat, amountMinor: -95000, currency: led.settings.defaultCurrency, date: "2026-10-14", note: "x", transfer: true });
  const d = L.spendingTodayDetail(L.normalize(led), "2026-10-14");
  assert.equal(d.totalMinor ?? d.total ?? 0, 0);
});

test("Sparkasse English Windows-1252 header maps amount, own IBAN and pending Info", async () => {
  const { B, acc } = ledgerWithAccounts();
  const parsed = await B.parseFile(readFixture("sparkasse-en-2026-10.csv"), "statement.csv");
  assert.equal(parsed.presetId, "sparkasse");
  assert.equal(parsed.meta.ownIban, "DE00000000000000000001");
  const rows = B.applyMapping(parsed, {}, acc.sparkasse);
  assert.equal(rows.length, 4);
  assert.equal(B.sumBookedRows(rows), -97468);
  assert.equal(rows[1].payee, "Bäckerei Beispiel");
  assert.equal(rows[1].text, "Brot");
  assert.equal(rows[1].date, "2026-10-06");
  assert.equal(rows[1].counterpartyIban, "DE00000000000000000002");
  assert.equal(rows[3].pending, true);
});

test("Amex Weitere Details and Kategorie CSV detects purchase and credit signs", () => {
  const { B, acc } = ledgerWithAccounts();
  const parsed = B.parseStatement(readFixture("amex-weitere-2026-10.csv").toString("utf8"));
  assert.equal(parsed.presetId, "amex-de");
  const rows = B.applyMapping(parsed, {}, acc.card);
  assert.deepEqual(rows.map(r => r.amountMinor), [-1234, 234, 20183]);
  assert.equal(rows[0].date, "2026-10-12");
});

test("native XLSX skips six title rows and matches Amex CSV, including ZIP descriptors", async () => {
  const { B, acc } = ledgerWithAccounts();
  const csv = await B.parseFile(readFixture("amex-weitere-2026-10.csv"), "activity.csv");
  for (const options of [{}, { descriptor: true }, { stored: true }]) {
    const parsed = await B.parseFile(amexXlsx(options), "aktivitäten.xlsx");
    assert.equal(parsed.headerIndex, 6);
    assert.equal(parsed.presetId, "amex-de");
    assert.deepEqual(B.applyMapping(parsed, {}, acc.card), B.applyMapping(csv, {}, acc.card));
  }
});

test("XLSX supports inline strings, rich shared text and sparse columns", async () => {
  const { B, acc } = ledgerWithAccounts();
  const data = zipXml({
    "xl/sharedStrings.xml": "<sst><si><r><t>Café &amp; </t></r><r><t>Shop</t></r></si></sst>",
    "xl/worksheets/sheet1.xml": `<worksheet><sheetData>
      <row><c r="A1" t="inlineStr"><is><t>Datum</t></is></c><c r="B1" t="inlineStr"><is><t>Beschreibung</t></is></c><c r="C1" t="inlineStr"><is><t>Betrag</t></is></c><c r="D1" t="inlineStr"><is><t>Weitere Details</t></is></c><c r="E1" t="inlineStr"><is><t>Erscheint auf Ihrer Abrechnung als</t></is></c></row>
      <row><c r="A2" t="inlineStr"><is><t>12/10/2026</t></is></c><c r="B2" t="s"><v>0</v></c><c r="C2"><v>12.34</v></c><c r="D2"/></row>
      </sheetData></worksheet>`,
  });
  const parsed = await B.parseFile(data, "inline.xlsx");
  const rows = B.applyMapping(parsed, {}, acc.card);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].amountMinor, -1234);
  assert.equal(rows[0].text, "Café & Shop");
});

test("unreadable, unsupported, oversized and truncated XLSX fail clearly", async () => {
  const { B } = ledgerWithAccounts();
  const oversized = Buffer.from(amexXlsx());
  const central = oversized.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  oversized.writeUInt32LE(20 * 1024 * 1024, central + 24);
  const encrypted = Buffer.from(amexXlsx());
  encrypted.writeUInt16LE(1, central + 8);
  const wrongSharedIndex = zipXml({ "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row><c r="A1" t="s"><v>999</v></c></row></sheetData></worksheet>' });
  for (const bytes of [Buffer.from("not a zip"), amexXlsx().subarray(0, 40), oversized, encrypted, wrongSharedIndex,
    zipXml({ "xl/worksheets/sheet2.xml": "<worksheet/>" }), zipXml({ "xl/worksheets/sheet1.xml": "<worksheet/>" })]) {
    await assert.rejects(B.parseFile(bytes, "bad.xlsx"), /Unreadable XLSX/);
  }
});

async function multiBankFiles(B, ledger) {
  const proposals = [], files = [];
  for (const [name, bytes] of [
    ["sparkasse.csv", readFixture("sparkasse-en-2026-10.csv")],
    ["n26.csv", Buffer.from(N26_CSV)],
    ["amex.csv", readFixture("amex-weitere-2026-10.csv")],
  ]) {
    const parsed = await B.parseFile(bytes, name);
    const suggestion = B.suggestAccount(ledger, parsed, proposals);
    if (suggestion.proposal) proposals.push(suggestion.proposal);
    files.push({ name, sourceId: name, parsed, mapping: parsed.guessedMapping, ...suggestion });
  }
  return files;
}

function allTransfers(plan) {
  return plan.transfers.filter(t => t.kind !== "possible-own").map(t => t.kind === "withinFile"
    ? { rowAIndex: t.rowA._index, rowBIndex: t.rowB._index } : { rowIndex: t.rowIndex, ledgerTxId: t.txId });
}

test("per-file auto account matching prioritizes IBAN, recognizes Amex and proposes credit accounts", async () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  ledger.accounts.find(a => a.id === acc.ing).iban = "de00 0000 0000 0000 0000 01";
  const files = await multiBankFiles(B, ledger);
  assert.equal(files[0].accountId, acc.ing, "IBAN wins over the account named Sparkasse");
  assert.equal(files[1].accountId, acc.n26);
  assert.equal(files[2].proposal.name, "American Express");
  assert.equal(files[2].proposal.kind, "credit");
  assert.equal(new Set(files.map(f => f.accountId)).size, 3);
  ledger.accounts.push({ ...files[2].proposal, id: "amex-existing", name: "Amex Gold" });
  assert.equal(B.suggestAccount(ledger, files[2].parsed).accountId, "amex-existing");
  ledger.accounts.find(a => a.id === acc.ing).archived = true;
  assert.equal(B.suggestAccount(ledger, files[0].parsed).accountId, acc.sparkasse);
  assert.equal(B.suggestAccount({ accounts: [] }, { presetId: "kreditkarte" }).proposal.kind, "credit");
});

test("three banks use the UI rebuild's per-file accounts, pair repayments and undo in one batch", async () => {
  const { B, L, ledger, acc, root } = ledgerWithAccounts();
  const files = await multiBankFiles(B, ledger);
  // Exercise the real controller without opening a browser or adding production test APIs.
  const source = moneySource()
    .replace("root.LifeLedgerMoneyUI = {", "root.LifeLedgerMoneyUI = { setContext: value => { ctx = value; }, rebuildImportPlan,");
  vm.runInNewContext(source, { globalThis: root });
  const UI = root.LifeLedgerMoneyUI;
  UI.setContext({ state: () => ({ ledger }), lang: () => "en" });
  UI._ui.import = { accountId: acc.card, parsedFiles: files, skipPending: true };
  UI.rebuildImportPlan();
  const plan = UI._ui.import.plan;
  const pairs = plan.transfers.filter(t => t.kind === "withinFile");
  assert.equal(pairs.length, 2);
  const repayment = pairs.find(t => t.amountMinor === 20183);
  assert.equal(repayment.rowA.accountId, acc.n26);
  assert.equal(repayment.rowB.accountId, files[2].accountId);
  const out = B.commitImport(ledger, plan, {
    includeNew: true, accounts: files.map(f => f.proposal).filter(Boolean), transfers: allTransfers(plan),
  });
  assert.equal(out.ledger.transactions.length, 9);
  assert.equal(new Set(out.ledger.transactions.map(t => t.accountId)).size, 3);
  assert.equal(out.ledger.transactions.filter(t => t.transfer).length, 4);
  assert.equal(out.ledger.accounts.find(a => a.id === files[2].accountId).kind, "credit");
  const undone = B.undoImport(out.ledger, out.batchId).ledger;
  assert.deepEqual(undone.transactions, ledger.transactions);
  assert.deepEqual(undone.accounts, L.normalize(ledger).accounts);
  assert.deepEqual(undone.meta.importBatches || [], ledger.meta.importBatches || []);
  files[0].accountId = acc.ing;
  UI.rebuildImportPlan();
  assert.ok(UI._ui.import.rows.filter(r => r.sourceId === "sparkasse.csv").every(r => r.accountId === acc.ing));
});

test("new-account proposals are shared across overlapping exports and only created on commit", async () => {
  const { B, L, ledger } = bookkeepingLedger();
  const parsed = await B.parseFile(readFixture("sparkasse-en-2026-10.csv"), "spark.csv");
  const one = B.suggestAccount(ledger, parsed);
  const two = B.suggestAccount(ledger, parsed, [one.proposal]);
  assert.equal(two.accountId, one.accountId);
  assert.equal(ledger.accounts.length, 1);
  const rows = B.applyMapping(parsed, {}, one.accountId, { sourceId: "spark.csv" });
  const out = B.commitImport(ledger, B.planImport(ledger, "", rows), { includeNew: true, accounts: [one.proposal] });
  assert.equal(out.ledger.accounts.length, 2);
  assert.equal(out.ledger.accounts.find(a => a.id === one.accountId).iban, parsed.meta.ownIban);
  const undone = B.undoImport(out.ledger, out.batchId).ledger;
  assert.deepEqual(undone.transactions, ledger.transactions);
  assert.deepEqual(undone.accounts, L.normalize(ledger).accounts);
  assert.deepEqual(undone.meta.importBatches || [], ledger.meta.importBatches || []);
});

test("overlapping Sparkasse and Amex CSV/XLSX dedupe before transfer pairing, preserving real same-day repeats", async () => {
  const { B, ledger } = ledgerWithAccounts();
  const files = await multiBankFiles(B, ledger);
  const rows = files.flatMap(f => B.applyMapping(f.parsed, {}, f.accountId, { sourceId: f.sourceId }));
  const spark = files[0], amex = files[2];
  rows.push(...B.applyMapping(spark.parsed, {}, spark.accountId, { sourceId: "spark-overlap.csv" }));
  rows.push(...B.applyMapping(await B.parseFile(amexXlsx(), "amex.xlsx"), {}, amex.accountId, { sourceId: "amex.xlsx" }));
  const plan = B.planImport(ledger, "", rows);
  assert.equal(plan.possibleDuplicates.length, 6);
  assert.equal(plan.transfers.length, 2, "duplicate repayments cannot create a second transfer");
  const out = B.commitImport(ledger, plan, {
    includeNew: true, accounts: files.map(f => f.proposal).filter(Boolean), transfers: allTransfers(plan),
  });
  assert.equal(out.ledger.transactions.length, 9);
  assert.equal(out.ledger.transactions.filter(t => t.accountId === spark.accountId && t.amountMinor === -1234).length, 2);
  assert.equal(out.ledger.transactions.filter(t => t.transfer).length, 4);
  const again = B.planImport(out.ledger, "", rows);
  assert.equal(again.new.length, 0);
  assert.equal(again.transfers.length, 0);
  assert.equal(again.possibleDuplicates.length, 15);
  assert.equal(B.commitImport(out.ledger, again, { includeNew: true }).ledger.transactions.length, 9);
});

test("account dedupe stays separate and cross-file multiplicity uses the largest single export", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const row = sourceRow(acc.n26, "small.csv", "2026-10-12", -100, "Shop");
  const rows = [row, { ...row, sourceId: "large.csv" }, { ...row, sourceId: "large.csv" },
    { ...row, sourceId: "third.csv" }, { ...row, sourceId: "third.csv" }, { ...row, accountId: acc.sparkasse }];
  const plan = B.planImport(ledger, "", rows);
  assert.equal(plan.new.length, 3);
  assert.equal(plan.possibleDuplicates.length, 3);
});

test("re-exported booking with reworded payee from another file is a duplicate", () => {
  const { B, acc, ledger } = ledgerWithAccounts();
  const row = (payee, sourceId) => ({ date: "2026-03-02", bookingDate: "2026-03-02", amountMinor: -70000, currency: "EUR", payee, text: "Dauerauftrag Miete März", pending: false, accountId: acc.sparkasse, sourceId });
  const plan = B.planImport(ledger, acc.sparkasse, [
    row("Hausverwaltung Beispiel GmbH", "export-a"),
    row("Hausverwaltung Beispiel GmbH Musterstr. 1 Berlin", "export-b"),
  ], { skipPending: true });
  assert.equal(plan.new.length, 1);
  assert.equal(plan.possibleDuplicates.length, 1);
});

test("XLSX proposes its holder name; confirmed holder detects named and suffixed own transfers", async () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  const parsed = await B.parseFile(amexXlsx(), "sample.xlsx");
  assert.equal(parsed.meta.ownerName, "Alex Beispiel");
  ledger.settings.ownerNames = [parsed.meta.ownerName];
  const rows = ["Alex Beispiel", "Alex Beispiel — Fintiba", "Beispiel Alex — transfer", "Alex Beispiel Services"].map((payee, i) => ({ accountId: acc.sparkasse, date: `2026-10-${10 + i}`, amountMinor: 10000 + i, currency: "EUR", payee, text: "Transfer" }));
  const plan = B.planImport(ledger, acc.sparkasse, rows);
  assert.deepEqual(plan.transfers.filter(t => t.kind === "possible-own").map(t => t.index), [0, 1, 2]);
  ledger.settings.ownerNames = [];
  const out = B.commitImport(ledger, plan, { accountId: acc.sparkasse, includeNew: true, ownerName: "Alex Beispiel", possibleOwnIndices: [0, 1, 2] });
  assert.deepEqual(out.ledger.settings.ownerNames, ["Alex Beispiel"]);
  assert.equal(out.ledger.transactions.filter(t => t.transfer).length, 3);
  assert.equal(L.moneyMonth(out.ledger, "2026-10").incomeMinor, 10003);
});

test("Amex merchant refunds and insurer reimbursements keep bank signs and reduce expense totals", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  const amex = B.parseStatement('Datum;Beschreibung;Betrag;Weitere Details;Erscheint auf Ihrer Abrechnung als\n12/10/2026;AMAZON;-25,00;;');
  const rows = B.applyMapping(amex, {}, acc.card);
  rows.push(...[[-10000, "AMAZON"], [3000, "DAK Leistung Erstattung"], [-5000, "DAK Beitrag"], [1500, "Allianz Rechnung Erstattung"], [-2500, "Allianz Versicherung"], [1000, "Tierkrankenversicherung Erstattung"]].map(([amountMinor, payee], i) => ({ date: `2026-10-${13 + i}`, accountId: acc.sparkasse, amountMinor, payee, text: payee, currency: "EUR" })));
  const out = B.commitImport(ledger, B.planImport(ledger, acc.sparkasse, rows), { accountId: acc.sparkasse, includeNew: true });
  const bySlug = slug => out.ledger.categories.find(c => c.defaultSlug === slug).id;
  assert.equal(out.ledger.transactions[0].amountMinor, 2500);
  assert.equal(out.ledger.transactions[0].categoryId, bySlug("shopping"));
  const mm = L.moneyMonth(out.ledger, "2026-10");
  assert.equal(mm.incomeMinor, 0); assert.equal(mm.expenseMinor, 9500);
  assert.equal(mm.categories.find(c => c.categoryId === bySlug("health-insurance")).amountMinor, 2000);
  assert.equal(mm.categories.find(c => c.categoryId === bySlug("insurance")).amountMinor, 1000);
});


for (const order of ["card-first", "bank-first", "together"]) {
  test(`card repayment is a linked transfer in ${order} imports, with ten-day offset`, () => {
    const { L, B, ledger: initial, accountId } = bookkeepingLedger();
    const card = { id: "amex-test", name: "American Express", kind: "credit", currency: "EUR" };
    const bankRow = { accountId, sourceId: "bank", date: "2026-10-10", amountMinor: -12345, currency: "EUR", payee: "American Express Europe", text: "Lastschrift" };
    const cardRows = [
      { accountId: card.id, sourceId: "card", date: "2026-10-20", amountMinor: 12345, currency: "EUR", payee: "ZAHLUNG/ÜBERWEISUNG ERHALTEN BESTEN DANK", text: "" },
      { accountId: card.id, sourceId: "card", date: "2026-10-03", amountMinor: -2345, currency: "EUR", payee: "REWE", text: "Purchase" },
    ];
    let ledger = initial, second, beforeSecond;
    const apply = (rows, accounts = []) => {
      const planBase = { ...ledger, accounts: [...ledger.accounts, ...accounts] };
      const plan = B.planImport(planBase, accountId, rows);
      beforeSecond = ledger;
      second = B.commitImport(ledger, plan, { includeNew: true, accountId, accounts, transfers: allTransfers(plan), possibleOwnIndices: plan.transfers.filter(t => t.kind === "possible-own").map(t => t.index) });
      ledger = second.ledger;
    };
    if (order === "card-first") { apply(cardRows, [card]); apply([bankRow]); }
    else if (order === "bank-first") {
      apply([bankRow]);
      assert.notEqual(ledger.transactions[0].transfer, true, "no card keeps current behavior");
      apply(cardRows, [card]);
    } else apply([bankRow, ...cardRows], [card]);
    assert.equal(ledger.transactions.length, 3);
    const repayment = ledger.transactions.filter(t => Math.abs(t.amountMinor) === 12345);
    assert.ok(repayment.every(t => t.transfer === true));
    assert.ok(repayment.every(t => t.transferAccountId === (t.accountId === accountId ? card.id : accountId)));
    assert.ok(repayment.every(t => !t.categoryId));
    assert.equal(L.moneyMonth(ledger, "2026-10").expenseMinor, 2345);
    assert.equal(L.moneyMonth(ledger, "2026-10").incomeMinor, 0);
    assert.deepEqual(B.undoImport(ledger, second.batchId).ledger.transactions, beforeSecond.transactions);
  });
}

test("bank-first repayment with an existing card account can choose its later credit partner", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  ledger.accounts.find(a => a.id === acc.card).name = "Amex";
  const bank = { accountId: acc.n26, sourceId: "bank", date: "2026-10-03", amountMinor: -10000, currency: "EUR", payee: "Amex" };
  const bankPlan = B.planImport(ledger, acc.n26, [bank]);
  const first = B.commitImport(ledger, bankPlan, { accountId: acc.n26, includeNew: true, possibleOwnIndices: [0] }).ledger;
  assert.equal(first.transactions[0].transfer, false);
  assert.equal(first.transactions[0].categoryReason, "issuer: card statement missing");
  const credit = { accountId: acc.card, sourceId: "card", date: "2026-10-02", amountMinor: 10000, currency: "EUR", payee: "PAYMENT RECEIVED" };
  const plan = B.planImport(first, acc.card, [credit]);
  assert.equal(plan.transfers[0]?.kind, "ledger");
  const next = B.commitImport(first, plan, { accountId: acc.card, includeNew: true, transfers: allTransfers(plan) });
  assert.equal(next.ledger.transactions[0].transferAccountId, acc.card);
  assert.equal(next.ledger.transactions[1].transferAccountId, acc.n26);
  assert.deepEqual(B.undoImport(next.ledger, next.batchId).ledger.transactions, first.transactions);
  const extra = B.planImport(next.ledger, acc.card, [{ ...credit, date: "2026-10-03" }]);
  assert.ok(!extra.transfers.some(t => t.kind === "ledger"), "an explicitly paired bill cannot be chosen again");
});

test("owner names survive sessions and newly entered names apply to the current import", () => {
  const { L, B, ledger: initial, accountId } = bookkeepingLedger();
  const row = (payee, i) => ({ accountId, sourceId: `bank-${i}`, date: `2026-10-${10 + i}`, amountMinor: 10000 + i, currency: "EUR", payee, text: "Transfer" });
  const first = B.commitImport(initial, B.planImport(initial, accountId, [row("Álex Beispiel — Monthly Payment", 0)]), { includeNew: true, accountId, ownerName: "Álex Beispiel" }).ledger;
  assert.equal(first.transactions[0].transfer, true);
  const persisted = L.normalize(JSON.parse(JSON.stringify(first)));
  const plan = B.planImport(persisted, accountId, [row("ALEX BEISPIEL—Monthly Payment", 1), row("Alex Beispiel Services", 2)]);
  assert.deepEqual(plan.transfers.filter(t => t.kind === "possible-own").map(t => t.index), [0]);
  const out = B.commitImport(persisted, plan, { includeNew: true, accountId, possibleOwnIndices: [0] }).ledger;
  assert.deepEqual(out.settings.ownerNames, ["Álex Beispiel"]);
  assert.equal(out.transactions.filter(t => t.transfer).length, 2);
  assert.equal(L.moneyMonth(out, "2026-10").incomeMinor, 10002);
});

test("import saves category reasons for guesses and fallback but clears manual overrides", () => {
  const { B, ledger, accountId } = bookkeepingLedger();
  const rows = ["Miete", "Unknown merchant", "REWE", "REWE refund"].map((payee, i) => ({ accountId, sourceId: "bank", date: `2026-10-${10 + i}`, amountMinor: i === 3 ? 250 : -1000, currency: "EUR", payee, text: "" }));
  const manual = ledger.categories.find(c => c.defaultSlug === "shopping").id;
  const out = B.commitImport(ledger, B.planImport(ledger, accountId, rows), { includeNew: true, accountId, categoryOverrides: { 2: manual } }).ledger;
  assert.match(out.transactions[0].categoryReason, /miete/);
  assert.match(out.transactions[1].categoryReason, /no matching/i);
  assert.ok(!out.transactions[2].categoryReason);
  assert.match(out.transactions[3].categoryReason, /refund.*rewe/i);
});


test("card pairing requires exact amount, currency, payment cue and at most ten days", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const card = ledger.accounts.find(a => a.id === acc.card);
  card.name = "American Express";
  const bank = { accountId: acc.n26, sourceId: "bank", date: "2026-10-01", amountMinor: -10000, currency: "EUR", payee: "American Express Europe" };
  const credit = { accountId: card.id, sourceId: "card", date: "2026-10-11", amountMinor: 10000, currency: "EUR", payee: "PAYMENT RECEIVED" };
  const pairCount = row => B.planImport(ledger, acc.n26, [bank, row]).transfers.filter(t => t.kind === "withinFile").length;
  assert.equal(pairCount(credit), 1);
  assert.equal(pairCount({ ...credit, date: "2026-10-12" }), 0);
  assert.equal(pairCount({ ...credit, amountMinor: 10001 }), 0);
  assert.equal(pairCount({ ...credit, currency: "USD" }), 0);
  assert.equal(pairCount({ ...credit, date: "2026-10-01", payee: "Merchant refund" }), 0);
  const plan = B.planImport(ledger, acc.n26, [bank, credit, { ...credit, date: "2026-10-10" }]);
  const out = B.commitImport(ledger, plan, { accountId: acc.n26, includeNew: true, transfers: allTransfers(plan), possibleOwnIndices: plan.transfers.filter(t => t.kind === "possible-own").map(t => t.index) }).ledger;
  assert.equal(out.transactions.filter(t => t.accountId === card.id && t.transferAccountId === acc.n26).length, 1);
  assert.equal(out.transactions.length, 3);
});

test("later confirmation of the owner leaves older incoming rows unchanged", () => {
  const { L, B, ledger, accountId } = bookkeepingLedger();
  const row = { accountId, sourceId: "bank", date: "2026-10-01", amountMinor: 25000, currency: "EUR", payee: "ALEX BEISPIEL — monthly payment" };
  const before = B.commitImport(ledger, B.planImport(ledger, accountId, [row]), { accountId, includeNew: true }).ledger;
  assert.equal(L.moneyMonth(before, "2026-10").incomeMinor, 25000);
  const next = B.commitImport(before, B.planImport(before, accountId, []), { accountId, ownerName: "Álex Beispiel" });
  assert.equal(next.ledger.transactions.length, 1);
  assert.equal(L.moneyMonth(next.ledger, "2026-10").incomeMinor, 25000);
  assert.deepEqual(next.ledger.transactions, before.transactions);
  assert.deepEqual(B.undoImport(next.ledger, next.batchId).ledger.transactions, before.transactions);
});


for (const paired of [false, true]) {
  test(`unticked ${paired ? "paired" : "standalone"} card proposals stay income/expense`, () => {
    const { B, ledger, acc } = ledgerWithAccounts();
    ledger.accounts.find(a => a.id === acc.card).name = "American Express";
    const bank = { accountId: acc.n26, sourceId: "bank", date: "2026-10-01", amountMinor: -10000, currency: "EUR", payee: "American Express" };
    const credit = { accountId: acc.card, sourceId: "card", date: paired ? "2026-10-02" : "2026-10-20", amountMinor: 10000, currency: "EUR", payee: "PAYMENT RECEIVED" };
    const plan = B.planImport(ledger, acc.n26, [bank, credit]);
    assert.equal(plan.transfers.length, paired ? 1 : 2);
    const out = B.commitImport(ledger, plan, { accountId: acc.n26, includeNew: true, transfers: [], possibleOwnIndices: [] });
    assert.equal(out.ledger.transactions.length, 2);
    assert.ok(out.ledger.transactions.every(tx => !tx.transfer && tx.categoryId));
  });
}

test("an unrelated import preserves manually edited old rows and already paired repayments", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  ledger.accounts.find(a => a.id === acc.card).name = "American Express";
  ledger.settings.ownerNames = ["Alex Beispiel"];
  const common = { accountId: acc.n26, currency: "EUR", date: "2026-10-01", source: "import", importBatchId: "older" };
  ledger.transactions = [
    { ...common, id: "old-owner", amountMinor: 20000, categoryId: ledger.categories.find(c => c.defaultSlug === "salary").id, note: "Alex Beispiel" },
    { ...common, id: "old-bill", amountMinor: -10000, categoryId: "", note: "American Express", transfer: true, transferAccountId: acc.ing },
    { ...common, id: "old-credit", accountId: acc.card, amountMinor: 10000, categoryId: "", note: "PAYMENT RECEIVED", transfer: true, transferAccountId: acc.ing },
  ];
  const before = L.normalize(ledger).transactions;
  const row = { accountId: acc.n26, sourceId: "new", date: "2026-11-02", amountMinor: -100, currency: "EUR", payee: "REWE" };
  const out = B.commitImport(ledger, B.planImport(ledger, acc.n26, [row]), { accountId: acc.n26, includeNew: true });
  assert.deepEqual(out.ledger.transactions.slice(0, 3), before);
  assert.equal(out.ledger.meta.importBatches.at(-1).merges.length, 0);
});

for (const [issuer, cardName, expected] of [
  ["Amex", "Travel card", false], ["Barclaycard", "Travel card", false], ["Advanzia", "Travel card", false],
  ["Amex", "Barclaycard", false], ["Visa statement", "Visage card", false],
  ["Kreditkartenabrechnung", "Travel card", true], ["Kreditkartenabrechnung", "Amex", true],
  ["Visa statement", "Visa", true], ["Amex", "Amex", true],
]) {
  test(`card issuer ${issuer} only links to ${cardName} when compatible: ${expected}`, () => {
    const { B, ledger, acc } = ledgerWithAccounts();
    ledger.accounts.find(a => a.id === acc.card).name = cardName;
    const row = { accountId: acc.n26, date: "2026-10-01", amountMinor: -10000, currency: "EUR", payee: issuer };
    const plan = B.planImport(ledger, acc.n26, [row]);
    assert.equal(plan.transfers.some(t => t.kind === "possible-own"), expected);
  });
}

for (const field of ["payee", "text", "note"]) {
  test(`owner match uses ${field} consistently in preview and commit`, () => {
    const { B, ledger, accountId } = bookkeepingLedger();
    ledger.settings.ownerNames = ["Álex Beispiel"];
    const row = { accountId, date: "2026-10-01", amountMinor: 10000, currency: "EUR", [field]: "ALEX BEISPIEL—Monthly Payment" };
    const plan = B.planImport(ledger, accountId, [row]);
    assert.equal(plan.transfers[0]?.kind, "possible-own");
    const out = B.commitImport(ledger, plan, { accountId, includeNew: true, possibleOwnIndices: [0] }).ledger;
    assert.equal(out.transactions[0].transfer, true);
    assert.equal(out.transactions[0].categoryReason, "matched account owner: transfer");
    assert.match(out.transactions[0].note, /ALEX BEISPIEL/);
  });
}

test("repeated links and merges keep the first undo snapshot for each tx", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  const cat = ledger.categories.find(c => c.defaultSlug === "other").id;
  ledger.transactions = ["a", "b"].map((id, i) => ({ id, accountId: i ? acc.ing : acc.n26, categoryId: cat, date: "2026-10-01", amountMinor: i ? 10000 : -10000, currency: "EUR", note: id, source: "manual" }));
  const before = L.normalize(ledger).transactions;
  const out = B.commitImport(ledger, {}, { linkTransfersOnly: true, transfers: [{ txIds: ["a", "b"] }, { txIds: ["a", "b"] }] });
  assert.equal(out.ledger.meta.importBatches.at(-1).merges.length, 2);
  assert.deepEqual(B.undoImport(out.ledger, out.batchId).ledger.transactions, before);
  const row = { accountId: acc.n26, date: "2026-10-02", amountMinor: -9999, currency: "EUR", payee: "Example" };
  assert.throws(() => B.commitImport(ledger, { matched: [{ index: 0, row, txId: "a", auto: true }, { index: 1, row: { ...row, amountMinor: -9998 }, txId: "a", auto: true }] }), /duplicate-merge-target/);
  assert.deepEqual(L.normalize(ledger).transactions, before, "ambiguous merge is atomic");
  const merged = B.commitImport(ledger, { matched: [{ index: 0, row, txId: "a", auto: true }] });
  assert.equal(merged.ledger.meta.importBatches.at(-1).merges.length, 1);
  assert.deepEqual(B.undoImport(merged.ledger, merged.batchId).ledger.transactions, before);
});

for (const together of [false, true]) {
  test(`selected account proposals classify unmatched repayments in planImport: combined=${together}`, () => {
    const { B, ledger, accountId } = bookkeepingLedger();
    ledger.settings.ownerNames = ["Alex Beispiel"];
    const card = { id: "new-amex", name: "American Express", kind: "credit", currency: "EUR" };
    const bankRow = { accountId, sourceId: "bank", date: "2026-10-01", amountMinor: -10000, currency: "EUR", payee: "American Express Europe" };
    const credits = ["ZAHLUNG/ÜBERWEISUNG ERHALTEN BESTEN DANK", "PAYMENT RECEIVED"].map((payee, i) => ({
      accountId: card.id, sourceId: "card", date: `2026-11-0${i + 1}`, amountMinor: 20000 + i, currency: "EUR", payee,
    }));
    const rows = together ? [bankRow, ...credits] : credits;
    const plan = B.planImport(ledger, accountId, rows, { accounts: [card] });
    assert.deepEqual(plan.transfers.map(t => [t.kind, t.index]), rows.map((_, i) => ["possible-own", i]));
    assert.equal(ledger.accounts.some(a => a.id === card.id), false, "planning never persists accounts");
    const out = B.commitImport(ledger, plan, { accountId, includeNew: true, accounts: [card], possibleOwnIndices: rows.map((_, i) => i) });
    assert.equal(out.ledger.transactions.length, rows.length);
    assert.ok(out.ledger.transactions.filter(tx => tx.amountMinor > 0).every(tx => tx.transfer && !tx.categoryId));
    if (together) {
      assert.equal(out.ledger.transactions[0].transfer, false);
      assert.equal(out.ledger.transactions[0].categoryReason, "issuer: card statement missing");
    }
    assert.deepEqual(B.undoImport(out.ledger, out.batchId).ledger.transactions, ledger.transactions);
    const declined = B.commitImport(ledger, plan, { accountId, includeNew: true, accounts: [card], possibleOwnIndices: [] });
    assert.ok(declined.ledger.transactions.every(tx => !tx.transfer && tx.categoryId));
  });
}

for (const existingCard of [false, true]) {
  test(`later preceding card import automatically repairs old bills and supports undo: existing=${existingCard}`, () => {
    const { L, B, ledger: initial, accountId } = bookkeepingLedger();
    initial.settings.ownerNames = ["Alex Beispiel"];
    const card = { id: "new-amex", name: "American Express", kind: "credit", currency: "EUR" };
    const bankRows = ["American Express Europe", "Amex", "American Express", "Barclaycard", "REWE", "American Express", "American Express"].map((payee, i) => ({
      accountId, sourceId: "bank", date: `2026-10-0${i + 1}`, amountMinor: -10000 - i, currency: i === 6 ? "USD" : "EUR", payee,
    }));
    let before = B.commitImport(initial, B.planImport(initial, accountId, bankRows), { accountId, includeNew: true }).ledger;
    assert.ok(before.transactions.every(tx => !tx.transfer));
    before = L.updateTransaction(before, before.transactions[2].id, { note: "American Express — edited" }).ledger;
    Object.assign(before.transactions[5], { transfer: true, transferAccountId: "keep-peer" });
    if (existingCard) before.accounts.push(card);
    before = L.normalize(before);
    const creditRows = [{ accountId: card.id, sourceId: "card", date: "2026-09-30", amountMinor: 30000, currency: "EUR", payee: "PAYMENT RECEIVED" }];
    const accounts = existingCard ? [] : [card];
    const plan = B.planImport(before, card.id, creditRows, { accounts });
    const old = plan.transfers.filter(t => t.txId);
    assert.deepEqual(old.map(t => [t.kind, t.txId]), before.transactions.slice(0, 2).map(tx => ["possible-own", tx.id]));
    const selected = old[0].txId;
    const out = B.commitImport(before, plan, { accountId: card.id, accounts, includeNew: true, possibleOwnIndices: [0, selected] });
    const changed = out.ledger.transactions.find(tx => tx.id === selected);
    assert.equal(changed.transfer, true);
    assert.equal(changed.transferAccountId, card.id);
    assert.equal(changed.categoryId, "");
    assert.equal(changed.categoryReason, "issuer: card repayment transfer");
    assert.equal(out.ledger.transactions[1].transfer, true);
    assert.deepEqual(out.ledger.transactions.slice(2, before.transactions.length), before.transactions.slice(2));
    assert.equal(out.ledger.transactions.length, before.transactions.length + 1, "old proposals never create rows");
    const batch = out.ledger.meta.importBatches.at(-1);
    assert.deepEqual(batch.merges.map(m => m.txId), before.transactions.slice(0, 2).map(tx => tx.id));
    assert.deepEqual(batch.merges[0].before, before.transactions[0]);
    assert.deepEqual(batch.transferLinks.map(link => link.txIds), [[selected]]);
    const undone = B.undoImport(out.ledger, out.batchId).ledger;
    assert.deepEqual(undone.transactions, before.transactions);
    assert.deepEqual(undone.accounts, before.accounts);
    const declined = B.commitImport(before, plan, { accountId: card.id, accounts, includeNew: true, possibleOwnIndices: [0] }).ledger;
    assert.ok(declined.transactions.slice(0, 2).every(tx => tx.transfer));
    assert.deepEqual(declined.transactions.slice(2, before.transactions.length), before.transactions.slice(2));
    const edited = L.updateTransaction(before, selected, { note: "American Express — changed after preview" }).ledger;
    const stale = B.commitImport(edited, plan, { accountId: card.id, accounts, includeNew: true, possibleOwnIndices: [0, selected] }).ledger;
    assert.deepEqual(stale.transactions[0], edited.transactions[0]);
    assert.equal(stale.transactions[1].transfer, true);
    assert.ok(!B.planImport({ ...before, accounts: [...before.accounts, ...(existingCard ? [] : [card])] }, accountId, [bankRows[4]]).transfers.some(t => t.txId), "unrelated imports never propose older bills");
  });
}

test("later matching card credit never pairs with a manually edited old bill", () => {
  const { L, B, ledger: initial, accountId } = bookkeepingLedger();
  const row = { accountId, sourceId: "bank", date: "2026-10-01", amountMinor: -10000, currency: "EUR", payee: "American Express" };
  let ledger = B.commitImport(initial, B.planImport(initial, accountId, [row]), { accountId, includeNew: true }).ledger;
  ledger = L.updateTransaction(ledger, ledger.transactions[0].id, { date: row.date }).ledger;
  const card = { id: "new-amex", name: "Amex", kind: "credit", currency: "EUR" };
  ledger.accounts.push(card);
  const plan = B.planImport(ledger, card.id, [{ ...row, accountId: card.id, sourceId: "card", amountMinor: 10000, payee: "PAYMENT RECEIVED" }]);
  assert.ok(!plan.transfers.some(t => t.txId));
});

test("old ledgers: a checking-account card repayment becomes a transfer once the card's preceding statement rows exist", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const cc = ledger.categories.find(c => c.defaultSlug === "credit-card").id;
  const row = (id, accountId, amountMinor, note, extra = {}) => ({ id, accountId, amountMinor, note, currency: "EUR", date: "2026-10-02", categoryId: cc, source: "import", createdAt: 1, updatedAt: 1, ...extra });
  ledger.transactions = [row("bill", acc.n26, -24000, "VISA CARD SERVICES — Abrechnung"), row("shop", acc.card, -24000, "REWE", { categoryId: "", date: "2026-10-01" })];
  const fixed = B.repairCardRepayments(ledger);
  assert.equal(fixed.changed, 1);
  const bill = fixed.ledger.transactions.find(t => t.id === "bill");
  assert.equal(bill.transfer, true);
  assert.equal(bill.categoryId, "");
  // Without the card's own rows the repayment is the only record of that spending: keep it.
  ledger.transactions = [ledger.transactions[0]];
  assert.equal(B.repairCardRepayments(ledger).ledger.transactions[0].transfer, false);
});

test("old ledgers: rule-made categories follow improved rules; user-picked ones never change", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const slug = s => ledger.categories.find(c => c.defaultSlug === s).id;
  const row = (id, categoryReason) => ({ id, accountId: acc.n26, amountMinor: -2500, note: "Beispiel Sportgemeinde e.V. — 0107620/Kaution", currency: "EUR", date: "2026-10-02", categoryId: slug("housing"), categoryReason, source: "import", createdAt: 1, updatedAt: 1 });
  ledger.transactions = [row("auto", "matched 'kaution'"), row("user", "")];
  const out = B.refreshImportedRows(ledger).ledger.transactions;
  assert.equal(out.find(t => t.id === "auto").categoryId, slug("entertainment"));
  assert.equal(out.find(t => t.id === "user").categoryId, slug("housing"));
});


test("living-expense owner credits import as other income in both owner-name paths", () => {
  for (const savedOwner of [true, false]) {
    const { L, B, ledger, acc } = ledgerWithAccounts();
    ledger.settings.ownerNames = savedOwner ? ["Alex Beispiel"] : [];
    const purposes = ["Living Expense", "living expenses", "Lebenshaltung", "生活费", "ordinary transfer"];
    const rows = purposes.map((text, i) => ({ date: `2026-11-0${i + 1}`, amountMinor: 300000, currency: "EUR",
      payee: "Alex Beispiel", text, accountId: acc.n26, sourceId: "fictional.csv", categoryId: ledger.categories.find(c => c.defaultSlug === "salary").id }));
    const plan = B.planImport(ledger, acc.n26, rows);
    assert.equal(plan.new.length, savedOwner ? 4 : 5);
    const out = B.commitImport(ledger, plan, { accountId: acc.n26, includeNew: true,
      ...(savedOwner ? { possibleOwnIndices: [4] } : { ownerName: "Alex Beispiel" }) }).ledger;
    for (const row of out.transactions.filter(tx => L.isLivingExpenseIncome(tx))) {
      assert.notEqual(row.transfer, true);
      assert.equal(row.categoryId, out.categories.find(c => c.defaultSlug === "other-income").id);
      assert.notEqual(row.categoryReason, "matched account owner: transfer");
    }
    assert.equal(out.transactions.filter(tx => L.isLivingExpenseIncome(tx)).length, 4);
    assert.equal(out.transactions.find(tx => /ordinary transfer/.test(tx.note)).transfer, true);
  }
});

test("refresh repairs only automatic owner living-expense credits, once, and never makes them fixed income", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  ledger.settings.ownerNames = ["Alex Beispiel"];
  const row = (id, note, amountMinor = 300000, extra = {}) => ({ id, note, amountMinor, date: "2026-11-02", currency: "EUR",
    accountId: acc.n26, source: "import", transfer: true, categoryId: "", categoryReason: "matched account owner: transfer", ...extra });
  ledger.transactions = [
    ...["08", "09", "10", "11"].map(m => row(`living-${m}`, "Alex Beispiel — living expense", 300000, { date: `2026-${m}-02` })),
    row("plain", "Alex Beispiel — ordinary transfer"), row("outgoing", "Alex Beispiel — Living Expense", -300000),
    row("manual", "Alex Beispiel — Living Expense", 300000, { categoryReason: "" }),
  ];
  const repaired = B.refreshImportedRows(ledger);
  assert.equal(repaired.changed, 4);
  const income = repaired.ledger.categories.find(c => c.defaultSlug === "other-income").id;
  for (const tx of repaired.ledger.transactions.filter(tx => tx.id.startsWith("living"))) {
    assert.equal(tx.transfer, false); assert.equal(tx.categoryId, income);
  }
  for (const id of ["plain", "outgoing", "manual"]) assert.equal(repaired.ledger.transactions.find(tx => tx.id === id).transfer, true);
  assert.equal(B.refreshImportedRows(repaired.ledger).changed, 0);
  assert.equal(L.moneyMonth(repaired.ledger, "2026-11").fixedIncomeMinor, 0);
  assert.equal(L.moneyMonth(repaired.ledger, "2026-11").otherIncomeMinor, 300000);
});

test('legacy Other imports pick up merchant rules without overriding saved/manual categories or opaque payees', () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  const cat = s => ledger.categories.find(c => c.defaultSlug === s).id;
  const row = (id, note, extra = {}) => ({ id, accountId: acc.n26, categoryId: cat('other'), amountMinor: -2500, currency: 'EUR', date: '2026-10-10', note, source: 'import', ...extra });
  ledger.transactions = [row('legacy', 'Example Fahrschule'), row('manual', 'Sample Fahrschule', { categorySource: 'manual' }), row('saved', 'Fictional Fahrschule'), row('opaque', 'Example Payment Processor'), row('inferred', 'Example Bakery', { categoryReason: 'fallback: no matching category rule' })];
  const saved = L.rememberCategoryHint(ledger, 'Fictional Fahrschule', cat('other'));
  const out = B.refreshImportedRows(saved);
  assert.equal(out.ledger.transactions.find(t => t.id === 'legacy').categoryId, cat('education'));
  assert.equal(out.ledger.transactions.find(t => t.id === 'inferred').categoryId, cat('dining'));
  for (const id of ['manual', 'saved', 'opaque']) assert.equal(out.ledger.transactions.find(t => t.id === id).categoryId, cat('other'));
  assert.equal(B.refreshImportedRows(out.ledger).changed, 0);
  const edited = L.updateTransaction(ledger, 'legacy', { categoryId: cat('other') }).ledger;
  assert.equal(B.refreshImportedRows(edited).ledger.transactions[0].categoryId, cat('other'));
});

test('Round 3 missing card statements count repayments as expenses until the preceding statement is imported', () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  ledger.accounts.find(a => a.id === acc.card).name = 'American Express';
  const cc = ledger.categories.find(c => c.defaultSlug === 'credit-card').id;
  const payment = { accountId: acc.n26, sourceId: 'bank', date: '2026-06-22', amountMinor: -45000, currency: 'EUR', payee: 'American Express' };
  const plan = B.planImport(ledger, acc.n26, [payment]);
  const first = B.commitImport(ledger, plan, { accountId: acc.n26, includeNew: true, possibleOwnIndices: [0] }).ledger;
  assert.equal(first.transactions[0].transfer, false);
  assert.equal(first.transactions[0].categoryId, cc);
  assert.equal(first.transactions[0].categoryReason, 'issuer: card statement missing');
  assert.equal(L.moneyMonth(first, '2026-06').expenseMinor, 45000);
  const row = { accountId: acc.card, sourceId: 'card', date: '2026-06-01', amountMinor: -45000, currency: 'EUR', payee: 'REWE' };
  const next = B.commitImport(first, B.planImport(first, acc.card, [row]), { accountId: acc.card, includeNew: true });
  assert.equal(next.ledger.transactions[0].transfer, true);
  assert.equal(next.ledger.transactions[0].categoryReason, 'issuer: card repayment transfer');
  assert.equal(L.moneyMonth(next.ledger, '2026-06').expenseMinor, 45000, 'statement purchases replace the repayment without double counting');
  assert.equal(B.refreshImportedRows(next.ledger).changed, 0);
  assert.deepEqual(B.undoImport(next.ledger, next.batchId).ledger.transactions, first.transactions);
  const manual = B.commitImport(ledger, plan, { accountId: acc.n26, includeNew: true, possibleOwnIndices: [0], categoryOverrides: { 0: cc } }).ledger;
  assert.equal(manual.transactions[0].categorySource, 'manual');
  const manualNext = B.commitImport(manual, B.planImport(manual, acc.card, [row]), { accountId: acc.card, includeNew: true }).ledger;
  assert.notEqual(manualNext.transactions[0].transfer, true, 'an explicit category wins over automatic repayment repair');
  assert.equal(manualNext.transactions[0].categoryId, cc);
});

test('Round 3 repayment coverage uses imported rows of that card from payment minus 45 through minus 1 days', () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  ledger.accounts.find(a => a.id === acc.card).name = 'Amex';
  const cc = ledger.categories.find(c => c.defaultSlug === 'credit-card').id;
  const payment = { id: 'repayment', accountId: acc.n26, date: '2026-06-22', amountMinor: -10000, currency: 'EUR', note: 'American Express', source: 'import', transfer: false, transferAccountId: '', categoryId: cc, categoryReason: 'issuer: card statement missing' };
  const cardRow = { id: 'purchase', accountId: acc.card, date: '2026-05-08', amountMinor: -10000, currency: 'EUR', note: 'REWE', source: 'import', categoryId: cc };
  for (const [extra, expected] of [
    [{ date: '2026-05-08' }, true], [{ date: '2026-06-21' }, true],
    [{ date: '2026-05-07' }, false], [{ date: '2026-06-22' }, false],
    [{ date: '2026-06-23' }, false], [{ source: 'manual' }, false],
    [{ accountId: acc.ing }, false], [{ currency: 'USD' }, false],
  ]) {
    const result = B.refreshImportedRows({ ...ledger, transactions: [payment, { ...cardRow, ...extra }] });
    const tx = result.ledger.transactions[0];
    assert.equal(tx.transfer, expected, JSON.stringify(extra));
    assert.equal(tx.categoryId, expected ? '' : cc);
    assert.equal(B.refreshImportedRows(result.ledger).changed, 0);
  }
  const manual = { ...payment, categoryId: cc, transfer: false, categorySource: 'manual', categoryReason: '' };
  assert.deepEqual(B.refreshImportedRows({ ...ledger, transactions: [manual, cardRow] }).ledger.transactions[0], manual);
});

test('Round 3 private receipts use other income while merchant refunds and manual categories keep netting', () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  const cat = slug => ledger.categories.find(c => c.defaultSlug === slug).id;
  const row = (payee, text, amountMinor = 100000) => ({ accountId: acc.sparkasse, sourceId: 'bank', date: '2026-06-16', amountMinor, currency: 'EUR', payee, text });
  const rows = [row('Alex Muster', 'Teilrueckzahlung'), row('Kim Beispiel', 'Miete zurueck'), row('REWE', 'Refund', 1000), row('Amazon', 'Refund', 2000)];
  const imported = B.commitImport(ledger, B.planImport(ledger, acc.sparkasse, rows), { accountId: acc.sparkasse, includeNew: true }).ledger;
  assert.deepEqual(imported.transactions.map(t => t.categoryId), [cat('other-income'), cat('other-income'), cat('groceries'), cat('shopping')]);
  ledger.transactions = [
    { ...imported.transactions[0], categoryId: cat('housing'), categoryReason: '' },
    { ...imported.transactions[1], categoryId: cat('housing'), categoryReason: "refund of rent: matched 'miete'" },
    { ...imported.transactions[2] }, { ...imported.transactions[3] },
    { ...imported.transactions[0], id: 'manual', categoryId: cat('housing'), categorySource: 'manual', categoryReason: '' },
  ];
  const refreshed = B.refreshImportedRows(ledger).ledger;
  assert.deepEqual(refreshed.transactions.map(t => t.categoryId), [cat('other-income'), cat('other-income'), cat('groceries'), cat('shopping'), cat('housing')]);
  const saved = L.rememberCategoryHint(ledger, ledger.transactions[0].note, cat('housing'));
  assert.equal(B.refreshImportedRows(saved).ledger.transactions[0].categoryId, cat('housing'));
  assert.equal(B.refreshImportedRows(refreshed).changed, 0);
});

test("P0 M3-2: explicit rejection defeats auto merge and duplicate targets reject atomically", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const tx = { id: "manual-p0", accountId: acc.sparkasse, categoryId: ledger.categories.find(c => c.kind === "expense").id,
    amountMinor: -100, currency: "EUR", date: "2026-10-10", note: "coffee", source: "manual", createdAt: 1, updatedAt: 1 };
  ledger.transactions.push(tx);
  const row = { date: tx.date, bookingDate: tx.date, amountMinor: -120, currency: "EUR", payee: "coffee", accountId: acc.sparkasse };
  const item = { index: 0, txId: tx.id, row, auto: true };
  const plan = { matched: [item], new: [], possibleDuplicates: [], transfers: [] };
  const result = B.commitImport(ledger, plan, { accountId: acc.sparkasse, merges: { 0: null } });
  assert.equal(result.ledger.transactions.find(t => t.id === tx.id).amountMinor, -100);
  const before = JSON.stringify(ledger);
  assert.throws(() => B.commitImport(ledger, { ...plan, matched: [item, { ...item, index: 1 }] },
    { accountId: acc.sparkasse, merges: { 0: tx.id, 1: tx.id } }), /duplicate-merge-target/);
  assert.equal(JSON.stringify(ledger), before);
});

test("P0 M3-36: DKB income uses payer, expense uses recipient", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const csv = 'Buchungsdatum;Wertstellung;Status;Zahlungspflichtige*r;Zahlungsempfänger*in;Verwendungszweck;Betrag\n01.10.26;01.10.26;Gebucht;Example Employer;Alex Beispiel;Gehalt;2500,00\n02.10.26;02.10.26;Gebucht;Alex Beispiel;Example Store;Einkauf;-20,00';
  const parsed = B.parseStatement(csv);
  assert.equal(parsed.presetId, "dkb");
  const rows = B.applyMapping(parsed, {}, acc.dkb, { ledger });
  assert.equal(rows[0].payee, "Example Employer");
  assert.equal(rows[1].payee, "Example Store");
});

test("P0 M4-1: foreign amount edits retain both booked and original amounts", () => {
  const { L, ledger, acc } = ledgerWithAccounts();
  const cat = ledger.categories.find(c => c.kind === "expense").id;
  ledger.transactions.push({ id: "fx-p0", accountId: acc.sparkasse, categoryId: cat,
    amountMinor: -1270, currency: "EUR", originalCurrency: "CNY", originalAmountMinor: -10000,
    fxRate: 0.127, source: "manual", date: "2026-10-10", note: "before" });
  const noteOnly = L.updateTransaction(ledger, "fx-p0", { note: "after" }).transaction;
  assert.equal(noteOnly.amountMinor, -1270);
  assert.equal(noteOnly.originalAmountMinor, -10000);
  const edited = L.updateTransaction(ledger, "fx-p0", { amountMinor: -2540, originalAmountMinor: -20000 }).transaction;
  assert.equal(edited.amountMinor, -2540);
  assert.equal(edited.originalAmountMinor, -20000);
  assert.equal(edited.currency, "EUR");
});

test("P0 M3-3: undo refuses later edits and legacy batches without post-import evidence", () => {
  const { L, B, ledger, acc } = ledgerWithAccounts();
  const row = { accountId: acc.n26, date: "2026-10-01", amountMinor: -1500, currency: "EUR", payee: "Cafe" };
  const result = B.commitImport(ledger, B.planImport(ledger, acc.n26, [row]), { accountId: acc.n26, includeNew: true });
  const edited = L.updateTransaction(result.ledger, result.ledger.transactions[0].id, { note: "later note" }).ledger;
  const undo = B.undoImport(edited, result.batchId);
  assert.equal(undo.undone, false);
  assert.deepEqual(undo.ledger.transactions, edited.transactions);
  const legacy = structuredClone(result.ledger);
  delete legacy.meta.importBatches[0].undoAfter;
  assert.equal(B.undoImport(legacy, result.batchId).undone, false);
  assert.equal(B.undoImport(result.ledger, result.batchId).undone, true);
  // Categories picked in the wizard are written after commitImport; they belong to the import.
  const picked = B.sealImportUndo(L.updateTransaction(structuredClone(result.ledger), result.ledger.transactions[0].id, { note: "wizard pick" }).ledger, result.batchId);
  assert.equal(B.undoImport(picked, result.batchId).undone, true);
});

test("P0 M3-4: confirmed repayment pairs are never recomputed", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  ledger.accounts.find(a => a.id === acc.card).name = "American Express";
  const cc = ledger.categories.find(c => c.defaultSlug === "credit-card").id;
  const bill = { id: "bill", accountId: acc.n26, date: "2026-06-22", amountMinor: -45000, currency: "EUR", source: "import", note: "American Express", transfer: false, categoryId: cc, categoryReason: "issuer: card statement missing" };
  const confirmed = { ...bill, transfer: true, transferAccountId: acc.card, categoryId: "", categoryReason: "issuer: card repayment transfer" };
  assert.deepEqual(B.repairCardRepayments({ ...ledger, meta: { ...ledger.meta, importBatches: [{ id: "pair", transferLinks: [{ txIds: ["bill"] }] }] }, transactions: [confirmed] }).ledger.transactions[0], confirmed);
  const manual = { ...confirmed, categoryReason: "manual" };
  assert.deepEqual(B.repairCardRepayments({ ...ledger, transactions: [manual] }).ledger.transactions[0], manual, "a transfer the rule did not set is never rewritten");
});

test("P0 M3-3: undo an old import cannot leave a later transfer peer orphaned", () => {
  const { B, ledger, acc } = ledgerWithAccounts();
  const row = { accountId: acc.n26, date: "2026-10-01", amountMinor: -1500, currency: "EUR", payee: "Cafe" };
  const first = B.commitImport(ledger, B.planImport(ledger, acc.n26, [row]), { accountId: acc.n26, includeNew: true });
  const other = { ...row, accountId: acc.ing, amountMinor: 1500, payee: "Credit" };
  const second = B.commitImport(first.ledger, B.planImport(first.ledger, acc.ing, [other]), { accountId: acc.ing, includeNew: true });
  const ids = second.ledger.transactions.map(t => t.id);
  const linked = B.commitImport(second.ledger, {}, { linkTransfersOnly: true, transfers: [{ txIds: ids }] });
  const result = B.undoImport(linked.ledger, first.batchId);
  assert.equal(result.undone, false);
  assert.deepEqual(result.ledger.transactions, linked.ledger.transactions);
});
