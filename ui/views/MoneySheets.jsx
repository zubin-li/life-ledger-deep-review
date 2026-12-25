// Money sheets converted 1:1 from the HTML strings in ui/money-ui.js (2026-12-25): quick entry, edit entry, recurring
// item. Same DOM, classes and data-* hooks. Settings, import, review, category manager, AI preview still strings.
import { cloneElement, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  ui, ctxNow, navNow, core, t, money, catName, ledgerState, commit, render, closeSheet, sheetHost, CURRENCIES,
  pickerBinds, openBoundPicker, learnText, lookupRate, dayLabel, categoryReasonText, merchantOf, nextDue, payeeOf,
} from "../money-ui.js";
import { IconButton } from "./MoneyPage.jsx";

let sheetRoot = null, shown = null, opened = 0;
/** Renders a sheet into #moneySheetRoot (fresh state per open). */
export function showSheet(node) {
  const el = sheetHost();
  if (!sheetRoot) { el.replaceChildren(); sheetRoot = createRoot(el); }
  shown = cloneElement(node, { key: ++opened });
  flushSync(() => sheetRoot.render(shown));
  return el;
}
/** String sheets write innerHTML into the same host: hand it back first. */
export function dropSheetRoot() { if (sheetRoot) { sheetRoot.unmount(); sheetRoot = null; shown = null; } }
/** Re-render the open sheet (e.g. after a merchant icon change); unsaved inputs stay. */
export function repaintSheet() { if (sheetRoot && shown) { shown = cloneElement(shown); flushSync(() => sheetRoot.render(shown)); } }

function CategoryPicker({ value, kind = "", ledger, onPick, token = "", warn = false }) {
  const idx = useRef(null);
  const spec = { value: value || "", kind, onPick, ledger, token, react: true };
  if (idx.current == null) idx.current = pickerBinds.push(spec) - 1;
  else pickerBinds[idx.current] = spec;
  return <span className={`money-picker${warn ? " is-uncat" : ""}`} data-money-picker={idx.current}><button type="button" className="money-picker-btn" data-picker-btn="" data-picker-token={token} onClick={e => openBoundPicker(e.currentTarget)}>{value ? catName(ledgerState(), value) : t("选择类别", "Choose category", "Kategorie wählen")}</button></span>;
}

const closeButtons = () => <button className="secondary-button" type="button" data-close-sheet="" onClick={closeSheet}>{t("取消", "Cancel", "Abbrechen")}</button>;

function fallbackExpense(ledger) {
  const leaf = c => c.kind === "expense" && !c.archived && !c.isGroup;
  return ledger.categories.find(c => leaf(c) && c.defaultSlug === "other")?.id
    || ledger.categories.find(c => leaf(c) && /^(other|sonstiges|其他)$/i.test(c.name))?.id
    || ledger.categories.find(leaf)?.id || "";
}

export function EntrySheet({ ledger, day, today }) {
  const ctx = ctxNow();
  const s = ledger.settings;
  const accounts = ledger.accounts.filter(a => !a.archived);
  const form = useRef(null);
  const [category, setCategory] = useState("");
  const [guess, setGuess] = useState(null);
  const [learn, setLearn] = useState(false);
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState("");
  const [currency, setCurrency] = useState(s.defaultCurrency);
  const [date, setDate] = useState(day);
  const [fx, setFx] = useState({ loading: false, value: null, hidden: true, text: false });
  const [error, setError] = useState("");
  const target = ledgerState().settings.defaultCurrency;

  // Rate lookup follows currency and date changes (not the first paint, like the old change listeners).
  const asked = useRef("");
  const lookup = (cur, iso) => {
    if (cur === ledgerState().settings.defaultCurrency) { setFx({ loading: false, value: null, hidden: true, text: true }); return; }
    const key = asked.current = `${cur}:${iso}`;
    setFx(f => ({ ...f, loading: true, hidden: false, text: true }));
    lookupRate(cur, iso).then(value => { if (asked.current === key) setFx({ loading: false, value, hidden: false, text: true }); });
  };

  const pick = id => {
    setCategory(id || "");
    ui.catTouched = true;
    setGuess(null);
    setLearn(!!(core().merchantKey(note) && id));
  };
  const onNote = e => {
    const v = e.target.value;
    setNote(v);
    if (ui.catTouched) { if (learn && !core().merchantKey(v)) setLearn(false); return; }
    const g = core().guessCategory(ledgerState(), v);
    setCategory(g.categoryId || "");
    setGuess(g.source === "none" ? null : g);
  };
  const manual = (v => (v > 0 ? v : 0))(Number(String(rate || "").replace(",", ".")));
  let fxText = "";
  if (fx.text) {
    const r = manual ? { rate: manual, source: "manual", rateDate: date } : fx.loading ? null : fx.value;
    if (fx.loading && !manual) fxText = t("正在获取汇率…", "Fetching rate…", "Kurs wird geladen …");
    else if (!r) fxText = t("没有可用汇率，请手动填写。", "No rate available — enter one manually.", "Kein Kurs verfügbar – bitte manuell eintragen.");
    else {
      const amt = core().parseMoneyInput(amount);
      const src = { ecb: t("欧洲央行", "ECB", "EZB"), estimate: t("估算", "estimate", "Schätzung"), manual: t("手动", "manual", "manuell") }[r.source] || r.source;
      fxText = `1 ${currency} = ${r.rate.toFixed(4)} ${target} · ${src} · ${dayLabel(r.rateDate, false)}${amt ? ` → ${money(Math.round(amt * r.rate), target)}` : ""}`;
    }
  }

  const save = e => {
    e.preventDefault();
    const f = form.current;
    let led = ledgerState();
    const amt = core().parseMoneyInput(amount);
    if (!amt) { setError(t("请输入金额", "Enter an amount", "Betrag eingeben")); f.elements.amount.focus(); return; }
    const categoryId = category || fallbackExpense(led);
    const cat = led.categories.find(c => c.id === categoryId);
    if (!cat || cat.isGroup) { setError(t("请选择类别", "Pick a category", "Kategorie wählen")); return; }
    if (!led.accounts.some(a => !a.archived)) led = core().normalize(led);
    const accountId = f.elements.account?.value || led.accounts.find(a => !a.archived)?.id;
    const text = note.trim();
    let draft = {
      accountId, categoryId, note: text, date: date || ctx.iso(new Date()),
      amountMinor: cat.kind === "income" ? amt : -amt,
      currency: f.elements.currency?.value || led.settings.defaultCurrency,
      source: "manual",
      categoryReason: ui.catTouched ? "" : (core().guessCategory(led, text, cat.kind === "income" ? amt : -amt).categoryReason || "fallback: no matching category rule"),
    };
    if (draft.currency !== led.settings.defaultCurrency) {
      const r = manual ? { rate: manual, source: "manual", rateDate: draft.date } : fx.value;
      if (!r) { setError(t("没有汇率：请联网或手动填写汇率。", "No rate: go online or enter one.", "Kein Kurs: online gehen oder manuell eintragen.")); f.elements.rate.focus(); return; }
      draft = core().foreignEntryDraft(draft, r, led.settings.defaultCurrency);
    }
    try {
      ({ ledger: led } = core().addTransaction(led, draft, { lang: ctx.lang?.() }));
    } catch {
      setError(t("保存失败，请检查输入", "Could not save — check the fields", "Speichern fehlgeschlagen"));
      return;
    }
    const learnOn = f.querySelector("[data-learn] input")?.checked;
    if (text && (!ui.catTouched || learnOn)) led = core().learnCategoryRule(led, text, categoryId);
    commit(led);
    closeSheet();
    ctx.toast?.(t("已记一笔", "Entry saved", "Eintrag gespeichert"));
    if (!draft.date.startsWith(navNow().month)) navNow().setMonth(draft.date.slice(0, 7));
    else render();
  };

  const key = core().merchantKey(note);
  return (
    <>
      <div className="money-scrim" data-close-sheet="" onClick={closeSheet}></div>
      <div className="money-sheet" role="dialog" aria-modal="true" aria-labelledby="moneySheetTitle">
        <h3 id="moneySheetTitle">{t("记一笔", "Add entry", "Neuer Eintrag")}</h3>
        <p className="sub">{t("类别会根据备注自动猜一个，你可以改。", "The category is guessed from the note — change it anytime.", "Die Kategorie wird aus der Notiz erraten – jederzeit änderbar.")}</p>
        <form ref={form} className="money-sheet-form" noValidate onSubmit={save}>
          <div className={`money-entry ${s.perEntryCurrency ? "" : "no-cur"}`}>
            {s.perEntryCurrency ? <label><span>{t("币种", "Currency", "Währung")}</span><select name="currency" defaultValue={s.defaultCurrency} onChange={e => { setCurrency(e.target.value); lookup(e.target.value, date); }}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label> : null}
            <label className="amount"><span>{t("金额", "Amount", "Betrag")}</span><input name="amount" inputMode="decimal" autoComplete="off" placeholder="0,00" required onChange={e => setAmount(e.target.value)} /></label>
            <label><span>{t("类别", "Category", "Kategorie")}</span><input type="hidden" name="category" value={category} /><CategoryPicker value={category} ledger={ledger} onPick={pick} /></label>
          </div>
          <p className="money-guess" data-guess="">{guess ? <>{`${guess.source === "rule" ? t("按你以前的选择", "From your earlier choice", "Aus deiner früheren Wahl") : t("按关键词猜测", "Guessed from keyword", "Aus Stichwort geraten")}${t("：", ": ", ": ")}`}<b>{catName(ledgerState(), guess.categoryId)}</b></> : null}</p>
          <label className="money-learn" data-learn="" hidden={!(learn && key)}><input type="checkbox" /><span>{learn && key ? learnText(key, category) : null}</span></label>
          <label className="money-field"><span>{t("备注", "Note", "Notiz")}</span><input name="note" autoComplete="off" placeholder={t("例如 Rewe、房租、咖啡", "e.g. Rewe, rent, coffee", "z. B. Rewe, Miete, Kaffee")} onChange={onNote} /></label>
          <div className="money-entry-row">
            <label className="money-field"><span>{t("日期", "Date", "Datum")}</span><input name="date" type="date" defaultValue={day} max={today} onChange={e => { setDate(e.target.value); lookup(currency, e.target.value); }} /></label>
            {accounts.length > 1 ? <label className="money-field"><span>{t("账户", "Account", "Konto")}</span><select name="account">{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label> : null}
          </div>
          <div className="money-fxline" data-fx="" hidden={fx.hidden}>
            <span data-fx-text="">{fxText}</span>
            <label><span>{t("手动汇率", "Manual rate", "Kurs manuell")}</span><input name="rate" inputMode="decimal" autoComplete="off" placeholder="—" onChange={e => setRate(e.target.value)} /></label>
          </div>
          <p className="money-error" data-error="" role="alert">{error}</p>
          <div className="money-sheet-actions">
            {closeButtons()}
            <button className="primary-button" type="submit">{t("保存", "Save", "Speichern")}</button>
          </div>
        </form>
      </div>
    </>
  );
}

export function EditSheet({ ledger, tx }) {
  const ctx = ctxNow();
  const s = ledger.settings;
  const accounts = ledger.accounts.filter(a => !a.archived);
  const amountDisplay = (Math.abs(tx.originalCurrency ? tx.originalAmountMinor : tx.amountMinor) / 100).toFixed(2).replace(".", ",");
  const [category, setCategory] = useState(tx.categoryId);
  const [picked, setPicked] = useState(false);
  const [error, setError] = useState("");

  const save = e => {
    e.preventDefault();
    const form = e.currentTarget;
    const token = core().parseAmountToken(form.elements.amount.value);
    if (token == null) { setError(t("请输入金额", "Enter an amount", "Betrag eingeben")); return; }
    const categoryId = category || tx.categoryId;
    const cat = ledgerState().categories.find(c => c.id === categoryId);
    const wasRefund = tx.amountMinor > 0 && ledgerState().categories.some(c => c.id === tx.categoryId && c.kind === "expense");
    const amountMinor = tx.transfer ? Math.sign(tx.amountMinor) * Math.abs(token)
      : cat?.kind === "income" || wasRefund ? Math.abs(token) : -Math.abs(token);
    const res = core().updateTransaction(ledgerState(), tx.id, {
      amountMinor, date: form.elements.date.value || tx.date, note: form.elements.note.value.trim(), categoryId,
      accountId: form.elements.account?.value || tx.accountId,
      ...(form.elements.merchantName.value.trim() !== form.elements.merchantName.defaultValue ? { merchantName: form.elements.merchantName.value } : {}),
    }, { lang: ctx.lang?.() });
    if (!res) { setError(t("保存失败", "Could not save", "Speichern fehlgeschlagen")); return; }
    commit(res.ledger);
    closeSheet();
    ctx.toast?.(t("已更新", "Updated", "Aktualisiert"));
    render();
  };
  const remove = () => {
    const snap = core().removeTransaction(ledgerState(), tx.id);
    if (!snap) return;
    commit(snap.ledger);
    closeSheet();
    ctx.toast?.(t("已删除", "Deleted", "Gelöscht"), { actionLabel: t("撤销", "Undo", "Rückgängig"), onAction: () => { commit(core().restoreTransaction(ledgerState(), snap.removed, snap.index)); render(); } });
    render();
  };
  return (
    <>
      <div className="money-scrim" data-close-sheet="" onClick={closeSheet}></div>
      <div className="money-sheet" role="dialog" aria-modal="true" aria-labelledby="moneyEditTitle" tabIndex={-1}>
        <h3 id="moneyEditTitle"><IconButton ledger={ledgerState()} note={tx.note} categoryId={tx.categoryId} />{` ${t("编辑记录", "Edit entry", "Eintrag bearbeiten")}`}</h3>
        <form className="money-sheet-form" data-edit-form="" noValidate onSubmit={save}>
          <label className="money-field"><span>{t("金额", "Amount", "Betrag")}</span><input name="amount" inputMode="decimal" defaultValue={amountDisplay} required /></label>
          <label className="money-field"><span>{t("日期", "Date", "Datum")}</span><input name="date" type="date" defaultValue={tx.date} /></label>
          <label className="money-field"><span>{t("备注", "Note", "Notiz")}</span><input name="note" defaultValue={tx.note || ""} /></label>
          <label className="money-field"><span>{t("显示名称", "Display name", "Anzeigename")}</span><input name="merchantName" maxLength={60} defaultValue={merchantOf(ledger, tx.note, tx.categoryId, tx.source === "import", tx.displayName).name} /></label>
          <label className="money-field"><span>{t("类别", "Category", "Kategorie")}</span><input type="hidden" name="category" value={category} /><CategoryPicker value={category} ledger={ledger} onPick={id => { setCategory(id || ""); setPicked(true); }} /></label>
          {tx.categoryReason && !picked ? <p className="sub" data-category-reason="">{t("自动：", "Auto: ", "Automatisch: ") + categoryReasonText(tx.categoryReason)}</p> : null}
          {s.perEntryCurrency ? <label className="money-field"><span>{t("币种", "Currency", "Währung")}</span><select name="currency" defaultValue={tx.originalCurrency || tx.currency}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label> : null}
          {accounts.length > 1 ? <label className="money-field"><span>{t("账户", "Account", "Konto")}</span><select name="account" defaultValue={tx.accountId}>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label> : null}
          <p className="money-error" data-error="" role="alert">{error}</p>
          <div className="money-sheet-actions">
            <button className="secondary-button" type="button" data-edit-delete="" onClick={remove}>{t("删除", "Delete", "Löschen")}</button>
            {closeButtons()}
            <button className="primary-button" type="submit">{t("保存", "Save", "Speichern")}</button>
          </div>
        </form>
      </div>
    </>
  );
}

// Subscriptions / fixed costs come from bank data: the sheet shows facts (payee, amount, every payment), no editing.
export function RecurringSheet({ ledger, rec }) {
  const ctx = ctxNow();
  const today = ctx.iso(new Date());
  const posted = ledger.transactions
    // Match the same merchant/currency/amount; category alone must never link unrelated payments.
    .filter(tx => !tx.transfer && tx.amountMinor < 0 && (core().fixedSourceForTx(ledger, tx)?.id === rec.id))
    .sort((x, y) => y.date.localeCompare(x.date));
  const weekly = rec.cadence === "weekly";
  const perYear = weekly ? -rec.amountMinor * 52 : -rec.amountMinor * 12;
  const paidTotal = posted.reduce((sum, tx) => sum - tx.amountMinor, 0);
  const payee = rec.payee || posted.map(payeeOf).find(Boolean) || "";
  const account = ledger.accounts.find(x => x.id === (posted[0]?.accountId || rec.accountId))?.name || "";
  const row = (label, value) => (value ? <div className="money-ios-row"><span className="money-ios-label">{label}</span><span className="money-ios-control money-num">{value}</span></div> : null);
  const remove = () => {
    const before = ledgerState();
    const index = before.recurring.findIndex(r => r.id === rec.id);
    const saved = before.settings.subscriptionSources.find(x => x.id === rec.id);
    const next = core().configureMoneySource(before, { kind: "subscription", id: rec.id, remove: true });
    if (!next) return;
    commit(next); closeSheet();
    ctx.toast?.(t("已移出固定开销", "Removed from fixed costs", "Aus Fixkosten entfernt"), {
      actionLabel: t("撤销", "Undo", "Rückgängig"), onAction: () => {
        const restored = index >= 0 ? core().restoreRecurringTemplate(ledgerState(), rec, index) : ledgerState();
        if (saved && !restored.settings.subscriptionSources.some(x => x.id === saved.id)) restored.settings.subscriptionSources.push(saved);
        restored.meta.dismissedRecurringKeys = restored.meta.dismissedRecurringKeys.filter(key => key !== core().subscriptionKey(rec));
        commit(restored); render();
      },
    });
    render();
  };
  const live = ledgerState();
  return (
    <>
      <div className="money-scrim" data-close-sheet="" onClick={closeSheet}></div>
      <div className="money-sheet money-sheet--ios money-sheet--rec" role="dialog" aria-modal="true" aria-labelledby="moneyRecTitle">
        <header className="money-sheet-head"><div><h3 id="moneyRecTitle"><IconButton ledger={live} note={rec.note || rec.label} categoryId={rec.categoryId} />{` ${merchantOf(live, rec.label || rec.note, rec.categoryId).name || catName(ledger, rec.categoryId)}`}</h3>
          <p className="money-rec-amount money-num">{money(-rec.amountMinor, rec.currency)}<small> / {weekly ? t("周", "week", "Woche") : t("月", "month", "Monat")}</small></p></div>
        <button className="icon-button" type="button" data-close-sheet="" aria-label={t("关闭", "Close", "Schließen")} onClick={closeSheet}>×</button></header>
        <div className="money-ios-body">
          <div className="money-ios-card">
            {row(t("收款方", "Paid to", "Empfänger"), payee || t("账单里未写明", "Not on the statement", "Nicht im Auszug"))}
            {row(t("类别", "Category", "Kategorie"), catName(ledger, rec.categoryId))}
            {row(t("扣款账户", "From account", "Vom Konto"), account)}
            {row(t("下次扣款", "Next payment", "Nächste Zahlung"), dayLabel(nextDue(rec, today), false))}
            {row(t("一年合计", "Per year", "Pro Jahr"), money(perYear, rec.currency, 0))}
          </div>
          <div>
            <p className="money-ios-cap">{posted.length
              ? t(`实际扣款 · ${posted.length} 次 · 共 ${money(paidTotal, rec.currency)}`, `Payments · ${posted.length} · ${money(paidTotal, rec.currency)} in total`, `Zahlungen · ${posted.length} · insgesamt ${money(paidTotal, rec.currency)}`)
              : t("实际扣款", "Payments", "Zahlungen")}</p>
            <div className="money-ios-card">{posted.length
              ? <ul className="money-rows money-rec-posted">{posted.map(tx => <li key={tx.id} className="money-ios-row"><span className="money-ios-label">{dayLabel(tx.date, false)}<small>{core().cleanNote(tx.note)}</small></span><span className="money-ios-control money-num">{money(-tx.amountMinor, tx.currency)}</span></li>)}</ul>
              : <p className="money-ios-empty">{t("账单里还没有这笔扣款。", "No payment on your statements yet.", "Noch keine Zahlung in deinen Auszügen.")}</p>}</div>
          </div>
          <button type="button" className="money-link money-rec-remove" data-rec-delete="" onClick={remove}>{t("这不是固定开销", "Not a fixed cost", "Keine Fixkosten")}</button>
        </div>
      </div>
    </>
  );
}
