// Opens Money without a browser: the real ui/ledger-ui.jsx and ui/money-ui.js in their real order, on the real
// ledger core and bank import. Only the drawing (ui/views/, ui/journal.js) and the DOM are stand-ins.
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import "../../core/ledger-core.js";
import "../../public/bank-import.js";

const nothing = "()=>{}";
const views = ["paintPage", "ImportSheet", "showImport", "dropImportRoot", "paintImport", "showSheet", "dropSheetRoot", "repaintSheet",
  "EntrySheet", "EditSheet", "RecurringSheet", "SettingsSheet", "AiPreviewSheet", "ReviewSheet", "IconPickerDialog", "CategorySheet", "PickerBody", "renderLedger"];
const { outputFiles: [bundle] } = await build({
  absWorkingDir: fileURLToPath(new URL("../../", import.meta.url)),
  stdin: { contents: 'export * from "./ui/ledger-ui.jsx"; export { ui, rebuildImportPlan, importCommitClick } from "./ui/money-ui.js";', resolveDir: "." },
  bundle: true, format: "iife", globalName: "moneyPage", jsx: "automatic", write: false, logLevel: "silent",
  define: { "process.env.NODE_ENV": '"production"', __LL_OFFLINE__: "false" },
  plugins: [{ name: "stand-ins", setup(b) {
    b.onResolve({ filter: /(\/views\/|\/journal\.js$)/ }, () => ({ path: "views", namespace: "stand-in" }));
    b.onLoad({ filter: /.*/, namespace: "stand-in" }, () => ({ contents: views.map(name => `export const ${name} = ${nothing};`).join("\n") }));
  } }],
});

const element = { addEventListener() {}, classList: { add() {}, remove() {} }, querySelector: () => null, isConnected: true };
globalThis.window = globalThis;
globalThis.addEventListener ??= () => {};
globalThis.requestAnimationFrame ??= () => 0;
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { ...element, body: { dataset: {} }, getElementById: () => null, querySelector: selector => selector === "#ledgerView .ledger-page" ? element : null };

// A fresh app on `today`. app.state may be changed or replaced between two openings, as an import or a restore does.
export function moneyApp(today, state, lang = "en") {
  const app = { state };
  globalThis.LifeLedgerData = { read: () => app.state, update: change => { change(app.state); } };
  const page = new Function(`${bundle.text}; return moneyPage;`)();
  app.open = () => {
    page.renderLedgerPage({ state: () => app.state, iso: () => today, lang: () => lang, text: (zh, en) => en, locale: () => "en-GB", escape: String, toast() {} });
    return app.state.ledger;
  };
  // Imports a statement the way the wizard does, with everything the preview has ticked on its own. Money is open.
  app.importStatement = (accountId, rows) => {
    const csv = ["Buchungstag;Beguenstigter/Zahlungspflichtiger;Verwendungszweck;Betrag;Waehrung", ...rows.map(([date, payee, amount]) => [date, payee, payee, amount, "EUR"].join(";"))].join("\n");
    const parsed = globalThis.LifeLedgerBankImport.parseStatement(csv);
    page.ui.import = { accountId, parsedFiles: [{ name: "statement.csv", parsed, mapping: { ...parsed.guessedMapping }, accountId, sourceId: `statement-${accountId}` }], ownerName: "", skipPending: true };
    page.rebuildImportPlan();
    if (page.ui.import.rows.some((row, i) => row.payee !== rows[i][1])) throw new Error("the statement was not read as written");
    const preview = { new: page.ui.import.plan.new.length, transfers: page.ui.import.plan.transfers.map(item => item.txId).filter(Boolean) };
    page.importCommitClick();
    page.ui.import = null;
    return preview;
  };
  return app;
}

// One fixed item, monthly or weekly, and what is there for it: an import still in its old category, or nothing.
export function oldImport(today, { cadence = "monthly", paid = true, label = "Example Fahrschule", note = label } = {}) {
  const L = globalThis.LifeLedgerLedger, ledger = L.normalize(L.emptyLedger(), { lang: "en" });
  const category = slug => ledger.categories.find(item => item.defaultSlug === slug).id;
  const shared = { accountId: ledger.accounts[0].id, amountMinor: -2500, currency: "EUR" };
  const date = cadence === "weekly" ? today : `${today.slice(0, 7)}-01`;
  ledger.recurring = [{ ...shared, id: "rec-lessons", label, note: label, categoryId: category("education"), dayOfMonth: 1, weekday: new Date(`${today}T12:00:00`).getDay(), cadence }];
  ledger.transactions = paid ? [{ ...shared, note, id: "imported", categoryId: category("other"), date, source: "import" }] : [];
  return ledger;
}

export const rows = ledger => ledger.transactions.map(tx => [tx.id, ledger.categories.find(item => item.id === tx.categoryId).defaultSlug]);
