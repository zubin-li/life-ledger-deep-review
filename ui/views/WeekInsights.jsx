// Week page "Weekly Insights" module: completion rate (vs last week), best day, best habit streak, focus minutes
// with journal days (vs last week), week spending (vs last week) and the hosted top-insight links. Repaints when
// the week workspace commits (LifeLedgerViews.render("weekInsights")).

import { pageState } from "../page.js";
import React, { useLayoutEffect, useRef } from "react";
import { dataReady, readData, useViewTick } from "../data-store.js";
import { T, L } from "../kit/T.jsx";
import { Roll } from "../kit/Roll.jsx";
import { tr, languageText } from "../i18n.js";
import { weekDatesFromKey, isoDate, parseDate } from "../../core/model.js";
import { switchToView } from "../boot.js";
import { activeHabits, getLog, dailyHabits } from "../habit-model.js";
import { temporalSpendCompareHint, habitStreak, formatLocalizedDate } from "../week-journal.js";
import { top as insightsTop } from "../../core/insights.js";
import { mountHairline } from "../motion.js";
import { setViewMonth } from "../ledger-ui.jsx";

function eachDay(startIso, endIso, fn) {
  const day = parseDate(startIso), end = parseDate(endIso);
  while (day <= end) { fn(isoDate(day)); day.setDate(day.getDate() + 1); }
}
const weekBefore = iso => { const d = parseDate(iso); d.setDate(d.getDate() - 7); return isoDate(d); };

/** Days in [startIso, endIso] with a journal note or mood reason (same rule as the timeline feed). */
export function journalEntryDaysInRange(startIso, endIso) {
  if (!startIso || !endIso || startIso > endIso) return 0;
  let count = 0;
  eachDay(startIso, endIso, iso => {
    const log = getLog(iso);
    if (String(log.note || "").trim() || String(log.moodReason || "").trim()) count += 1;
  });
  return count;
}

export function alignedWeekJournalCompare(startDay, rangeEnd) {
  const current = journalEntryDaysInRange(startDay, rangeEnd);
  const previous = journalEntryDaysInRange(weekBefore(startDay), weekBefore(rangeEnd));
  if (current === previous) return { direction: "same", current, previous, deltaDays: 0 };
  return { direction: current > previous ? "up" : "down", current, previous, deltaDays: Math.abs(current - previous) };
}

export function habitCompletionStatsInRange(startIso, endIso) {
  const todayKey = isoDate(new Date());
  let totalScored = 0, totalDone = 0;
  eachDay(startIso, endIso, iso => {
    if (iso > todayKey) return;
    const scored = dailyHabits(iso);
    totalScored += scored.length;
    totalDone += scored.filter(h => getLog(iso).completed.includes(h.id)).length;
  });
  return { totalScored, totalDone, rate: totalScored > 0 ? Math.round((totalDone / totalScored) * 100) : null };
}

export function alignedWeekCompletionCompare(startDay, rangeEnd) {
  const current = habitCompletionStatsInRange(startDay, rangeEnd);
  if (current.rate == null) return null;
  const previous = habitCompletionStatsInRange(weekBefore(startDay), weekBefore(rangeEnd));
  if (previous.rate == null) return null;
  if (current.rate === previous.rate) return { direction: "same", current: current.rate, previous: previous.rate, deltaPoints: 0 };
  return { direction: current.rate > previous.rate ? "up" : "down", current: current.rate, previous: previous.rate, deltaPoints: Math.abs(current.rate - previous.rate) };
}

function weekModel() {
  const data = readData();
  const { monday } = weekDatesFromKey(pageState.selectedWorkspaceWeek);
  const todayKey = isoDate(new Date());
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const startDay = isoDate(monday), endDay = isoDate(sunday);
  const rangeEnd = endDay > todayKey ? todayKey : endDay;
  const started = startDay <= rangeEnd;

  let bestDay = "—", maxDone = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = isoDate(d);
    const done = dailyHabits(iso).filter(h => getLog(iso).completed.includes(h.id)).length;
    if (iso <= todayKey && done > maxDone) { maxDone = done; bestDay = formatLocalizedDate(d, { weekday: "short" }); }
  }

  const completion = started ? habitCompletionStatsInRange(startDay, rangeEnd) : { rate: 0, totalScored: 0 };
  let completionHint = "";
  if (started && completion.totalScored > 0) {
    const cmp = alignedWeekCompletionCompare(startDay, rangeEnd);
    if (cmp) completionHint = cmp.direction === "same" ? tr("week.completionSamePeriod") : tr(cmp.direction === "up" ? "week.completionMorePeriod" : "week.completionLessPeriod", { n: cmp.deltaPoints });
  }

  const streakDate = endDay < todayKey ? endDay : todayKey;
  const streakHabits = activeHabits(streakDate);
  const streak = startDay > todayKey || !streakHabits.length ? 0 : Math.max(0, ...streakHabits.map(h => habitStreak(h.id, streakDate)));

  const focus = Math.round((data.focusSessions || []).filter(s => s.date >= startDay && s.date <= endDay && ["completed", "finishedEarly", "interrupted"].includes(s.outcome)) // "End now" minutes count too (M5-33)
    .reduce((sum, s) => sum + (Number(s.actualMinutes || s.durationMinutes) || 0), 0)); // round the total once, like Review (ARCH-6)

  const journalDays = started ? journalEntryDaysInRange(startDay, rangeEnd) : 0;
  let journalHint = "";
  if (journalDays > 0) {
    const base = journalDays === 1 ? tr("week.journalDaysOne") : tr("week.journalDaysMany", { n: journalDays });
    const cmp = alignedWeekJournalCompare(startDay, rangeEnd);
    const delta = cmp.direction === "same" ? tr("week.journalSamePeriod") : tr(cmp.direction === "up" ? "week.journalMorePeriod" : "week.journalLessPeriod", { n: cmp.deltaDays });
    journalHint = delta ? `${base} · ${delta}` : base;
  }

  const Ledger = globalThis.LifeLedgerLedger;
  let spent = 0, spending = "—", spendHint = "";
  if (data.ledger && Ledger && started) {
    const ledger = Ledger.normalize(data.ledger, { lang: pageState.currentLang });
    if (ledger.transactions.length) {
      spent = Math.abs(Ledger.rangeSummary(ledger, startDay, rangeEnd).expenseMinor);
      spending = Ledger.formatMoney(spent ? -spent : 0, ledger.settings.defaultCurrency, pageState.i18n[pageState.currentLang]?.locale || "de-DE");
      spendHint = temporalSpendCompareHint(Ledger.alignedWeekSpendCompare(ledger, startDay, rangeEnd), {
        same: "week.spendingSamePeriod", less: "week.spendingLessPeriod", more: "week.spendingMorePeriod",
        moreAmount: "week.spendingMorePeriodAmount", new: "week.spendingNewPeriod",
      });
    }
  }

  return {
    rate: `${completion.rate ?? 0}%`, completionHint, bestDay, journalHint, spending, spendHint,
    streak: languageText(`${streak} 天`, `${streak} days`, `${streak} Tage`),
    focus: languageText(`${focus} 分钟`, `${focus} min`, `${focus} Min.`),
    canOpenMoney: Boolean(data.ledger?.transactions?.length),
    hasData: (completion.totalDone ?? 0) > 0 || focus > 0 || spent > 0 || journalDays > 0,
    top: pageState.hostedCloudMode ? insightsTop(data, pageState.selectedWorkspaceWeek) : [],
  };
}

const EMPTY = { rate: "0%", bestDay: "—", streak: "0 days", focus: "0 min", spending: "—", hasData: true, top: [] };

export function WeekInsights({ collapsed = false } = {}) {
  const tick = useViewTick("weekInsights");
  const m = tick && dataReady() ? weekModel() : EMPTY;
  const grid = useRef(null), art = useRef(null);
  useLayoutEffect(() => {
    if (!tick) return;
    const el = grid.current;
    el.classList.add("week-insights--loading");
    const frame = requestAnimationFrame(() => el.classList.remove("week-insights--loading"));
    if (!m.hasData) mountHairline(art.current, "./assets/hairline/week-insights-empty.svg");
    return () => cancelAnimationFrame(frame);
  }, [tick]);
  const openMoney = () => {
    if (!readData().ledger?.transactions?.length) return;
    setViewMonth(isoDate(weekDatesFromKey(pageState.selectedWorkspaceWeek).monday).slice(0, 7));
    switchToView("ledger");
  };
  const hint = (id, text) => <small className="week-insight-hint" id={id} hidden={!text}>{text}</small>;
  return (
    <div className="module-body" id="module-body-insights" hidden={collapsed}>
      <div className={`week-insights-empty hairline-mount is-empty${m.hasData ? "" : " ll-empty-enter"}`} id="weekInsightsEmptyArt" hidden={m.hasData} aria-hidden="true" ref={art}></div>
      <ol className="week-top-insights" id="weekTopInsights" hidden={!m.top.length}>
        {m.top.map((item, i) => (
          <li key={i}><button type="button" className="week-top-insight" data-insight-open="" onClick={() => switchToView("insights")}>{item.title}</button></li>
        ))}
      </ol>
      <div className="week-insights-grid" id="weekInsightsGrid" ref={grid}>
        <div className="week-insight-card">
          <span className="week-insight-label" id="weekRateLabel"><T k="week.completionRate">{"Completion Rate"}</T></span>
          {" "}<Roll quiet={!tick} className="week-insight-value" id="weekCompletionRate" value={m.rate} />
          {" "}{hint("weekCompletionHint", m.completionHint)}
        </div>
        <div className="week-insight-card">
          <span className="week-insight-label" id="weekBestDayLabel"><T k="week.bestDay">{"Best Day"}</T></span>
          {" "}<Roll quiet={!tick} className="week-insight-value" id="weekBestDay" value={m.bestDay} />
        </div>
        <div className="week-insight-card">
          <span className="week-insight-label" id="weekStreakLabel"><L zh="最长习惯连续" en="Best habit streak" de="Längste Gewohnheitsserie">{"Active Streak"}</L></span>
          {" "}<Roll quiet={!tick} className="week-insight-value" id="weekStreak" value={m.streak} />
        </div>
        <div className="week-insight-card">
          <span className="week-insight-label" id="weekFocusMinutesLabel"><T k="week.focusTime">{"Focus Time"}</T></span>
          {" "}<Roll quiet={!tick} className="week-insight-value" id="weekFocusMinutes" value={m.focus} />
          {" "}{hint("weekJournalHint", m.journalHint)}
        </div>
        {" "}
        <button type="button" className="week-insight-card week-insight-card--ledger" id="weekSpendingCard" onClick={openMoney}
          disabled={tick ? !m.canOpenMoney : undefined} aria-disabled={tick ? String(!m.canOpenMoney) : undefined} aria-label={tick ? tr("week.openMoney") : ""}>
          <span className="week-insight-label" id="weekSpendingLabel"><T k="week.spending">{"Week spending"}</T></span>
          {" "}<Roll quiet={!tick} className="week-insight-value" id="weekSpendingValue" value={m.spending} />
          {" "}{hint("weekSpendingHint", m.spendHint)}
        </button>
      </div>
    </div>
  );
}
