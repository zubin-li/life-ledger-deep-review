(function (root) {
  const core = () => root.LifeLedgerLedger;
  let ctx = null;
  let viewMonth = "";
  let listFilter = "";
  let listDayFilter = "";
  let listCategoryFilter = "";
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
        if (root.LifeLedgerMoneyUI?.openSheet) {
          event.preventDefault();
          root.LifeLedgerMoneyUI.openSheet();
        }
        return;
      }
      if (event.key === "Escape") {
        if (typing || !listFiltersActive()) return;
        event.preventDefault();
        clearAllListFilters();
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
    const st = ctx.state();
    if (!st.ledger) st.ledger = core().emptyLedger();
    st.ledger = core().normalize(st.ledger, { lang: ctx.lang?.() || "en" });
    return st.ledger;
  }

  function commit(ledger) {
    ctx.state().ledger = ledger;
    ctx.save();
    ctx.changed?.();
  }

  function ymFromDate(iso) {
    return iso.slice(0, 7);
  }

  function listFiltersActive() {
    return Boolean(String(listFilter || "").trim() || listDayFilter || listCategoryFilter);
  }

  function clearAllListFilters() {
    listFilter = "";
    listDayFilter = "";
    listCategoryFilter = "";
  }

  function closeLedgerPopovers() {
    detachPopoverEscape();
    document.querySelector(".ledger-import-popover")?.remove();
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

  function renderCsvImportPreview(preview) {
    const samples = preview.samples || [];
    if (!samples.length) return "";
    const locale = ctx.locale?.() || "de-DE";
    const rows = samples.map(row => {
      const note = row.note ? String(row.note).slice(0, 48) : t("（无备注）", "(no memo)", "(ohne Verwendungszweck)");
      const amt = core().formatMoney(row.amountMinor, row.currency, locale);
      return `<tr>
        <td>${ctx.escape(formatImportPreviewDate(row.date))}</td>
        <td>${ctx.escape(note)}</td>
        <td class="ledger-import-preview-amt ${row.amountMinor < 0 ? "is-expense" : "is-income"}">${ctx.escape(amt)}</td>
      </tr>`;
    }).join("");
    const more = preview.importable > samples.length
      ? `<p class="ledger-import-preview-more">${ctx.escape(t(
        `还有 ${preview.importable - samples.length} 笔未列出`,
        `+ ${preview.importable - samples.length} more not shown`,
        `+ ${preview.importable - samples.length} weitere nicht angezeigt`,
      ))}</p>`
      : "";
    const tableLabel = t("预览将导入的交易", "Preview of entries to import", "Vorschau der Buchungen");
    return `<div class="ledger-import-preview-wrap">
      <table class="ledger-import-preview" aria-label="${ctx.escape(tableLabel)}">
        <thead><tr>
          <th scope="col">${t("日期", "Date", "Datum")}</th>
          <th scope="col">${t("备注", "Memo", "Verwendungszweck")}</th>
          <th scope="col">${t("金额", "Amount", "Betrag")}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>${more}
    </div>`;
  }

  function openCsvImportConfirm(preview, onConfirm, onCancel) {
    closeLedgerPopovers();
    const skipNote = preview.skipped
      ? t(`，跳过 ${preview.skipped} 行`, `, skip ${preview.skipped} rows`, `, ${preview.skipped} Zeilen übersprungen`)
      : "";
    const body = t(
      `将导入 ${preview.importable} 笔交易${skipNote}。`,
      `Import ${preview.importable} ${preview.importable === 1 ? "entry" : "entries"}${skipNote}.`,
      `${preview.importable} Buchung${preview.importable === 1 ? "" : "en"} importieren${skipNote}.`,
    );
    const pop = document.createElement("div");
    pop.className = "ledger-edit-popover ledger-import-popover";
    pop.innerHTML = `
      <div class="ledger-edit-form ledger-import-confirm" role="dialog" aria-modal="true" aria-labelledby="ledgerImportConfirmTitle">
        <header><strong id="ledgerImportConfirmTitle">${t("导入 CSV", "Import CSV", "CSV importieren")}</strong></header>
        <p class="ledger-import-confirm-body">${ctx.escape(body)}</p>
        ${renderCsvImportPreview(preview)}
        <div class="ledger-edit-actions">
          <button type="button" class="secondary-button" data-import-cancel>${t("取消", "Cancel", "Abbrechen")}</button>
          <button type="button" class="primary-button" data-import-confirm>${t("导入", "Import", "Importieren")}</button>
        </div>
      </div>`;
    document.body.appendChild(pop);
    const finishCancel = () => {
      closeLedgerPopovers();
      onCancel?.();
    };
    attachPopoverEscape(finishCancel);
    pop.addEventListener("click", event => {
      if (event.target === pop) finishCancel();
    });
    pop.querySelector("[data-import-cancel]")?.addEventListener("click", finishCancel);
    pop.querySelector("[data-import-confirm]")?.addEventListener("click", () => {
      closeLedgerPopovers();
      onConfirm?.();
    });
    pop.querySelector("[data-import-confirm]")?.focus();
  }

  function isLikelyCsvFile(file) {
    if (!file) return false;
    const name = String(file.name || "").toLowerCase();
    if (name.endsWith(".csv")) return true;
    const type = String(file.type || "").toLowerCase();
    return type === "text/csv" || type === "application/vnd.ms-excel" || type === "";
  }

  function processGermanBankCsvText(text, fileInput) {
    const preview = core().previewGermanBankCsv(text, ledgerState(), { lang: ctx.lang?.() });
    if (!preview.importable) {
      ctx.toast?.(
        preview.skipped
          ? t(`未导入：${preview.skipped} 行无法识别`, `Nothing imported (${preview.skipped} rows skipped)`, `Keine Buchungen (${preview.skipped} Zeilen übersprungen)`)
          : t("文件为空", "File is empty", "Datei ist leer"),
      );
      if (fileInput) fileInput.value = "";
      return;
    }
    openCsvImportConfirm(
      preview,
      () => {
        const result = core().importGermanBankCsv(text, ledgerState(), { lang: ctx.lang?.() });
        const hadNone = !ledgerState().transactions.length;
        commit(result.ledger);
        if (hadNone && ledgerState().transactions.length) {
          const host = $("#ledgerView .ledger-page");
          if (host) dismissOnboarding(host);
        }
        const skippedTail = result.skipped
          ? t(`（跳过 ${result.skipped} 行）`, ` (${result.skipped} skipped)`, ` (${result.skipped} übersprungen)`)
          : "";
        ctx.toast?.(
          t(`已导入 ${result.imported} 笔${skippedTail}`, `Imported ${result.imported} entries${skippedTail}`, `${result.imported} Buchungen importiert${skippedTail}`),
        );
        if (fileInput) fileInput.value = "";
        render();
      },
      () => {
        if (fileInput) fileInput.value = "";
      },
    );
  }

  function readLedgerCsvFile(file, fileInput) {
    if (!isLikelyCsvFile(file)) {
      ctx.toast?.(t("请使用 .csv 银行导出文件", "Use a .csv bank export file", "Bitte eine .csv-Bankdatei verwenden"));
      if (fileInput) fileInput.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => processGermanBankCsvText(String(reader.result || ""), fileInput);
    reader.readAsText(file);
  }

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
      readLedgerCsvFile(file, document.getElementById("ledgerCsvFile"));
    });
  }

  const ONBOARDING_KEY = "life-ledger-ledger-onboarding-dismissed";

  function onboardingDismissed() {
    try {
      return localStorage.getItem(ONBOARDING_KEY) === "1";
    } catch {
      return false;
    }
  }

  function dismissOnboarding(host) {
    if (onboardingDismissed()) return;
    try {
      localStorage.setItem(ONBOARDING_KEY, "1");
    } catch {
      /* ignore */
    }
    const box = host?.querySelector?.("[data-ledger-onboarding]") || $("#ledgerView [data-ledger-onboarding]");
    if (!box) return;
    box.classList.add("is-dismissed");
    root.setTimeout?.(() => box.remove(), 280);
  }

  function submitQuickEntry(host, rawText, anchorDay, options = {}) {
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
    const firstEntry = !ledger.transactions.length && next.transactions.length;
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
    if (firstEntry && host) dismissOnboarding(host);
    if (options.render !== false) render();
    root.LifeLedgerTodayWidgets?.reload?.();
    return { ok: true, transaction };
  }

  function focusQuickEntry() {
    // Money scripts still loading (first seconds after start): open the sheet once the page exists.
    if (moneyLoading) { moneyLoading.then(focusQuickEntry); return; }
    if (root.LifeLedgerMoneyUI?.openSheet && $("#ledgerView .money-page")) {
      root.LifeLedgerMoneyUI.openSheet();
      return;
    }
    const input = $("#ledgerQuickInput");
    if (!input) return;
    input.focus();
    input.select?.();
  }

  let moneyLoading = null;
  function render() {
    if (root.LifeLedgerLoadMoney && (!root.echarts || !root.BRAND_LOGOS || !root.LifeLedgerBankImport)) {
      if (!moneyLoading) {
        moneyLoading = root.LifeLedgerLoadMoney().then(() => {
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
    const autoPosted = ctx.state()?.meta?.demo?.active
      ? null
      : core().autoPostDueMonthlyRecurring(ledger, { lang: ctx.lang?.(), today });
    if (autoPosted) {
      commit(autoPosted.ledger);
      ledger = ledgerState();
    }
    const ym = viewMonth;
    if (listDayFilter && !listDayFilter.startsWith(`${ym}-`)) {
      viewMonth = listDayFilter.slice(0, 7);
      viewDay = listDayFilter;
    }
    // 2.1 Slice 2: the Money page (money-ui.js) owns the page when loaded; old renderer stays as fallback.
    if (root.LifeLedgerMoneyUI?.render(host, ctx, {
      month: viewMonth,
      day: listDayFilter,
      setMonth: next => { viewMonth = next; viewDay = `${next}-01`; listDayFilter = ""; render(); },
    })) return;
  }

  function openToDay(isoDate, options = {}) {
    if (typeof isoDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
    viewDay = isoDate;
    viewMonth = isoDate.slice(0, 7);
    listDayFilter = isoDate;
    listCategoryFilter = "";
    listFilter = "";
    if (ctx) render();
  }

  function openToMonth(ym, options = {}) {
    if (typeof ym !== "string" || !/^\d{4}-\d{2}$/.test(ym)) return;
    viewMonth = ym;
    const today = ctx?.iso(new Date()) || "";
    viewDay = ym === today.slice(0, 7) ? today : `${ym}-01`;
    listDayFilter = "";
    listCategoryFilter = "";
    listFilter = "";
    if (ctx) render();
  }

  root.LifeLedgerLedgerUI = {
    render(options) {
      ctx = options;
      bindLedgerShortcuts();
      bindLedgerCsvDrop();
      if (!viewMonth) viewMonth = ymFromDate(options.iso(new Date()));
      render();
    },
    setViewMonth(ym) {
      if (typeof ym === "string" && /^\d{4}-\d{2}$/.test(ym)) viewMonth = ym;
    },
    openToDay,
    openToMonth,
    focusQuickEntry,
    ready: () => moneyLoading || Promise.resolve(),
    quickAdd(text, anchorDay, options) {
      // Today's quick sheet can be used before the ledger page was ever rendered; ctx is set by render().
      if (!ctx) root.renderLedger?.();
      if (!ctx) return { ok: false };
      return submitQuickEntry(null, text, anchorDay, { ...options, render: options?.render !== false });
    },
  };
})(typeof window !== "undefined" ? window : global);
