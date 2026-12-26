import { moneySource, markupGlobals } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = p => p === "money-ui.js" ? moneySource() : fs.readFileSync(new URL(`../${/^(ledger-core|habit-analytics|focus-timer|media-backup|health-import)\.js$/.test(p) ? "core" : "public"}/${p}`, import.meta.url), "utf8");

test("money page assets are loaded on demand and precached by the service worker", () => {
  const html = read("index.html"), loader = read("state-store.js"), sw = read("sw.js");
  for (const asset of ["vendor/echarts.lite.js", "brand-logos.js", "bank-import.js"]) {
    assert.ok(!html.includes(`./${asset}`), `${asset} is not eager`);
    assert.ok(loader.includes(`./${asset}`), `loader owns ${asset}`);
    assert.ok(sw.includes(`./${asset}`), `sw.js precaches ${asset}`);
    assert.ok(fs.existsSync(new URL(`../public/${asset}`, import.meta.url)), `${asset} exists`);
  }
  assert.ok(html.includes("./money.css"));
  assert.ok(!html.includes("./money-ui.js"), "the Money page is part of the UI bundle");
  assert.match(fs.readFileSync(new URL("../ui/ledger-ui.jsx", import.meta.url), "utf8"), /LifeLedgerLoadMoney/);
});

test("ledger-ui hands the page host to the Money UI when present", () => {
  const ui = fs.readFileSync(new URL("../ui/ledger-ui.jsx", import.meta.url), "utf8");
  assert.match(ui, /globalThis\.LifeLedgerMoneyUI\?\.render\(host, ctx/);
  const money = read("money-ui.js");
  assert.match(money, /root\.LifeLedgerMoneyUI = \{/);
  assert.match(money, /api\.frankfurter\.dev\/v1\//);
});

test("import wizard takes several files and pairs by source", () => {
  const money = read("money-ui.js");
  assert.match(money, /"data-import-file": "",\s*multiple: true/);
  assert.match(money, /data-import-file-remove/);
  assert.match(money, /内部抵消/);
  assert.match(money, /Internal offsets/);
  assert.match(money, /Interne Verrechnung/);
  assert.match(money, /可能是自己账户转账/);
  assert.match(money, /Possibly own transfer/);
  assert.match(money, /"?data-setting"?[=:] ?"ownerNames"/);
  assert.match(money, /无法读取/);
  assert.match(money, /Unreadable/);
  assert.match(money, /Nicht lesbar/);
  assert.doesNotMatch(money, /data-import-next-account/);
  assert.doesNotMatch(money, /data-owner-names/);
  assert.doesNotMatch(money, /如果你也导入了这张卡的账单/);
  assert.doesNotMatch(money, /name="opening"/);
});

test("money-ui fxUrl asks ECB (frankfurter) for the previous business day, base = foreign currency", async () => {
  const vm = await import("node:vm");
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(read("ledger-core.js"), sandbox);
  vm.runInNewContext(read("money-ui.js"), sandbox);
  const { fxUrl } = sandbox.LifeLedgerMoneyUI;
  assert.equal(fxUrl("CNY", "2026-11-07"), "https://api.frankfurter.dev/v1/2026-11-06?base=CNY&symbols=EUR");
  assert.equal(fxUrl("USD", "2026-11-04", "EUR"), "https://api.frankfurter.dev/v1/2026-11-04?base=USD&symbols=EUR");
});

test("import preview counts only empty or fallback guesses, including selected duplicates", async () => {
  const vm = await import("node:vm");
  const sandbox = { globalThis: {} }; sandbox.globalThis = sandbox;
  for (const file of ["ledger-core.js", "bank-import.js", "money-ui.js"]) vm.runInNewContext(read(file), sandbox);
  const ledger = sandbox.LifeLedgerLedger.normalize(null);
  const item = (index, payee, amountMinor = -1200) => ({ index, row: { payee, amountMinor } });
  const imp = { plan: { new: [item(0, "PAYPAL *SPOTIFY"), item(1, "Unknown merchant"), item(2, "Cashback", 200)], possibleDuplicates: [item(3, "Unknown duplicate")] }, picks: { 3: { include: false } } };
  assert.equal(sandbox.LifeLedgerMoneyUI.countUncategorized(imp, ledger), 2);
  imp.picks[3].include = true;
  assert.equal(sandbox.LifeLedgerMoneyUI.countUncategorized(imp, ledger), 3);
  imp.picks[1] = { include: true, categoryId: ledger.categories.find(c => c.defaultSlug === "shopping").id };
  assert.equal(sandbox.LifeLedgerMoneyUI.countUncategorized(imp, ledger), 2);
});


test("account chips discard saved archived selections and import preview includes only selected proposals", async () => {
  const vm = await import("node:vm");
  const sandbox = { globalThis: {}, localStorage: { getItem: () => JSON.stringify(["old-card"]) } }; sandbox.globalThis = sandbox;
  for (const file of ["ledger-core.js", "bank-import.js"]) vm.runInNewContext(read(file), sandbox);
  // Exercise private wizard/filter functions without mounting a browser or changing the production API.
  Object.assign(sandbox, markupGlobals);
  vm.runInNewContext(moneySource({ markup: true }), sandbox);
  const L = sandbox.LifeLedgerLedger, B = sandbox.LifeLedgerBankImport, UI = { ...sandbox.LifeLedgerMoneyModule, _ui: sandbox.LifeLedgerMoneyUI._ui };
  UI.accountFilterHtml = ledger => UI.html(UI.AccountChips({ ledger }) || "");
  const state = { ledger: L.normalize(null) };
  state.ledger.accounts.push({ id: "old-card", name: "Archived card", kind: "credit", currency: "EUR", archived: true });
  UI.setContext({ state: () => state, text: (zh, en) => en, escape: s => s });
  assert.equal(UI.selectedAccounts(state.ledger), null);
  assert.doesNotMatch(UI.accountFilterHtml(state.ledger), /old-card/);
  const accountId = state.ledger.accounts[0].id;
  const proposal = { id: "proposed-card", name: "Amex", kind: "credit", currency: "EUR" };
  const parsed = B.parseStatement('Datum;Beschreibung;Betrag;Weitere Details;Erscheint auf Ihrer Abrechnung als\n01/10/2026;AMAZON;10,00;;');
  UI._ui.import = { accountId, parsedFiles: [{ parsed, mapping: {}, proposal, accountId, sourceId: "card-file", name: "Synthetic card.csv" }] };
  let plannedAccounts;
  const planImport = B.planImport;
  B.planImport = (ledger, ...args) => { plannedAccounts = [...ledger.accounts, ...(args[2]?.accounts || [])]; return planImport(ledger, ...args); };
  UI.rebuildImportPlan();
  assert.ok(!plannedAccounts.some(a => a.id === proposal.id));
  UI._ui.import.parsedFiles[0].accountId = proposal.id;
  UI.rebuildImportPlan();
  assert.ok(plannedAccounts.some(a => a.id === proposal.id));
  assert.ok(!state.ledger.accounts.some(a => a.id === proposal.id), "preview never persists the proposal");
});

test("wizard previews proposed-card unmatched rows and sends only checked old transaction ids", async () => {
  const vm = await import("node:vm");
  const sandbox = { globalThis: {} }; sandbox.globalThis = sandbox;
  for (const file of ["ledger-core.js", "bank-import.js"]) vm.runInNewContext(read(file), sandbox);
  Object.assign(sandbox, markupGlobals);
  vm.runInNewContext(moneySource({ markup: true }), sandbox);
  const L = sandbox.LifeLedgerLedger, B = sandbox.LifeLedgerBankImport, UI = { ...sandbox.LifeLedgerMoneyModule, _ui: sandbox.LifeLedgerMoneyUI._ui };
  const state = { ledger: L.normalize(null) }, accountId = state.ledger.accounts[0].id;
  UI.setContext({ state: () => state, text: (zh, en) => en, escape: s => s });
  const proposal = { id: "proposed-card", name: "Amex", kind: "credit", currency: "EUR" };
  const card = B.parseStatement('Datum;Beschreibung;Betrag;Weitere Details;Erscheint auf Ihrer Abrechnung als\n01/11/2026;ZAHLUNG/ÜBERWEISUNG ERHALTEN BESTEN DANK;-200,00;;');
  const bank = B.parseStatement('Booking Date,Value Date,Partner Name,Partner IBAN,Type,Payment Reference,Account Name,Amount (EUR)\n2026-10-01,2026-10-01,American Express,,Direct Debit,,Sample,-100.00');
  const files = [
    { parsed: card, mapping: {}, proposal, accountId: proposal.id, sourceId: "card-file", name: "Synthetic card.csv" },
    { parsed: bank, mapping: {}, accountId, sourceId: "bank-file", name: "Synthetic bank.csv" },
  ];
  for (const parsedFiles of [files, [...files].reverse()]) {
    UI._ui.import = { accountId, parsedFiles, ownerName: "Alex Beispiel" };
    UI.rebuildImportPlan();
    assert.equal(UI._ui.import.plan.new.length, 0);
    assert.equal(UI._ui.import.plan.transfers.length, 2);
    assert.ok(UI._ui.import.plan.transfers.every((tr, i) => tr.kind === "possible-own" && UI._ui.import.transferPicks[i]));
  }
  const oldRows = [1, 2].map(day => ({ accountId, sourceId: "bank-file", date: `2026-10-0${day}`, amountMinor: -10000 - day, currency: "EUR", payee: "American Express" }));
  state.ledger = B.commitImport(state.ledger, B.planImport(state.ledger, accountId, oldRows), { accountId, includeNew: true }).ledger;
  UI._ui.import = { accountId, parsedFiles: [files[0]], ownerName: "Alex Beispiel" };
  UI.rebuildImportPlan();
  const imp = UI._ui.import, oldEntries = imp.plan.transfers.filter(tr => tr.txId);
  assert.equal(oldEntries.length, 2);
  assert.equal(UI.importCommitCount(), 1, "old proposals do not inflate the imported row count");
  const chosenId = oldEntries[0].txId;
  imp.transferPicks[imp.plan.transfers.indexOf(oldEntries[1])] = false;
  let submit;
  submit = UI.importCommitClick;
  const sentinel = new Error("captured selections");
  let selections;
  B.commitImport = (_, __, selected) => { selections = selected; throw sentinel; };
  submit(); // a failing commit is caught and shown as a toast, never thrown out of the click handler
  assert.equal(selections.possibleOwnIndices.length, 2);
  assert.ok(selections.possibleOwnIndices.includes(chosenId));
  assert.ok(!selections.possibleOwnIndices.includes(oldEntries[1].txId));
});


test("merchant rows prefer PNG, then SVG, then category icons and remember names on every surface", async () => {
  const vm = await import("node:vm");
  const sandbox = {}; sandbox.globalThis = sandbox;
  for (const file of ["ledger-core.js", "brand-logos.js"]) vm.runInNewContext(read(file), sandbox);
  Object.assign(sandbox, markupGlobals);
  vm.runInNewContext(moneySource({ markup: true }), sandbox);
  const L = sandbox.LifeLedgerLedger, UI = { ...sandbox.LifeLedgerMoneyModule };
  UI.txRow = (ledger, tx) => UI.html(UI.TxRow({ ledger, tx }));
  UI.fixedHtml = (ledger, reconciliation) => UI.html(UI.FixedCards({ ledger, reconciliation }));
  UI.merchantIcon = (ledger, brand, categoryId) => UI.html(UI.createElement(UI.MerchantIcon, { ledger, brand, categoryId }));
  const ledger = L.normalize(null);
  UI.setContext({ state: () => ({ ledger }), text: (zh, en) => en, escape: s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;'),
    iso: () => "2026-11-15", locale: () => "en-GB", lang: () => "en" });
  const categoryId = ledger.categories.find(c => c.defaultSlug === "subscriptions").id;
  assert.match(UI.merchantIcon(ledger, "joybuy", categoryId), /is-logo.*<img src="data:image\/png;base64,/);
  assert.doesNotMatch(UI.merchantIcon(ledger, "joybuy", categoryId), /<svg/);
  const logos = sandbox.BRAND_LOGOS;
  sandbox.BRAND_LOGOS = {};
  assert.match(UI.merchantIcon(ledger, "openai", categoryId), /is-brand.*<svg/);
  assert.doesNotMatch(UI.merchantIcon(ledger, "unknown", categoryId), /is-brand|<img/);
  sandbox.BRAND_LOGOS = logos;
  const note = "Example terminal — Purchase";
  ledger.meta.merchantNames[L.aiMerchantKey(note)] = "Fressnapf";
  const row = { id: "sample", accountId: ledger.accounts[0].id, note, categoryId, amountMinor: -1500, currency: "EUR", source: "import", displayName: "Stale AI name" };
  assert.equal(UI.merchant(ledger, note, categoryId, true, row.displayName).name, "Fressnapf");
  assert.match(UI.txRow(ledger, row), /is-logo/);
  assert.match(UI.txRow(ledger, row), /<strong>Fressnapf<\/strong>/);
  ledger.transactions = ["09", "10", "11"].map(month => ({ ...row, id: month, date: `2026-${month}-03` }));
  assert.match(UI.fixedHtml(ledger, L.fixedMonth(ledger, "2026-11")), /No confirmed items yet/);
  assert.match(UI.fixedHtml(ledger, L.fixedMonth(ledger, "2026-11")), /data-cand-add=/);
  assert.doesNotMatch(UI.fixedHtml(ledger, L.fixedMonth(ledger, "2026-11")), /No subscriptions or fixed costs yet/);
  assert.match(UI.fixedHtml(ledger, L.fixedMonth(ledger, "2026-11")), /is-logo/);
});
