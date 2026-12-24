// Review page "Monthly spending" panel: month totals with spend hint, unposted recurring entries, top category,
// the money analysis block, scatter jump chips, scatter charts and spending insights. Repaints when the old
// review renderer asks (LifeLedgerViews.render("reviewLedger")), i.e. exactly when the rest of the page does.
// The panel is keyed per render, so the old helpers that still draw the scatter charts and the money analysis
// into containers owned here always start from fresh containers (as the old innerHTML rebuild did).
import { pageState } from "../page.js";
import React, { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { dataReady, readData, useViewTick } from "../data-store.js";
import { HairlineEmpty } from "../kit/HairlineEmpty.jsx";
import { RawSvg } from "../kit/RawSvg.jsx";
import { disconnectReviewScatterJumpSpy, bindReviewScatterDotTips, bindReviewScatterJumpSpy, scrollToLedgerRecurringDue, buildLedgerMonthDailyRows, openLedgerForReviewMonth, tryFocusPendingReviewScatter, runWhenIdle } from "../review-helpers.js";
import { languageText } from "../i18n.js";
import { parseDate, monthKey } from "../../core/model.js";
import { switchToView } from "../boot.js";
import { renderAll, escapeHtml, spotlightReviewScatterSection } from "../page-render.js";
import { temporalSpendCompareHint } from "../week-journal.js";
import { effectiveDemoTodayIso } from "../demo.js";

// Press feedback on the stat buttons and the scatter jump chips.
function pulseReviewLedgerStatBtn(btn) { globalThis.LifeLedgerInteraction?.pressBump?.(btn, "is-stat-press"); }
function pulseReviewScatterJumpChip(btn) { globalThis.LifeLedgerInteraction?.pressBump?.(btn, "is-jump-press"); }

const STAT_KEYS = ["reviewStatSpend", "reviewStatIncome", "reviewStatNet"];

// Everything the panel shows for the review month, or null when there is nothing to show.
function monthModel() {
  const L = globalThis.LifeLedgerLedger;
  const raw = readData().ledger;
  const ledger = L && raw ? L.readNormalized(raw, { lang: pageState.currentLang }) : null;
  if (!ledger?.transactions?.length) return null;
  const ym = monthKey(pageState.cursor);
  const summary = L.monthSummary(ledger, ym);
  const locale = pageState.i18n[pageState.currentLang]?.locale || "de-DE";
  const cur = ledger.settings.defaultCurrency;
  const money = minor => L.formatMoney(minor, cur, locale);
  const todayIso = effectiveDemoTodayIso();
  const coverage = L.moneyCoverage(ledger);
  const monthEnd = `${ym}-${String(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate()).padStart(2, "0")}`;
  const analysisEnd = todayIso.startsWith(ym) ? todayIso : monthEnd;
  const covered = coverage.months.includes(ym) && coverage.start <= `${ym}-01` && coverage.end >= analysisEnd;
  const dailyRows = covered ? (buildLedgerMonthDailyRows(ym) || []) : [];
  const scatter = { mood: L.moodSpendScatter(dailyRows), habit: L.habitCompletionSpendScatter(dailyRows), focus: L.focusSpendScatter(dailyRows) };
  const compare = { mood: L.moodSpendComparison(dailyRows), focus: L.focusSpendInsight(dailyRows), habit: L.habitCompletionSpendInsight(dailyRows) };
  const overs = L.budgetOverspendList(ledger, ym);
  const isCurrentMonth = ym === monthKey(parseDate(todayIso));
  const pending = isCurrentMonth && L.recurringPendingForMonth(ledger, ym, { lang: pageState.currentLang }).length
    ? L.recurringPendingOccurrenceCount(ledger, ym, { lang: pageState.currentLang }) : 0;
  const top = L.categoryBreakdown(ledger, ym, "expense")[0];
  const topCategory = top?.amountMinor
    ? { name: L.localizedCategoryName(ledger.categories.find(c => c.id === top.categoryId), pageState.currentLang), amount: money(top.amountMinor) }
    : null;
  return {
    L, ledger, ym, locale, cur, money, todayIso, covered, isCurrentMonth, dailyRows, scatter, compare, overs, pending, topCategory,
    hasCharts: Boolean(scatter.mood || scatter.habit || scatter.focus),
    hasInsights: Boolean(compare.mood || compare.focus || compare.habit || overs.length),
    hasSpending: summary.expenseMinor < 0,
    stats: [money(-summary.expenseMinor), money(summary.incomeMinor), money(summary.netMinor)],
    spendHint: temporalSpendCompareHint(L.alignedMonthSpendCompare(ledger, ym, todayIso), {
      same: "review.spendingSameMonth", less: "review.spendingLessMonth", more: "review.spendingMoreMonth",
      moreAmount: "review.spendingMoreMonthAmount", new: "review.spendingNewMonth",
    }),
  };
}

export function ReviewLedgerSummary() {
  const tick = useViewTick("reviewLedger");
  const host = useRef(null);
  const model = tick && dataReady() ? monthModel() : null;
  const gen = tick;

  useLayoutEffect(() => {
    const el = host.current;
    if (!el || !tick) return;
    if (!model) { disconnectReviewScatterJumpSpy(el); return; }
    el.dataset.reviewScatterGen = String(gen);
    const roll = globalThis.LifeLedgerInteraction?.rollText;
    el.querySelectorAll(".review-ledger-stat-btn").forEach((button, i) => {
      const previous = el.dataset[STAT_KEYS[i]] || "";
      if (roll && previous && previous !== model.stats[i]) roll(button, model.stats[i], previous);
      el.dataset[STAT_KEYS[i]] = model.stats[i];
    });
    if (!model.hasCharts) {
      bindReviewScatterDotTips(el);
      bindReviewScatterJumpSpy(el);
    }
    requestAnimationFrame(() => {
      const retarget = globalThis.LifeLedgerInteraction?.retarget;
      retarget?.(el.querySelector(".review-ledger-stats.is-retargeting"));
      retarget?.(el.querySelector(".review-scatter-grid.is-retargeting:not(.is-scatter-pending)"));
      retarget?.(el.querySelector(".review-ledger-insights.is-retargeting:not(.is-insights-pending)"));
    });
  }, [tick]);

  return (
    <section className="review-ledger-summary" id="reviewLedgerSummary" hidden={!model} ref={host}>
      {model && <LedgerPanel key={gen} model={model} gen={gen} host={host} />}
    </section>
  );
}

function LedgerPanel({ model, gen, host }) {
  const t = languageText;
  const { ym, scatter, stats, spendHint } = model;
  const openMonthLabel = t("打开本月记账", "Open Money for this month", "Finanzen für diesen Monat öffnen");
  const openMonth = event => { pulseReviewLedgerStatBtn(event.currentTarget); openLedgerForReviewMonth(ym); };
  const stat = (i, label, hint) => (
    <span style={{ "--stat-i": i }}>
      <small>{label}</small>
      <button type="button" className="review-ledger-stat-btn roll-host" data-open-ledger-month="" aria-label={openMonthLabel} onClick={openMonth}>{stats[i]}</button>
      {hint}
    </span>
  );
  const chips = [
    scatter.mood && ["review-scatter-mood", t("心情", "Mood", "Stimmung")],
    scatter.habit && ["review-scatter-habit", t("习惯", "Habits", "Gewohnheiten")],
    scatter.focus && ["review-scatter-focus", t("专注", "Focus", "Fokus")],
    model.hasInsights && ["review-ledger-insights", t("洞察", "Insights", "Einblicke")],
  ].filter(Boolean);
  return (
    <article className="panel review-ledger-panel">
      <div className="panel-heading">
        <div><span className="kicker">{t("记账", "Money", "Geld")}</span><h3>{t("本月支出摘要", "Monthly spending", "Monatsausgaben")}</h3></div>
        <button type="button" className="text-button" data-open-ledger="" onClick={openMonth}>{t("打开记账", "Open Money", "Finanzen öffnen")}</button>
      </div>
      <div className="review-ledger-stats is-retargeting">
        {stat(0, t("支出", "Spending", "Ausgaben"),
          <small className="review-ledger-spend-hint" id="reviewLedgerSpendHint" hidden={!spendHint}>{spendHint}</small>)}
        {stat(1, t("收入", "Income", "Einnahmen"))}
        {stat(2, t("结余", "Net", "Saldo"))}
      </div>
      {!model.covered && !model.isCurrentMonth && (
        <p className="money-coverage">{t("所选月的账户记录不完整；这里只显示已记录金额，暂不做支出与心情、习惯或专注的对比。", "Account records are incomplete for this month. Amounts reflect recorded entries; spending comparisons with mood, habits and focus are paused.", "Die Kontoeinträge für diesen Monat sind unvollständig. Beträge zeigen erfasste Einträge; Ausgabenvergleiche mit Stimmung, Gewohnheiten und Fokus pausieren.")}</p>
      )}
      {model.pending > 0 && <RecurringDue ym={ym} count={model.pending} />}
      {model.topCategory && (
        <p className="review-ledger-topcat">{t(
          `本月最大支出：${model.topCategory.name} · ${model.topCategory.amount}`,
          `Top category: ${model.topCategory.name} · ${model.topCategory.amount}`,
          `Größte Ausgabe: ${model.topCategory.name} · ${model.topCategory.amount}`,
        )}</p>
      )}
      <MoneyAnalysis model={model} />
      {chips.length >= 2 && (
        <nav className="review-scatter-jump" aria-label={t("本月相关图表", "Monthly chart sections", "Monatsdiagramme")}>
          {chips.map(([id, label]) => (
            <button type="button" className="review-scatter-jump-chip" data-review-scatter-jump={id} key={id} onClick={event => jumpTo(event.currentTarget, id, host.current)}>{label}</button>
          ))}
        </nav>
      )}
      <p className="sr-only review-scatter-live" aria-live="polite" aria-atomic="true"></p>
      {model.hasCharts && <ScatterGrid model={model} host={host} />}
      {model.covered && !model.hasCharts && model.hasSpending && <ScatterEmpty />}
      {model.hasInsights && <SpendInsights model={model} gen={gen} host={host} />}
    </article>
  );
}

// Mood / habit / focus vs daily spending. Charts appear one per frame once the browser is idle (drawing all
// three at once janks the month switch); dot tips bind before the first chart so a dot focused mid-way works.
const SCATTER_CHARTS = [
  { key: "mood", render: "renderMoodSpendScatterSvg", caption: ["心情与当日支出", "Mood vs daily spending", "Stimmung und Tagesausgaben"],
    legend: s => s.moodOrder.map(mood => ({ attr: { "data-mood": mood }, label: mood === "很好" ? ["很好", "Good", "Gut"] : mood === "平静" ? ["平静", "Calm", "Ruhig"] : ["低落", "Low", "Schwer"] })) },
  { key: "habit", render: "renderHabitCompletionSpendScatterSvg", caption: ["习惯完成度与当日支出", "Habit completion vs daily spending", "Gewohnheitsquote und Tagesausgaben"],
    legend: () => [{ attr: { "data-band": "high" }, label: ["习惯完成高", "High habit completion", "Hohe Gewohnheitsquote"] }, { attr: { "data-band": "low" }, label: ["习惯完成低", "Low habit completion", "Niedrige Gewohnheitsquote"] }] },
  { key: "focus", render: "renderFocusSpendScatterSvg", caption: ["专注时长与当日支出", "Focus time vs daily spending", "Fokuszeit und Tagesausgaben"],
    legend: () => [{ attr: { "data-band": "high" }, label: ["专注较多", "More focus time", "Mehr Fokuszeit"] }, { attr: { "data-band": "low" }, label: ["专注较少", "Less focus time", "Weniger Fokuszeit"] }] },
];

function ScatterGrid({ model, host }) {
  const charts = SCATTER_CHARTS.filter(chart => model.scatter[chart.key]);
  const [shown, setShown] = useState(-1); // -1: skeleton; n: first n charts; charts.length + 1: done
  const grid = useRef(null);
  useLayoutEffect(() => {
    let alive = true;
    const step = n => {
      if (!alive) return;
      flushSync(() => setShown(n + 1)); // step n shows charts 0..n; the step after the last one finishes
      if (n === 0) bindReviewScatterDotTips(host.current);
      if (n < charts.length) { requestAnimationFrame(() => step(n + 1)); return; }
      bindReviewScatterDotTips(host.current);
      bindReviewScatterJumpSpy(host.current);
      requestAnimationFrame(() => {
        globalThis.LifeLedgerInteraction?.retarget?.(grid.current);
        tryFocusPendingReviewScatter();
      });
    };
    runWhenIdle(() => alive && requestAnimationFrame(() => requestAnimationFrame(() => step(0))), { timeout: 100 });
    return () => { alive = false; };
  }, []);
  const done = shown > charts.length;
  return (
    <div className={`review-scatter-grid is-retargeting${done ? "" : " is-scatter-pending"}`} aria-busy={done ? undefined : "true"} ref={grid}>
      {shown < 0
        ? <div className="review-scatter-pending-skeleton ll-skeleton" aria-hidden="true"></div>
        : <>
          <div className="review-scatter-tip" hidden aria-hidden="true"><strong></strong><span></span></div>
          {charts.slice(0, shown).map(chart => <ScatterChart key={chart.key} chart={chart} model={model} />)}
        </>}
    </div>
  );
}

function ScatterChart({ chart, model }) {
  const t = languageText;
  const data = model.scatter[chart.key];
  const [svg] = useState(() => model.L[chart.render](data, { lang: pageState.currentLang, locale: model.locale, currency: model.cur }));
  return (
    <div className={`review-${chart.key}-scatter-wrap`} id={`review-scatter-${chart.key}`} tabIndex={-1}>
      <p className={`review-${chart.key}-scatter-caption`}>{t(...chart.caption)}</p>
      <RawSvg html={svg} />
      <div className={`review-${chart.key}-scatter-legend`} aria-hidden="true">
        {chart.legend(data).map(item => <span className={`review-${chart.key}-scatter-legend-item`} {...item.attr} key={item.label[1]}>{t(...item.label)}</span>)}
      </div>
    </div>
  );
}

function jumpTo(button, id, el) {
  pulseReviewScatterJumpChip(button);
  el._reviewJumpHoldId = id;
  el._reviewJumpHoldUntil = performance.now() + 650;
  el.querySelectorAll(".review-scatter-jump-chip").forEach(chip => {
    chip.classList.toggle("is-active", chip === button);
    if (chip === button) chip.setAttribute("aria-current", "location");
    else chip.removeAttribute("aria-current");
  });
  const target = document.getElementById(id);
  if (!target && el.querySelector(".review-scatter-grid.is-scatter-pending")) {
    pageState.pendingReviewScatterFocus = id;
    return;
  }
  const reduced = document.documentElement.classList.contains("motion-reduced");
  spotlightReviewScatterSection(target);
  if (reduced) {
    const live = el.querySelector(".review-scatter-live");
    if (live) live.textContent = button.textContent.trim();
  }
  target?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  target?.focus?.({ preventScroll: true });
}

function RecurringDue({ ym, count }) {
  const t = languageText;
  const open = event => {
    pulseReviewLedgerStatBtn(event.currentTarget);
    window.LifeLedgerLedgerUI?.openToMonth?.(ym, { scrollToList: false, pulseMonth: true });
    switchToView("ledger");
    requestAnimationFrame(() => requestAnimationFrame(scrollToLedgerRecurringDue));
  };
  return (
    <div className="review-ledger-recurring-due ll-insight-enter" role="status">
      <p className="review-ledger-recurring-due-copy">{count === 1
        ? t("还有 1 笔固定收支尚未记入本月。", "1 fixed entry is not posted for this month yet.", "1 Buchung ist diesen Monat noch nicht erfasst.")
        : t(`还有 ${count} 笔固定收支尚未记入本月。`, `${count} fixed entries are not posted for this month yet.`, `${count} Buchungen sind diesen Monat noch nicht erfasst.`)}</p>
      <button type="button" className="secondary-button review-ledger-recurring-open" data-open-ledger-recurring="" onClick={open}>{t("去记账", "Open Money", "Finanzen öffnen")}</button>
    </div>
  );
}

// Drawn by public/money-ui.js into this container.
function MoneyAnalysis({ model }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const el = box.current, ui = globalThis.LifeLedgerMoneyUI;
    ui?.renderReviewAnalysis(el, model.ledger, model.ym, {
      text: languageText, escape: escapeHtml, lang: pageState.currentLang, locale: model.locale, today: model.todayIso,
      onMonth: month => {
        const [year, value] = month.split("-").map(Number);
        pageState.cursor = new Date(year, value - 1, 15, 12);
        renderAll();
        requestAnimationFrame(() => document.querySelector(`#reviewLedgerSummary [data-review-money-month="${month}"]`)?.focus({ preventScroll: true }));
      },
      onDay: day => {
        window.LifeLedgerLedgerUI?.openToDay?.(day);
        switchToView("ledger");
      },
    });
    return () => ui?.disposeReviewAnalysis(el);
  }, []);
  return <div data-review-money-analysis="" ref={box}></div>;
}

function ScatterEmpty() {
  const t = languageText;
  const steps = [
    ["today", t("记录心情", "Log mood", "Stimmung notieren")],
    ["habits", t("完成习惯", "Complete habits", "Gewohnheiten abhaken")],
    ["ledger", t("记一笔支出", "Log spending", "Ausgabe erfassen")],
  ];
  return (
    <div className="review-scatter-empty ll-polished" id="reviewScatterEmptyHint">
      <HairlineEmpty asset="./assets/hairline/empty-insights.svg"
        title={t("散点图还需要一点数据", "Scatter charts need a few more days", "Streudiagramme brauchen noch Tage")}
        help={t("连续记录心情、习惯完成与支出后，心情 / 习惯 / 专注与支出的对照图会自动出现。", "Log mood, habit completion, and spending on more days and mood, habit, and focus vs spend charts will appear.", "Erfasse an mehr Tagen Stimmung, Gewohnheiten und Ausgaben — dann erscheinen die Vergleichsdiagramme.")} />
      <ul className="review-scatter-empty-steps" aria-label={t("还需要的数据", "Still needed", "Noch nötig")}>
        {steps.map(([view, label], i) => (
          <li key={view}><button type="button" className="review-scatter-empty-step" data-scatter-empty-target={view} style={{ "--step-i": i }} onClick={() => switchToView(view)}>{label}</button></li>
        ))}
      </ul>
      <button type="button" className="primary-button review-scatter-empty-cta" id="reviewScatterEmptyToday" onClick={() => switchToView("today")}>{t("去 Today 记录", "Log on Today", "Auf Heute erfassen")}</button>
    </div>
  );
}

// Insight lines are computed when the browser is idle, after the panel has painted.
function SpendInsights({ model, gen, host }) {
  const [ready, setReady] = useState(false);
  const box = useRef(null);
  useLayoutEffect(() => {
    runWhenIdle(() => {
      if (host.current?.dataset.reviewScatterGen !== String(gen)) return;
      flushSync(() => setReady(true));
      requestAnimationFrame(() => globalThis.LifeLedgerInteraction?.retarget?.(box.current));
    }, { timeout: 120 });
  }, []);
  return (
    <div className={`review-ledger-insights is-retargeting${ready ? "" : " is-insights-pending"}`} id="review-ledger-insights" tabIndex={-1} aria-busy={ready ? undefined : "true"} ref={box}>
      {ready ? insightLines(model) : <div className="review-insights-pending-skeleton ll-skeleton" aria-hidden="true"></div>}
    </div>
  );
}

function InsightLine({ className, index, kicker, body, delta }) {
  return (
    <p className={className} style={{ "--insight-i": index }}>
      <span className="review-ledger-insight-kicker">{kicker}</span>
      <span className="review-ledger-insight-body">{body}{delta && <span className="review-ledger-insight-delta"> {delta}</span>}</span>
    </p>
  );
}

// "Which side spent more, by how much" for two daily averages; empty when the gap is too small to mention.
function deltaText(L, a, b, aHigher, bHigher) {
  const pct = L.spendInsightDeltaPercent(Math.max(a, b), Math.min(a, b));
  if (!pct) return "";
  return b > a ? bHigher(pct) : aHigher(pct);
}

function insightLines({ L, money, compare, overs, ledger, ym, dailyRows }) {
  const t = languageText;
  const lines = [];
  if (compare.mood) {
    const { greatAvg, lowAvg } = compare.mood;
    lines.push(<InsightLine key="mood" className="review-ledger-mood" index={0} kicker={t("心情", "Mood", "Stimmung")}
      body={t(`心情较好日平均支出 ${money(greatAvg)}，较低落日 ${money(lowAvg)}。`, `On great-mood days you spent ${money(greatAvg)} on average vs ${money(lowAvg)} on low-mood days.`, `An sehr guten Tagen im Schnitt ${money(greatAvg)} Ausgaben, an schwachen ${money(lowAvg)}.`)}
      delta={deltaText(L, greatAvg, lowAvg,
        pct => t(`心情较好日约高出 ${pct}%。`, `Great-mood days ran about ${pct}% higher.`, `An sehr guten Tagen etwa ${pct} % mehr.`),
        pct => t(`较低落日约高出 ${pct}%。`, `Low-mood days ran about ${pct}% higher.`, `An schwachen Tagen etwa ${pct} % mehr.`))} />);
  }
  if (compare.habit) {
    const { highCompletionAvg: high, lowCompletionAvg: low } = compare.habit;
    lines.push(<InsightLine key="habits" className="review-ledger-habits" index={2} kicker={t("习惯", "Habits", "Gewohnheiten")}
      body={t(`习惯完成度较高日平均支出 ${money(high)}，完成度较低日 ${money(low)}。`, `On days you completed more habits you spent ${money(high)} on average vs ${money(low)} when completion was lower.`, `An Tagen mit hoher Gewohnheitsquote im Schnitt ${money(high)} Ausgaben, an schwachen ${money(low)}.`)}
      delta={deltaText(L, high, low,
        pct => t(`完成度较高日约高出 ${pct}%。`, `Higher-completion days ran about ${pct}% higher.`, `An starken Gewohnheitstagen etwa ${pct} % mehr.`),
        pct => t(`完成度较低日约高出 ${pct}%。`, `Lower-completion days ran about ${pct}% higher.`, `An schwachen Gewohnheitstagen etwa ${pct} % mehr.`))} />);
  }
  if (compare.focus) {
    const { highFocusAvg: high, lowFocusAvg: low } = compare.focus;
    lines.push(<InsightLine key="focus" className="review-ledger-focus" index={1} kicker={t("专注", "Focus", "Fokus")}
      body={t(`专注较多日平均支出 ${money(high)}，专注较少日 ${money(low)}。`, `On your most focused days you spent ${money(high)} on average vs ${money(low)} when focus was lighter.`, `An fokussierten Tagen im Schnitt ${money(high)} Ausgaben, an ruhigeren ${money(low)}.`)}
      delta={deltaText(L, high, low,
        pct => t(`专注较多日约高出 ${pct}%。`, `Focused days ran about ${pct}% higher.`, `An fokussierten Tagen etwa ${pct} % mehr.`),
        pct => t(`专注较少日约高出 ${pct}%。`, `Lighter-focus days ran about ${pct}% higher.`, `An ruhigeren Tagen etwa ${pct} % mehr.`))} />);
  }
  if (overs.length) {
    const total = money(overs.reduce((sum, row) => sum + row.overMinor, 0));
    const worst = L.localizedCategoryName(ledger.categories.find(c => c.id === overs[0].categoryId), pageState.currentLang);
    const n = overs.length;
    lines.push(<InsightLine key="budget" className="review-ledger-budget" index={3} kicker={t("预算", "Budget", "Budget")}
      body={t(`${n} 个分类超预算，共超出 ${total}；最多的是 ${worst}。`, `${n} ${n === 1 ? "category" : "categories"} over budget (${total} total); ${worst} led.`, `${n} ${n === 1 ? "Kategorie" : "Kategorien"} über Budget (${total} gesamt); ${worst} führt.`)}
      delta={moodBudgetText(L, L.moodOverspendCategoryInsight(ledger, ym, dailyRows))} />);
  }
  return lines;
}

// How mood on days with spending in the over-budget categories compares with other spending days.
function moodBudgetText(L, insight) {
  if (!insight) return "";
  const t = languageText;
  const hot = Math.round(insight.hotRate * 100), other = Math.round(insight.otherRate * 100);
  const posHot = Math.round((insight.positiveHotRate || 0) * 100), posOther = Math.round((insight.positiveOtherRate || 0) * 100);
  const lowShares = () => t(`在这些分类有支出的日子里，「低落」占比 ${hot}%，其它支出日 ${other}%。`, `Low mood on those spend days ${hot}% vs ${other}% on other spending days.`, `„Schwer“ an diesen Tagen ${hot} % vs ${other} % an anderen Ausgabetagen.`);
  const goodShares = () => t(`在这些分类有支出的日子里，「很好 / 平静」占比 ${posHot}%，其它支出日 ${posOther}%。`, `Calm or good mood on those days ${posHot}% vs ${posOther}% on other spending days.`, `„Gut / ruhig“ an diesen Tagen ${posHot} % vs ${posOther} % an anderen Ausgabetagen.`);
  if (insight.hotRate > insight.otherRate + 0.08) {
    const extra = L.spendInsightDeltaPercent(hot, Math.max(1, other));
    return extra ? t(`在这些分类有支出的日子里，记录「低落」的比例约高出 ${extra}%。`, `On days you spent in those categories, low mood was logged about ${extra}% more often.`, `An Tagen mit Ausgaben dort war „schwer“ etwa ${extra} % häufiger.`) : lowShares();
  }
  if (insight.otherRate > insight.hotRate + 0.08) {
    const extra = L.spendInsightDeltaPercent(other, Math.max(1, hot));
    return extra ? t(`在这些分类有支出的日子里，「低落」记录约少 ${extra}%。`, `On those category spend days, low mood was logged about ${extra}% less often.`, `An diesen Kategorie-Tagen wurde „schwer“ etwa ${extra} % seltener notiert.`) : lowShares();
  }
  if (insight.positiveHotRate > insight.positiveOtherRate + 0.08) {
    const extra = L.spendInsightDeltaPercent(posHot, Math.max(1, posOther));
    return extra ? t(`在这些分类有支出的日子里，「很好 / 平静」约多出 ${extra}%。`, `On those category spend days, calm or good mood was logged about ${extra}% more often.`, `An diesen Kategorie-Tagen waren „gut / ruhig“ etwa ${extra} % häufiger.`) : goodShares();
  }
  if (insight.positiveOtherRate > insight.positiveHotRate + 0.08) {
    const extra = L.spendInsightDeltaPercent(posOther, Math.max(1, posHot));
    return extra ? t(`在其它支出日，「很好 / 平静」约多出 ${extra}%。`, `On other spending days, calm or good mood was logged about ${extra}% more often.`, `An anderen Ausgabetagen waren „gut / ruhig“ etwa ${extra} % häufiger.`) : goodShares();
  }
  return "";
}
