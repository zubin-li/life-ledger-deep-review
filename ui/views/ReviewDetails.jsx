// Review page, "Detailed metrics" disclosure: the summary line (average completion, focus time, top habits) and,
// while open, focus review (week / month), habit score cards, the daily rhythm bars and the habit comparison
// chart. Repaints when the old review renderer asks (LifeLedgerViews.render("reviewDetails")); a closed
// disclosure only refreshes its summary, as before.
import { pageState } from "../page.js";
import React, { useLayoutEffect, useReducer, useRef } from "react";
import { dataReady, useViewTick } from "../data-store.js";
import { HairlineEmpty } from "../kit/HairlineEmpty.jsx";
import { T, L, useLang } from "../kit/T.jsx";
import { uiFlags } from "../shell-store.js";
import { tr, languageText } from "../i18n.js";
import { periodTargetFor, versionFor, countsTowardDaily, isoDate, shiftWeekKey, weekDatesFromKey, monthKey, isoWeekKey, focusSessionMinutes, parseDate } from "../../core/model.js";
import { displayHabitName, renderIcon, iconKey, monthName, weekdayShortName, formatDateChip } from "../page-language.js";
import { getLog, formatCompactDateSpan, activeHabits, completionFor, formatWeekRangeFull, formatWeekRange, focusSessionsBetween, reviewPeriodLabel } from "../habit-model.js";
import { escapeHtml } from "../page-render.js";
import { renderReview } from "../calendar-review.js";
import { openHabitDialog } from "./HabitEditor.jsx";
import { switchToView } from "../boot.js";
import { colors } from "../runtime.js";
import { averageRate, formatPreview, pickTopHabitScores } from "../review-metrics-preview.js";
import { retarget } from "../motion.js";

const OPENED_KEY = "life-ledger-review-metrics-opened";
const translated = (lang, key, fallback) => globalThis.LifeLedgerCore ? globalThis.LifeLedgerCore.i18n.translate(lang, key) : fallback;
const minutesOf = sessions => sessions.reduce((sum, session) => sum + focusSessionMinutes(session), 0);
const addHabit = () => { switchToView("habits"); requestAnimationFrame(() => openHabitDialog()); };

function monthModel() {
  const year = pageState.cursor.getFullYear(), month = pageState.cursor.getMonth();
  const dates = Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => isoDate(new Date(year, month, i + 1, 12)));
  const today = isoDate(new Date());
  const elapsed = dates.filter(date => date <= today);
  const habits = activeHabits(dates.at(-1));
  const scores = habits.map(h => {
    const version = versionFor(h, dates.at(-1));
    const count = elapsed.filter(date => getLog(date).completed.includes(h.id)).length;
    if (version?.frequency === "daily") {
      // Only days the habit applied to count, same as the habit page and analytics (ARCH-5).
      const eligible = elapsed.filter(date => versionFor(h, date) && countsTowardDaily(h, date));
      const done = eligible.filter(date => getLog(date).completed.includes(h.id)).length;
      const denominator = Math.max(1, eligible.length);
      return { habit: h, daily: true, count: done, denominator, rate: Math.round(done / denominator * 100) };
    }
    const groups = periodDateGroups(elapsed, version?.frequency);
    const target = periodTargetFor(version);
    const hit = group => group.filter(date => getLog(date).completed.includes(h.id)).length >= target;
    // A week cut by the month edge or still running is not a miss yet: it counts only once met (M6-26).
    const whole = group => (version?.frequency === "monthly" ? group.length === dates.length : group.length === 7);
    const met = groups.filter(hit).length;
    const periods = groups.filter(group => hit(group) || whole(group)).length;
    return { habit: h, daily: false, count, met, periods, rate: Math.round(met / Math.max(1, periods) * 100) };
  });
  return { year, month, dates, habits, scores };
}

function periodDateGroups(dates, frequency) {
  if (!dates.length) return [];
  if (frequency === "monthly") return [dates];
  const groups = new Map();
  dates.forEach(date => {
    const key = isoWeekKey(parseDate(date));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(date);
  });
  return [...groups.values()];
}

export function ReviewDetails() {
  const tick = useViewTick("reviewDetails");
  const lang = useLang();
  const details = useRef(null);
  const live = tick > 0 && dataReady();
  const model = live ? monthModel() : null;
  const open = live && Boolean(details.current?.open);
  const hint = live && !uiFlags.get(OPENED_KEY) && !open;

  const onToggle = event => {
    if (event.currentTarget.open) {
      uiFlags.set(OPENED_KEY);
      renderReview();
    }
    event.currentTarget.classList.toggle("is-metrics-hint", !uiFlags.get(OPENED_KEY) && !event.currentTarget.open);
  };
  const chartType = type => { pageState.analyticsChartType = type; renderReview(); };

  return (
    <details className={`review-detailed-metrics${hint ? " is-metrics-hint" : ""}`} id="reviewDetailedMetrics" ref={details} onToggle={onToggle}>
      <summary id="reviewDetailedSummary">{model ? <Summary model={model} /> : "Detailed metrics"}</summary>
      <FocusReview model={open ? model : null} tick={tick} lang={lang} />
      <ScoreGrid model={open ? model : null} tick={tick} />
      <div className="review-grid">
        <article className="panel chart-panel">
          <div className="panel-heading">
            <ChipTitle icon="sunrise" tone="sage">
              <span className="kicker"><L zh="节奏" en="RHYTHM" de="RHYTHMUS">{"RHYTHM"}</L></span>
              <h3><T k="review.rhythm">{"每日完成节奏"}</T></h3>
            </ChipTitle>
            <span className="panel-meta"><T k="review.byDate">{"按日期"}</T></span>
          </div>
          <RhythmBars model={open ? model : null} tick={tick} />
        </article>
        <article className="panel resistance-panel">
          <div className="panel-heading analytics-dashboard-heading">
            <ChipTitle icon="chart" tone="blue">
              <span className="kicker"><T k="review.analyticsKicker">{"METRIC TRENDS"}</T></span>
              <h3><T k="review.analyticsTitle">{"Habit comparison"}</T></h3>
            </ChipTitle>
            {" "}
            <button className="period-add-button" id="addPeriodTarget" type="button" onClick={() => openHabitDialog()}><T k="review.addMetric">{"＋ Add metric"}</T></button>
          </div>
          <HabitComparison model={open ? model : null} tick={tick} chartType={chartType} lang={lang} />
        </article>
      </div>
    </details>
  );
}

function Summary({ model }) {
  const rates = model.scores.map(score => score.rate);
  const end = isoDate(new Date(model.year, model.month + 1, 0, 12));
  const focusMinutes = minutesOf(focusSessionsBetween(`${monthKey(pageState.cursor)}-01`, end));
  const chips = pickTopHabitScores(model.habits.map((h, i) => ({ rate: rates[i], label: displayHabitName(h), color: (colors[h.color] || colors.sage).solid })), 3) || [];
  return (
    <>
      <span className="review-detailed-summary-title">{tr("review.detailedSummary")}</span>
      <span className="review-detailed-summary-preview">{formatPreview({ avgRate: averageRate(rates), focusMinutes, lang: pageState.currentLang }) || ""}</span>
      {chips.length > 0 && (
        <span className="review-detailed-summary-chips" aria-hidden="true">{chips.map((chip, i) => (
          <span className="review-detailed-habit-chip" style={{ "--chip-color": chip.color || "" }} key={i}>
            <span className="review-detailed-habit-chip-rate">{Math.round(Number(chip.rate))}%</span>
            <span className="review-detailed-habit-chip-name">{chip.label || ""}</span>
          </span>
        ))}</span>
      )}
    </>
  );
}

function focusTopics(sessions) {
  return [...sessions.reduce((groups, session) => {
    const label = String(session.label || tr("focus.untitled")).trim() || tr("focus.untitled");
    groups.set(label, (groups.get(label) || 0) + focusSessionMinutes(session));
    return groups;
  }, new Map()).entries()].filter(([, minutes]) => minutes >= .5).sort((a, b) => b[1] - a[1]);
}

function focusModel({ year, month }) {
  const weeks = new Set();
  for (let day = 1; day <= new Date(year, month + 1, 0).getDate(); day++) weeks.add(isoWeekKey(new Date(year, month, day, 12)));
  const keys = [...weeks];
  if (!keys.includes(pageState.selectedReviewWeek)) pageState.selectedReviewWeek = keys.includes(isoWeekKey(new Date())) ? isoWeekKey(new Date()) : keys[0];
  const unit = tr("focus.reviewUnit");
  if (pageState.focusReviewScope === "month") {
    const [y, m] = pageState.selectedFocusReviewMonth.split("-").map(Number);
    const daily = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
      const date = new Date(y, m - 1, i + 1, 12);
      return { date, minutes: minutesOf(focusSessionsBetween(isoDate(date), isoDate(date))) };
    });
    const sessions = focusSessionsBetween(`${pageState.selectedFocusReviewMonth}-01`, isoDate(new Date(y, m, 0, 12)));
    const total = minutesOf(sessions);
    const previous = new Date(y, m - 2, 1, 12), previousKey = monthKey(previous);
    // This month so far vs the same days of last month; past months compare whole months (M6-20).
    const prevLast = new Date(previous.getFullYear(), previous.getMonth() + 1, 0, 12);
    const prevEnd = pageState.selectedFocusReviewMonth === monthKey(new Date()) ? new Date(previous.getFullYear(), previous.getMonth(), Math.min(new Date().getDate(), prevLast.getDate()), 12) : prevLast;
    const difference = Math.round(total - minutesOf(focusSessionsBetween(`${previousKey}-01`, isoDate(prevEnd))));
    const activeDays = daily.filter(item => item.minutes > 0).length;
    const max = Math.max(1, ...daily.map(item => item.minutes));
    return {
      keys, total, topics: focusTopics(sessions), month: true,
      bars: [
        ...Array.from({ length: (daily[0].date.getDay() + 6) % 7 }, (_, i) => <span className="focus-heatmap-spacer" key={`s${i}`}></span>),
        ...daily.map(item => (
          <span className="focus-heatmap-day" style={{ "--focus-level": item.minutes ? Math.max(.16, item.minutes / max) : 0 }} title={`${formatDateChip(item.date)} · ${Math.round(item.minutes)} ${unit}`} key={item.date.getDate()}>
            <b>{item.date.getDate()}</b><small>{item.minutes ? Math.round(item.minutes) : ""}</small>
          </span>
        )),
      ],
      range: reviewPeriodLabel("month", pageState.selectedFocusReviewMonth),
      comparison: total === 0 ? tr("focus.noFocus") : difference > 0 ? tr("focus.moreThanPreviousMonth", { minutes: difference }) : difference < 0 ? tr("focus.lessThanPreviousMonth", { minutes: Math.abs(difference) }) : tr("focus.sameAsPreviousMonth"),
      footer: tr("focus.monthActivity", { days: activeDays, average: activeDays ? Math.round(total / activeDays) : 0 }),
    };
  }
  const { monday, sunday } = weekDatesFromKey(pageState.selectedReviewWeek);
  const daily = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return { date, minutes: minutesOf(focusSessionsBetween(isoDate(date), isoDate(date))) };
  });
  const total = daily.reduce((sum, item) => sum + item.minutes, 0);
  const previous = weekDatesFromKey(shiftWeekKey(pageState.selectedReviewWeek, -1));
  const difference = Math.round(total - minutesOf(focusSessionsBetween(isoDate(previous.monday), isoDate(previous.sunday))));
  const monthTotal = minutesOf(focusSessionsBetween(`${year}-${String(month + 1).padStart(2, "0")}-01`, isoDate(new Date(year, month + 1, 0, 12))));
  const max = Math.max(25, ...daily.map(item => item.minutes));
  return {
    keys, total, topics: focusTopics(focusSessionsBetween(isoDate(monday), isoDate(sunday))), month: false,
    bars: daily.map((item, i) => (
      <span className="focus-review-day" style={{ "--focus-bar-i": i }} title={`${formatDateChip(item.date)} · ${Math.round(item.minutes)} ${unit}`} key={i}>
        <b>{item.minutes ? Math.round(item.minutes) : ""}</b><i style={{ height: `${Math.max(4, item.minutes / max * 100)}%` }}></i><small>{weekdayShortName(item.date.getDay())}</small>
      </span>
    )),
    range: formatWeekRange(pageState.selectedReviewWeek),
    comparison: total === 0 ? tr("focus.noFocus") : difference > 0 ? tr("focus.moreThanPrevious", { minutes: difference }) : difference < 0 ? tr("focus.lessThanPrevious", { minutes: Math.abs(difference) }) : tr("focus.sameAsPrevious"),
    footer: tr("focus.monthTotal", { month: pageState.currentLang === "zh" ? `${month + 1}月` : monthName(month), minutes: Math.round(monthTotal) }),
  };
}

const MONTH_OPTIONS = Array.from({ length: 12 * (Math.max(2035, new Date().getFullYear() + 5) - 2025) }, (_, i) => `${2026 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, "0")}`);

function FocusReview({ model, tick, lang }) {
  const focus = model ? focusModel(model) : null;
  const scope = focus ? pageState.focusReviewScope : "week";
  const chart = useRef(null);
  useLayoutEffect(() => { if (focus) retarget(chart.current); }, [tick]);
  const setScope = value => { pageState.focusReviewScope = value; renderReview(); };
  return (
    <article className="panel focus-review-panel">
      <div className="panel-heading">
        <ChipTitle icon="timer" tone="violet">
          <span className="kicker" id="focusReviewKicker"><T k="focus.reviewKicker">{"FOCUS REVIEW"}</T></span>
          <h3 id="focusReviewTitle"><T k="focus.reviewTitle">{"Focused time"}</T></h3>
        </ChipTitle>
        <div className="focus-review-controls">
          <div className="focus-review-scope" id="focusReviewScope" role="group" aria-label={translated(lang, "focus.reviewScope", "Focus review period")}>
            <button className={scope === "week" ? "active" : ""} type="button" data-focus-review-scope="week" onClick={() => setScope("week")}><T k="focus.scopeWeek">{"Week"}</T></button>
            <button className={scope === "month" ? "active" : ""} type="button" data-focus-review-scope="month" onClick={() => setScope("month")}><T k="focus.scopeMonth">{"Month"}</T></button>
          </div>
          {" "}
          <label className="review-week-select" id="focusReviewWeekField" hidden={scope !== "week"}>
            <span id="focusReviewWeekLabel"><T k="focus.reviewWeek">{"Week"}</T></span>
            <select id="focusReviewWeekSelect" value={focus ? pageState.selectedReviewWeek : ""} onChange={event => { pageState.selectedReviewWeek = event.target.value; pageState.focusReviewScope = "week"; renderReview(); }}>
              {focus?.keys.map(key => <option value={key} key={key}>{formatWeekRangeFull(key)}</option>)}
            </select>
          </label>
          {" "}
          <label className="review-week-select" id="focusReviewMonthField" hidden={scope !== "month"}>
            <span id="focusReviewMonthLabel"><T k="focus.reviewMonth">{"Month"}</T></span>
            <select id="focusReviewMonthSelect" value={focus ? pageState.selectedFocusReviewMonth : ""} onChange={event => { pageState.selectedFocusReviewMonth = event.target.value; pageState.focusReviewScope = "month"; renderReview(); }}>
              {focus && MONTH_OPTIONS.map(key => <option value={key} key={key}>{reviewPeriodLabel("month", key)}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className="focus-review-content">
        <div className="focus-review-summary">
          <span id="focusReviewRange">{focus ? focus.range : "10 Aug — 16 Aug"}</span>
          {" "}
          <strong>
            <b id="focusReviewTotal">{focus ? Math.round(focus.total) : "0"}</b>
            <small id="focusReviewUnit"><T k="focus.reviewUnit">{"min"}</T></small>
          </strong>
          {" "}
          <p id="focusReviewComparison">{focus ? focus.comparison : "No focus time recorded this week."}</p>
          <div className="focus-review-breakdown" id="focusReviewBreakdown" hidden={!focus?.topics.length}>
            {focus?.topics.slice(0, 4).map(([label, minutes]) => <span key={label}><b>{label}</b><small>{Math.round(minutes)} {tr("focus.reviewUnit")}</small></span>)}
          </div>
        </div>
        <div className={`focus-review-chart${focus?.month ? " month-view" : ""}`} id="focusReviewBars" aria-label={translated(lang, "focus.reviewChart", "Focused minutes by day")} ref={chart}>
          {focus && <React.Fragment key={tick}>{focus.bars}</React.Fragment>}
        </div>
      </div>
      <footer className="focus-review-footer">
        <span id="focusReviewMonthTotal">{focus ? focus.footer : "August · 0 min total"}</span>
      </footer>
    </article>
  );
}

// Panel titles with a tinted icon chip (was public/pages-art.js).
const TONES = { sage: ["#dbe6dc", "#6f8f7d"], violet: ["#e7e0f4", "#8b79c6"], blue: ["#d9e4e7", "#6e8c98"] };
const tone = name => { const [soft, solid] = TONES[name]; return { "--w-soft": soft, "--w-solid": solid, "--accent": solid }; };
const SAGE = tone("sage");
function ChipTitle({ icon, tone: name, children }) {
  return <div className="ll-panel-title" style={tone(name)}><span className="ll-chip" aria-hidden="true" dangerouslySetInnerHTML={{ __html: renderIcon(icon) }}></span>{children}</div>;
}

function ScoreGrid({ model, tick }) {
  return (
    <div className="score-grid" id="scoreGrid">
      {model && <React.Fragment key={tick}>{model.habits.length ? model.scores.map((score, idx) => (
        <article className={`score-card${score.daily ? "" : " period-score-card"} score-card--enter`} style={{ "--score-i": idx, ...SAGE }} data-habit-id={score.habit.id} key={score.habit.id}>
          <div className="score-card-header">
            <span className="inline-habit-label" dangerouslySetInnerHTML={{ __html: `${renderIcon(iconKey(score.habit))} ${escapeHtml(displayHabitName(score.habit))}` }}></span>
            <span className="score-rate">{score.rate}%</span>
          </div>
          {score.daily
            ? <strong><span className="score-count">{score.count}</span><small> / {score.denominator}</small></strong>
            : <><strong><span className="score-count">{score.count}</span></strong><p>{tr("review.periodSummary", { met: score.met, periods: score.periods })}</p></>}
        </article>
      )) : (
        <div className="review-score-empty ll-polished">
          <HairlineEmpty asset="./assets/hairline/empty-habits.svg" title={languageText("还没有习惯分数", "No habit scores yet", "Noch keine Gewohnheitswerte")}
            help={languageText("在习惯页添加日常习惯后，这里会显示本月完成率。", "Add daily habits on the Habits page to see completion rates here.", "Lege Gewohnheiten an — hier erscheinen die Monatsquoten.")} />
          <button type="button" className="primary-button" id="reviewScoreEmptyAddHabit" onClick={addHabit}>{languageText("去习惯页添加", "Add habits", "Gewohnheiten anlegen")}</button>
        </div>
      )}</React.Fragment>}
    </div>
  );
}

function RhythmBars({ model, tick }) {
  const host = useRef(null);
  useLayoutEffect(() => {
    if (!model) return;
    retarget(host.current);
    requestAnimationFrame(() => requestAnimationFrame(() => retarget(host.current)));
  }, [tick]);
  return (
    <div className="bar-chart" id="barChart" ref={host}>
      {model && <React.Fragment key={tick}>{model.dates.map((date, i) => {
        const p = completionFor(date);
        return <i className={`bar ${p >= 75 ? "high" : ""}`} title={tr("calendar.dayPercent", { day: i + 1, month: model.month + 1, percent: p })} style={{ height: `${Math.max(3, p)}%`, "--bar-i": i }} key={date}></i>;
      })}</React.Fragment>}
    </div>
  );
}

// Up to two habits compared week by week through the month, as lines or bars.
function HabitComparison({ model, tick, chartType, lang }) {
  const host = useRef(null);
  const [local, bump] = useReducer(n => n + 1, 0);
  useLayoutEffect(() => {
    const chart = host.current?.querySelector(".analytics-chart");
    if (!chart) return;
    retarget(chart);
    requestAnimationFrame(() => retarget(chart));
  }, [tick, local]);
  const habits = model ? activeHabits(model.dates.at(-1)) : [];
  if (habits.length) {
    pageState.selectedAnalyticsHabitIds = pageState.selectedAnalyticsHabitIds.filter(id => habits.some(habit => habit.id === id));
    if (!pageState.selectedAnalyticsHabitIds.length) pageState.selectedAnalyticsHabitIds = habits.slice(0, 2).map(habit => habit.id);
  }
  const pick = id => {
    if (pageState.selectedAnalyticsHabitIds.includes(id)) {
      if (pageState.selectedAnalyticsHabitIds.length > 1) pageState.selectedAnalyticsHabitIds = pageState.selectedAnalyticsHabitIds.filter(item => item !== id);
    } else if (pageState.selectedAnalyticsHabitIds.length < 2) pageState.selectedAnalyticsHabitIds.push(id);
    else pageState.selectedAnalyticsHabitIds = [pageState.selectedAnalyticsHabitIds[1], id];
    bump();
  };
  return (
    <>
      <div className="analytics-dashboard-controls">
        <div>
          <span className="analytics-control-label" id="analyticsMetricLabel"><T k="review.selectMetrics">{"Choose up to 2"}</T></span>
          <div className="analytics-metric-picker" id="analyticsMetricPicker">
            {habits.map(habit => (
              <button type="button" className={`analytics-metric-chip ${pageState.selectedAnalyticsHabitIds.includes(habit.id) ? "active" : ""}`} data-habit={habit.id} style={{ "--metric-color": colors[habit.color]?.solid || colors.sage.solid }} key={habit.id} onClick={() => pick(habit.id)}>
                <i></i>{displayHabitName(habit)}
              </button>
            ))}
          </div>
        </div>
        <div className="chart-mode-switch" id="analyticsChartMode" role="group" aria-label={translated(lang, "review.chartType", "Chart type")}>
          <button className={model ? (pageState.analyticsChartType === "line" ? "active" : "") : "active"} type="button" data-analytics-chart="line" onClick={() => chartType("line")}><T k="review.lineView">{"Line"}</T></button>
          {" "}
          <button className={model && pageState.analyticsChartType === "bar" ? "active" : ""} type="button" data-analytics-chart="bar" onClick={() => chartType("bar")}><T k="review.barView">{"Bars"}</T></button>
        </div>
      </div>
      <div className="comparison-dashboard" id="weeklyResistance" ref={host}>
        {model && <React.Fragment key={`${tick}-${local}`}><ComparisonChart model={model} habits={habits} /></React.Fragment>}
      </div>
    </>
  );
}

function smoothPath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  return points.slice(1).reduce((path, point, index) => {
    const previous = points[index], middle = (previous.x + point.x) / 2;
    return `${path} C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }, `M ${points[0].x} ${points[0].y}`);
}

function ComparisonChart({ model, habits }) {
  if (!habits.length) {
    return (
      <div className="period-dashboard-empty review-metric-empty ll-polished ll-empty ll-empty-enter">
        <span dangerouslySetInnerHTML={{ __html: renderIcon("target") }}></span><strong>{tr("review.noPeriodic")}</strong><p>{tr("review.noPeriodicHelp")}</p>
        <button type="button" className="primary-button" id="reviewMetricEmptyAddHabit" onClick={addHabit}>{languageText("去习惯页添加", "Add habits", "Gewohnheiten anlegen")}</button>
      </div>
    );
  }
  const finalDate = model.dates.at(-1);
  const today = isoDate(new Date());
  const elapsed = model.dates.filter(date => date <= today);
  if (!elapsed.length) {
    return <div className="period-dashboard-empty ll-empty ll-empty-enter"><span dangerouslySetInnerHTML={{ __html: renderIcon("chart") }}></span><strong>{tr("review.noDataYet")}</strong></div>;
  }
  const periods = periodDateGroups(elapsed, "weekly").map(dates => ({ label: formatCompactDateSpan(dates[0], dates.at(-1)), dates }));
  const series = pageState.selectedAnalyticsHabitIds.map(id => habits.find(habit => habit.id === id)).filter(Boolean).map(habit => {
    const version = versionFor(habit, finalDate);
    const target = periodTargetFor(version);
    let cumulative = 0;
    const values = periods.map(period => {
      const count = period.dates.filter(date => getLog(date).completed.includes(habit.id)).length;
      cumulative += count;
      const raw = version.frequency === "daily" ? count / Math.max(1, period.dates.length) * 100
        : version.frequency === "monthly" ? cumulative / Math.max(1, target) * 100 : count / Math.max(1, target) * 100;
      return Math.min(100, Math.round(raw));
    });
    return {
      habit, values, color: colors[habit.color]?.solid || colors.sage.solid,
      total: elapsed.filter(date => getLog(date).completed.includes(habit.id)).length,
      average: Math.round(values.reduce((sum, rate) => sum + rate, 0) / Math.max(1, values.length)),
    };
  });
  const left = 28, right = 306, top = 12, bottom = 106;
  const xFor = i => periods.length === 1 ? 167 : left + i * ((right - left) / (periods.length - 1));
  const yFor = rate => bottom - Math.min(100, rate) / 100 * (bottom - top);
  const tip = (item, i, rate) => <title>{`${displayHabitName(item.habit)} · ${periods[i].label}: ${rate}%`}</title>;
  let mark = 0;
  const marks = pageState.analyticsChartType === "bar"
    ? series.flatMap((item, s) => item.values.map((rate, i) => {
        const groupWidth = Math.min(34, (right - left) / Math.max(1, periods.length) * .62);
        const barWidth = groupWidth / Math.max(1, series.length) - 2;
        const y = yFor(rate);
        return <rect className="analytics-bar" x={xFor(i) - groupWidth / 2 + s * (barWidth + 2)} y={y} width={barWidth} height={bottom - y} rx={Math.min(4, barWidth / 2)} style={{ "--series-color": item.color, "--series-i": s, "--bar-i": mark++ }} key={`${s}-${i}`}>{tip(item, i, rate)}</rect>;
      }))
    : series.map((item, s) => {
        const points = item.values.map((rate, i) => ({ x: xFor(i), y: yFor(rate), rate }));
        return (
          <React.Fragment key={s}>
            <path className="analytics-line" d={smoothPath(points)} style={{ "--series-color": item.color, "--series-i": s }} />
            {points.map((point, i) => <circle className="analytics-point" cx={point.x} cy={point.y} r="3.8" style={{ "--series-color": item.color, "--series-i": s, "--dot-i": mark++ }} key={i}>{tip(item, i, point.rate)}</circle>)}
          </React.Fragment>
        );
      });
  const first = periods[0]?.label || "", last = periods.at(-1)?.label || "";
  return (
    <>
      <div className="analytics-series-summary">
        {series.map(item => (
          <div style={{ "--series-color": item.color }} key={item.habit.id}>
            <span><i></i>{displayHabitName(item.habit)}</span><strong>{item.average}%</strong><small>{tr("review.monthlyAverage")} · {item.total} {tr("review.totalCheckins")}</small>
          </div>
        ))}
      </div>
      <div className="analytics-chart">
        <svg viewBox="0 0 320 128" role="img" aria-label={tr("review.analyticsTitle")}>
          <text x="2" y="16">100%</text><text x="8" y="63">50%</text><text x="14" y="109">0</text>
          <line x1="28" y1="12" x2="306" y2="12" /><line x1="28" y1="59" x2="306" y2="59" /><line x1="28" y1="106" x2="306" y2="106" />
          {marks}
        </svg>
        <div className="period-chart-axis"><span>{first}</span><span>{last !== first ? last : ""}</span></div>
      </div>
    </>
  );
}
