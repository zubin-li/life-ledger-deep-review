import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const code = fs.readFileSync(new URL("../core/ledger-core.js", import.meta.url), "utf8");
const root = {};
let n = 0;
vm.runInNewContext(code, { window: root, globalThis: root, crypto: { randomUUID: () => `id-${++n}` } });
const raw = root.LifeLedgerLedger;
// vm realm objects have foreign prototypes; round-trip results for deepEqual.
const plain = v => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const L = Object.fromEntries(Object.entries(raw).map(([k, f]) => [k, typeof f === "function" ? (...a) => plain(f(...a)) : f]));

function base() {
  const ledger = L.normalize(undefined, { lang: "zh" });
  const cat = slug => ledger.categories.find(c => c.defaultSlug === slug || c.name === { housing: "Housing", groceries: "Groceries", dining: "Dining", transport: "Transport" }[slug]).id;
  return { ledger, cat, acc: ledger.accounts[0].id };
}
function tx(over) {
  return { id: `t${++n}`, accountId: "a", categoryId: "c", amountMinor: -100, currency: "EUR", date: "2026-10-01", note: "", ...over };
}

test("old-format ledger (no money settings, no account kind credit) still loads with additive defaults", () => {
  const old = {
    version: 1,
    settings: { defaultCurrency: "EUR", secondaryCurrency: "CNY" },
    accounts: [{ id: "a1", name: "Cash", currency: "EUR", kind: "cash" }],
    categories: [{ id: "c1", name: "Groceries", kind: "expense" }],
    transactions: [{ id: "t1", accountId: "a1", categoryId: "c1", amountMinor: -1280, currency: "EUR", date: "2026-10-02", note: "Rewe" }],
    budgets: [], recurring: [],
    meta: { recentCategoryIds: [], lastEntryAt: 0, noteCategoryHints: { rewe: "c1" } },
  };
  const out = L.normalize(JSON.parse(JSON.stringify(old)));
  assert.equal(out.transactions.length, 1);
  assert.equal(out.transactions[0].amountMinor, -1280);
  assert.equal(out.meta.noteCategoryHints.rewe, "c1");
  assert.equal(out.settings.perEntryCurrency, true);
  assert.equal(out.settings.autoFx, true);
  assert.equal(out.settings.monthlyBudgetMinor, 0);
  assert.deepEqual(out.settings.fixedCategoryIds, []);
  assert.equal(out.settings.hideTransfers, true);
  assert.equal(out.accounts[0].openingBalanceMinor, 0);
  assert.deepEqual(out.meta.fxCache, {});
});

test("normalize keeps new money settings, credit accounts and fx fields", () => {
  const out = L.normalize({
    settings: { defaultCurrency: "EUR", perEntryCurrency: false, autoFx: false, monthlyBudgetMinor: 180000, fixedCategoryIds: ["c1", 3], hideTransfers: false },
    accounts: [{ id: "k", name: "Card", kind: "credit", openingBalanceMinor: -5000, openingDate: "2026-01-01" }],
    transactions: [tx({ id: "f", accountId: "k", amountMinor: -1170, originalAmountMinor: -9000, originalCurrency: "CNY", fxRate: 0.13, fxSource: "ecb", fxDate: "2026-10-02", source: "manual" })],
    meta: { fxCache: { "CNY:2026-10-02": 0.13, bad: "x" } },
  });
  assert.equal(out.settings.perEntryCurrency, false);
  assert.equal(out.settings.autoFx, false);
  assert.equal(out.settings.monthlyBudgetMinor, 180000);
  assert.deepEqual(out.settings.fixedCategoryIds, ["c1"]);
  assert.equal(out.settings.hideTransfers, false);
  assert.equal(out.accounts[0].kind, "credit");
  assert.equal(out.accounts[0].openingBalanceMinor, -5000);
  assert.equal(out.accounts[0].openingDate, "2026-01-01");
  assert.equal(out.transactions[0].originalCurrency, "CNY");
  assert.equal(out.transactions[0].fxSource, "ecb");
  assert.deepEqual(out.meta.fxCache, { "CNY:2026-10-02": 0.13 });
});

test("merchantKey strips numbers, card refs and dates", () => {
  assert.equal(L.merchantKey("REWE Markt 4711 Berlin 02.10.2026"), "rewe markt berlin");
  assert.equal(L.merchantKey("Kartenzahlung VISA *1234 Lidl"), "kartenzahlung visa lidl");
  assert.equal(L.merchantKey("  "), "");
});

test("guessCategory: learned rule beats keyword, keyword beats none", () => {
  const { ledger, cat } = base();
  assert.equal(L.guessCategory(ledger, "Rewe 0815").source, "keyword");
  assert.equal(L.guessCategory(ledger, "Rewe 0815").categoryId, cat("groceries"));
  const learned = L.learnCategoryRule(ledger, "REWE 22", cat("dining"));
  const g = L.guessCategory(learned, "rewe 0815 02.11.2026");
  assert.equal(g.source, "rule");
  assert.equal(g.categoryId, cat("dining"));
  assert.deepEqual(L.guessCategory(ledger, "xyz"), { categoryId: "", source: "none" });
});

test("fxRequestDate uses previous business day on weekends", () => {
  assert.equal(L.fxRequestDate("2026-11-07"), "2026-11-06"); // Sat
  assert.equal(L.fxRequestDate("2026-11-08"), "2026-11-06"); // Sun
  assert.equal(L.fxRequestDate("2026-11-09"), "2026-11-09"); // Mon
});

test("foreignEntryDraft stores original + converted amount, rate, source, date", () => {
  const d = L.foreignEntryDraft({ amountMinor: -9000, currency: "CNY", date: "2026-11-07" }, { rate: 0.13, source: "ecb", rateDate: "2026-11-06" }, "EUR");
  assert.equal(d.amountMinor, -1170);
  assert.equal(d.currency, "EUR");
  assert.equal(d.originalAmountMinor, -9000);
  assert.equal(d.originalCurrency, "CNY");
  assert.equal(d.fxRate, 0.13);
  assert.equal(d.fxSource, "ecb");
  assert.equal(d.fxDate, "2026-11-06");
});

test("cachedFxRate falls back to latest earlier cached rate as estimate", () => {
  const cache = { "CNY:2026-10-01": 0.12, "CNY:2026-10-20": 0.13, "USD:2026-10-25": 0.9 };
  assert.deepEqual(L.cachedFxRate(cache, "CNY", "2026-10-20"), { rate: 0.13, rateDate: "2026-10-20", source: "ecb" });
  assert.deepEqual(L.cachedFxRate(cache, "CNY", "2026-11-02"), { rate: 0.13, rateDate: "2026-10-20", source: "estimate" });
  assert.equal(L.cachedFxRate(cache, "JPY", "2026-11-02"), null);
});

test("moneyMonth splits variable vs fixed (flagged category or recurring) and skips transfers", () => {
  const { ledger, cat, acc } = base();
  ledger.settings.fixedCategoryIds = [cat("housing")];
  ledger.transactions = [
    tx({ accountId: acc, categoryId: cat("housing"), amountMinor: -90000, date: "2026-10-01" }),
    tx({ accountId: acc, categoryId: cat("entertainment"), amountMinor: -1299, date: "2026-10-03", recurringId: "r1" }),
    tx({ accountId: acc, categoryId: cat("groceries"), amountMinor: -2000, date: "2026-10-03" }),
    tx({ accountId: acc, categoryId: cat("dining"), amountMinor: -500, date: "2026-10-05" }),
    tx({ accountId: acc, categoryId: cat("other"), amountMinor: -30000, date: "2026-10-05", transfer: true }),
    tx({ accountId: acc, categoryId: cat("salary"), amountMinor: 300000, date: "2026-10-01" }),
  ];
  const m = L.moneyMonth(ledger, "2026-10");
  assert.equal(m.expenseMinor, 93799);
  assert.equal(m.fixedMinor, 91299);
  assert.equal(m.variableMinor, 2500);
  assert.equal(m.incomeMinor, 300000);
  assert.equal(m.days.length, 31);
  assert.equal(m.days[2].variableMinor, 2000);
  assert.equal(m.days[2].fixedMinor, 1299);
  assert.equal(m.categories[0].categoryId, cat("housing"));
});

test("budgetHint = median variable spend of last 3 full months, needs >= 2", () => {
  const { ledger, cat, acc } = base();
  const g = cat("groceries");
  ledger.transactions = [tx({ accountId: acc, categoryId: g, amountMinor: -10000, date: "2026-09-10" })];
  assert.equal(L.budgetHint(ledger, "2026-11"), 0);
  ledger.transactions.push(
    tx({ accountId: acc, categoryId: g, amountMinor: -30000, date: "2026-08-10" }),
    tx({ accountId: acc, categoryId: g, amountMinor: -20000, date: "2026-10-10" }),
    tx({ accountId: acc, categoryId: g, amountMinor: -99999, date: "2026-11-02" }),
  );
  assert.equal(L.budgetHint(ledger, "2026-11"), 20000);
});

test("filterMoneyRows: category/currency/account/source/search/hideTransfers, grouped newest day first", () => {
  const { ledger, cat, acc } = base();
  ledger.transactions = [
    tx({ id: "a", accountId: acc, categoryId: cat("groceries"), amountMinor: -1000, date: "2026-10-02", note: "Rewe" }),
    tx({ id: "b", accountId: acc, categoryId: cat("dining"), amountMinor: -500, date: "2026-10-03", note: "Kaffee", originalCurrency: "CNY", originalAmountMinor: -4000 }),
    tx({ id: "c", accountId: acc, categoryId: cat("other"), amountMinor: -9000, date: "2026-10-03", transfer: true }),
    tx({ id: "d", accountId: "x", categoryId: cat("groceries"), amountMinor: -700, date: "2026-10-03", source: "import" }),
  ];
  const all = L.filterMoneyRows(ledger, "2026-10", { hideTransfers: true });
  assert.deepEqual(all.map(g => g.date), ["2026-10-03", "2026-10-02"]);
  assert.equal(all[0].expenseMinor, 1200);
  assert.deepEqual(all.flatMap(g => g.rows.map(r => r.id)).sort(), ["a", "b", "d"]);
  assert.equal(L.filterMoneyRows(ledger, "2026-10", {}).flatMap(g => g.rows).length, 4);
  const ids = f => L.filterMoneyRows(ledger, "2026-10", f).flatMap(g => g.rows.map(r => r.id));
  assert.deepEqual(ids({ currency: "CNY" }), ["b"]);
  assert.deepEqual(ids({ accountId: "x" }), ["d"]);
  assert.deepEqual(ids({ source: "import" }), ["d"]);
  assert.deepEqual(ids({ source: "manual", hideTransfers: true }).sort(), ["a", "b"]);
  assert.deepEqual(ids({ categoryId: cat("groceries") }).sort(), ["a", "d"]);
  assert.deepEqual(ids({ search: "kaff" }), ["b"]);
});

test("parseMoneyInput handles de/en decimal styles and rejects junk", () => {
  assert.equal(L.parseMoneyInput("12,80"), 1280);
  assert.equal(L.parseMoneyInput("12.8"), 1280);
  assert.equal(L.parseMoneyInput("1.234,56"), 123456);
  assert.equal(L.parseMoneyInput("1,234.56"), 123456);
  assert.equal(L.parseMoneyInput(" 7 "), 700);
  assert.equal(L.parseMoneyInput("abc"), null);
  assert.equal(L.parseMoneyInput(""), null);
});

test("parseRateInput: an empty field uses the stored rate, a typed rate must be a positive decimal (#141)", () => {
  for (const empty of ["", "   ", null, undefined]) assert.equal(raw.parseRateInput(empty), null);
  assert.equal(raw.parseRateInput("0,9"), 0.9);
  assert.equal(raw.parseRateInput(" 1.08 "), 1.08);
  assert.equal(raw.parseRateInput("0.0065"), 0.0065);
  assert.equal(raw.parseRateInput("162"), 162);
  for (const bad of ["0,9.", "1,0,2", "0", "0,00", "-1", "-0,9", "1e3", "0x1", "Infinity", "abc", "1.", ",", "1 2", "9".repeat(400)]) {
    assert.ok(Number.isNaN(raw.parseRateInput(bad)), bad);
  }
});

test("categoryFilterIds expands expense groups to child leaves", () => {
  const { ledger, cat } = base();
  const food = ledger.categories.find(c => c.isGroup && c.defaultSlug === "grp-food")?.id;
  if (!food) return;
  const groceries = cat("groceries");
  const rows = L.filterMoneyRows({
    ...ledger,
    transactions: [
      tx({ id: "g1", categoryId: groceries, amountMinor: -500, date: "2026-10-02" }),
      tx({ id: "t1", categoryId: cat("transport"), amountMinor: -300, date: "2026-10-03" }),
    ],
  }, "2026-10", { categoryId: food }).flatMap(g => g.rows.map(r => r.id));
  assert.deepEqual(rows, ["g1"]);
});

test("detectRecurringCandidates: monthly Netflix-like, ignores noise", () => {
  const { ledger, cat, acc } = base();
  const dining = cat("subscriptions");
  ledger.transactions = [
    tx({ accountId: acc, categoryId: dining, amountMinor: -1599, date: "2026-09-15", note: "NETFLIX.COM" }),
    tx({ accountId: acc, categoryId: dining, amountMinor: -1599, date: "2026-10-15", note: "NETFLIX.COM" }),
    tx({ accountId: acc, categoryId: dining, amountMinor: -1599, date: "2026-11-15", note: "NETFLIX.COM" }),
    tx({ accountId: acc, categoryId: dining, amountMinor: -900, date: "2026-10-20", note: "one cafe" }),
    tx({ accountId: acc, categoryId: dining, amountMinor: -2200, date: "2026-09-10", note: "NETFLIX.COM jump" }),
    tx({ accountId: acc, categoryId: dining, amountMinor: -1599, date: "2026-10-12", note: "NETFLIX.COM jump" }),
  ];
  ledger.meta.dismissedRecurringKeys = ["netflix jump"];
  let cands = L.detectRecurringCandidates(ledger, { months: 3, today: "2026-11-15" });
  assert.ok(cands.some(c => c.merchantKey.includes("netflix")));
  assert.equal(cands.filter(c => c.merchantKey.includes("cafe")).length, 0);
  const key = cands.find(c => c.merchantKey.includes("netflix"))?.merchantKey;
  assert.ok(key);
  ledger.meta.dismissedRecurringKeys = [key];
  cands = L.detectRecurringCandidates(ledger, { months: 3, today: "2026-11-15" });
  assert.equal(cands.length, 0);
  // a template under another name with the same category and amount already covers it
  ledger.meta.dismissedRecurringKeys = [];
  ledger.recurring = [{ id: "r1", label: "My streaming", amountMinor: -1599, categoryId: dining, dayOfMonth: 15, cadence: "monthly" }];
  cands = L.detectRecurringCandidates(L.normalize(ledger), { months: 3, today: "2026-11-15" });
  assert.equal(cands.filter(c => c.merchantKey.includes("netflix") && !c.merchantKey.includes("jump")).length, 0);
});

test("housing is flagged fixed by default until the owner edits the list", () => {
  const { ledger, cat } = base();
  assert.deepEqual(ledger.settings.fixedCategoryIds, [cat("housing")]);
  const old = L.normalize({ ...ledger, settings: { defaultCurrency: "EUR" } }, { lang: "zh" });
  assert.deepEqual(old.settings.fixedCategoryIds, [cat("housing")]);
  const cleared = L.normalize({ ...ledger, settings: { ...ledger.settings, fixedCategoryIds: [] } }, { lang: "zh" });
  assert.deepEqual(cleared.settings.fixedCategoryIds, []);
});

test("detectRecurringCandidates: similar-priced subscriptions, PayPal merchants, late statements, supermarket", () => {
  const { ledger, cat, acc } = base();
  const subs = cat("subscriptions");
  const row = (date, amountMinor, note, extra = {}) => tx({ accountId: acc, categoryId: subs, amountMinor, date, note, ...extra });
  ledger.recurring = [{ id: "cur", label: "CURSOR, AI POWERED IDE  SAN FRANCISCO", amountMinor: -1790, categoryId: subs, dayOfMonth: 3, cadence: "monthly" }];
  ledger.transactions = [
    row("2026-10-03", -1790, "CURSOR, AI POWERED IDE  SAN FRANCISCO — CURSOR, AI POWERED IDE  SAN FRANCISCO", { recurringId: "cur" }),
    row("2026-11-03", -1790, "CURSOR, AI POWERED IDE  SAN FRANCISCO — CURSOR, AI POWERED IDE  SAN FRANCISCO", { recurringId: "cur" }),
    row("2026-09-27", -1800, "ANTHROPIC* CLAUDE SUB SAN FRANCISCO — ANTHROPIC* CLAUDE SUB SAN FRANCISCO"),
    row("2026-10-28", -1800, "ANTHROPIC* CLAUDE SUB SAN FRANCISCO — ANTHROPIC* CLAUDE SUB SAN FRANCISCO"),
    row("2026-09-25", -1933, "OPENAI *CHATGPT SUBSCR DUBLIN"),
    row("2026-10-25", -1933, "OPENAI *CHATGPT SUBSCR DUBLIN"),
    row("2026-09-17", -188, "PAYPAL *GOOGLE GOOGLE O 8558363987"),
    row("2026-10-17", -192, "PAYPAL *GOOGLE GOOGLE O 8558363987"),
    row("2026-09-20", -1433, "PAYPAL *JOYBUY 10627029 13295270207"),
    row("2026-10-07", -1881, "PAYPAL *JOYBUY 10644029 13295270207"),
    row("2026-12-03", -1790, "CURSOR, AI POWERED IDE  SAN FRANCISCO", { recurringId: "cur" }), // auto-posted, must not move the window
    ...["2026-09-01", "2026-09-09", "2026-09-23", "2026-10-06", "2026-10-12", "2026-10-24", "2026-11-13"].map((d, i) => row(d, -1300 - i * 10, "LIDL 1216 KARLSRUHE")),
  ];
  // statements end 2026-11-13; "today" is weeks later — the window must follow the data, not the clock
  const keys = L.detectRecurringCandidates(ledger, { months: 3, today: "2026-12-05" }).map(c => c.merchantKey).sort();
  assert.deepEqual(keys, ["anthropic", "google", "openai"]);
  const google = L.detectRecurringCandidates(ledger, { months: 3, today: "2026-12-05" }).find(c => c.merchantKey === "google");
  assert.equal(google.label, "PAYPAL *GOOGLE GOOGLE O");
  assert.equal(L.cleanNote("A B — A B"), "A B");
  assert.equal(L.cleanNote("Miete — Oktober"), "Miete — Oktober");
});

test("merchantDisplay: bank payees become brand or readable names", () => {
  const d = n => L.merchantDisplay(n);
  assert.deepEqual(d("LIDL 1216 KARLSRUHE GROET — LIDL 1216 KARLSRUHE GROET"), { name: "Lidl", brand: "lidl" });
  assert.deepEqual(d("OPENAI *CHATGPT SUBSCR DUBLIN"), { name: "ChatGPT", brand: "openai" });
  assert.deepEqual(d("ANTHROPIC* CLAUDE SUB SAN FRANCISCO"), { name: "Claude", brand: "claude" });
  assert.deepEqual(d("PAYPAL *GOOGLE GOOGLE O 8558363987"), { name: "Google", brand: "google" });
  assert.deepEqual(d("CURSOR, AI POWERED IDE  SAN FRANCISCO"), { name: "Cursor", brand: "cursor" });
  assert.deepEqual(d("E AKTIV MARKT ROTHFUSS KARLSRUHE-GROET"), { name: "EDEKA", brand: "edeka" });
  assert.deepEqual(d("PAYPAL *JOYBUY 10677029 13295270207"), { name: "Joybuy", brand: "joybuy" });
  assert.deepEqual(d("PAYPAL *FRESSNAPF 215151911173"), { name: "Fressnapf", brand: "fressnapf" });
  assert.deepEqual(d("YUE WEI FRANKFURT"), { name: "Yue Wei", brand: "" });
  assert.equal(d("MAX MUSTERMANN — Miete Dezember").name, "Max Mustermann — Miete Dezember");
  // Row titles: no contract numbers, dates, references or legal forms (they stay in the note).
  assert.equal(d("Beispiel Private Krankenv. — Vertrag AK-123456 Private Krankenversicherung 01.01.25 - 31.01.25").name, "Beispiel Private Krankenv");
  assert.equal(d("Studentenwerk Musterstadt, AoeR — 4061646/12.22/....R3L00095541 261,23").name, "Studentenwerk Musterstadt");
  assert.equal(d("Beispiel Turnverein Nordwest 1898 e.V. — 0107620/Kaution").name, "Beispiel Turnverein Nordwest");
  assert.equal(d("BEISPIEL EUROPE S.A. (Germany branch)").name, "Beispiel Europe");
  assert.equal(d("").name, "");
});

test("bank history infers merchant prefixes, EU keyword families and contextual student services", () => {
  const { ledger, cat } = base();
  const families = {
    subscriptions: ["PAYPAL *SPOTIFY", "PAYPAL *GOOGLE", "amznprime", "OpenAI", "ChatGPT", "anthropic", "claude.ai", "Cursor", "Microsoft", "LinkedIn", "YouTube", "apple.com"],
    dining: ["SUMUP *CAFE X", "ZETTLE_CAFE X", "UZR*CAFE X", "SQ *CAFE X", "asiagourmet", "Studentenwerk Mensa"],
    groceries: ["EDK*1234", "go asia", "asia markt", "Orient Markt", "np-markt", "nah und gut", "nord west markt", "e aktiv markt", "tegut", "globus", "norma"],
    shopping: ["AMZN Mktp", "AMZ*123", "woolworth", "tedi", "action", "dm-drogerie", "rossmann", "ochama", "joybuy", "temu", "shein", "aliexpress", "ebay", "vinted", "bestsecret", "otto", "Deutsche Post", "DHL"],
    entertainment: ["fitx", "mcfit", "rsg group", "urban sports", "sportgemeinde", "hochschulsport", "PAYPAL *EVENTIM"],
    education: ["Universität", "Hochschule", "Volkshochschule", "Sprachschule", "Goethe", "telc", "TestDaF", "Semesterbeitrag", "StuRa"],
    fees: ["Stadtkasse", "Bürgeramt", "Buergeramt", "Ordnungsamt", "Ausländerbehörde", "Auslaenderbehoerde", "Bundeskasse", "Landratsamt", "Rundfunk", "Beitragsservice"],
    pets: ["fressnapf", "zooplus", "tierarzt", "tierklinik", "kleintierpraxis", "tierkrankenversicherung", "haustierversicherung"],
    travel: ["PAYPAL *AIRBNB"],
  };
  for (const [slug, notes] of Object.entries(families)) for (const note of notes) {
    assert.equal(L.guessCategory(ledger, note, -1200, { bankImport: true }).categoryId, cat(slug), note);
  }
  for (const note of ["Entgelt", "Bezüge", "Vergütung", "Remuneration", "Payroll"]) {
    assert.equal(L.guessCategory(ledger, note, 200000, { bankImport: true }).categoryId, cat("salary"), note);
  }
  for (const note of ["PAYBACK AMAZON", "cashback", "Shopback"]) {
    assert.equal(L.guessCategory(ledger, note, 2500, { bankImport: true }).categoryId, cat("other-income"), note);
  }
  for (const [note, amount] of [["Studierendenwerk", -15000], ["Studentenwerk Miete", -1200], ["Studierendenwerk Wohnheim", -1200]]) {
    assert.equal(L.guessCategory(ledger, note, amount, { bankImport: true }).categoryId, cat("housing"));
  }
  assert.equal(L.guessCategory(ledger, "Studierendenwerk", -14999).categoryId, cat("dining"));
  assert.equal(L.guessCategory(ledger, "Unbekannt Rückerstattung", 2500, { bankImport: true }).categoryId, cat("other"));
});

test("expense-category refunds net across monthly, range, category, budget, daily and history reports", () => {
  const { ledger, cat, acc } = base();
  const add = (ym, amountMinor, slug, over = {}) => ledger.transactions.push(tx({ accountId: acc, date: `${ym}-10`, amountMinor, categoryId: cat(slug), ...over }));
  for (let i = 0; i < 14; i++) {
    const ym = L.shiftYm("2025-01", i);
    add(ym, -10000, "shopping"); add(ym, 2500, "shopping"); add(ym, 200000, "salary");
    add(ym, -99999, "shopping", { transfer: true }); add(ym, 99999, "salary", { transfer: true });
    add(ym, -999, "shopping", { currency: "USD" });
  }
  const mm = L.moneyMonth(ledger, "2025-01");
  assert.equal(mm.expenseMinor, 7500); assert.equal(mm.incomeMinor, 200000);
  assert.equal(mm.days[9].variableMinor, 7500);
  assert.equal(L.monthSummary(ledger, "2025-01").expenseMinor, -7500);
  assert.equal(L.rangeSummary(ledger, "2025-01-01", "2026-02-28").expenseMinor, -105000);
  assert.equal(L.categoryBreakdown(ledger, "2025-01")[0].amountMinor, 7500);
  assert.equal(L.categoryBreakdownRange(ledger, "2025-01-01", "2026-02-28")[0].amountMinor, 105000);
  assert.equal(L.dailyExpenseSeries(ledger, "2025-01-10", 1)[0].spendMinor, 7500);
  assert.equal(L.spendingTodayDetail(ledger, "2025-01-10").totalMinor, 7500);
  ledger.budgets.push({ id: "b", categoryId: cat("shopping"), month: "2025-01", limitMinor: 8000 });
  assert.equal(L.budgetProgress(ledger, "2025-01")[0].spentMinor, 7500);
  const history = L.moneyHistory(ledger);
  assert.equal(history.months.length, 14); assert.equal(history.activeMonths, 14);
  assert.equal(history.months[0].expenseMinor, 7500); assert.equal(history.months[0].incomeMinor, 200000);
  assert.equal(history.categories[0].amountMinor, 105000); assert.equal(history.categories[0].averageMinor, 7500);
  assert.equal(L.moneyHistory(ledger, "12").months.length, 12);
  const filtered = L.filterMoneyRows(ledger, "2025-01", { startMonth: "2025-01", endMonth: "2026-02", txKind: "expense", hideTransfers: true, currency: "EUR" }).flatMap(g => g.rows);
  assert.equal(filtered.length, 28); assert.ok(filtered.some(t => t.amountMinor > 0));
  assert.equal(L.filterMoneyRows(ledger, "2025-01", { txKind: "income" }).flatMap(g => g.rows).length, 1);
});

test("history keeps empty months and negative net spending; pets supplement is added only once", () => {
  const { ledger, cat, acc } = base();
  ledger.transactions = [tx({ accountId: acc, categoryId: cat("pets"), amountMinor: 2000, date: "2025-01-01" }), tx({ accountId: acc, categoryId: cat("pets"), date: "2025-03-01" })];
  const h = L.moneyHistory(ledger);
  assert.equal(h.months.length, 3); assert.equal(h.months[1].expenseMinor, 0);
  assert.equal(h.months[0].expenseMinor, -2000); assert.equal(h.categories[0].averageMinor, -633);
  assert.equal(L.moneyMonth(ledger, "2025-01").incomeMinor, 0);
  assert.equal(ledger.categories.find(c => c.id === cat("pets")).parentId, "");
  ledger.categories = ledger.categories.filter(c => c.defaultSlug !== "pets");
  ledger.meta.supplementedSlugs = (ledger.meta.supplementedSlugs || []).filter(slug => slug !== "pets");
  const migrated = L.normalize(ledger);
  assert.equal(migrated.categories.filter(c => c.defaultSlug === "pets").length, 1);
  migrated.categories = migrated.categories.filter(c => c.defaultSlug !== "pets");
  assert.equal(L.normalize(migrated).categories.filter(c => c.defaultSlug === "pets").length, 0);
});


test("Money account scope handles one, several, all and boundary transfers consistently", () => {
  const { ledger, cat, acc } = base();
  ledger.accounts.push({ id: "card", name: "Card", kind: "credit", currency: "EUR" }, { id: "savings", name: "Savings", kind: "checking", currency: "EUR" });
  ledger.transactions = [
    tx({ accountId: acc, categoryId: cat("groceries"), amountMinor: -200 }),
    tx({ accountId: "card", categoryId: cat("dining"), amountMinor: -300 }),
    tx({ accountId: acc, categoryId: "", transfer: true, transferAccountId: "card", amountMinor: -1000 }),
    tx({ accountId: "card", categoryId: "", transfer: true, transferAccountId: acc, amountMinor: 1000 }),
    tx({ accountId: "savings", categoryId: "", transfer: true, transferAccountId: acc, amountMinor: -400, date: "2026-11-01" }),
    tx({ accountId: acc, categoryId: "", transfer: true, transferAccountId: "savings", amountMinor: 400, date: "2026-11-01" }),
  ];
  const check = (ids, spend, income, count) => {
    const scoped = L.scopeMoneyAccounts(ledger, ids);
    assert.equal(scoped.transactions.length, count);
    assert.equal(L.moneyMonth(scoped, "2026-10").expenseMinor, spend);
    assert.equal(L.moneyMonth(scoped, "2026-11").incomeMinor, income);
    const history = L.moneyHistory(scoped);
    assert.equal(history.months.reduce((s, m) => s + m.expenseMinor, 0), spend);
    assert.equal(history.months.reduce((s, m) => s + m.incomeMinor, 0), income);
    assert.equal(L.filterMoneyRows(scoped, "2026-10", { hideTransfers: true }).flatMap(g => g.rows).length, count - (income ? 1 : 0));
  };
  check(null, 500, 0, 2);
  check([acc], 1200, 400, 3);
  check([acc, "card"], 500, 400, 3);
  check([acc, "card", "savings"], 500, 0, 2);
  assert.ok(ledger.transactions[2].transfer, "scope never mutates stored transactions");
});


test("Money all excludes archived accounts and stale selections fall back to visible accounts", () => {
  const { ledger, cat, acc } = base();
  ledger.accounts.push({ id: "archived", name: "Archived", kind: "checking", currency: "EUR", archived: true });
  ledger.transactions = [tx({ accountId: acc, categoryId: cat("groceries"), amountMinor: -200 }), tx({ accountId: "archived", categoryId: cat("groceries"), amountMinor: -900 })];
  for (const selection of [null, [], ["deleted"], ["archived"], ["deleted", "archived"], [acc, "archived"]]) {
    const scoped = L.scopeMoneyAccounts(ledger, selection);
    assert.equal(scoped.transactions.length, 1);
    assert.equal(L.moneyMonth(scoped, "2026-10").expenseMinor, 200);
  }
});

test("a sports club deposit (Kaution) is leisure, not housing", () => {
  const { ledger } = base();
  const r = L.inferCategoryFromNote("Turn- und Sportgemeinde Nordwest 1898 Ffm e.V. — 0107620/Kaution", ledger, -2500, "en");
  assert.equal(r.defaultSlug, "entertainment");
  const rent = L.inferCategoryFromNote("Max Mustermann — Kaution Wohnung", ledger, -50000, "en");
  assert.equal(rent.defaultSlug, "housing");
});


test("merchant logos resolve statement aliases and never choose the processor", () => {
  vm.runInNewContext(fs.readFileSync(new URL("../public/brand-logos.js", import.meta.url), "utf8"), { globalThis: root });
  const cases = {
    "DBVERTRIEBG": "deutschebahn", "WWW.DEUTSCHEBAHN.COM": "deutschebahn",
    "AMZNPRIME": "amazon", "AMZN PRIME": "amazon", "CKO JOYBUY": "joybuy",
    "PAYPAL *JOYBUY": "joybuy", "PAYPAL *GOOGLE": "google", "GO ASIA": "goasia",
    "FRESSNAPF": "fressnapf", "DM PAYBACK": "dm", "DM PB PAY": "dm", "DM DROGERIE": "dm",
    "EDK 123": "edeka", "UNIQLOEUROP": "uniqlo", "TNF EMEA": "thenorthface",
    "TECHNIKER KRANKENKASSE": "tk", "SERVICE NAVIGO": "ratp", "PROXY HAMILIUS": "delhaize",
    "MEISTERBAECKEREI STEINECKE": "steinecke", "MEISTERBÄCKEREI STEINE": "steinecke",
    "ALLIANZ": "allianz", "DKV": "dkv", "AMERICAN EXPRESS": "americanexpress", "IKEA": "ikea",
    "MEDIAMARKT": "mediamarkt", "DECATHLON": "decathlon", "H&M": "hm", "MIETERBUND": "mieterbund",
    "GETEC": "getec", "STUDENTENWERK DRESDEN": "studentenwerkdresden",
  };
  for (const [payee, brand] of Object.entries(cases)) {
    assert.equal(L.merchantDisplay(payee).brand, brand, payee);
    assert.ok(root.BRAND_LOGOS[brand], brand);
  }
  assert.equal(L.merchantDisplay("PAYPAL *SOMETHING").brand, "");
  assert.equal(L.merchantDisplay("Unknown terminal", "Fressnapf").brand, "fressnapf");
  assert.equal(L.merchantDisplay("Unknown terminal", "Fressnapf Store").brand, "fressnapf");
  assert.equal(L.merchantDisplay("Unknown terminal", "H & M").brand, "hm");
  assert.equal(L.merchantDisplay("Unknown terminal", "dm Store").brand, "");
  assert.equal(L.merchantDisplay("Unknown terminal", "PayPal").brand, "");
});

test("company legal forms do not leave a stub or a stray Co", () => {
  for (const name of ["WANG GMBH CO KG", "WANG GMBH & CO. KG", "Wang GmbH Co. KG"])
    assert.equal(L.merchantDisplay(name).name, "Wang GmbH & Co. KG");
  assert.equal(L.merchantDisplay("BEISPIEL GMBH & CO. KG").name, "Beispiel");
});

test("recurring candidates exclude shopping, groceries and dining even at a monthly cadence", () => {
  const { ledger, cat, acc } = base();
  ledger.transactions = ["shopping", "groceries", "dining", "subscriptions"].flatMap(slug =>
    ["09", "10", "11"].map(month => tx({ accountId: acc, categoryId: cat(slug), amountMinor: -1500,
      date: `2026-${month}-03`, note: slug === "shopping" ? "CKO JOYBUY" : `Example ${slug}` })));
  const candidates = L.detectRecurringCandidates(ledger, { today: "2026-11-15" });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].categoryId, cat("subscriptions"));
});

test("merchant renaming persists across old and future rows, clearing restores the rule name", () => {
  const { ledger, cat, acc } = base();
  ledger.transactions = ["09", "10"].map(month => tx({ accountId: acc, categoryId: cat("shopping"),
    date: `2026-${month}-03`, note: "EXAMPLE SHOP — Purchase", displayName: "Old AI title" }));
  const original = JSON.stringify(ledger);
  const key = L.aiMerchantKey(ledger.transactions[0].note);
  const renamed = L.updateTransaction(ledger, ledger.transactions[0].id, { merchantName: "My shop" }).ledger;
  assert.equal(JSON.stringify(ledger), original);
  assert.equal(renamed.meta.merchantNames[key], "My shop");
  for (const row of renamed.transactions) {
    assert.equal(L.rememberedName(renamed, row), "My shop");
    assert.equal(row.displayName, undefined);
  }
  const future = { note: "EXAMPLE SHOP — Next purchase" };
  assert.equal(L.rememberedName(L.normalize(renamed), future), "My shop");
  const cleared = L.updateTransaction(renamed, renamed.transactions[0].id, { merchantName: "  " }).ledger;
  assert.equal(cleared.meta.merchantNames[key], undefined);
  assert.equal(L.rememberedName(cleared, future), "");
  for (const row of cleared.transactions) assert.equal(row.displayName, undefined);
});

test('owner frequent payees map to one short name with a logo', () => {
  for (const [raw, name, brand] of [['OCHAMA.COM', 'Ochama', 'ochama'], ['Ochama.com Venlo', 'Ochama', 'ochama'], ['DAK-Gesundheit', 'DAK-Gesundheit', 'dak'], ['AGILA Haustierversicherung AG', 'AGILA', 'agila'], ['FitX Deutschland GmbH', 'FitX', 'fitx'], ['StuRa der TUD - AG DSN', 'StuRa TU Dresden', 'stura'], ['HK Sachsen TUD', 'TU Dresden', 'tudresden']]) {
    const m = L.merchantDisplay(raw);
    assert.equal(m.name, name, raw); assert.equal(m.brand, brand, raw);
  }
});

test('code-only PayPal payees and bank statements get a readable name', () => {
  assert.equal(L.merchantDisplay('PAYPAL *cc1272173327 — -').name, 'PayPal');
  assert.equal(L.merchantDisplay('PAYPAL *EU              13916760131').name, 'PayPal');
  assert.equal(L.merchantDisplay('Abrechnung 30.09.2026 siehe Anlage').name, 'Kontoabschluss');
  assert.notEqual(L.merchantDisplay('PAYPAL *STEAM GAMES').name, 'PayPal');
});

test('row kind is read from the bank text: insurance type, statutory health, rent', () => {
  const k = (note, a = -1000) => L.txKind(note, a);
  assert.equal(k('ALLIANZ VERSICHERUNGS-AG — Vertrag AS-1 Rechtsschutzversicherung 18.12.26'), 'legal-insurance');
  assert.equal(k('Allianz Versicherungs-AG — Vertrag AS-1 Tierkrankenversicherung Katze'), 'pet-insurance');
  assert.equal(k('ALLIANZ PRIVATE KRANKENVERSICHERUNGS AG — Private Krankenversicherung', -1877), 'supplementary-health');
  assert.equal(k('Techniker Krankenkasse — TK-BuchNr 1 Beitraege', -27540), 'statutory-health');
  assert.equal(k('DKV KRANKENVERS. AG — Leistungsabrechnung vom 27.04.2026', 4500), 'health-refund');
  assert.equal(k('Muster Immobilien GmbH — Dezember Miete', -70000), 'rent');
  assert.equal(k('Mieterbund Frankfurt — Schreibgebuhr'), 'tenant-association');
  assert.equal(k('REWE MARKT'), '');
});

test('a capped payee name never ends on a dangling "und"', () => {
  assert.equal(L.merchantDisplay('Musterberg Grundinvest und Beispielverwaltung GmbH & Co. KG').name, 'Musterberg Grundinvest');
});

test('two contracts from one insurer are two recurring candidates', () => {
  const { ledger, cat, acc } = base();
  const other = cat("other");
  ledger.transactions = ["2026-09-01", "2026-10-01", "2026-11-01"].flatMap(date => [
    tx({ accountId: acc, categoryId: other, amountMinor: -2460, date, note: "ALLIANZ VERSICHERUNGS-AG — Vertrag AS-1 Rechtsschutzversicherung" }),
    tx({ accountId: acc, categoryId: other, amountMinor: -2128, date, note: "ALLIANZ VERSICHERUNGS-AG — Vertrag AS-2 Tierkrankenversicherung Katze" }),
  ]);
  const cands = L.detectRecurringCandidates(ledger, { months: 3, today: "2026-11-15" });
  assert.deepEqual(cands.map(c => Math.abs(c.amountMinor)).sort(), [2128, 2460]);
});

test('Home group stops mixing rent with phone and pets; transit Abo stays a subscription', () => {
  const { ledger, cat, acc } = base();
  const g = slug => ledger.categories.find(c => c.id === cat(slug)).parentId;
  assert.equal(g("housing"), "");
  assert.equal(g("pets"), "");
  assert.equal(g("telecom"), ledger.categories.find(c => c.defaultSlug === "grp-leisure").id);
  const transport = cat("transport");
  ledger.transactions = [["2026-09-01", -5800], ["2026-10-01", -6300], ["2026-11-01", -6300]].map(([date, amountMinor]) =>
    tx({ accountId: acc, categoryId: transport, amountMinor, date, note: "DB Vertrieb GmbH — Abo zum 01.11.2026" }));
  const item = { currency: "EUR", amountMinor: -6300, categoryId: transport, label: "DB Vertrieb GmbH", transactionIds: ledger.transactions.map(t => t.id) };
  assert.equal(L.recurringGroup(ledger, item), "subscription");
});

test('AI/software keywords stay subscriptions; recurrence windows follow each account, not the newest bank', () => {
  const { ledger, cat, acc } = base();
  for (const product of ['openai', 'chatgpt', 'anthropic', 'claude.ai', 'cursor', 'google one', 'gemini', 'github', 'perplexity']) {
    assert.equal(L.guessCategory(ledger, `Example Software — ${product} plan`, -2000).categoryId, cat('subscriptions'));
  }
  ledger.accounts.push({ ...ledger.accounts[0], id: 'example-card', name: 'Example Card', kind: 'credit' });
  ledger.transactions = ['2026-06-07', '2026-07-07', '2026-08-07'].map(date => tx({ accountId: 'example-card', categoryId: cat('subscriptions'), date, amountMinor: -2000, note: 'Example Software' }));
  ledger.transactions.push(tx({ accountId: acc, categoryId: cat('other'), date: '2026-12-01', note: 'Example Bank Expense' }));
  const candidates = L.detectRecurringCandidates(ledger, { today: '2026-12-10', months: 3 });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].transactionIds.length, 3);
  assert.equal(L.recurringGroup(ledger, candidates[0]), 'subscription');
});

test('averages, budget hints and month comparisons exclude incomplete account periods', () => {
  const { ledger, cat, acc } = base();
  ledger.accounts.push({ ...ledger.accounts[0], id: 'late-card', name: 'Example Card', kind: 'credit' });
  const row = (date, amountMinor, accountId = acc) => tx({ accountId, categoryId: cat('groceries'), date, amountMinor, source: 'import', note: 'Example Grocer' });
  ledger.transactions = [row('2026-01-01', -90000), row('2026-02-01', -1000), row('2026-05-15', -1000), row('2026-03-10', -10000), row('2026-04-10', -29000), row('2026-04-12', -1000, 'late-card'), row('2026-06-30', -80000), row('2026-03-01', -2000, 'late-card'), row('2026-05-15', -500, 'late-card')];
  assert.deepEqual(L.moneyCoverage(ledger), { start: '2026-03-01', end: '2026-05-15', months: ['2026-03', '2026-04'] });
  const h = L.moneyHistory(ledger);
  assert.equal(h.completeMonths, 2);
  assert.equal(h.categories[0].averageMinor, 21000);
  assert.equal(L.budgetHint(ledger, '2026-06'), 21000);
  const missingMonth = { ...ledger, transactions: ledger.transactions.filter(t => t.accountId !== 'late-card' || !t.date.startsWith('2026-04')) };
  assert.equal(L.moneyHistory(missingMonth).completeMonths, 2);
  assert.equal(L.budgetHint(missingMonth, '2026-06'), 20500);
  assert.equal(L.alignedMonthSpendCompare(ledger, '2026-05', '2026-12-10'), null);
  const cmp = L.moneyMonthComparison(ledger, '2026-05')[0];
  assert.equal(cmp.amountMinor, 1500);
  assert.equal(cmp.averageMinor, 21000);
  const empty = { ...ledger, transactions: [row('2026-03-10', -10000)] };
  assert.equal(L.moneyMonthComparison(empty, '2026-03')[0].averageMinor, null);
  const withManual = { ...ledger, transactions: [...ledger.transactions, { ...row('2026-06-30', -1000, 'late-card'), source: 'manual' }] };
  assert.deepEqual(L.moneyCoverage(withManual), L.moneyCoverage(ledger));
});
