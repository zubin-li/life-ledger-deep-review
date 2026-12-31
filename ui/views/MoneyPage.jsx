// Money page body, converted 1:1 from the HTML strings + bind() of ui/money-ui.js (2026-12-25): same DOM, classes
// and data-* hooks, so money.css and the tests keep working. Sheets (entry, edit, recurring, settings, import,
// review, icon picker) are still the string versions in money-ui.js and are opened from here.
import { useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  ui, charts, ctxNow, navNow, core, bank, t, money, catName, catColor, monthLabel, dayHeaderLabel, selectedAccounts,
  kindLabel, merchantParts, listFilterOpts, listFilterChips, historyYear, reviewCount, reviewLabel, nextDue,
  ledgerState, commit, render, setPref, HISTORY_YEAR_KEY, ACCOUNT_FILTER_KEY, CAT_ICONS, BRAND_ICONS, spendRollup, reviewAnalysis,
  openSheet, openImportWizard, openReviewSheet, openSettingsSheet, openEditSheet, openRecurringSheet,
  addRecurringFromCandidate, openIconPicker,
} from "../money-ui.js";
import { budgetUse } from "../../core/page-figures.js";
import { isoDate } from "../../core/model.js";
import { afterRender } from "../motion.js";
import { PageArt } from "../kit/PageArt.jsx";

const today = () => ctxNow().iso(new Date());
const tt = (...words) => t(...words); // live binding: t is set once the page has a context
const onKey = fn => e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } };

const roots = new WeakMap();
let last = null;
/** Renders the page into host synchronously (charts and focus code run right after). No args = repaint. */
export function paintPage(host, props) {
  if (host) last = { host, props };
  if (!last) return;
  let r = roots.get(last.host);
  if (!r) { last.host.replaceChildren(); r = createRoot(last.host); roots.set(last.host, r); }
  flushSync(() => r.render(<MoneyPage {...last.props} />));
}

function setMode(mode) {
  ui.categoryMode = mode;
  paintPage();
  Object.values(charts).forEach(chart => chart?.resize?.());
}

function resetDrill() { ui.drill = ""; ui.chartDrill = ""; ui.pickedDay = ""; ui.listKind = ""; }

export function MerchantIcon({ ledger, brand, categoryId, choice = "", name = "" }) {
  if (choice === "initials") return <span className="money-ico" aria-hidden="true">{name.split(/\s+/u).filter(Boolean).slice(0, 2).map(w => [...w][0]).join("").toLocaleUpperCase()}</span>;
  if (choice.startsWith("brand:")) brand = choice.slice(6);
  if (choice.startsWith("glyph:")) brand = "";
  const logo = globalThis.BRAND_LOGOS?.[brand];
  if (logo) return <span className="money-ico is-logo" aria-hidden="true"><img src={logo} alt="" /></span>;
  const b = BRAND_ICONS[brand];
  if (b) return <span className="money-ico is-brand" style={{ "--b": b[0], "--g": b[1] }} aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d={b[2]} /></svg></span>;
  const cat = ledger.categories.find(c => c.id === categoryId) || {};
  const key = merchantParts.glyphKey(choice, cat);
  return <span className="money-ico" style={{ "--c": catColor(ledger, categoryId) }} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: CAT_ICONS[key] }} /></span>;
}

export function merchant(ledger, note, categoryId, imported = true, displayName = "") {
  const m = merchantParts(ledger, note, imported, displayName);
  return { name: m.name, icon: <MerchantIcon ledger={ledger} brand={m.brand} categoryId={categoryId} choice={m.choice} name={m.iconName} /> };
}

export function IconButton({ ledger, note, categoryId }) {
  const m = merchant(ledger, note, categoryId);
  return <button type="button" className="money-icon-pick" data-icon-note={note} data-icon-category={categoryId} aria-label={t(`选择 ${m.name} 的图标`, `Choose icon for ${m.name}`, `Symbol für ${m.name} wählen`)} aria-haspopup="dialog"
    onClick={e => { e.stopPropagation(); openIconPicker(e.currentTarget); }}>{m.icon}</button>;
}

export function TxRow({ ledger, tx }) {
  const peer = tx.transferAccountId && ledger.accounts.find(a => a.id === tx.transferAccountId)?.name;
  const cname = !(tx.transfer || tx.accountTransfer) ? catName(ledger, tx.categoryId)
    : peer ? (tx.amountMinor > 0 ? t(`从 ${peer} 转入`, `From ${peer}`, `Von ${peer}`) : t(`转到 ${peer}`, `To ${peer}`, `An ${peer}`))
    : tx.accountTransfer ? catName(ledger, tx.categoryId) : t("转账", "Transfer", "Umbuchung");
  const mer = merchant(ledger, tx.note, tx.categoryId, tx.source === "import" || !!tx.recurringId, tx.displayName);
  const title = mer.name || cname;
  const group = core().recurringTxGroup(ledger, tx);
  const subscription = !!group;
  const kind = tx.transfer || tx.accountTransfer ? "" : kindLabel(tx);
  const groupLabel = group === "fixed" ? t("固定开销", "Fixed cost", "Fixkosten") : t("订阅", "Subscription", "Abo");
  const isIn = tx.amountMinor > 0;
  const disp = money(Math.abs(tx.originalCurrency ? tx.originalAmountMinor : tx.amountMinor), tx.originalCurrency || tx.currency);
  const open = () => openEditSheet(tx.id);
  return (
    <li className="money-tx money-tx--calm" data-id={tx.id} data-tx-row="" tabIndex={0} role="button" onClick={open} onKeyDown={onKey(open)}>
      {mer.icon}
      <span className="money-tx-body"><strong>{title}</strong>{title !== cname || subscription || kind ? <span className="money-tx-sub">{kind || cname}{subscription ? ` · ${groupLabel}` : ""}</span> : null}</span>
      <span className={`money-tx-amt money-num ${isIn ? "in" : ""}`}>{isIn ? `+${disp}` : `−${disp}`}</span>
    </li>
  );
}

function Header({ ym, isCurrent }) {
  const go = d => { resetDrill(); const ym0 = today().slice(0, 7); navNow().setMonth(d === 0 ? ym0 : core().shiftYm(navNow().month, d)); };
  return (
    <header className="money-head">
      <div><span className="kicker">{t("每一笔，都知道去了哪里", "Every euro, accounted for", "Jeder Euro, nachvollziehbar")}</span>
        <h1 className="money-title">{monthLabel(ym)}</h1>
        <p className="money-lede">{t("收入、支出与固定开销，一屏看清；点任意类别或日期查看明细。", "Income, spending and fixed costs at a glance — tap any category or day for details.", "Einnahmen, Ausgaben und Fixkosten auf einen Blick – Kategorie oder Tag antippen für Details.")}</p></div>
      <div className="money-head-actions">
        <div className="money-nav"><button className="icon-button" type="button" data-month="-1" aria-label={t("上个月", "Previous month", "Vormonat")} onClick={() => go(-1)}>‹</button><button className="secondary-button" type="button" data-month="0" aria-current={isCurrent ? "true" : undefined} onClick={() => go(0)}>{t("本月", "This month", "Dieser Monat")}</button><button className="icon-button" type="button" data-month="1" disabled={isCurrent} aria-label={t("下个月", "Next month", "Nächster Monat")} onClick={() => go(1)}>›</button></div>
        <button className="secondary-button money-settings-btn" type="button" data-money-settings="" onClick={() => openSettingsSheet()}>{t("设置", "Settings", "Einstellungen")}</button>
        <button className="secondary-button money-import-hd" type="button" data-money-import="" onClick={() => openImportWizard()}>{t("导入银行账单", "Import bank statement", "Kontoauszug importieren")}</button>
        <button className="primary-button money-add" type="button" data-money-add="" onClick={() => openSheet()}>＋ {t("记一笔", "Add entry", "Eintrag")}</button>
      </div>
      <PageArt name="today-quick-ledger" />
    </header>
  );
}

export function AccountChips({ ledger }) {
  const accounts = core().moneyAccounts(ledger);
  if (accounts.length < 2) return null;
  const selected = selectedAccounts(ledger);
  const pick = id => {
    if (!id) ui.accountIds = null;
    else {
      const ids = new Set(ui.accountIds || []);
      if (ids.has(id)) ids.delete(id); else ids.add(id);
      ui.accountIds = ids.size ? [...ids] : null;
    }
    setPref(ACCOUNT_FILTER_KEY, JSON.stringify(ui.accountIds)); // private mode: false, the session keeps the choice
    render();
  };
  const chip = (id, label, on) => <button key={id} type="button" className="money-chip-toggle" style={{ "--c": "var(--desk-accent)" }} data-money-account={id} aria-pressed={on} onClick={() => pick(id)}>{label}</button>;
  return (
    <div className="money-filter-chips" role="group" aria-label={t("账户", "Accounts", "Konten")}>
      {chip("", t("全部账户", "All accounts", "Alle Konten"), !selected)}
      {accounts.map(a => chip(a.id, a.name, !!selected?.includes(a.id)))}
    </div>
  );
}

function ReviewEntry({ ledger }) {
  const n = reviewCount(ledger);
  const summary = ui.importSummary;
  const open = () => { ui.reviewApply = null; ui.reviewEarlier = false; openReviewSheet(); };
  const undo = () => {
    const B = bank();
    if (!B) return;
    const res = B.undoImport(ledgerState(), summary.batchId);
    if (res.undone) {
      ui.importSummary = null;
      commit(res.ledger);
      ctxNow().toast?.(t("已撤销该次导入", "That import was undone", "Import rückgängig gemacht"));
      render();
    }
  };
  return (
    <div className="money-review-entry"><button type="button" className="secondary-button" data-money-review="" onClick={open}>{reviewLabel(n)}</button>
      {summary ? <span className="money-hint">{t(`已导入 ${summary.n} 笔`, `Imported ${summary.n} entries`, `${summary.n} Buchungen importiert`)} · <button type="button" className="money-link" data-import-undo={summary.batchId} onClick={undo}>{t("撤销", "Undo", "Rückgängig")}</button>{n ? <> · <button type="button" className="money-link" data-money-review="" onClick={open}>{reviewLabel(n)}</button></> : null}</span> : null}</div>
  );
}

function Delta({ cur, prev, goodWhenDown }) {
  if (!prev) return <span className="money-delta">{t("上月无数据", "No data last month", "Kein Vormonat")}</span>;
  // Amounts, not %: a percent change of a negative net (or from a tiny base) reads as nonsense like "-173%".
  const diff = cur - prev;
  if (Math.abs(diff) < 100) return <span className="money-delta">{t("与上月持平", "Same as last month", "Wie im Vormonat")}</span>;
  const up = diff > 0;
  return <span className="money-delta"><b className={up === goodWhenDown ? "up" : "down"}>{up ? "+" : "−"}{money(Math.abs(diff), null, 0)}</b> {t("比上月", "vs last month", "ggü. Vormonat")}</span>;
}

function Overview({ ledger, mm, prev, ym, coverageLedger }) {
  const net = mm.incomeMinor - mm.expenseMinor;
  const budget = ledger.settings.monthlyBudgetMinor;
  const coverage = core().moneyCoverage(ledger);
  const monthEndDate = `${ym}-${String(mm.days.length).padStart(2, "0")}`;
  const now = today();
  const comparable = coverage.months.includes(ym) && coverage.months.includes(core().shiftYm(ym, -1)) && coverage.start <= `${core().shiftYm(ym, -1)}-01`
    && coverage.end >= monthEndDate && monthEndDate < now;
  let budgetBox = null;
  if (budget > 0) {
    const { used, left } = budgetUse(budget, mm.variableMinor);
    const pace = now.startsWith(ym) ? Number(now.slice(8, 10)) / mm.days.length : (now > ym ? 1 : 0);
    budgetBox = (
      <div className="money-budget">
        <div className={`money-budget-track ${used > 1 ? "is-over" : ""}`}><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, used)).toFixed(3)})` }}></i><s style={{ left: `${(pace * 100).toFixed(1)}%` }}></s></div>
        <div className="money-budget-meta"><span>{left >= 0
          ? t(<>可变支出预算 {money(budget, null, 0)}，还剩 <b>{money(left, null, 0)}</b></>, <>Variable budget {money(budget, null, 0)}, <b>{money(left, null, 0)}</b> left</>, <>Budget {money(budget, null, 0)}, noch <b>{money(left, null, 0)}</b></>)
          : t(<>已超出预算 <b>{money(-left, null, 0)}</b></>, <><b>{money(-left, null, 0)}</b> over budget</>, <><b>{money(-left, null, 0)}</b> über Budget</>)}</span><span>{t(`已用 ${Math.round(used * 100)}% · 时间过去 ${Math.round(pace * 100)}%`, `${Math.round(used * 100)}% used · ${Math.round(pace * 100)}% of month`, `${Math.round(used * 100)} % genutzt · ${Math.round(pace * 100)} % des Monats`)}</span></div>
      </div>
    );
  }
  const gaps = ym < now.slice(0, 7) ? ledger.accounts.filter(a => a.kind !== "cash").flatMap(a => {
    const dates = ledger.transactions.filter(tx => tx.accountId === a.id && tx.source === "import" && tx.currency === ledger.settings.defaultCurrency).map(tx => tx.date).sort();
    if (!dates.length || (dates[0] <= `${ym}-01` && dates.at(-1) >= monthEndDate)) return [];
    return [{ a, first: dates[0], last: dates.at(-1) }];
  }) : [];
  const stat = kind => ({ className: "money-stat-hit", "data-list-kind": kind, role: "button", tabIndex: 0, onClick: () => setMode(kind), onKeyDown: onKey(() => setMode(kind)) });
  const nav = navNow();
  return (
    <article className="module-card money-card" data-module="money-overview">
      <header className="module-header"><div><span className="kicker">{t("本月概览", "This month", "Monatsüberblick")}</span><h3 className="module-title">{t("这个月，钱是怎么流动的", "How money moved this month", "So floss das Geld diesen Monat")}</h3></div></header>
      <dl className="money-overview">
        <div><dt>{t("结余", "Net", "Saldo")}</dt><dd className="money-num">{money(net)}</dd>{comparable ? <Delta cur={net} prev={prev.incomeMinor - prev.expenseMinor} goodWhenDown={false} /> : null}</div>
        <div {...stat("income")}><dt>{t("收入", "Income", "Einnahmen")}</dt><dd className="money-num">{money(mm.incomeMinor)}</dd>{comparable ? <Delta cur={mm.incomeMinor} prev={prev.incomeMinor} goodWhenDown={false} /> : null}<span className="money-split" data-income-split=""><span data-income-kind="fixed">{t("固定收入", "Fixed income", "Feste Einnahmen")} {money(mm.fixedIncomeMinor)}</span><br /><span data-income-kind="other">{t("其他收入", "Other income", "Sonstige Einnahmen")} {money(mm.otherIncomeMinor)}</span></span></div>
        <div {...stat("expense")}><dt>{mm.expenseMinor < 0 ? t("净退款", "Net refunds", "Nettoerstattungen") : t("总支出", "Total spending", "Ausgaben gesamt")}</dt><dd className="money-num">{money(Math.abs(mm.expenseMinor))}</dd>{comparable ? <Delta cur={mm.expenseMinor} prev={prev.expenseMinor} goodWhenDown={true} /> : null}{" "}
          <span className="money-split">{t(`固定与订阅 ${money(mm.fixedMinor)}`, `Fixed & subscriptions ${money(mm.fixedMinor)}`, `Fixkosten & Abos ${money(mm.fixedMinor)}`)}</span><span className="money-split">{t(`其他消费 ${money(mm.variableMinor)}`, `Other purchases ${money(mm.variableMinor)}`, `Sonstige Käufe ${money(mm.variableMinor)}`)}</span>{mm.refundMinor > 0 ? <span className="money-split">{t("退款", "Refunds", "Erstattungen")} −{money(mm.refundMinor)}</span> : null}</div>
      </dl>
      {budgetBox}
      {gaps.map(({ a, first, last: end }) => <p key={a.id} className="money-coverage">{t(
        `${a.name} 的导入记录范围为 ${first} 至 ${end}，未覆盖所选整月；这里仅统计已记录金额。`,
        `${a.name} imports cover ${first} to ${end}, not the whole selected month; totals reflect recorded entries.`,
        `${a.name}: Importierte Einträge von ${first} bis ${end} decken den gewählten Monat nicht vollständig ab; Summen zeigen erfasste Einträge.`)}</p>)}
      {(bank()?.missingCardStatements(coverageLedger) || []).filter(g => nav.month >= g.start && nav.month <= g.end).map(g => <p key={`${g.name}|${g.start}`} className="money-coverage" role="status">{t(`${g.name}：${g.start} 至 ${g.end} 的账单没导入，这些月的还款暂按支出计。`, `${g.name}: statements for ${g.start} to ${g.end} are missing; repayments in those months count as spending for now.`, `${g.name}: Auszüge von ${g.start} bis ${g.end} fehlen; Rückzahlungen dieser Monate zählen vorläufig als Ausgaben.`)} <button type="button" className="money-link" data-money-import="" onClick={() => openImportWizard()}>{t("导入账单 →", "Import statements →", "Auszüge importieren →")}</button></p>)}
    </article>
  );
}

function drill(id) {
  ui.listKind = ui.categoryMode === "income" ? "income" : "expense";
  ui.drill = id;
  ui.scrollList = window.matchMedia("(max-width: 650px)").matches;
  render();
}

function chartDrill(ledger, id) {
  ui.chartDrill = id;
  const cat = ledger.categories.find(c => c.id === id);
  if (cat?.isGroup && !ui.drill) ui.drill = id;
  render();
}

function CatBar({ ledger, c, i, max, total }) {
  if (!c.payers && c.amountMinor <= 0) return <li className="money-refund-row"><button type="button" className="money-cat-row" data-drill={c.categoryId} onClick={() => drill(c.categoryId)}><span className="money-cat-name">{catName(ledger, c.categoryId)}</span><span className="money-refund-amount money-num">{t("退款", "Refunds", "Erstattung")} {money(-c.amountMinor)}</span></button></li>;
  const cat = ledger.categories.find(x => x.id === c.categoryId);
  const share = total > 0 && c.amountMinor >= 0 && c.amountMinor <= total ? `${Math.round(c.amountMinor / total * 100)}%` : "—";
  const chev = !c.payers && cat?.isGroup
    ? <span role="button" tabIndex={0} className="money-chev" data-chart-drill={c.categoryId} aria-label={t("子类别", "Subcategories", "Unterkategorien")} onClick={e => { e.stopPropagation(); chartDrill(ledger, c.categoryId); }}>›</span>
    : <span className="chev-spacer" aria-hidden="true"></span>;
  return (
    <li><button className={`money-cat-row${ui.drill === c.categoryId ? " is-on" : ""}`} type="button" data-drill={c.categoryId} data-idx={i} style={{ "--c": catColor(ledger, c.categoryId) }} onClick={() => drill(c.categoryId)}>
      <span className="money-cat-name"><i className="money-dot"></i>{catName(ledger, c.categoryId)}{c.payers?.length ? <small>{c.payers.slice(0, 3).map(p => `${p.name} · ${money(p.amountMinor)}`).join(" · ")}</small> : null}</span>
      <span className="money-cat-bar"><i style={{ width: c.amountMinor > 0 ? `max(6px, ${(Math.min(1, c.amountMinor / Math.max(1, max)) * 100).toFixed(3)}%)` : "0" }}></i></span>
      <span className="amt money-num">{money(c.amountMinor)}</span>
      <span className="pct money-num">{share}</span>
      {chev}</button></li>
  );
}

function CategoryFace({ ledger, mm, mode }) {
  const income = mode === "income";
  const spending = core().spendingBreakdown(ledger, mm.categories);
  const rolled = income ? core().incomeBreakdown(ledger, mm.ym) : spending.categories;
  const total = income ? mm.incomeMinor : spending.positiveMinor;
  const chartGroup = !income && ledger.categories.find(c => c.id === ui.chartDrill && c.isGroup);
  const cats = chartGroup
    ? mm.categories.filter(c => ledger.categories.find(x => x.id === c.categoryId)?.parentId === chartGroup.id).sort((a, b) => b.amountMinor - a.amountMinor)
    : rolled;
  const top = cats.find(c => c.amountMinor > 0);
  const title = !top
    ? (income ? t("这个月还没有收入", "No income yet this month", "Noch keine Einnahmen") : t("这个月还没有支出", "No spending yet this month", "Noch keine Ausgaben"))
    : chartGroup
      ? catName(ledger, chartGroup.id)
      : income ? t(`收入来自 ${cats.length} 个类别，${catName(ledger, top.categoryId)}最多`, `Income from ${cats.length} categories, ${catName(ledger, top.categoryId)} leads`, `Einnahmen aus ${cats.length} Kategorien, ${catName(ledger, top.categoryId)} vorn`) : t(`${cats.length} 个类别，${catName(ledger, top.categoryId)}占得最多`, `${cats.length} categories, ${catName(ledger, top.categoryId)} leads`, `${cats.length} Kategorien, ${catName(ledger, top.categoryId)} vorn`);
  const max = cats[0]?.amountMinor || 1;
  let body;
  if (chartGroup) {
    const sum = cats.reduce((s, c) => s + c.amountMinor, 0);
    body = (
      <div key="drill" className="money-drill" style={{ "--c": catColor(ledger, chartGroup.id) }}>
        <div className="money-drill-head">
          <button className="secondary-button money-back" type="button" data-chart-drill-back="" onClick={() => { ui.chartDrill = ""; render(); }}>‹ {t("全部分组", "All groups", "Alle Gruppen")}</button>
          <div><h4>{catName(ledger, chartGroup.id)}</h4><p>{sum < 0 ? `${t("净退款", "Net refunds", "Nettoerstattungen")} ${money(-sum)}` : money(sum)} · {total > 0 && sum >= 0 && sum <= total ? `${Math.round(sum / total * 100)}%` : "—"}</p></div>
        </div>
        <ul className="money-cat-list money-cat-list--dim">{cats.map((c, i) => <CatBar key={c.categoryId} ledger={ledger} c={c} i={i} max={max} total={sum} />)}</ul>
      </div>
    );
  } else {
    body = cats.length ? (
      <div key="layout" className="money-cat-layout">
        <div className="money-donut" id={`moneyDonut-${mode}`} role="img" aria-label={title}></div>
        <ul className={`money-cat-list${ui.drill ? " money-cat-list--dim" : ""}`}>{cats.map((c, i) => <CatBar key={c.categoryId} ledger={ledger} c={c} i={i} max={max} total={total} />)}</ul>
      </div>
    ) : <p className="money-empty">{t("记下第一笔后，这里会显示每个类别的占比。", "Add an entry to see where money goes.", "Nach dem ersten Eintrag siehst du hier die Verteilung.")}</p>;
  }
  const hidden = ui.categoryMode !== mode;
  return (
    <section className={`money-category-face money-category-face--${mode}`} data-category-face={mode} aria-hidden={String(hidden)} inert={hidden}>
      <header className="module-header"><div><span className="kicker">{income ? t("收入构成", "Where it came from", "Woher es kam") : t("支出构成", "Where it went", "Wohin es ging")}</span><h3 className="module-title">{title}</h3></div></header>
      {body}{income && mm.refundMinor > 0 ? <p className="money-hint">{t(`另有退款 ${money(mm.refundMinor)}，已从支出中扣除`, `Also refunded ${money(mm.refundMinor)}, already deducted from spending`, `Zusätzlich ${money(mm.refundMinor)} erstattet, bereits von den Ausgaben abgezogen`)}</p> : null}
    </section>
  );
}

function Categories({ ledger, mm }) {
  return (
    <article className="module-card money-card" data-module="money-categories">
      <div className="money-category-switch" role="group" aria-label={t("收支构成", "Breakdown", "Verteilung")}>{["expense", "income"].map(mode => <button key={mode} type="button" className="secondary-button" data-category-mode={mode} aria-pressed={ui.categoryMode === mode} onClick={() => setMode(mode)}>{mode === "income" ? t("收入", "Income", "Einnahmen") : t("支出", "Spending", "Ausgaben")}</button>)}</div>
      <div className={`money-category-flip${ui.categoryMode === "income" ? " is-income" : ""}`}><CategoryFace ledger={ledger} mm={mm} mode="expense" /><CategoryFace ledger={ledger} mm={mm} mode="income" /></div>
    </article>
  );
}

/** Monthly trend as two lines (spending, income). Each month column draws its own segment, so the strip can scroll. */
function MonthChart({ history, ym, format, axisFormat, t = tt, review = false, onPick }) {
  const months = history.months;
  const hi = Math.max(100, ...months.flatMap(m => [m.expenseMinor, m.incomeMinor]));
  const y = v => (hi - Math.max(0, v)) / hi * 100; // svg y, 0 = top
  const spendLabel = t("支出（已扣退款）", "Spending (net of refunds)", "Ausgaben (abzüglich Erstattungen)");
  const incomeLabel = t("收入", "Income", "Einnahmen");
  const seg = (i, key, cls) => {
    const v = Math.max(0, months[i][key]);
    const prev = !months[i - 1] || months[i - 1].hasData === false ? undefined : Math.max(0, months[i - 1][key]);
    const next = !months[i + 1] || months[i + 1].hasData === false ? undefined : Math.max(0, months[i + 1][key]);
    const d = `${prev === undefined ? `M50 ${y(v).toFixed(2)}` : `M0 ${y((prev + v) / 2).toFixed(2)} L50 ${y(v).toFixed(2)}`}${next === undefined ? "" : ` L100 ${y((v + next) / 2).toFixed(2)}`}`;
    return <path className={cls} d={d} vectorEffect="non-scaling-stroke" />;
  };
  const dot = (v, cls) => <i className={`money-trend-dot ${cls}`} style={{ bottom: `${(100 - y(v)).toFixed(2)}%` }}></i>;
  const incomplete = m => m.complete === false && !m.running;
  const pick = onPick || (month => { resetDrill(); navNow().setMonth(month); });
  return (
    <>
      <p className="money-history-legend"><span><i className="money-dot" style={{ background: "var(--cat-4)" }}></i>{spendLabel}</span><span><i className="money-dot" style={{ background: "var(--cat-1)" }}></i>{incomeLabel}</span></p>
      <div className="money-month-plot"><span className="money-month-axis"><span>{axisFormat(hi)}</span><span>{axisFormat(0)}</span></span>
        <div className="money-history-months" aria-label={t("月份", "Month", "Monat")}>{months.map((m, i) => {
          const label = `${m.ym}${incomplete(m) ? ` · ${t("记录不完整", "Incomplete records", "Unvollständige Einträge")}` : m.running ? ` · ${t("进行中", "Running", "Laufend")}` : ""} · ${m.expenseMinor < 0 ? t("净退款", "Net refunds", "Nettoerstattungen") : spendLabel}: ${format(Math.abs(m.expenseMinor))} · ${incomeLabel}: ${format(m.incomeMinor)}`;
          return <button key={m.ym} type="button" className="money-history-month" {...{ [review ? "data-review-money-month" : "data-history-month"]: m.ym }} aria-current={String(m.ym === ym)} aria-label={label} title={label} onClick={() => pick(m.ym)}><span className="money-history-pair">{m.hasData === false ? null : <><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{seg(i, "incomeMinor", "income")}{seg(i, "expenseMinor", "spend")}</svg>{dot(m.incomeMinor, "income")}{dot(m.expenseMinor, "spend")}</>}</span>{m.ym.slice(5)}{incomplete(m) ? "*" : ""}{i === 0 || m.ym.endsWith("-01") ? <small>{m.ym.slice(0, 4)}</small> : null}</button>;
        })}</div></div>{months.some(m => m.running) ? <p className="money-hint">{t("本月进行中，不参与月均。", "Current month is running and excluded from averages.", "Der laufende Monat zählt nicht zum Durchschnitt.")}</p> : null}{months.some(incomplete) ? <p className="money-hint">{t("* 记录不完整；图表显示已记录金额，缺失月份不连线，也不参与平均。", "* Incomplete records: recorded amounts only; missing months have gaps and are excluded from averages.", "* Unvollständige Einträge: nur erfasste Beträge; fehlende Monate haben Lücken und zählen nicht zum Durchschnitt.")}</p> : null}
    </>
  );
}

function History({ ledger, history }) {
  if (!history.months.length) return null;
  const years = [...new Set(ledger.transactions.map(tx => tx.date.slice(0, 4)).concat(today().slice(0, 4)))].sort().reverse();
  return (
    <article className="module-card money-card money-history" data-module="money-history">
      <header className="module-header"><div><span className="kicker">{t("历史总览", "History", "Verlauf")}</span><h3 className="module-title">{history.startMonth} — {history.endMonth}</h3></div>
        <select className="money-select money-history-range" data-history-range="" aria-label={t("选择时间范围", "Choose range", "Zeitraum wählen")} value={historyYear()}
          onChange={e => { setPref(HISTORY_YEAR_KEY, e.target.value); render(); }}>{years.map(y => <option key={y} value={y}>{y}</option>)}<option value="12">{t("近 12 个月", "Last 12 months", "Letzte 12 Monate")}</option></select></header>
      <MonthChart history={history} ym={navNow().month} format={v => money(v)} axisFormat={v => money(v, null, 0)} />
    </article>
  );
}

function moveRecurring(id, group) {
  const stored = ledgerState();
  const item = [...core().subscriptionSources(stored), ...core().detectRecurringCandidates(stored, { months: 3, today: today() })].find(r => r.id === id);
  if (!item) return;
  commit(core().setRecurringGroup(stored, item, group));
  render();
  document.querySelector(`[data-recurring-move="${CSS.escape(item.id)}"]`)?.focus();
}

function dismissCandidate(key) {
  const l = ledgerState();
  const set = new Set(l.meta.dismissedRecurringKeys || []);
  set.add(key);
  l.meta.dismissedRecurringKeys = [...set];
  commit(l);
  render();
}

export function FixedCards({ ledger, reconciliation }) {
  const recs = reconciliation.items;
  const sumBy = (items, amount) => {
    const totals = new Map();
    items.forEach(r => totals.set(r.currency, (totals.get(r.currency) || 0) + amount(r)));
    return [...totals].map(([currency, value]) => money(value, currency)).join(" · ");
  };
  const combinedEstimate = sumBy(recs, r => r.configuredMinor);
  const now = today();
  const nav = navNow();
  const candidates = core().detectRecurringCandidates(ledger, { months: 3, today: now });
  const moveControl = (item, group) => {
    const to = group === "fixed" ? "subscription" : "fixed";
    return <button type="button" className="money-link money-group-move" data-recurring-move={item.id} data-recurring-group={to} aria-label={t(`移动 ${item.label || item.note} 到${group === "fixed" ? "订阅" : "固定开销"}`, `Move ${item.label || item.note} to ${group === "fixed" ? "subscriptions" : "fixed costs"}`, `${item.label || item.note} zu ${group === "fixed" ? "Abos" : "Fixkosten"} verschieben`)}
      onClick={() => moveRecurring(item.id, to)}>{group === "fixed" ? t("移至订阅", "To subscriptions", "Zu Abos") : t("移至固定", "To fixed costs", "Zu Fixkosten")}</button>;
  };
  const nameAndKind = (item, withIcon = true) => {
    const m = merchant(ledger, item.label || item.note, item.categoryId);
    return <>{withIcon ? <IconButton ledger={ledger} note={item.note || item.label} categoryId={item.categoryId} /> : null}<span className="money-recurring-name"><strong>{m.name || catName(ledger, item.categoryId)}</strong><small>{kindLabel(item, ledger) || catName(ledger, item.categoryId)}</small></span></>;
  };
  const due = r => {
    if (r.actualMinor > 0) return money(r.actualMinor, r.currency);
    const next = nav.month === now.slice(0, 7) ? nextDue(r, now) : "";
    return next?.startsWith(nav.month) ? t(`${Number(next.slice(8))} 日到期`, `Due on ${Number(next.slice(8))}`, `Fällig am ${Number(next.slice(8))}.`) : t("本月未扣", "Not charged this month", "Diesen Monat nicht abgebucht");
  };
  return ["fixed", "subscription"].map(group => {
    const fixed = group === "fixed";
    const confirmed = recs.filter(r => r.group === group);
    const cands = candidates.filter(r => core().recurringGroup(ledger, r) === group);
    const total = sumBy(confirmed, r => r.configuredMinor);
    return (
      <article key={group} className="module-card money-card" data-module={fixed ? "money-fixed" : "money-subscriptions"}>
        <header className="module-header"><div><span className="kicker">{fixed ? t("每月必付", "Monthly essentials", "Monatlich notwendig") : t("可取消或暂停", "Cancel or pause", "Kündbar oder pausierbar")}</span><h3 className="module-title">{fixed ? t("固定开销", "Fixed costs", "Fixkosten") : t("订阅", "Subscriptions", "Abos")}</h3></div><button type="button" className="money-link" data-money-settings="" onClick={() => openSettingsSheet()}>{t("管理", "Manage", "Verwalten")}</button></header>
        <p className="money-hint">{t("所选月份实际扣款；约定金额不同时另列。", "Actual charges in the selected month; configured amounts shown when different.", "Tatsächliche Abbuchungen im gewählten Monat; abweichende vereinbarte Beträge stehen separat.")}</p>
        <div className="money-fixed-rows">{confirmed.map(r => <div key={r.id} className="money-fixed-row" style={{ "--c": catColor(ledger, r.categoryId) }}><IconButton ledger={ledger} note={r.note || r.label} categoryId={r.categoryId} />
          <button type="button" className={`money-fixed-open${fixed ? "" : " money-sub"}`} {...(r.actualOnly ? { "data-fixed-tx": r.transactionIds[0] } : { "data-recurring-id": r.id })}
            onClick={() => (r.actualOnly ? openEditSheet(r.transactionIds[0]) : openRecurringSheet(r.id))}>{nameAndKind(r, false)}<span className="money-fixed-amount"><span className={`money-num${r.actualMinor > 0 ? "" : " is-pending"}`}>{due(r)}</span>{!r.actualOnly && r.actualMinor !== -r.amountMinor ? <small>{t("约定", "Configured", "Vereinbart")} {money(-r.amountMinor, r.currency)}{r.cadence === "weekly" ? t(" / 周", " / week", " / Woche") : t(" / 月", " / month", " / Monat")}</small> : null}</span></button>{r.actualOnly ? null : moveControl(r, group)}</div>)}</div>
        {!confirmed.length ? <p className="money-empty">{t("尚无已确认项目", "No confirmed items yet", "Noch keine bestätigten Posten")}</p> : null}
        <p className="money-sub-total"><span>{fixed ? t("固定开销已扣", "Fixed costs charged", "Fixkosten abgebucht") : t("订阅已扣", "Subscriptions charged", "Abos abgebucht")} {money(confirmed.reduce((sum, r) => sum + r.actualMinor, 0))} · {t("每月约", "Monthly estimate", "Monatlich ca.")} {total || money(0)}</span></p>
        {fixed ? <p className="money-sub-total" data-fixed-reconciliation=""><span>{t("固定与订阅", "Fixed & subscriptions", "Fixkosten & Abos")} · {t("本月已扣", "Charged this month", "Diesen Monat abgebucht")} {money(reconciliation.actualMinor)} · {t("每月约", "Monthly estimate", "Monatlich ca.")} {combinedEstimate || money(0)}</span></p> : null}
        {cands.length ? <div className="money-cand-block"><h4 className="money-cand-title">{fixed ? t("固定开销 · 待确认", "Fixed costs · To confirm", "Fixkosten · Zu bestätigen") : t("订阅 · 待确认", "Subscriptions · To confirm", "Abos · Zu bestätigen")}</h4><ul className="money-cand-list">{cands.map(c => <li key={c.id} className="money-cand">{nameAndKind(c)}<span className="money-num">{money(-c.amountMinor, c.currency)}</span><span className="money-cand-actions"><button type="button" className="secondary-button" data-cand-add={c.id} onClick={() => addRecurringFromCandidate(c.id)}>{t("确认", "Confirm", "Bestätigen")}</button><button type="button" className="money-link" data-cand-dismiss={c.id} onClick={() => dismissCandidate(c.id)}>{t("忽略", "Dismiss", "Ignorieren")}</button>{moveControl(c, group)}</span></li>)}</ul>{cands.length > 1 ? <p className="money-sub-total"><span>{fixed ? t("可能的固定开销合计", "Possible fixed costs total", "Mögliche Fixkosten gesamt") : t("可能的订阅合计", "Possible subscriptions total", "Mögliche Abos gesamt")}</span><b className="money-num">{sumBy(cands, c => -c.amountMinor)}</b></p> : null}</div> : null}
      </article>
    );
  });
}

/** Filter bar keeps a native select. Groups are optgroup labels; leaves are the options. */
function CategoryOptions({ ledger }) {
  const block = (label, rows) => rows.length ? <optgroup key={label} label={label}>{rows.map(c => <option key={c.id} value={c.id}>{catName(ledger, c.id)}</option>)}</optgroup> : null;
  const leaves = ledger.categories.filter(c => !c.archived && !c.isGroup);
  const used = new Set();
  const groups = ledger.categories.filter(c => c.isGroup && !c.archived).map(g => {
    const kids = leaves.filter(c => c.parentId === g.id);
    kids.forEach(c => used.add(c.id));
    return block(catName(ledger, g.id), kids);
  });
  return <><option value="">{t("全部类别", "All categories", "Alle Kategorien")}</option>{groups}{block(t("其他支出", "Other spending", "Weitere Ausgaben"), leaves.filter(c => c.kind === "expense" && !used.has(c.id)))}{block(t("收入", "Income", "Einnahmen"), leaves.filter(c => c.kind === "income"))}</>;
}

let searchTimer = 0;
function List({ ledger, ym }) {
  const search = useRef(null);
  const f = ui.filters;
  // Uncontrolled search box (typing re-renders after a pause); follow resets such as Escape.
  useLayoutEffect(() => { if (search.current && search.current.value !== f.search) search.current.value = f.search; });
  const groupsAll = core().filterMoneyRows(ledger, ym, listFilterOpts(ledger));
  // Collapsed: 7 days and at most ~120 rows, so one day with hundreds of imports still opens quickly (M4-29).
  const groups = ui.listExpanded ? groupsAll : (() => {
    const out = []; let budget = 120;
    for (const g of groupsAll.slice(0, 7)) {
      if (budget <= 0) break;
      out.push(g.rows.length > budget ? { ...g, rows: g.rows.slice(0, budget) } : g);
      budget -= g.rows.length;
    }
    return out;
  })();
  const listCut = !ui.listExpanded && (groupsAll.length > groups.length || groups.some((g, i) => g.rows.length < groupsAll[i].rows.length));
  const rows = groupsAll.flatMap(g => g.rows);
  const count = rows.length;
  const spend = rows.filter(tx => tx.currency === ledger.settings.defaultCurrency && core().isExpenseTx(ledger, tx)).reduce((s, tx) => s - tx.amountMinor, 0);
  const income = rows.filter(tx => tx.currency === ledger.settings.defaultCurrency && !tx.transfer && !core().isExpenseTx(ledger, tx)).reduce((s, tx) => s + tx.amountMinor, 0);
  const chips = listFilterChips(ledger);
  let head = count ? t(`${count} 笔记录`, count === 1 ? "1 entry" : `${count} entries`, count === 1 ? "1 Eintrag" : `${count} Einträge`) : t("全部记录", "All entries", "Alle Einträge");
  if (ui.drill) head = `${catName(ledger, ui.drill)} · ${t(`${count} 笔`, count === 1 ? "1 entry" : `${count} entries`, count === 1 ? "1 Eintrag" : `${count} Einträge`)} · ${(spend < 0 ? `${t("净退款", "Net refunds", "Nettoerstattungen")} ${money(-spend)}` : money(spend || income))}`;
  const currencies = [...new Set(core().transactionsInMonth(ledger, ym).map(tx => tx.originalCurrency || tx.currency))];
  const setFilter = key => e => { ui.filters[key] = e.target.value; render(); };
  const all = t("全部", "All", "Alle");
  const pop = ui.filterOpen ? (
    <div className="money-filter-pop" role="dialog" aria-label={t("筛选", "Filter", "Filter")}>
      <label className="money-field"><span>{t("类别", "Category", "Kategorie")}</span><select className="money-select" data-filter="categoryId" value={f.categoryId} onChange={setFilter("categoryId")}><CategoryOptions ledger={ledger} /></select></label>
      <label className="money-field"><span>{t("币种", "Currency", "Währung")}</span><select className="money-select" data-filter="currency" value={f.currency} onChange={setFilter("currency")}><option value="">{all}</option>{currencies.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
      <label className="money-field"><span>{t("来源", "Source", "Quelle")}</span><select className="money-select" data-filter="source" value={f.source} onChange={setFilter("source")}><option value="">{all}</option><option value="manual">{t("手记", "Manual", "Manuell")}</option><option value="import">{t("导入", "Imported", "Importiert")}</option></select></label>
      <button type="button" className="primary-button money-filter-done" data-filter-close="" onClick={() => { ui.filterOpen = false; render(); }}>{t("完成", "Done", "Fertig")}</button></div>
  ) : null;
  return (
    <article className="module-card money-card" data-module="money-list" id="moneyListCard">
      <header className="module-header"><div><span className="kicker">{t("全部记录", "All entries", "Alle Einträge")}</span><h3 className="module-title">{head}</h3></div></header>
      <div className="money-filters money-filters--calm">
        <input ref={search} className="money-input money-search" type="search" data-filter="search" defaultValue={f.search} placeholder={t("搜索", "Search", "Suche")} aria-label={t("搜索", "Search", "Suche")}
          onChange={e => { ui.filters.search = e.target.value; clearTimeout(searchTimer); if (!e.nativeEvent.isComposing) searchTimer = setTimeout(render, 180); }}
          onCompositionEnd={e => { ui.filters.search = e.currentTarget.value; clearTimeout(searchTimer); searchTimer = setTimeout(render, 180); }} />{/* no redraw mid-IME (pinyin) input (M4-21) */}
        <button className="secondary-button money-filter-btn" type="button" data-filter-open="" aria-expanded={ui.filterOpen} onClick={() => { ui.filterOpen = !ui.filterOpen; render(); }}>{t("筛选", "Filter", "Filter")}</button>
        {pop}
      </div>
      {chips.length ? <div className="money-filter-chips">{chips.map(c => <button key={c.key} type="button" className="money-chip-toggle" data-chip-clear={c.key} onClick={() => { c.clear(); render(); }}>{c.label} ×</button>)}</div> : null}
      {groups.length ? groups.map(g => (
        <section key={g.date} className="money-day-group">
          <h4 className="money-day-cap">{dayHeaderLabel(g.date)}</h4>
          <ul className="money-rows">{g.rows.map(tx => <TxRow key={tx.id} ledger={ledger} tx={tx} />)}</ul>
        </section>
      )) : <p className="money-empty">{chips.length || f.search || Object.values(f).some(Boolean) ? t("没有符合筛选的记录。", "No entries match these filters.", "Keine passenden Einträge.") : t("这个月还没有记录。", "No entries this month.", "Noch keine Einträge in diesem Monat.")}</p>}
      {listCut ? <button className="secondary-button money-list-more" type="button" data-money-list-more="" onClick={() => { ui.listExpanded = true; render(); }}>{t("显示更多", "Show more", "Mehr anzeigen")}</button> : null}
      {/* Totals leave other-currency entries out; say so instead of claiming they were converted (M4-7). */}
      {(() => { const cur = ledger.settings.defaultCurrency || "EUR"; const n = ledger.transactions.filter(tx => tx.date?.startsWith(ym) && (tx.currency || cur) !== cur).length; return n ? <div className="money-list-foot"><span>{t(`${n} 笔外币记录未计入合计`, `${n} entr${n === 1 ? "y" : "ies"} in another currency not included in the totals`, `${n} ${n === 1 ? "Eintrag" : "Einträge"} in anderer Währung nicht in den Summen`)}</span></div> : null; })()}
    </article>
  );
}

export function MoneyPage({ ym, isCurrent, storedLedger, ledger, mm, prev, history }) {
  return (
    <>
      <Header ym={ym} isCurrent={isCurrent} />
      <AccountChips ledger={storedLedger} />
      <ReviewEntry ledger={storedLedger} />
      <div className="money-dashboard">
        <div className="money-dashboard-main">
          <Overview ledger={ledger} mm={mm} prev={prev} ym={ym} coverageLedger={storedLedger} />
          <History ledger={ledger} history={history} />
          <List ledger={ledger} ym={ym} />
        </div>
        <aside className="money-dashboard-side">
          <Categories ledger={ledger} mm={mm} />
          <FixedCards ledger={ledger} reconciliation={mm.fixedCosts} />
        </aside>
      </div>
    </>
  );
}

// Spending bars for the review: one bar per day (this month) or per week (last 3 months), the fixed part
// (rent, subscriptions) drawn darker under the day-to-day part. Hover/title gives the amounts.
function addDays(iso, n) { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function spendBuckets(L, ledger, ym, range, todayIso) {
  const shift = (m, by) => { const [y, mo] = m.split("-").map(Number); const d = new Date(Date.UTC(y, mo - 1 + by, 1)); return d.toISOString().slice(0, 7); };
  const months = range === "3" ? [shift(ym, -2), shift(ym, -1), ym] : [ym];
  const days = months.flatMap(m => L.moneyMonth(ledger, m).days).map(d => ({ ...d, future: d.date > todayIso }));
  if (range !== "3") return days.map(d => ({ key: d.date, label: String(Number(d.date.slice(8))), from: d.date, to: d.date, fixedMinor: d.fixedMinor, variableMinor: d.variableMinor, future: d.future }));
  const weeks = new Map();
  for (const d of days) {
    const wd = (new Date(`${d.date}T12:00:00Z`).getUTCDay() + 6) % 7, monday = addDays(d.date, -wd);
    const w = weeks.get(monday) || { key: monday, from: d.date, to: d.date, fixedMinor: 0, variableMinor: 0, future: true };
    w.to = d.date; w.fixedMinor += d.fixedMinor; w.variableMinor += d.variableMinor; w.future = w.future && d.future;
    weeks.set(monday, w);
  }
  return [...weeks.values()].map(w => ({ ...w, label: `${Number(w.from.slice(5, 7))}/${Number(w.from.slice(8))}` }));
}

function SpendBars({ buckets, format, axisFormat, text, weekly, todayIso }) {
  const total = b => Math.max(0, b.fixedMinor + b.variableMinor);
  const hi = Math.max(100, ...buckets.map(total));
  const fixedLabel = text("固定支出", "Fixed costs", "Fixkosten"), dayLabel = text("日常支出", "Day-to-day", "Alltag");
  const step = weekly ? 1 : Math.ceil(buckets.length / 16);
  return (
    <>
      <p className="money-history-legend"><span><i className="money-dot" style={{ background: "var(--cat-4)" }}></i>{dayLabel}</span><span><i className="money-dot money-dot--fixed"></i>{fixedLabel}</span></p>
      <div className="money-month-plot money-spend-plot"><span className="money-month-axis"><span>{axisFormat(hi)}</span><span>{axisFormat(0)}</span></span>
        <div className="money-spend-bars" data-spend-bars={weekly ? "week" : "day"}>{buckets.map((b, i) => {
          const span = b.from === b.to ? b.from : `${b.from} – ${b.to}`;
          const title = b.future ? span : `${span} · ${format(total(b))}${b.fixedMinor ? ` · ${fixedLabel} ${format(b.fixedMinor)}` : ""}`;
          return (
            <span key={b.key} className={`money-spend-bar${b.future ? " is-future" : ""}${!weekly && b.from === todayIso ? " is-today" : ""}`} title={title} aria-label={title} role="img">
              <span className="money-spend-stack">
                <i className="day" style={{ height: `${Math.max(0, b.variableMinor) / hi * 100}%` }}></i>
                <i className="fixed" style={{ height: `${Math.max(0, b.fixedMinor) / hi * 100}%` }}></i>
              </span>
              <small>{i % step === 0 || i === buckets.length - 1 ? b.label : ""}</small>
            </span>
          );
        })}</div>
      </div>
    </>
  );
}

/** Review page "History analysis": this month day by day (default), the last 3 months week by week, or the whole
 * history month by month, plus the selected month's category comparison (ui/views/ReviewLedgerSummary.jsx). */
export function ReviewAnalysis({ ledger, ym, text, lang, locale, onMonth, todayIso = isoDate(new Date()), initialRange }) {
  const [range, setRange] = useState(() => { const r = initialRange || reviewAnalysis.range; return ["month", "3", "all"].includes(r) ? r : "month"; });
  const strip = useRef(null);
  const L = core(), currency = ledger.settings.defaultCurrency;
  const format = v => L.formatMoney(v, currency, locale);
  const axisFormat = v => L.formatMoney(Math.max(0, v), currency, locale, { maximumFractionDigits: 0, minimumFractionDigits: 0 });
  // Monthly averages in the comparison: last 12 months unless the whole history is shown.
  const avgRange = range === "all" ? "all" : "12";
  const history = L.moneyHistory(ledger, avgRange);
  const mm = L.moneyMonth(ledger, ym);
  const buckets = range === "all" ? null : spendBuckets(L, ledger, ym, range, todayIso);
  const comparison = spendRollup(ledger, L.moneyMonthComparison(ledger, ym, avgRange, { history, month: mm }), ["amountMinor", "averageMinor", "differenceMinor"])
    .filter(c => c.amountMinor !== 0 || (c.averageMinor !== null && c.averageMinor !== 0));
  const showDifference = comparison.some(c => c.differenceMinor !== null);
  const averageText = value => value < 0 ? `${text("退款", "Refund", "Erstattung")} ${format(Math.abs(value))}` : format(value);
  const name = id => L.localizedCategoryName(ledger.categories.find(c => c.id === id), lang);
  // Centre the selected month in the scrolling strip once layout is known.
  useLayoutEffect(() => {
    const el = strip.current?.querySelector(".money-history-months"), selected = el?.querySelector('[aria-current="true"]');
    if (selected) afterRender(() => {
      if (!el.isConnected) return;
      const left = selected.offsetLeft - el.clientWidth / 2;
      return () => { el.scrollLeft = left; };
    });
  }, [ym, range]);
  const cols = [text("类别", "Category", "Kategorie"), text("当月金额", "Month amount", "Monatsbetrag"), text("月均", "Monthly average", "Monatsdurchschnitt"), ...(showDifference ? [text("差额", "Difference", "Differenz")] : [])];
  return (
    <section className="money-review-analysis" ref={strip}>
      <header className="module-header"><div><span className="kicker">{range === "month" ? text("每日支出", "Daily spending", "Tagesausgaben") : range === "3" ? text("每周支出", "Weekly spending", "Wochenausgaben") : text("历史分析", "History analysis", "Verlaufsanalyse")}</span>
        <h3>{range === "month" ? ym : range === "3" ? `${buckets[0].from.slice(0, 7)} — ${ym}` : `${history.startMonth} — ${history.endMonth}`}</h3></div>
        <div className="money-history-ranges" role="group" aria-label={text("分析范围", "Analysis period", "Analysezeitraum")}>{[["month", text("本月每天", "This month", "Dieser Monat")], ["3", text("最近3个月", "Last 3 months", "Letzte 3 Monate")], ["all", text("全部历史", "All time", "Gesamter Zeitraum")]].map(([r, title]) => <button key={r} type="button" className="secondary-button" data-review-money-range={r} aria-pressed={String(range === r)} onClick={() => { reviewAnalysis.range = r; setRange(r); }}>{title}</button>)}</div></header>
      {buckets
        ? <SpendBars buckets={buckets} format={format} axisFormat={axisFormat} text={text} weekly={range === "3"} todayIso={todayIso} />
        : <MonthChart history={history} ym={ym} format={format} axisFormat={axisFormat} t={text} review onPick={month => onMonth?.(month)} />}
      {/* A range change rebuilt the whole block before, closing the comparison; keyed so it still does. */}
      <details key={range} className="money-review-compare"><summary data-review-money-selected="">{`${ym} · ${text("分类对比", "Category comparison", "Kategorievergleich")}`}</summary>
        <p className="money-hint">{text(`月均仅计各账户记录均覆盖的已结束月份（${history.completeMonths} 个月）；缺失或不完整月份不参与平均。`, `Averages use ${history.completeMonths} finished months within every account’s recorded range; missing or partial months are excluded.`, `Durchschnitt aus ${history.completeMonths} abgeschlossenen Monaten im erfassten Zeitraum aller Konten; fehlende oder unvollständige Monate zählen nicht mit.`)}</p>
        <div className="money-comparison-wrap"><table className="money-comparison"><thead><tr>{cols.map(title => <th key={title} scope="col">{title}</th>)}</tr></thead><tbody>{comparison.map(c => <tr key={c.categoryId} data-review-category={c.categoryId}><th scope="row">{name(c.categoryId)}</th><td>{averageText(c.amountMinor)}</td><td>{c.averageMinor === null ? "—" : averageText(c.averageMinor)}</td>{showDifference ? <td>{c.differenceMinor === null ? "—" : `${c.differenceMinor > 0 ? "+" : ""}${format(c.differenceMinor)}`}</td> : null}</tr>)}</tbody></table></div></details>
    </section>
  );
}
