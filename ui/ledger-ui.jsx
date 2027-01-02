// Money page router: which month/day the page shows, the page's keyboard shortcuts and dropping a bank CSV onto it.
// Was public/ledger-ui.js; the page itself is ui/money-ui.js (globalThis.LifeLedgerMoneyUI) once its scripts load.
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { updateData, tidyData } from "./data-store.js";
import { renderLedger } from "./journal.js";
import { openImportWizard, ingestImportFiles } from "./money-ui.js";

const core = () => globalThis.LifeLedgerLedger;
let ctx = null;
let viewMonth = "";
let listDayFilter = "", dayOpens = 0;
let viewDay = "";
let popoverEscapeHandler = null;
let ledgerShortcutBound = false;
let ledgerCsvDropBound = false;

function isLedgerTypingTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target.getAttribute("type") || "text").toLowerCase();
    return type !== "button" && type !== "submit" && type !== "reset" && type !== "checkbox" && type !== "radio";
  }
  return false;
}

function bindLedgerShortcuts() {
  if (ledgerShortcutBound) return;
  ledgerShortcutBound = true;
  document.addEventListener("keydown", event => {
    if (document.body.dataset.activeView !== "ledger") return;
    if (document.querySelector(".ledger-edit-popover, .ledger-recurring-popover, .ledger-import-popover")) return;
    // "N" inside an open sheet must not reopen (and reset) it (M4-14).
    if (document.querySelector("#moneySheetRoot.money-open, #moneyImportSheetRoot.money-open")) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const typing = isLedgerTypingTarget(event.target);
    if (event.key === "/" && !typing) {
      const search = $("#ledgerView [data-filter=search]");
      if (search) {
        event.preventDefault();
        search.focus();
        search.select?.();
      }
      return;
    }
    if ((event.key === "n" || event.key === "N") && !typing) {
      if (globalThis.LifeLedgerMoneyUI?.openSheet) {
        event.preventDefault();
        globalThis.LifeLedgerMoneyUI.openSheet();
      }
      return;
    }
    if (event.key === "Escape") {
      // The Money page clears its own day filter on Escape; this only forgets the day it was opened to.
      if (typing || !listDayFilter) return;
      event.preventDefault();
      listDayFilter = "";
      return;
    }
    if (typing) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const todayYm = (ctx?.iso(new Date()) || "").slice(0, 7);
    const cur = viewMonth || todayYm;
    const next = core().shiftYm(cur, event.key === "ArrowLeft" ? -1 : 1);
    if (!next || (event.key === "ArrowRight" && todayYm && next > todayYm)) return;
    viewMonth = next;
    viewDay = next === todayYm ? (ctx?.iso(new Date()) || `${next}-01`) : `${next}-01`;
    listDayFilter = "";
    render();
  });
}

function detachPopoverEscape() {
  if (!popoverEscapeHandler) return;
  window.removeEventListener("keydown", popoverEscapeHandler);
  popoverEscapeHandler = null;
}

function attachPopoverEscape(onClose) {
  detachPopoverEscape();
  popoverEscapeHandler = event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onClose();
  };
  window.addEventListener("keydown", popoverEscapeHandler);
}

const $ = (s, r = document) => r.querySelector(s);
const t = (zh, en, de) => ctx.text(zh, en, de);

function ledgerState() {
  const data = ctx.state();
  tidyData("ledger", () => {
    if (!data.ledger) data.ledger = core().emptyLedger();
    data.ledger = core().normalize(data.ledger, { lang: ctx.lang?.() || "en" });
  });
  return data.ledger;
}

// byApp: sorting old imports or posting what is due is the app's own doing and no edit, but is stored all the same.
function commit(ledger, { byApp = false } = {}) {
  if (byApp) tidyData("ledger", () => { ctx.state().ledger = ledger; });
  updateData(data => { data.ledger = ledger; });
  ctx.changed?.();
}

let importPop = null;
function closeLedgerPopovers() {
  detachPopoverEscape();
  if (importPop) { importPop.root.unmount(); importPop.host.remove(); importPop = null; }
  document.querySelector(".ledger-edit-popover")?.remove();
  document.querySelector(".ledger-recurring-popover")?.remove();
  document.querySelector(".ledger-budget-popover")?.remove();
}

function formatImportPreviewDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || "";
  const locale = ctx.locale?.() || "de-DE";
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(y, m - 1, d));
}

function CsvImportPreview({ preview }) {
  const samples = preview.samples || [];
  if (!samples.length) return null;
  const locale = ctx.locale?.() || "de-DE";
  const hidden = preview.importable - samples.length;
  return (
    <div className="ledger-import-preview-wrap">
      <table className="ledger-import-preview" aria-label={t("预览将导入的交易", "Preview of entries to import", "Vorschau der Buchungen")}>
        <thead><tr>
          <th scope="col">{t("日期", "Date", "Datum")}</th>
          <th scope="col">{t("备注", "Memo", "Verwendungszweck")}</th>
          <th scope="col">{t("金额", "Amount", "Betrag")}</th>
        </tr></thead>
        <tbody>{samples.map((row, index) => (
          <tr key={index}>
            <td>{formatImportPreviewDate(row.date)}</td>
            <td>{row.note ? String(row.note).slice(0, 48) : t("（无备注）", "(no memo)", "(ohne Verwendungszweck)")}</td>
            <td className={`ledger-import-preview-amt ${row.amountMinor < 0 ? "is-expense" : "is-income"}`}>{core().formatMoney(row.amountMinor, row.currency, locale)}</td>
          </tr>
        ))}</tbody>
      </table>
      {hidden > 0 ? <p className="ledger-import-preview-more">{t(`还有 ${hidden} 笔未列出`, `+ ${hidden} more not shown`, `+ ${hidden} weitere nicht angezeigt`)}</p> : null}
    </div>
  );
}

function CsvImportConfirm({ preview, cancel, confirm }) {
  const skipNote = preview.skipped
    ? t(`，跳过 ${preview.skipped} 行`, `, skip ${preview.skipped} rows`, `, ${preview.skipped} Zeilen übersprungen`)
    : "";
  const body = t(
    `将导入 ${preview.importable} 笔交易${skipNote}。`,
    `Import ${preview.importable} ${preview.importable === 1 ? "entry" : "entries"}${skipNote}.`,
    `${preview.importable} Buchung${preview.importable === 1 ? "" : "en"} importieren${skipNote}.`,
  );
  return (
    <div className="ledger-edit-form ledger-import-confirm" role="dialog" aria-modal="true" aria-labelledby="ledgerImportConfirmTitle">
      <header><strong id="ledgerImportConfirmTitle">{t("导入 CSV", "Import CSV", "CSV importieren")}</strong></header>
      <p className="ledger-import-confirm-body">{body}</p>
      <CsvImportPreview preview={preview} />
      <div className="ledger-edit-actions">
        <button type="button" className="secondary-button" data-import-cancel="" onClick={cancel}>{t("取消", "Cancel", "Abbrechen")}</button>
        <button type="button" className="primary-button" data-import-confirm="" onClick={confirm}>{t("导入", "Import", "Importieren")}</button>
      </div>
    </div>
  );
}

function openCsvImportConfirm(preview, onConfirm, onCancel) {
  closeLedgerPopovers();
  const host = document.createElement("div");
  host.className = "ledger-edit-popover ledger-import-popover";
  document.body.appendChild(host);
  const finishCancel = () => {
    closeLedgerPopovers();
    onCancel?.();
  };
  const confirm = () => {
    closeLedgerPopovers();
    onConfirm?.();
  };
  importPop = { host, root: createRoot(host) };
  flushSync(() => importPop.root.render(<CsvImportConfirm preview={preview} cancel={finishCancel} confirm={confirm} />));
  attachPopoverEscape(finishCancel);
  host.addEventListener("click", event => {
    if (event.target === host) finishCancel();
  });
  host.querySelector("[data-import-confirm]")?.focus();
}

function isLikelyCsvFile(file) {
  if (!file) return false;
  const name = String(file.name || "").toLowerCase();
  if (name.endsWith(".csv")) return true;
  const type = String(file.type || "").toLowerCase();
  return type === "text/csv" || type === "application/vnd.ms-excel" || type === "";
}

function processGermanBankCsvText(text) {
  const preview = core().previewGermanBankCsv(text, ledgerState(), { lang: ctx.lang?.() });
  if (!preview.importable) {
    ctx.toast?.(
      preview.skipped
        ? t(`未导入：${preview.skipped} 行无法识别`, `Nothing imported (${preview.skipped} rows skipped)`, `Keine Buchungen (${preview.skipped} Zeilen übersprungen)`)
        : t("文件为空", "File is empty", "Datei ist leer"),
    );
    return;
  }
  openCsvImportConfirm(preview, () => {
    const result = core().importGermanBankCsv(text, ledgerState(), { lang: ctx.lang?.() });
    commit(result.ledger);
    const skippedTail = result.skipped
      ? t(`（跳过 ${result.skipped} 行）`, ` (${result.skipped} skipped)`, ` (${result.skipped} übersprungen)`)
      : "";
    ctx.toast?.(
      t(`已导入 ${result.imported} 笔${skippedTail}`, `Imported ${result.imported} entries${skippedTail}`, `${result.imported} Buchungen importiert${skippedTail}`),
    );
    render();
  });
}

function readLedgerCsvFile(file) {
  if (!isLikelyCsvFile(file)) {
    ctx.toast?.(t("请使用 .csv 银行导出文件", "Use a .csv bank export file", "Bitte eine .csv-Bankdatei verwenden"));
    return;
  }
  // Use the same mapped, deduplicated and reversible import as the toolbar button.
  openImportWizard();
  ingestImportFiles([file]);
}

// A bank CSV dropped anywhere on the Money page opens the import confirm.
function bindLedgerCsvDrop() {
  if (ledgerCsvDropBound) return;
  const view = document.getElementById("ledgerView");
  if (!view) return;
  ledgerCsvDropBound = true;
  let dragDepth = 0;
  const hasFileDrag = event => {
    const types = event.dataTransfer?.types;
    if (!types) return false;
    return [...types].includes("Files");
  };
  const showDrop = () => view.classList.add("is-csv-drag");
  const hideDrop = () => {
    dragDepth = 0;
    view.classList.remove("is-csv-drag");
  };
  view.addEventListener("dragenter", event => {
    if (document.body.dataset.activeView !== "ledger") return;
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    dragDepth += 1;
    showDrop();
  });
  view.addEventListener("dragover", event => {
    if (document.body.dataset.activeView !== "ledger") return;
    if (!hasFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  });
  view.addEventListener("dragleave", event => {
    if (document.body.dataset.activeView !== "ledger") return;
    if (!hasFileDrag(event)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) hideDrop();
  });
  view.addEventListener("drop", event => {
    if (document.body.dataset.activeView !== "ledger") return;
    event.preventDefault();
    hideDrop();
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    readLedgerCsvFile(file);
  });
}

// Today's quick-spend sheet: parse "12.50 lunch", optionally force a category, save and flash the field.
function submitQuickEntry(rawText, anchorDay, options = {}) {
  const ledger = ledgerState();
  const input = options.inputEl;
  const form = options.formEl;
  const parsed = core().parseQuickEntry(rawText, ledger, { lang: ctx.lang?.(), today: anchorDay || ctx.iso(new Date()) });
  if (parsed.ok && options.categoryId && parsed.draft) {
    const cat = ledger.categories.find(c => c.id === options.categoryId && !c.archived);
    if (cat) {
      parsed.draft.categoryId = cat.id;
      const abs = Math.abs(parsed.draft.amountMinor);
      parsed.draft.amountMinor = cat.kind === "income" ? abs : -abs;
    }
  }
  if (!parsed.ok) {
    if (input) {
      input.classList.add("is-error");
      input.setAttribute("aria-invalid", "true");
    }
    return { ok: false };
  }
  if (input) {
    input.classList.remove("is-error");
    input.removeAttribute("aria-invalid");
  }
  let { ledger: next, transaction } = core().addTransaction(ledger, parsed.draft, { lang: ctx.lang?.() });
  if (options.categoryId && parsed.draft.note) {
    next = core().rememberCategoryHint(next, parsed.draft.note, parsed.draft.categoryId);
  }
  commit(next);
  if (input) {
    input.value = "";
    input.classList.add("is-success");
    setTimeout(() => input.classList.remove("is-success"), 600);
  }
  if (form) {
    form.classList.add("is-success-flash");
    setTimeout(() => form.classList.remove("is-success-flash"), 600);
  }
  if (options.render !== false) render();
  globalThis.LifeLedgerTodayWidgets?.reload?.();
  return { ok: true, transaction };
}

export function focusQuickEntry() {
  // Money scripts still loading (first seconds after start): open the sheet once the page exists.
  if (moneyLoading) { moneyLoading.then(focusQuickEntry); return; }
  if (globalThis.LifeLedgerMoneyUI?.openSheet && $("#ledgerView .money-page")) {
    globalThis.LifeLedgerMoneyUI.openSheet();
    return;
  }
  const input = $("#ledgerQuickInput");
  if (!input) return;
  input.focus();
  input.select?.();
}

let refreshedState = null;
let moneyLoading = null;
function render() {
  if (globalThis.LifeLedgerLoadMoney && (!globalThis.echarts || !globalThis.BRAND_LOGOS || !globalThis.LifeLedgerBankImport)) {
    if (!moneyLoading) {
      moneyLoading = globalThis.LifeLedgerLoadMoney().then(() => {
        moneyLoading = null;
        if (document.querySelector("#ledgerView.active")) render();
      }).catch(error => { moneyLoading = null; ctx?.toast?.(error.message); });
    }
    return;
  }
  const host = $("#ledgerView .ledger-page");
  if (!host || !ctx) return;
  let ledger = ledgerState();
  const today = ctx.iso(new Date());
  if (!viewDay) viewDay = today;
  viewMonth = viewDay.slice(0, 7);
  // Old imports get today's category and card-repayment rules first: one still in its old category does not count as
  // paid (#114). Once per state object, as a restore or sync puts another one in place, and again whenever something is
  // about to be posted: imports and category rules change without a new object.
  const due = before => ctx.state()?.meta?.demo?.active ? null : core().autoPostDueMonthlyRecurring(ledger, { lang: ctx.lang?.(), today, before });
  let autoPosted = due();
  if (refreshedState !== ctx.state() || autoPosted) {
    refreshedState = ctx.state();
    const fix = globalThis.LifeLedgerBankImport?.refreshImportedRows?.(ledger);
    if (fix?.changed) {
      const before = ledger;
      commit(fix.ledger, { byApp: true });
      ledger = ledgerState();
      autoPosted = due(before);
    }
  }
  if (autoPosted) {
    commit(autoPosted.ledger, { byApp: true });
    ledger = ledgerState();
  }
  if (listDayFilter && !listDayFilter.startsWith(`${viewMonth}-`)) {
    viewMonth = listDayFilter.slice(0, 7);
    viewDay = listDayFilter;
  }
  globalThis.LifeLedgerMoneyUI?.render(host, ctx, {
    month: viewMonth,
    day: listDayFilter,
    dayOpen: dayOpens,
    setMonth: next => { viewMonth = next; viewDay = `${next}-01`; listDayFilter = ""; render(); },
  });
}

export function openToDay(isoDate) {
  if (typeof isoDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
  viewDay = isoDate;
  viewMonth = isoDate.slice(0, 7);
  listDayFilter = isoDate;
  dayOpens += 1; // the same day picked again after clearing the chip still applies (M4-39)
  if (ctx) render();
}

export function openToMonth(ym) {
  if (typeof ym !== "string" || !/^\d{4}-\d{2}$/.test(ym)) return;
  viewMonth = ym;
  const today = ctx?.iso(new Date()) || "";
  viewDay = ym === today.slice(0, 7) ? today : `${ym}-01`;
  listDayFilter = "";
  if (ctx) render();
}

export function renderLedgerPage(options) {
  ctx = options;
  bindLedgerShortcuts();
  bindLedgerCsvDrop();
  if (!viewMonth) viewMonth = options.iso(new Date()).slice(0, 7);
  render();
}

// Also moves the selected day and clears a day filter, or the next render pulls the month back (M4-15).
export function setViewMonth(ym) {
  if (typeof ym !== "string" || !/^\d{4}-\d{2}$/.test(ym)) return;
  viewMonth = ym;
  const today = ctx?.iso(new Date()) || "";
  viewDay = ym === today.slice(0, 7) ? today : `${ym}-01`;
  listDayFilter = "";
}

export const ledgerReady = () => moneyLoading || Promise.resolve();

export function quickAdd(text, anchorDay, options) {
  // Today's quick sheet can be used before the ledger page was ever rendered; ctx is set by renderLedgerPage().
  if (!ctx) renderLedger();
  if (!ctx) return { ok: false };
  return submitQuickEntry(text, anchorDay, { ...options, render: options?.render !== false });
}
