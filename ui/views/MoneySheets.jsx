// Money sheets converted 1:1 from the HTML strings in ui/money-ui.js (2026-12-25): quick entry, edit entry, recurring
// item. Same DOM, classes and data-* hooks. Settings, import, review, category manager, AI preview still strings.
import { cloneElement, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  aiAutoEnabled, ui, ctxNow, navNow, core, t, money, catName, ledgerState, commit, render, closeSheet, sheetHost, CURRENCIES,
  openBoundPicker, pickerQuery, pickPicker, learnText, lookupRate, dayLabel, categoryReasonText, nextDue, payeeOf,
  aiKey, aiProvider, aiSummary, presetFor, saveAiKey, forgetAiKey, testAiConnection, suggestAi, openCategorySheet,
  openSettingsSheet, openImportWizard, bank, applyAiPreview, reviewPick,
  editLabel, closeCategorySheet, saveCatEditor, catNew, catEdit, catBack, catColorPick, catToggleFixed, catArchive, catDelete, ruleSetCategory, ruleDelete, catColor, reviewApplyPeers, monthLabel, reviewLabel, setIconChoice, CAT_ICONS,
} from "../money-ui.js";
import { IconButton, MerchantIcon, merchant } from "./MoneyPage.jsx";

// A budget keeps its cents, and shows the ledger's own currency instead of always € (M4-27).
const budgetText = minor => !minor ? "" : (minor / 100).toFixed(minor % 100 ? 2 : 0);
const currencySign = code => ({ EUR: "€", USD: "$", GBP: "£", CNY: "¥", JPY: "¥", CHF: "CHF" })[code] || code || "€";

let sheetRoot = null, shown = null, opened = 0;
/** Renders a sheet into #moneySheetRoot (fresh state per open). */
export function showSheet(node) {
  const el = sheetHost();
  if (!sheetRoot) { el.replaceChildren(); sheetRoot = createRoot(el); }
  // Re-drawing an open sheet (a pick in review, adding an account) keeps its scroll place (M4-34); a fresh
  // sheet remembers what had focus so closing goes back there, not to the top of the page (M4-35).
  const wasOpen = el.classList.contains("money-open");
  const scroll = wasOpen ? el.querySelector(".money-sheet")?.scrollTop || 0 : 0;
  if (!wasOpen) ui.sheetOpener = document.activeElement;
  shown = cloneElement(node, { key: ++opened });
  resetPickers();
  flushSync(() => sheetRoot.render(shown));
  if (scroll) { const sheet = el.querySelector(".money-sheet"); if (sheet) sheet.scrollTop = scroll; }
  return el;
}
/** String sheets write innerHTML into the same host: hand it back first. */
export function dropSheetRoot() { if (sheetRoot) { sheetRoot.unmount(); sheetRoot = null; shown = null; } }
/** Re-render the open sheet (e.g. after a merchant icon change); unsaved inputs stay. */
export function repaintSheet() { if (sheetRoot && shown) { shown = cloneElement(shown); resetPickers(); flushSync(() => sheetRoot.render(shown)); } }

// Numbered in render order like the old string pickers (0, 1, …); the click hands its spec over directly.
let pickerSeq = 0;
export const resetPickers = () => { pickerSeq = 0; };
export function CategoryPicker({ value, kind = "", ledger, onPick, token = "", warn = false }) {
  const spec = { value: value || "", kind, onPick, ledger, token };
  return <span className={`money-picker${warn ? " is-uncat" : ""}`} data-money-picker={pickerSeq++}><button type="button" className="money-picker-btn" data-picker-btn="" data-picker-token={token} onClick={e => openBoundPicker(e.currentTarget, spec)}>{value ? catName(ledger || ledgerState(), value) : t("选择类别", "Choose category", "Kategorie wählen")}</button></span>;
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
    asked.current = `${cur}:${iso}`;
    setRate("");
    setError("");
    if (cur === ledgerState().settings.defaultCurrency) { setFx({ loading: false, value: null, hidden: true, text: true }); return; }
    const key = asked.current = `${cur}:${iso}`;
    setFx({ value: null, loading: true, hidden: false, text: true });
    lookupRate(cur, iso).then(value => { if (asked.current === key) setFx({ loading: false, value, hidden: false, text: true }); });
  };

  const pick = id => {
    setCategory(id || "");
    ui.catTouched = true;
    setGuess(null);
    // The tick belongs to one merchant and one category: another one asks again (#143).
    if ((id || "") !== category) setLearn(false);
  };
  const onNote = e => {
    const v = e.target.value;
    setNote(v);
    if (ui.catTouched) { if (core().merchantKey(v) !== core().merchantKey(note)) setLearn(false); return; }
    const g = core().guessCategory(ledgerState(), v);
    setCategory(g.categoryId || "");
    setGuess(g.source === "none" ? null : g);
  };
  // Only an empty field falls back to the stored rate; a typed one that cannot be used stops the save (#141).
  // An older cached core.js has no parseRateInput: then no typed rate is accepted until the page is reloaded.
  const typedRate = core().parseRateInput ? core().parseRateInput(rate) : rate.trim() ? NaN : null, manual = typedRate || 0;
  const badRate = Number.isNaN(typedRate) && t("汇率无法识别：请填写大于 0 的数字，例如 0,92。", "This rate can't be read: enter a number above 0, such as 0.92.", "Dieser Kurs ist ungültig: bitte eine Zahl über 0 eingeben, z. B. 0,92.");
  let fxText = "";
  if (fx.text && badRate) fxText = badRate;
  else if (fx.text) {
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
    // The date field says "not after today"; the form skips browser checks, so say it here (M4-28).
    if (date && date > ctx.iso(new Date())) { setError(t("日期不能晚于今天", "The date can't be after today", "Das Datum darf nicht nach heute liegen")); return; }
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
      if (badRate) { setError(badRate); f.elements.rate.focus(); return; }
      const r = manual ? { rate: manual, source: "manual", rateDate: draft.date }
        : !fx.loading && asked.current === `${draft.currency}:${draft.date}` ? fx.value : null;
      if (!r) { setError(t("没有汇率：请联网或手动填写汇率。", "No rate: go online or enter one.", "Kein Kurs: online gehen oder manuell eintragen.")); f.elements.rate.focus(); return; }
      draft = core().foreignEntryDraft(draft, r, led.settings.defaultCurrency);
    }
    try {
      ({ ledger: led } = core().addTransaction(led, draft, { lang: ctx.lang?.() }));
    } catch {
      setError(t("保存失败，请检查输入", "Could not save — check the fields", "Speichern fehlgeschlagen"));
      return;
    }
    // Only a tick that is on screen, for this note and this category, counts.
    const learnOn = learn && ui.catTouched && !!core().merchantKey(note);
    // Only a category someone chose or the guess found becomes a merchant rule; the "Other" stand-in never does (M4-32).
    if (text && category && (!ui.catTouched || learnOn)) led = core().learnCategoryRule(led, text, categoryId);
    // Storage full: the entry is in the open app (and goes to the cloud when signed in) but not on this device yet.
    // Close the sheet so a second tap cannot add it twice, and leave the storage-full warning instead of
    // claiming it was saved (M4-13).
    const stored = commit(led);
    closeSheet();
    if (stored) ctx.toast?.(t("已记一笔", "Entry saved", "Eintrag gespeichert"));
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
          <label className="money-learn" data-learn="" hidden={!(ui.catTouched && category && key)}><input type="checkbox" checked={learn} onChange={e => setLearn(e.target.checked)} /><span>{ui.catTouched && category && key ? learnText(key, category) : null}</span></label>
          <label className="money-field"><span>{t("备注", "Note", "Notiz")}</span><input name="note" autoComplete="off" placeholder={t("例如 Rewe、房租、咖啡", "e.g. Rewe, rent, coffee", "z. B. Rewe, Miete, Kaffee")} onChange={onNote} /></label>
          <div className="money-entry-row">
            <label className="money-field"><span>{t("日期", "Date", "Datum")}</span><input name="date" type="date" defaultValue={day} max={today} onChange={e => { setDate(e.target.value); lookup(currency, e.target.value); }} /></label>
            {accounts.length > 1 ? <label className="money-field"><span>{t("账户", "Account", "Konto")}</span><select name="account">{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label> : null}
          </div>
          <div className="money-fxline" data-fx="" hidden={fx.hidden}>
            <span data-fx-text="">{fxText}</span>
            <label><span>{t("手动汇率", "Manual rate", "Kurs manuell")}</span><input name="rate" value={rate} inputMode="decimal" autoComplete="off" placeholder="—" onChange={e => { setRate(e.target.value); setError(""); }} /></label>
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
    const newDate = form.elements.date.value;
    if (newDate && newDate !== tx.date && newDate > ctx.iso(new Date())) { setError(t("日期不能晚于今天", "The date can't be after today", "Das Datum darf nicht nach heute liegen")); return; }
    const categoryId = category || tx.categoryId;
    const cat = ledgerState().categories.find(c => c.id === categoryId);
    // Money that came in stays money in: +€50 moved to Shopping is a refund, not a €50 charge (M4-8). An outgoing
    // entry moved to an income category still turns positive (fixing a mistyped entry, as before). A typed "+"/"-" wins.
    const typed = String(form.elements.amount.value).trim();
    const explicit = /^[+-]/.test(typed) ? Math.sign(token) : 0;
    const was = Math.sign(tx.originalCurrency && Number.isInteger(tx.originalAmountMinor) ? tx.originalAmountMinor : tx.amountMinor);
    const direction = explicit || (tx.transfer ? Math.sign(tx.amountMinor) || -1 : was > 0 || cat?.kind === "income" ? 1 : -1);
    const amountMinor = direction * Math.abs(token);
    const foreign = tx.originalCurrency && Number.isInteger(tx.originalAmountMinor);
    if (foreign && amountMinor !== tx.originalAmountMinor && !(Number(tx.fxRate) > 0)) {
      setError(t("此记录缺少可靠汇率，请保留原金额。", "This entry has no reliable exchange rate. Keep its original amount.", "Diesem Eintrag fehlt ein verlässlicher Wechselkurs. Originalbetrag beibehalten.")); return;
    }
    const res = core().updateTransaction(ledgerState(), tx.id, {
      amountMinor: foreign
        ? amountMinor === tx.originalAmountMinor ? tx.amountMinor : Math.round(amountMinor * Number(tx.fxRate))
        : amountMinor,
      ...(tx.originalCurrency ? { originalAmountMinor: amountMinor } : {}),
      date: form.elements.date.value || tx.date, note: form.elements.note.value.trim(),
      // A row still "to review" stays there when only its note or amount changed (M4-9).
      ...(!form.elements.categoryPicked?.value && categoryId === tx.categoryId && tx.categoryReason === "fallback: no matching category rule" ? {} : { categoryId }),
      accountId: form.elements.account?.value || tx.accountId,
      ...(form.elements.merchantName.value.trim() !== form.elements.merchantName.defaultValue ? { merchantName: form.elements.merchantName.value } : {}),
    }, { lang: ctx.lang?.() });
    if (!res) { setError(t("保存失败", "Could not save", "Speichern fehlgeschlagen")); return; }
    if (!commit(res.ledger)) return;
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
          <label className="money-field"><span>{t("日期", "Date", "Datum")}</span><input name="date" type="date" defaultValue={tx.date} max={tx.date > ctx.iso(new Date()) ? tx.date : ctx.iso(new Date())} /></label>
          <label className="money-field"><span>{t("备注", "Note", "Notiz")}</span><input name="note" defaultValue={tx.note || ""} /></label>
          <label className="money-field"><span>{t("显示名称", "Display name", "Anzeigename")}</span><input name="merchantName" maxLength={60} defaultValue={merchant(ledger, tx.note, tx.categoryId, tx.source === "import", tx.displayName).name} /></label>
          <label className="money-field"><span>{t("类别", "Category", "Kategorie")}</span><input type="hidden" name="category" value={category} /><input type="hidden" name="categoryPicked" value={picked ? "1" : ""} /><CategoryPicker value={category} ledger={ledger} onPick={id => { setCategory(id || ""); setPicked(true); }} /></label>
          {tx.categoryReason && !picked ? <p className="sub" data-category-reason="">{t("自动：", "Auto: ", "Automatisch: ") + categoryReasonText(tx.categoryReason)}</p> : null}
          {s.perEntryCurrency ? <label className="money-field"><span>{t("币种", "Currency", "Währung")}</span><select name="currency" disabled defaultValue={tx.originalCurrency || tx.currency}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label> : null}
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
        <header className="money-sheet-head"><div><h3 id="moneyRecTitle"><IconButton ledger={live} note={rec.note || rec.label} categoryId={rec.categoryId} />{` ${merchant(live, rec.label || rec.note, rec.categoryId).name || catName(ledger, rec.categoryId)}`}</h3>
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

// Text inputs commit on the native change event (blur / Enter), as before; React's onChange fires per keystroke.
const onCommit = fn => el => { if (el) el.onchange = fn; };

function AiSettings() {
  const form = useRef(null);
  const [status, setStatus] = useState("");
  const [models, setModels] = useState([]);
  const { endpoint, model } = aiProvider();
  const has = !!aiKey();
  const [address, setAddress] = useState(endpoint);
  // The saved key only counts for the saved address (M4-4), so the hint must not claim it for another one.
  const savedHere = has && core().aiEndpointUrl(address) === core().aiEndpointUrl(endpoint);
  const preset = presetFor(endpoint)?.id || (endpoint ? "custom" : "");
  const onPreset = e => {
    const f = form.current, p = core().AI_PROVIDERS.find(x => x.id === e.target.value);
    if (p) { f.elements.aiEndpoint.value = p.endpoint; f.elements.aiModel.value = p.model; }
    else if (e.target.value === "custom") { f.elements.aiEndpoint.value = ""; f.elements.aiModel.value = ""; f.elements.aiEndpoint.focus(); }
    setAddress(f.elements.aiEndpoint.value);
  };
  return (
    <section className="money-ios-group"><h4 className="money-ios-cap">{t("AI 整理（可选）", "AI tidy (optional)", "KI aufräumen (optional)")}</h4><div className="money-ios-card money-ai-settings">
      <p>{aiSummary()}</p><p className="money-hint">{t("用你自己的 AI 账号：选服务商、选模型、填上你的 API 密钥。任何兼容 OpenAI 接口的服务都可以。只把去重、去敏后的商户/收款方与备注文字发给你选的服务；密钥只存在本机。手动建议需确认；可选自动整理会发送文字并直接应用名称和分类，无需逐次确认。", "Use your own AI account: pick a provider and a model, then add your API key. Any OpenAI-compatible service works. Only deduplicated, redacted merchant/payee and note text goes to the service you pick; your key stays on this device. Manual suggestions need confirmation. Optional automation sends text and applies names/categories without another confirmation.", "Nutze dein eigenes KI-Konto: Anbieter und Modell wählen, dann deinen API-Schlüssel eintragen. Jeder OpenAI-kompatible Dienst funktioniert. Nur bereinigte, deduplizierte Händler-/Empfänger- und Notiztexte gehen an den gewählten Dienst; der Schlüssel bleibt auf diesem Gerät. Manuelle Vorschläge brauchen Bestätigung. Optionale Automatik sendet Texte und übernimmt Namen/Kategorien ohne erneute Bestätigung.")}</p>
      <form ref={form} data-ai-key-form="" onSubmit={e => { e.preventDefault(); const msg = saveAiKey(form.current); if (msg) setStatus(msg); }}><label className="money-field"><span>{t("服务商", "Provider", "Anbieter")}</span><select className="money-input" name="aiPreset" data-ai-preset="" defaultValue={preset} onChange={onPreset}><option value="">{t("请选择…", "Choose…", "Auswählen…")}</option>{core().AI_PROVIDERS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="custom">{t("其他（自填地址）", "Other (enter address)", "Andere (Adresse eingeben)")}</option></select></label>
      <label className="money-field"><span>{t("API 地址", "API address", "API-Adresse")}</span><input className="money-input" type="url" name="aiEndpoint" data-ai-endpoint="" autoComplete="off" spellCheck="false" maxLength={300} placeholder="https://…/v1" defaultValue={endpoint} onInput={e => setAddress(e.target.value)} /></label>
      <label className="money-field"><span>{t("模型", "Model", "Modell")}</span><input className="money-input" type="text" name="aiModel" data-ai-model="" list="moneyAiModels" autoComplete="off" spellCheck="false" maxLength={120} defaultValue={model} /><datalist id="moneyAiModels" data-ai-models="">{models.map(id => <option key={id} value={id}></option>)}</datalist></label>
      <label className="money-field"><span>{t("API 密钥", "API key", "API-Schlüssel")}</span><input className="money-input" type="password" name="aiKey" data-ai-key="" autoComplete="off" spellCheck="false" maxLength={256} placeholder={savedHere ? t("已保存在本机", "Saved on this device", "Auf diesem Gerät gespeichert") : t("你自己的密钥", "Your own key", "Dein eigener Schlüssel")} /></label>
      <label><input type="checkbox" name="aiAuto" defaultChecked={aiAutoEnabled()} />{t("我同意打开账本及导入后，自动向所选服务发送商户和备注文字，并直接应用名称和分类（可撤销更改，无法撤回发送）。", "I consent to automatically send merchant and note text to the selected provider on opening Money and after import, and apply names/categories directly (edits can be undone; sending cannot).", "Ich stimme zu, beim Öffnen und nach Import Händler- und Notiztexte automatisch an den gewählten Anbieter zu senden und Namen/Kategorien direkt zu übernehmen (Änderungen sind rückgängig zu machen, das Senden nicht).")}</label>
      <div className="money-sheet-actions"><button className="secondary-button" type="submit">{t("保存密钥", "Save key", "Schlüssel speichern")}</button><button className="secondary-button" type="button" data-ai-test="" onClick={e => testAiConnection(form.current, e.currentTarget, setStatus, setModels)}>{t("测试连接", "Test connection", "Verbindung testen")}</button><button className="secondary-button" type="button" data-ai-forget="" disabled={!has} onClick={() => { const msg = forgetAiKey(form.current); if (msg) setStatus(msg); }}>{t("忘记密钥", "Forget key", "Schlüssel vergessen")}</button></div></form>
      <p data-ai-status="" role="status" aria-live="polite">{status}</p><button className="secondary-button" type="button" data-ai-tidy="" disabled={!has} onClick={e => suggestAi(true, e.currentTarget)}>{t("整理商户名称", "Tidy names", "Namen aufräumen")}</button></div></section>
  );
}

function MoneySources({ ledger }) {
  const today = ctxNow().iso(new Date());
  const income = core().fixedIncomeSources(ledger, { today });
  const subscriptions = core().subscriptionSources(ledger).map(r => ({ ...r, merchantKey: r.merchantKey || core().recurringMerchantGroupKey(r.label || r.note) }));
  const suggestions = core().detectRecurringCandidates(ledger, { months: 3, today }).map(c => ({ ...c, enabled: false, suggestion: true, transactionId: c.transactionIds.at(-1) }));
  const configure = (source, kind, remove) => {
    const next = core().configureMoneySource(ledgerState(), { kind, id: source.id || "", merchantKey: source.merchantKey, currency: source.currency,
      transactionId: source.transactionId || "", remove, enabled: !source.enabled });
    if (next) { commit(next); render(); openSettingsSheet(); }
  };
  const sourceRow = (source, kind, i) => {
    const label = String(source.label || source.merchantKey || t("订阅", "Subscription", "Abo")).split(" — ")[0];
    const attrs = { "data-source-kind": kind, "data-source-id": source.id || "", "data-source-key": source.merchantKey, "data-source-currency": source.currency, "data-source-tx": source.transactionId || "" };
    return <div key={i} className="money-ios-row money-source-row"><div className="money-ios-label"><strong>{label}</strong><small>{source.currency}{kind === "subscription" ? ` · ${money(-source.amountMinor, source.currency)}` : ""}{source.suggestion ? ` · ${t("建议", "Suggested", "Vorschlag")}` : ""}</small></div><div className="money-ios-control"><button type="button" className="money-switch" role="switch" aria-label={label} aria-checked={String(!!source.enabled)} data-source-toggle="" {...attrs} onClick={() => configure(source, kind, false)}></button><button type="button" className="money-link" data-source-remove="" {...attrs} aria-label={t(`移除 ${label}`, `Remove ${label}`, `${label} entfernen`)} onClick={() => configure(source, kind, true)}>{source.suggestion ? t("忽略", "Dismiss", "Ignorieren") : t("移除", "Remove", "Entfernen")}</button></div></div>;
  };
  const merchants = new Map();
  ledger.transactions.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach(tx => {
    if (tx.transfer || tx.accountTransfer || !tx.note || (tx.amountMinor > 0 && core().isExpenseTx(ledger, tx))) return;
    const kind = tx.amountMinor > 0 ? "income" : "subscription";
    const key = kind === "income" ? core().reviewMerchantKey(tx.note) : core().recurringMerchantGroupKey(tx.note);
    const id = kind === "income" ? `${kind}:${tx.currency}:${key}` : core().subscriptionKey({ merchantKey: key, currency: tx.currency, amountMinor: tx.amountMinor });
    if (key && !merchants.has(id)) merchants.set(id, { tx, kind });
  });
  const none = <p className="money-ios-empty">{t("尚未检测到", "None detected yet", "Noch nichts erkannt")}</p>;
  const subs = [...subscriptions, ...suggestions];
  const add = e => {
    e.preventDefault();
    const select = e.currentTarget.elements.transaction;
    const next = core().configureMoneySource(ledgerState(), { kind: select.selectedOptions[0]?.dataset.kind, transactionId: select.value });
    if (next) { commit(next); render(); openSettingsSheet(); }
  };
  return (
    <section className="money-ios-group"><h4 className="money-ios-cap">{t("固定收入与订阅", "Fixed income & subscriptions", "Feste Einnahmen & Abos")}</h4>
      <p className="money-hint">{t("开关只改变归类，不会生成流水。固定收入按每笔入账前后各两个月判断，另有至少两个月金额相近（±10%）。这里只列最近四个账单月仍活跃的来源及手动添加项。其他收入仍计入总收入。", "Switches change classification only, never create entries. Fixed income needs similar credits (±10%) in two other months within two months before or after each credit. This list shows sources active in the latest four statement months and your additions. Other income stays in total income.", "Schalter ändern nur die Zuordnung, erzeugen keine Buchungen. Feste Einnahmen benötigen ähnliche Beträge (±10 %) in zwei weiteren Monaten innerhalb von je zwei Monaten davor oder danach. Die Liste zeigt in den letzten vier Auszugsmonaten aktive Quellen und eigene Ergänzungen. Sonstige Einnahmen bleiben im Gesamtbetrag.")}</p>
      <h5>{t("固定收入", "Fixed income", "Feste Einnahmen")}</h5><div className="money-ios-card">{income.length ? income.map((s, i) => sourceRow(s, "income", i)) : none}</div>
      <h5>{t("订阅", "Subscriptions", "Abos")}</h5><div className="money-ios-card">{subs.length ? subs.map((s, i) => sourceRow(s, "subscription", i)) : none}</div>
      <form className="money-source-add" data-source-form="" onSubmit={add}><label className="money-field"><span>{t("从已有流水添加商户或付款方", "Add a merchant or payer from your entries", "Händler oder Zahler aus Buchungen hinzufügen")}</span><select className="money-select" name="transaction" required defaultValue=""><option value="">{t("选择商户或付款方", "Choose merchant or payer", "Händler oder Zahler wählen")}</option>{["income", "subscription"].map(kind => <optgroup key={kind} label={kind === "income" ? t("固定收入", "Fixed income", "Feste Einnahmen") : t("订阅", "Subscriptions", "Abos")}>{[...merchants.values()].filter(v => v.kind === kind).map(({ tx }) => <option key={tx.id} value={tx.id} data-kind={kind}>{`${String(tx.note).split(" — ")[0]} · ${kind === "subscription" ? money(-tx.amountMinor, tx.currency) : tx.currency}`}</option>)}</optgroup>)}</select></label><button type="submit" className="secondary-button">{t("添加", "Add", "Hinzufügen")}</button></form>
    </section>
  );
}

export function SettingsSheet({ ledger }) {
  const ctx = ctxNow();
  const s = ledger.settings;
  const hint = core().budgetHint(ledger, navNow().month);
  const kinds = { checking: t("活期", "Checking", "Girokonto"), credit: t("信用卡", "Credit card", "Kreditkarte"), savings: t("储蓄", "Savings", "Sparkonto"), cash: t("现金", "Cash", "Bargeld") };
  const setRow = (label, control, sub) => <div className="money-ios-row">{sub ? <div className="money-ios-label"><span>{label}</span><small>{sub}</small></div> : <span className="money-ios-label">{label}</span>}<span className="money-ios-control">{control}</span></div>;
  const batches = (ledger.meta.importBatches || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const B = bank();
  const setSetting = (key, value) => { const l = ledgerState(); l.settings[key] = value; commit(l); render(); openSettingsSheet(); }; // page behind updates too (M4-22)
  const toggle = key => <button className="money-switch" type="button" role="switch" aria-checked={String(!!s[key])} data-setting-toggle={key} onClick={() => setSetting(key, !ledgerState().settings[key])}></button>;
  const undoImport = id => {
    const res = B?.undoImport(ledgerState(), id);
    if (res?.undone) {
      ui.importSummary = null;
      commit(res.ledger);
      ctx.toast?.(t("已撤销该次导入", "That import was undone", "Import rückgängig gemacht"));
      render();
    }
  };
  const addAccount = e => {
    e.preventDefault();
    const f = e.currentTarget;
    const name = f.elements.name.value.trim();
    if (!name) return;
    const l = ledgerState();
    l.accounts.push({ id: core().createId(), name: name.slice(0, 60), currency: l.settings.defaultCurrency, kind: f.elements.kind.value, icon: "wallet", color: "sage", archived: false, openingBalanceMinor: 0, openingDate: "" });
    commit(core().normalize(l));
    ui.settingsAddAccount = false;
    openSettingsSheet();
  };
  return (
    <>
      <div className="money-scrim" data-close-sheet="" onClick={closeSheet}></div>
      <div className="money-sheet money-sheet--settings money-sheet--ios" role="dialog" aria-modal="true" aria-labelledby="moneySettingsTitle" tabIndex={-1}>
        <header className="money-sheet-head"><h3 id="moneySettingsTitle">{t("设置", "Settings", "Einstellungen")}</h3>
        <button className="icon-button" type="button" data-close-sheet="" aria-label={t("关闭", "Close", "Schließen")} onClick={closeSheet}>×</button></header>
        <div className="money-ios-body" id="moneySettings">
          <section className="money-ios-group"><h4 className="money-ios-cap">{t("币种", "Currency", "Währung")}</h4>
            <div className="money-ios-card">
              {setRow(t("默认币种", "Default currency", "Standardwährung"), <select className="money-select" data-setting="defaultCurrency" defaultValue={s.defaultCurrency} onChange={e => setSetting("defaultCurrency", e.target.value)}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select>)}
              {setRow(t("每笔可选币种", "Currency per entry", "Währung pro Eintrag"), toggle("perEntryCurrency"))}
              {setRow(t("自动获取汇率", "Fetch rates automatically", "Kurse automatisch holen"), toggle("autoFx"))}
            </div>
          </section>
          <section className="money-ios-group"><h4 className="money-ios-cap">{t("预算", "Budget", "Budget")}</h4>
            <div className="money-ios-card">
              {setRow(t("月度可变预算", "Monthly variable budget", "Monatliches Budget"), <span className="money-budget-wrap"><input className="money-input money-budget-input" inputMode="decimal" data-setting="monthlyBudgetMinor" defaultValue={budgetText(s.monthlyBudgetMinor)} placeholder={t("未设置", "Off", "Aus")} ref={onCommit(e => {
                // Empty clears the budget; text that is not an amount keeps the old one and says so (M4-38).
                const typed = e.target.value.trim(), value = core().parseMoneyInput(typed);
                if (typed && !value) {
                  e.target.value = budgetText(s.monthlyBudgetMinor);
                  ctx.toast?.(t("没看懂这个金额，预算未改", "Not an amount — budget unchanged", "Kein Betrag – Budget unverändert"));
                  return;
                }
                setSetting("monthlyBudgetMinor", value || 0);
              })} /><span className="money-budget-suf">{currencySign(s.defaultCurrency)}</span></span>, hint ? t(`近 3 个月可变支出（不含固定开销）中位数 ${money(hint, null, 0)}`, `Median variable spending (excl. fixed costs), last 3 months: ${money(hint, null, 0)}`, `Median variable Ausgaben (ohne Fixkosten), letzte 3 Monate: ${money(hint, null, 0)}`) : "")}
            </div>
          </section>
          <section className="money-ios-group"><h4 className="money-ios-cap">{t("类别", "Categories", "Kategorien")}</h4>
            <div className="money-ios-card">
              <button type="button" className="money-ios-nav" data-open-categories="" onClick={openCategorySheet}><span>{t("类别与规则", "Categories & rules", "Kategorien & Regeln")}</span><span aria-hidden="true">›</span></button>
            </div>
          </section>
          <MoneySources ledger={ledger} />
          <AiSettings />
          <section className="money-ios-group"><h4 className="money-ios-cap">{t("账户", "Accounts", "Konten")}</h4>
            <div className="money-ios-card">
              {ledger.accounts.filter(a => !a.archived).map(a => {
                const bal = B?.accountBalance ? B.accountBalance(ledger, a.id) : 0;
                const clos = ledger.meta.bankStatementClosing?.[a.id];
                let warn = null;
                if (B?.checkClosingBalance && clos?.closingBalanceMinor != null) {
                  const chk = B.checkClosingBalance(ledger, a.id, clos.closingBalanceMinor, clos.asOfDate || "");
                  if (chk.warning) warn = <p className="money-ios-warn">{t(`余额与账单期末相差 ${money(Math.abs(chk.diff))}`, `Balance differs from statement by ${money(Math.abs(chk.diff))}`, `Saldo weicht um ${money(Math.abs(chk.diff))} ab`)}</p>;
                }
                return <div key={a.id} className="money-ios-row money-ios-row--acc"><div className="money-ios-label"><strong>{a.name}</strong><small>{kinds[a.kind] || a.kind}</small>{warn}</div><span className="money-ios-control money-num">{money(bal, a.currency)}</span></div>;
              })}
              <button type="button" className="money-ios-nav" data-settings-add-account="" onClick={() => { ui.settingsAddAccount = true; openSettingsSheet(); }}><span>{t("添加账户", "Add account", "Konto hinzufügen")}</span><span>＋</span></button>
              {ui.settingsAddAccount ? <form className="money-account-form money-ios-account-form" data-account-form="" onSubmit={addAccount}>
                <input className="money-input" name="name" required placeholder={t("账户名称", "Account name", "Kontoname")} />
                <select className="money-select" name="kind">{Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <button className="primary-button" type="submit">{t("保存", "Save", "Speichern")}</button></form> : null}
            </div>
          </section>
          <section className="money-ios-group"><h4 className="money-ios-cap">{t("导入", "Import", "Import")}</h4>
            <div className="money-ios-card">
              <button type="button" className="money-ios-nav" data-money-import="" onClick={() => openImportWizard()}><span>{t("导入银行账单", "Import bank statement", "Kontoauszug importieren")}</span><span aria-hidden="true">›</span></button>
              {batches.length ? batches.map(b => {
                const acc = ledger.accounts.find(a => a.id === b.accountId);
                const n = (b.newTxIds?.length || 0) + (b.merges?.length || 0);
                const when = b.createdAt ? dayLabel(ctx.iso(new Date(b.createdAt)), false) : "—";
                return <div key={b.id} className="money-ios-row money-ios-row--imp"><div className="money-ios-label"><strong>{when}</strong><small>{`${acc?.name || ""} · ${t(`${n} 笔`, `${n} entries`, `${n} Buchungen`)}`}</small></div><button className="secondary-button money-import-undo" type="button" data-import-undo={b.id} onClick={() => undoImport(b.id)}>{t("撤销", "Undo", "Rückgängig")}</button></div>;
              }) : <p className="money-ios-empty">{t("还没有导入", "No imports yet", "Noch keine Importe")}</p>}
            </div>
          </section>
          <section className="money-ios-group"><h4 className="money-ios-cap">{t("我的姓名", "Own names", "Eigene Namen")}</h4>
            <div className="money-ios-card">
              {setRow(t("姓名", "Name", "Name"), <input className="money-input money-ios-input" data-setting="ownerNames" defaultValue={(s.ownerNames || []).join(", ")} autoComplete="name" ref={onCommit(e => setSetting("ownerNames", e.target.value.split(/[,，]/).map(v => v.trim()).filter(Boolean)))} />, t("用于识别转给自己的转账", "Recognise transfers to yourself", "Eigene Umbuchungen erkennen"))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

export function AiPreviewSheet({ ledger, suggestions, groups, namesOnly }) {
  return (
    <>
      <div className="money-scrim" data-close-sheet="" onClick={closeSheet}></div>
      <div className="money-sheet money-review-sheet" role="dialog" aria-modal="true" aria-labelledby="moneyAiTitle" tabIndex={-1}><header className="money-sheet-head"><h3 id="moneyAiTitle">{t("AI 建议预览", "AI suggestions preview", "KI-Vorschläge prüfen")}</h3><button className="icon-button" type="button" data-close-sheet="" aria-label={t("关闭", "Close", "Schließen")} onClick={closeSheet}>×</button></header>
        <p className="money-hint">{`${t("勾选后应用；原始备注保留。名称会被记住，以后导入同一商户不再询问 AI。", "Apply checked rows; original notes are preserved. Names are remembered, so the same merchant is never sent again.", "Markierte Zeilen anwenden; Originalnotizen bleiben erhalten. Namen werden gemerkt und nicht erneut gesendet.")}${suggestions.usage ? ` ${t("本次用量", "Usage", "Verbrauch")}: ${suggestions.usage.toLocaleString()} tokens.` : ""}`}</p>
        <ul className="money-review-rows">{groups.map((items, i) => {
          const item = items[0], tx = ledger.transactions.find(x => x.id === item.id);
          const kind = tx.amountMinor < 0 ? "expense" : "income";
          if (!ledger.categories.some(c => c.id === item.categoryId && c.kind === kind)) items.forEach(x => { x.categoryId = ""; });
          return <li key={i} className="money-ai-row" data-ai-row={item.id}><label><input type="checkbox" data-ai-selected={i} defaultChecked /><span>{`${core().rememberedName(ledger, tx) || tx.displayName || core().merchantDisplay(tx.note).name || tx.note} → `}<strong>{item.displayName}</strong>{items.length > 1 ? <>{" "}<span className="money-tx-sub">{`× ${items.length}`}</span></> : null}</span></label>{!namesOnly ? <CategoryPicker value={item.categoryId} kind={kind} ledger={ledger} token={`ai-${i}`} onPick={id => { items.forEach(x => { x.categoryId = id || ""; }); repaintSheet(); }} /> : null}</li>;
        })}</ul><div className="money-sheet-actions">{closeButtons()}<button className="primary-button" type="button" data-ai-apply="" disabled={!suggestions.length} onClick={e => {
          const ids = [...e.currentTarget.closest(".money-sheet").querySelectorAll("[data-ai-selected]:checked")].flatMap(el => (groups[Number(el.dataset.aiSelected)] || []).map(x => x.id));
          applyAiPreview(e.currentTarget, suggestions, ids);
        }}>{t("应用所选", "Apply selected", "Auswahl anwenden")}</button></div></div>
    </>
  );
}

export function ReviewSheet({ ledger, groups, n, peerIds, apply, ai }) {
  const Month = ({ g }) => (
    <section className="money-day-group"><h4>{`${monthLabel(g.month)} `}<span className="money-num">{g.totals.map(total => money(total.amountMinor, total.currency)).join(" · ")}</span></h4><ul className="money-review-rows">{g.rows.map(tx => {
      const m = merchant(ledger, tx.note, tx.categoryId, true, tx.displayName);
      return <li key={tx.id} className="money-review-row" data-review-row={tx.id} onClick={e => { if (!e.target.closest("button")) e.currentTarget.querySelector("[data-picker-btn]")?.click(); }}>{m.icon}<div><strong>{m.name || catName(ledger, tx.categoryId)}</strong><small>{`${tx.date} · ${ledger.accounts.find(a => a.id === tx.accountId)?.name || ""}`}</small><span className="money-num">{money(tx.amountMinor, tx.currency)}</span></div>
        <CategoryPicker value={tx.categoryId} kind={tx.amountMinor < 0 ? "expense" : ""} ledger={ledger} token={`review-${tx.id}`} onPick={id => reviewPick(tx, id)} /></li>;
    })}</ul></section>
  );
  return (
    <>
      <div className="money-scrim" data-close-sheet="" onClick={closeSheet}></div>
      <div className="money-sheet money-review-sheet" role="dialog" aria-modal="true" aria-labelledby="moneyReviewTitle" tabIndex={-1}>
        <header className="money-sheet-head"><h3 id="moneyReviewTitle">{reviewLabel(n)}</h3><button className="icon-button" type="button" data-close-sheet="" aria-label={t("关闭", "Close", "Schließen")} onClick={closeSheet}>×</button></header>
        <p className="money-hint">{t("按月整理；选一次类别，以后这个商户自动归类。", "Month by month. Pick a category once and this merchant is sorted automatically from then on.", "Monat für Monat. Einmal gewählt, wird dieser Händler künftig automatisch einsortiert.")}</p>
        {ai && groups.length ? <button type="button" className="secondary-button" data-ai-suggest="" onClick={e => suggestAi(false, e.currentTarget)}>{t("用 AI 建议", "Suggest with AI", "Mit KI vorschlagen")}</button> : null}
        {peerIds.length ? <p className="money-review-apply"><button type="button" className="secondary-button" data-review-apply="" onClick={() => reviewApplyPeers(peerIds, apply)}>{t(`同样应用到 ${apply.label} 的另外 ${peerIds.length} 笔`, `Apply to ${peerIds.length} more from ${apply.label}`, `Auf ${peerIds.length} weitere von ${apply.label} anwenden`)}</button></p> : null}
        {groups.length ? groups.map((g, i) => g.earlier
          ? <details key={i} data-review-earlier="" open={!!ui.reviewEarlier} onToggle={e => { ui.reviewEarlier = e.currentTarget.open; }}><summary>{t(`更早 · ${g.count}`, `Earlier · ${g.count}`, `Früher · ${g.count}`)}</summary>{g.groups.map(month => <Month key={month.month} g={month} />)}</details>
          : <Month key={i} g={g} />) : <p className="money-empty">{t("全部分类完成。", "All reviewed.", "Alles geprüft.")}</p>}
      </div>
    </>
  );
}

/** Merchant icon chooser (#moneyIconPicker overlay; the overlay owns close-on-backdrop and the focus trap). */
export function IconPickerDialog({ note, categoryId, close }) {
  const [search, setSearch] = useState("");
  const choices = [...Object.keys(globalThis.BRAND_LOGOS || {}).sort().map(key => ({ value: `brand:${key}`, label: key })), ...Object.keys(CAT_ICONS).map(key => ({ value: `glyph:${key}`, label: key }))];
  const q = search.trim().toLocaleLowerCase();
  const visible = choices.filter(c => c.label.toLocaleLowerCase().includes(q));
  const live = ledgerState();
  const current = core().rememberedIcon(live, { note });
  const choose = value => setIconChoice(note, value, close);
  return (
    <section className="money-icon-dialog" role="dialog" aria-modal="true" aria-labelledby="moneyIconTitle"><header className="money-sheet-head"><h3 id="moneyIconTitle">{t("选择商户图标", "Choose merchant icon", "Händlersymbol wählen")}</h3><button type="button" className="secondary-button" data-icon-close="" onClick={close}>{t("关闭", "Close", "Schließen")}</button></header><label className="money-field"><span>{t("搜索品牌或图标", "Search brands or icons", "Marken oder Symbole suchen")}</span><input type="search" className="money-input" data-icon-search="" autoComplete="off" autoFocus value={search} onChange={e => setSearch(e.target.value)} /></label><p className="money-hint">{t("同一商户的所有记录会一起更新。", "Applies to every entry for this merchant.", "Gilt für alle Buchungen dieses Händlers.")}</p><div className="money-icon-options" data-icon-options="">{visible.map(c => <button key={c.value} type="button" className="money-icon-option" data-icon-value={c.value} aria-label={c.label} aria-pressed={String(c.value === current)} onClick={() => choose(c.value)}><MerchantIcon ledger={live} brand="" categoryId={categoryId} choice={c.value} /><span>{c.label}</span></button>)}</div><p role="status" aria-live="polite" data-icon-count="">{t(`${visible.length} 个图标`, `${visible.length} icons`, `${visible.length} Symbole`)}</p><div className="money-sheet-actions"><button type="button" className="secondary-button" data-icon-value="initials" onClick={() => choose("initials")}>{t("首字母", "Initials", "Initialen")}</button><button type="button" className="secondary-button" data-icon-value="" onClick={() => choose("")}>{t("恢复默认", "Restore default", "Standard wiederherstellen")}</button></div></section>
  );
}

function CatRow({ ledger, c }) {
  return <button type="button" className="money-manage-row" data-cat-edit={c.id} style={{ "--c": catColor(ledger, c.id) }} onClick={() => catEdit(c.id)}><i className="money-dot"></i><span>{catName(ledger, c.id)}</span>{ledger.settings.fixedCategoryIds.includes(c.id) ? <small>{t("固定", "Fixed", "Fix")}</small> : null}<span aria-hidden="true">›</span></button>;
}

function CatList({ ledger }) {
  const leaves = ledger.categories.filter(c => !c.isGroup && !c.archived);
  const archived = ledger.categories.filter(c => !c.isGroup && c.archived);
  const used = new Set(), blocks = [];
  for (const g of ledger.categories.filter(c => c.isGroup && !c.archived)) {
    const kids = leaves.filter(c => c.parentId === g.id);
    kids.forEach(c => used.add(c.id));
    if (!kids.length) continue;
    blocks.push(<h4 key={`h-${g.id}`} className="money-picker-head">{catName(ledger, g.id)}</h4>, ...kids.map(c => <CatRow key={c.id} ledger={ledger} c={c} />));
  }
  const rest = leaves.filter(c => !used.has(c.id));
  if (rest.length) blocks.push(<h4 key="h-rest" className="money-picker-head">{t("其他", "Other", "Weitere")}</h4>, ...rest.map(c => <CatRow key={c.id} ledger={ledger} c={c} />));
  if (archived.length) blocks.push(<h4 key="h-arch" className="money-picker-head">{t("已归档", "Archived", "Archiviert")}</h4>, ...archived.map(c => <CatRow key={c.id} ledger={ledger} c={c} />));
  const hints = Object.entries(ledger.meta.noteCategoryHints || {});
  return (
    <>
      <h3>{t("类别", "Categories", "Kategorien")}</h3>
      <div className="money-manage-list">{blocks}</div>
      <button className="secondary-button" type="button" data-cat-new="" onClick={catNew}>{`＋ ${t("新类别", "New category", "Neue Kategorie")}`}</button>
      <h4 className="money-picker-head">{t("自动归类规则", "Rules", "Regeln")}</h4>
      {hints.length
        ? <ul className="money-rules">{hints.map(([key, id]) => <li key={key}><span className="money-rule-key">{key}</span><CategoryPicker value={id} kind="" ledger={ledger} onPick={catId => ruleSetCategory(key, catId)} /><button className="money-del" type="button" data-rule-del={key} aria-label={t("删除规则", "Delete rule", "Regel löschen")} onClick={() => ruleDelete(key)}>×</button></li>)}</ul>
        : <p className="money-hint">{t("还没有规则。改类别时可以勾选记住商户。", "No rules yet. Tick the box when you re-categorise.", "Noch keine Regeln. Beim Ändern ankreuzen.")}</p>}
      <div className="money-sheet-actions"><button className="secondary-button" type="button" data-close-cats="" onClick={closeCategorySheet}>{t("完成", "Done", "Fertig")}</button></div>
    </>
  );
}

function CatEditor({ ledger, edit }) {
  const groups = ledger.categories.filter(c => c.isGroup && !c.archived);
  const used = edit.id && core().categoryUsed(ledger, edit.id);
  const form = e => e.currentTarget.closest("form");
  return (
    <>
      <button className="money-link" type="button" data-cat-back="" onClick={catBack}>{`‹ ${t("类别", "Categories", "Kategorien")}`}</button>
      <h3>{edit.id ? t("编辑类别", "Edit category", "Kategorie") : t("新类别", "New category", "Neue Kategorie")}</h3>
      <form className="money-sheet-form" data-cat-form="" onSubmit={e => { e.preventDefault(); saveCatEditor(e.currentTarget); }}>
        <label className="money-field"><span>{t("名称", "Name", "Name")}</span><input className="money-input" name="name" required defaultValue={editLabel(edit)} /></label>
        <div className="money-colors" role="group" aria-label={t("颜色", "Colour", "Farbe")}>{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <button key={n} type="button" className={`money-color${edit.color === `cat-${n}` ? " is-on" : ""}`} data-cat-color={`cat-${n}`} style={{ "--c": `var(--cat-${n})` }} aria-pressed={edit.color === `cat-${n}` ? "true" : "false"} onClick={e => catColorPick(`cat-${n}`, form(e).elements.name?.value)}></button>)}</div>
        {edit.kind === "income" ? null : <label className="money-field"><span>{t("分组", "Group", "Gruppe")}</span>
          <select className="money-select" name="parent" defaultValue={groups.some(g => g.id === edit.parentId) ? edit.parentId : ""} onChange={e => { edit.parentId = e.target.value; /* survives a colour click (M4-23) */ }}><option value="">{t("无", "None", "Keine")}</option>{groups.map(g => <option key={g.id} value={g.id}>{catName(ledger, g.id)}</option>)}</select>
        </label>}
        <label className="money-toggle"><span>{t("固定开销", "Fixed cost", "Fixkosten")}</span><button className="money-switch" type="button" role="switch" aria-checked={edit.fixed ? "true" : "false"} data-cat-fixed="" onClick={catToggleFixed}></button></label>
        <p className="money-hint">{t("固定开销不计入每日图和可变预算。", "Fixed costs stay out of the daily chart and the variable budget.", "Fixkosten zählen nicht zum Tagesdiagramm und zum variablen Budget.")}</p>
        <p className="money-error" data-cat-error="" role="alert"></p>
        <div className="money-sheet-actions">
          {edit.id ? <button className="secondary-button" type="button" data-cat-archive="" onClick={e => catArchive(form(e))}>{edit.archived ? t("恢复", "Unarchive", "Wiederherstellen") : t("归档", "Archive", "Archivieren")}</button> : null}
          {edit.id && !used ? <button className="secondary-button" type="button" data-cat-delete="" onClick={catDelete}>{t("删除", "Delete", "Löschen")}</button> : null}
          <button className="primary-button" type="submit">{t("保存", "Save", "Speichern")}</button>
        </div>
      </form>
    </>
  );
}

export function CategorySheet({ ledger, edit }) {
  return (
    <>
      <div className="money-scrim" data-close-cats="" onClick={closeCategorySheet}></div>
      <div className="money-sheet" role="dialog" aria-modal="true">{edit ? <CatEditor ledger={ledger} edit={edit} /> : <CatList ledger={ledger} />}</div>
    </>
  );
}

/** Contents of the floating category chooser (#moneyPickerPanel); keyed per opening so the search starts empty. */
export function PickerBody({ ledger, sections, head, active }) {
  const label = t("搜索类别", "Search categories", "Kategorie suchen");
  let idx = 0;
  return (
    <>
      <input className="money-input" type="search" data-picker-search="" autoComplete="off" placeholder={label} aria-label={label} onChange={e => pickerQuery(e.target.value)} />
      <div data-picker-list="">{sections.length ? sections.map(sec => <div key={sec.id} className="money-picker-sec"><div className="money-picker-head">{head(sec)}</div>{sec.items.map(c => {
        const i = idx++;
        return <button key={c.id} type="button" className={`money-picker-item${i === active ? " is-active" : ""}`} data-picker-item={i} style={{ "--c": catColor(ledger, c.id) }} onClick={() => pickPicker(i)}><i className="money-dot"></i>{core().localizedCategoryName(c, ctxNow().lang?.()) || c.name}</button>;
      })}</div>) : <p className="money-hint">{t("没有匹配的类别", "No matching category", "Keine passende Kategorie")}</p>}</div>
    </>
  );
}
