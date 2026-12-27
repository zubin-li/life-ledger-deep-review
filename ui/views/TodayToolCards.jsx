// Today's day-photos, focus and spending cards plus the quick-spend sheet, converted from public/today-widgets.js.
// Repaint on data saves and LifeLedgerViews.render("todayWidgets").
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isoDate, parseDate } from "../../core/model.js";
import { dataReady, readData, useData, useViewTick } from "../data-store.js";
import { pageState } from "../page.js";
import { tr } from "../i18n.js";
import { switchToView } from "../boot.js";
import { focusTodayStats } from "../habit-model.js";
import { mergeDemoTimelinePhotos } from "../demo.js";
import { weekdayShortName } from "../page-language.js";
import { openDrawer } from "./DayDrawer.jsx";
import { setDailyToolPage } from "./DailyToolCard.jsx";
import { handleFocusQuickPrimary, useFocusView } from "./Focus.jsx";
import { Icon } from "../kit/Icon.jsx";
import { useLang } from "../kit/T.jsx";
import { useTw } from "./today-widget-text.js";
import { Art, CardArticle } from "./TodayWidgetShells.jsx";
import { pressBump, rollText } from "../motion.js";
import { openToDay, quickAdd } from "../ledger-ui.jsx";

const LOCALE = { en: "en-GB", zh: "zh-CN", de: "de-DE" };
const Ledger = () => globalThis.LifeLedgerLedger;
const ledgerNow = (fallback = true) => {
  const data = readData().ledger, L = Ledger();
  return data || fallback ? L?.normalize(data || null, { lang: pageState.currentLang }) : null;
};
const bump = el => pressBump(el, "is-spend-press");
// A figure that rolls from its previous text (ui/motion.js), so it is written outside React.
function useRolledText(ref, text) {
  useLayoutEffect(() => {
    const el = ref.current, prev = el.dataset.rollValue || "";
    if (prev && prev !== text) rollText(el, text, prev);
    else { el.textContent = text; el.dataset.rollValue = text; }
  }, [text]);
}
function useDay() {
  useData();
  useViewTick("todayWidgets");
  return dataReady() ? pageState.selectedPlanningDate : null;
}
// Changes whenever the cards repaint (a save or a widgets render), for effects that refetch.
const useRepaint = () => [useData(), useViewTick("todayWidgets")];

// ---- day photos: cloud edition from private storage, local editions from this device (user 10/27) ----
export function PhotosCard() {
  const t = useTw();
  const date = useDay();
  const [data, tick] = useRepaint();
  const [got, setGot] = useState({ date: null, rows: null, why: "" });
  useEffect(() => {
    if (!date) return undefined;
    const demo = globalThis.LifeLedgerDemoWorkspace?.isDemoActive?.(readData());
    if (!demo && (!pageState.photosEnabled || !pageState.photoMemories)) { setGot({ date, rows: [], why: "photosLocal" }); return undefined; }
    let live = true;
    (async () => {
      let rows = [];
      try { rows = await pageState.photoMemories?.listRange(date, date) || []; } catch { /* no photos */ }
      rows = mergeDemoTimelinePhotos(rows, date, date);
      if (live) setGot({ date, rows, why: "photosEmpty" });
    })();
    return () => { live = false; };
  }, [date, data, tick]);
  const rows = got.date === date ? got.rows : null;
  return (
    <CardArticle id="photos" tappable={false}
      side={<button type="button" className="text-button tw-open-day" onClick={() => openDrawer(pageState.selectedPlanningDate)}>{t("openDay")}</button>}>
      <div className="tw-photo-list">
        {rows?.length
          ? rows.slice(0, 3).map(p => <img key={p.url} src={p.url} alt="" loading="lazy" />)
          : rows ? <div className="tw-empty"><Art name="photos-day-empty" /><strong>{t("photosLocalTitle")}</strong><p>{t(got.why)}</p></div> : null}
      </div>
      <p className="tw-caption tw-photo-note" />
    </CardArticle>
  );
}

// ---- focus: the same timer as Today's Focus page; the button runs its start/pause ----
function openFocusPage() {
  setDailyToolPage("focus");
  document.querySelector('[data-card="tools"]')?.scrollIntoView({ block: "nearest" });
}

export function FocusCard() {
  const t = useTw();
  useDay();
  const v = useFocusView();
  const time = v ? v.time : "25:00", p = v ? v.progress : 0;
  const art = v?.paused ? "focus-paused" : v?.isBreak ? "focus-break" : p > 0.999 ? "focus-complete" : "focus-idle";
  return (
    <CardArticle id="focus" onOpen={openFocusPage} style={{ "--p": String(p) }}
      hitLabel={v ? [t("focus"), time, tr("focus.overviewTitle")].join(", ") : undefined}>
      <Art name={art} className=" tw-focus-art" />
      <div className="tw-focus-main">
        <div className="tw-ring tw-focus-ring">
          <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx={18} cy={18} r="15.5" /><circle className="on" cx={18} cy={18} r="15.5" /></svg>
          <strong>{time}</strong>
        </div>
        <div className="tw-focus-meta">
          <span className="tw-focus-topic">{v?.topic || ""}</span>
          <p className="tw-caption tw-focus-today">{v ? `${t("focusToday")} · ${focusTodayStats().minutes} ${t("min")}` : ""}</p>
          <button type="button" className="primary-button tw-focus-start" disabled={v?.primaryDisabled} onClick={() => handleFocusQuickPrimary()}>{v?.primary || ""}</button>
        </div>
      </div>
    </CardArticle>
  );
}

// ---- spending: today's total, count, and a 7-day spend strip (owner 11-15) ----
function openLedgerForPlanningDay(event) {
  bump(event?.currentTarget);
  openToDay(pageState.selectedPlanningDate);
  switchToView("ledger");
}

export function SpendingCard() {
  const t = useTw();
  const lang = useLang();
  const day = useDay();
  const amount = useRef(null), main = useRef(null);
  const [sheet, setSheet] = useState(0);   // mounted on first open; the number reopens it
  const L = Ledger(), ledger = day ? ledgerNow() : null;
  const cur = ledger?.settings?.defaultCurrency || "EUR";
  const detail = ledger ? L.spendingTodayDetail(ledger, day, { lang: pageState.currentLang }) : { totalMinor: 0, expenseCount: 0 };
  const todayMinor = detail.totalMinor;   // shown positive, so no "-0"
  const text = ledger ? L.formatMoney(todayMinor, cur, LOCALE[lang] || "de-DE") : "—";
  const bars = [];
  if (day) {
    const end = parseDate(day);
    for (let off = 6; off >= 0; off -= 1) {
      const d = new Date(end);
      d.setDate(end.getDate() - off);
      const key = isoDate(d);
      bars.push({ key, minor: ledger ? Math.abs(L.rangeSummary(ledger, key, key).expenseMinor) : 0, label: weekdayShortName(d.getDay()), isToday: key === day });
    }
  }
  const max = Math.max(1, ...bars.map(b => b.minor));
  useRolledText(amount, text);
  // Wrapper classes as the old script set them; a first-time empty ledger fades the card in.
  const ledgerHasEntries = Boolean(ledger?.transactions?.length);
  const enter = Boolean(day) && !todayMinor && !ledgerHasEntries;
  useLayoutEffect(() => {
    const wrap = main.current?.closest(".tc-card");
    if (!wrap || !day) return;
    wrap.classList.toggle("is-empty", !todayMinor);
    wrap.classList.toggle("has-ledger-history", ledgerHasEntries);
    wrap.classList.toggle("ll-empty-enter", enter);
    if (enter) wrap.dataset.spendEmptyEnter = "1"; else delete wrap.dataset.spendEmptyEnter;
  }, [day, todayMinor, ledgerHasEntries, enter]);
  const narrow = label => lang === "zh" ? label.slice(-1) : label.slice(0, 1);
  return (
    <>
      <CardArticle id="spending" onOpen={event => { bump(event.target.closest(".tc-card-hit")); setSheet(n => n + 1); }}
        hitLabel={day ? [t("spending"), text, t("spendingQuickTitle")].join(", ") : undefined}
        side={<button type="button" className="text-button tw-spend-open" onClick={openLedgerForPlanningDay}><span>{t("spendingQuickFull")}</span> →</button>}>
        <div className="tw-spend-main" ref={main}>
          <div className="tw-spend-total">
            <strong className="tw-spend-amount" ref={amount} />
            <span className="tw-spend-count">{!detail.expenseCount ? "" : detail.expenseCount === 1 ? t("spendingTodayCountOne") : t("spendingTodayCountMany", { n: detail.expenseCount })}</span>
          </div>
          <p className="tw-caption tw-spend-empty" hidden={Boolean(todayMinor)}>{t("spendingEmptyQuiet")}</p>
          <ol className="tw-spend-week-bars" aria-hidden="true">
            {bars.map(b => (
              <li key={b.key} className={b.isToday ? "is-today" : ""} style={{ "--h": Math.max(4, Math.round(b.minor / max * 100)) }}>
                <i aria-hidden="true" /><span data-n={narrow(b.label)}>{b.label}</span>
              </li>
            ))}
          </ol>
        </div>
      </CardArticle>
      {sheet > 0 && createPortal(<TodayLedgerSheet openCount={sheet} />, document.body)}
    </>
  );
}

const accentFill = name => {
  const key = (name || "sage").replace(/[^a-z0-9-]/gi, "") || "sage", css = getComputedStyle(document.documentElement);
  return css.getPropertyValue(`--accent-${key}`).trim() || css.getPropertyValue("--accent-sage").trim() || "#3a8f7a";
};

// The quick-spend sheet: one line ("12,50 coffee"), the parsed category (tap to cycle), today's last entries.
function TodayLedgerSheet({ openCount }) {
  const t = useTw();
  const lang = useLang();
  useDay();
  const input = useRef(null), panel = useRef(null), total = useRef(null), chip = useRef(null), opener = useRef(null);
  const [phase, setPhase] = useState("closed");   // closed → open → closing → closed
  const [value, setValue] = useState("");
  const [override, setOverride] = useState(null);
  const [error, setError] = useState(false);
  const open = phase === "open";
  const L = Ledger(), date = pageState.selectedPlanningDate, locale = LOCALE[lang] || "en-GB";
  const ledger = ledgerNow(), stored = ledgerNow(false);
  const close = () => {
    // Focus goes back to what opened the sheet (M5-30).
    const back = opener.current; opener.current = null;
    if (back?.isConnected) back.focus({ preventScroll: true });
    setPhase("closing");
    setOverride(null);
    setTimeout(() => setPhase("closed"), document.documentElement.classList.contains("motion-reduced") ? 0 : 220);
  };
  useLayoutEffect(() => {
    if (openCount && document.activeElement && document.activeElement !== document.body) opener.current = document.activeElement;
    setPhase("opening");
    const frame = requestAnimationFrame(() => { setPhase("open"); input.current.focus(); });
    return () => cancelAnimationFrame(frame);
  }, [openCount]);
  useEffect(() => {
    if (!open) return undefined;
    const key = e => { if (e.key === "Escape") { e.preventDefault(); close(); } };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open]);
  const detail = ledger ? L.spendingTodayDetail(ledger, date, { lang }) : { totalMinor: 0 };
  useRolledText(total, L.formatMoney(detail.totalMinor, ledger?.settings?.defaultCurrency || "EUR", locale));
  // Category chip: what the line parses to, or the user's pick.
  const parsed = ledger && value.trim() ? L.parseQuickEntry(value, ledger, { lang, today: date }) : null;
  const categoryId = parsed?.ok && parsed.draft ? override || parsed.draft.categoryId : null;
  const cat = categoryId && ledger.categories.find(c => c.id === categoryId);
  const cycle = () => {
    if (!stored || !categoryId) return;
    const kind = parsed.draft.amountMinor < 0 ? "expense" : "income";
    const cats = stored.categories.filter(c => !c.archived && !c.isGroup && c.kind === kind);
    if (!cats.length) return;
    setOverride(cats[(Math.max(0, cats.findIndex(c => c.id === categoryId)) + 1) % cats.length].id);
    bump(chip.current);
  };
  const submit = e => {
    e.preventDefault();
    const result = quickAdd(value, date, { categoryId: override || undefined });
    if (!result?.ok) { setError(true); return; }
    setError(false);
    setValue("");
    setOverride(null);
    panel.current.classList.add("is-saved");
    setTimeout(() => panel.current?.classList.remove("is-saved"), 480);
  };
  const recent = stored?.transactions?.length ? stored.transactions.filter(tx => tx.date === date).sort((a, b) => b.createdAt - a.createdAt).slice(0, 3) : [];
  return (
    <div id="todayLedgerSheet" className={`today-ledger-sheet${open ? " is-open" : ""}${phase === "closing" ? " is-closing" : ""}`} hidden={phase === "closed"}>
      <div className="today-ledger-sheet-backdrop" data-tls-close tabIndex={-1} onClick={close} />
      <div className="today-ledger-sheet-panel panel" role="dialog" aria-modal="true" aria-labelledby="todayLedgerSheetTitle" ref={panel}>
        <header className="today-ledger-sheet-head">
          <h2 id="todayLedgerSheetTitle">{t("spendingQuickTitle")}</h2>
          <button type="button" className="icon-button" data-tls-close aria-label={t("spendingClose")} onClick={close}>×</button>
        </header>
        <p className="today-ledger-sheet-total"><span className="today-ledger-sheet-total-label">{t("spendingToday")}</span><b className="today-ledger-sheet-total-amt" ref={total} /></p>
        <form className="today-ledger-sheet-form" id="todayLedgerQuickForm" onSubmit={submit}>
          <div className="today-ledger-sheet-input-row">
            <input name="quick" type="text" enterKeyHint="done" autoComplete="off" ref={input} value={value} placeholder={t("spendingHint")} aria-label={t("spendingQuickTap")}
              className={error ? "is-error" : undefined} aria-invalid={error ? "true" : undefined}
              onChange={e => { setValue(e.target.value); setOverride(null); }} />
            <button type="button" className="ledger-tx-cat-chip today-ledger-sheet-cat" ref={chip} hidden={!categoryId} data-category-id={categoryId || undefined} onClick={cycle}>
              {categoryId ? (cat ? L.localizedCategoryName(cat, lang) : t("spendingQuickOther")) : ""}
            </button>
          </div>
          <button type="submit" className="primary-button" data-tls-save>{t("spendingQuickSave")}</button>
        </form>
        <div className="today-ledger-sheet-recent">
          <small className="today-ledger-sheet-recent-label">{t("spendingQuickRecent")}</small>
          <ul className="today-ledger-sheet-list">
            {recent.map(tx => {
              const c = stored.categories.find(x => x.id === tx.categoryId);
              return (
                <li key={tx.id}>
                  <span className="today-ledger-sheet-row-icon ledger-tx-cat" style={{ "--accent": accentFill(c?.color) }} aria-hidden="true"><Icon name={c?.icon || "more"} className="ledger-cat-icon-svg" /></span>
                  <span className="today-ledger-sheet-row-note">{tx.note || L.localizedCategoryName(c, lang) || ""}</span>
                  <span className="today-ledger-sheet-row-amt">{L.formatMoney(tx.amountMinor, tx.currency || stored.settings.defaultCurrency, locale)}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <button type="button" className="text-button today-ledger-sheet-full" data-tls-full onClick={() => { close(); openLedgerForPlanningDay(); }}>{`${t("spendingQuickFull")} →`}</button>
      </div>
    </div>
  );
}
