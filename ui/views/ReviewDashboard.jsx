// Review page, monthly report: the month stepper title, headline metrics (habit completion, focus time, days with
// an entry, mood), the day-by-day completion chart, habit-by-habit table with daily sparks, the weekday panel and
// the weekly / monthly habits. Repaints when the old review renderer asks (LifeLedgerViews.render("reviewDashboard")).
// Each block's content is keyed per render (fresh DOM, as the old innerHTML rebuild gave) inside a stable host
// that remembers the previous values for the roll animations.

import { pageState } from "../page.js";
import React, { useLayoutEffect, useRef } from "react";
import { cssVars, dataReady, readData, useViewTick } from "../data-store.js";
import { HairlineEmpty } from "../kit/HairlineEmpty.jsx";
import { useLang } from "../kit/T.jsx";
import { rollInsightMetricValues, reviewMonthDates, reportRangeSentence, insightDailyModel } from "../review-helpers.js";
import { periodTargetFor, versionFor, parseDate, isoWeekKey, weekDatesFromKey, isoDate, countsTowardDaily, focusSessionMinutes, monthKey } from "../../core/model.js";
import { tr, languageText } from "../i18n.js";
import { frequencyLabel, habitStyle, getLog, activeHabits, focusSessionsBetween } from "../habit-model.js";
import { displayHabitName, iconKey, renderIcon, moodLabel } from "../page-language.js";
import { moodCalendarIcon } from "../calendar-review.js";
import { renderAll } from "../page-render.js";
import { formatLocalizedDate } from "../week-journal.js";

const t = (...args) => languageText(...args);
const monthLabel = date => formatLocalizedDate(date, { year: "numeric", month: "long" });
const MOOD_CLASS = { "很好": "mood-good", "平静": "mood-calm", "低落": "mood-low" };

// One model per repaint, shared by the blocks.
let cached = { tick: -1, model: null };
function reportModel(tick) {
  if (cached.tick === tick) return cached.model;
  const prevMonth = new Date(pageState.cursor.getFullYear(), pageState.cursor.getMonth() - 1, 15, 12);
  const dates = reviewMonthDates(pageState.cursor);
  let model = { dates, prevMonth, canGoNext: monthKey(pageState.cursor) < monthKey(new Date()) };
  if (dates.length && globalThis.LifeLedgerAnalytics?.dailySummary) {
    const prevDates = reviewMonthDates(prevMonth);
    const current = insightDailyModel(dates), previous = insightDailyModel(prevDates);
    const minutesIn = ds => ds.length ? Math.round(focusSessionsBetween(ds[0], ds.at(-1)).reduce((n, s) => n + focusSessionMinutes(s), 0)) : 0;
    const moods = { "很好": 0, "平静": 0, "低落": 0 };
    dates.forEach(d => { const mood = getLog(d).mood; if (mood in moods) moods[mood] += 1; });
    model = {
      ...model, current, previous, hasPrev: previous.eligible > 0, moods,
      // A month still running is compared with the same days of last month, not all of it (M6-20).
      minutes: minutesIn(dates), prevMinutes: minutesIn(model.canGoNext ? prevDates : prevDates.slice(0, dates.length)),
      sessions: focusSessionsBetween(dates[0], dates.at(-1)).length,
    };
  }
  cached = { tick, model };
  return model;
}

function useReport() {
  const tick = useViewTick("reviewDashboard");
  return [tick, tick && dataReady() ? reportModel(tick) : null];
}

const Delta = ({ value }) => value == null
  ? <small className="rv-delta">—</small>
  : <small className={`rv-delta ${value > 0 ? "up" : value < 0 ? "down" : ""}`}>{value > 0 ? "+" : ""}{value}</small>;
const diff = (m, a, b) => (m.hasPrev && b != null && a != null) ? a - b : null;

export function ReviewTitle() {
  const [tick, m] = useReport();
  if (!m) return <h2 id="reviewTitle">{"June 2026"}</h2>;
  const step = by => {
    document.querySelector("#reviewTitle").dataset.rvMonthPulse = "1";
    pageState.cursor.setDate(15);
    pageState.cursor.setMonth(pageState.cursor.getMonth() + by);
    renderAll();
  };
  return (
    <h2 id="reviewTitle"><React.Fragment key={tick}>
      <button type="button" className="rv-month-step" data-rv-month="-1" aria-label={t("上个月", "Previous month", "Vormonat")} onClick={() => step(-1)}>‹</button>
      <span>{monthLabel(pageState.cursor)} · {t("月度复盘", "Monthly review", "Monatsrückblick")}</span>
      <button type="button" className="rv-month-step" data-rv-month="1" aria-label={t("下个月", "Next month", "Nächster Monat")} disabled={!m.canGoNext} onClick={() => step(1)}>›</button>
    </React.Fragment></h2>
  );
}

export function ReviewMetrics() {
  const [tick, m] = useReport();
  const host = useRef(null);
  useLayoutEffect(() => { if (m?.current) rollInsightMetricValues(host.current, ".insight-metric-roll", "rvMetric"); }, [tick]);
  return (
    <div className="review-insights" id="reviewInsights" aria-live="polite" ref={host}>
      {m && (m.current ? <Metrics key={tick} m={m} /> : <p className="rv-empty">{t("这个月还没开始。", "This month has not started yet.", "Dieser Monat hat noch nicht begonnen.")}</p>)}
    </div>
  );
}

function Metrics({ m }) {
  const { dates, current, previous } = m;
  const over = dates.length === new Date(pageState.cursor.getFullYear(), pageState.cursor.getMonth() + 1, 0).getDate();
  const span = over
    ? t(`整月 ${dates.length} 天`, `whole month, ${dates.length} days`, `ganzer Monat, ${dates.length} Tage`)
    : t(`本月进行中，截至今天 ${dates.length} 天`, `month in progress, ${dates.length} days so far`, `Monat läuft, ${dates.length} Tage bisher`);
  const prev = monthLabel(m.prevMonth);
  return (
    <>
      <p className="rv-range">{reportRangeSentence(dates)} · {span} · {t(`与 ${prev} 比较`, `compared with ${prev}`, `im Vergleich zu ${prev}`)}</p>
      <div className="insight-metrics rv-metrics">
        <article>
          <span>{t("习惯完成率", "Habit completion", "Gewohnheiten erfüllt")}</span>
          <strong><span className="insight-metric-roll">{current.percent ?? 0}</span><em>%</em><Delta value={diff(m, current.percent, previous.percent)} /></strong>
          <small>{t(`完成 ${current.completed} 次 · 应做 ${current.eligible} 次`, `${current.completed} done of ${current.eligible} planned`, `${current.completed} von ${current.eligible} geplant`)}</small>
        </article>
        <article>
          <span>{t("专注时长", "Focus time", "Fokuszeit")}</span>
          <strong><span className="insight-metric-roll">{(m.minutes / 60).toFixed(1)}</span><em> {t("小时", "h", "Std.")}</em><Delta value={m.hasPrev ? Math.round((m.minutes - m.prevMinutes) / 6) / 10 : null} /></strong>
          <small>{t(`${m.sessions} 次专注`, `${m.sessions} sessions`, `${m.sessions} Einheiten`)}</small>
        </article>
        <article>
          <span>{t("有记录的天数", "Days with an entry", "Tage mit Eintrag")}</span>
          <strong><span className="insight-metric-roll">{current.recordedDays}</span><em> / {dates.length}</em></strong>
          <small>{t("打卡、日记或心情", "Check-in, journal or mood", "Check-in, Tagebuch oder Stimmung")}</small>
        </article>
        <article className="rv-mood">
          <span>{t("心情", "Mood", "Stimmung")}</span>
          <div>{Object.entries(m.moods).map(([mood, n]) => (
            <b className={MOOD_CLASS[mood]} key={mood}><i dangerouslySetInnerHTML={{ __html: moodCalendarIcon(mood) }}></i>{n}<small>{moodLabel(mood)}</small></b>
          ))}</div>
        </article>
      </div>
    </>
  );
}

// Always empty and hidden since the monthly report replaced the generated observations.
export function ReviewObservations() {
  const [, m] = useReport();
  return <section id="reviewObservations" className="insight-observations" aria-live="polite" hidden={m ? true : undefined}></section>;
}

export function ReviewTrendChart() {
  const [tick, m] = useReport();
  const lang = useLang();
  return (
    <div className="review-trend-chart" id="reviewTrendChart" aria-label={globalThis.LifeLedgerCore ? ({ zh: "本月每天的完成率", de: "Erfüllung Tag für Tag" }[lang] || "Completion, day by day") : "Monthly completion trend"}>
      {m?.current && <TrendChart key={tick} points={m.current.points} />}
    </div>
  );
}

const W = 640, H = 200, LEFT = 42, RIGHT = 20, TOP = 20, BOTTOM = 32;

function TrendChart({ points }) {
  const x = i => LEFT + i / Math.max(1, points.length - 1) * (W - LEFT - RIGHT);
  const y = p => TOP + (1 - p / 100) * (H - TOP - BOTTOM);
  let drawing = false;
  const path = points.map((p, i) => {
    if (!p.recorded || p.percent == null) { drawing = false; return ""; }
    const command = drawing ? "L" : "M";
    drawing = true;
    return `${command}${x(i)},${y(p.percent)}`;
  }).join(" ");
  const line = useRef(null), dots = useRef(null), input = useRef(null), readout = useRef(null), cursorLine = useRef(null);
  const show = i => {
    const point = points[i];
    const label = formatLocalizedDate(parseDate(point.date), { month: "short", day: "numeric" });
    const value = point.eligible === 0 ? t("无日常计划", "No daily plan", "Kein Tagesplan")
      : !point.recorded ? t("未记录", "Not recorded", "Nicht erfasst") : `${point.percent}% · ${point.completed}/${point.eligible}`;
    input.current.value = i;
    readout.current.textContent = `${label} · ${value}`;
    input.current.setAttribute("aria-valuetext", readout.current.textContent);
    cursorLine.current.setAttribute("x1", x(i));
    cursorLine.current.setAttribute("x2", x(i));
  };
  const explore = event => {
    const rect = event.currentTarget.getBoundingClientRect(), px = (event.clientX - rect.left) / rect.width * W;
    show(Math.max(0, Math.min(points.length - 1, Math.round((px - LEFT) / (W - LEFT - RIGHT) * (points.length - 1)))));
  };
  useLayoutEffect(() => {
    if (!path.trim()) return;
    const motionOff = document.documentElement.classList.contains("motion-reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const plot = line.current;
    if (!motionOff) {
      plot.style.strokeDasharray = "1";
      plot.style.strokeDashoffset = "1";
      plot.classList.add("insight-plot-line--draw");
      dots.current.classList.add("insight-plot-dots--draw");
      dots.current.querySelectorAll("circle").forEach((node, i) => node.style.setProperty("--dot-i", String(i)));
      requestAnimationFrame(() => requestAnimationFrame(() => { if (plot.isConnected) plot.style.strokeDashoffset = "0"; }));
    }
    show(points.length - 1);
  }, []);
  const heading = (
    <div>
      <h3>{t("每天的完成率", "Completion, day by day", "Erfüllung Tag für Tag")}</h3>
      <p>{t("移动鼠标查看某一天；空白是没有记录的日子。", "Hover to read a day; gaps are days without an entry.", "Mit der Maus einen Tag ansehen; Lücken sind Tage ohne Eintrag.")}</p>
    </div>
  );
  if (!path.trim()) {
    return (
      <>
        <header className="insight-chart-heading">{heading}</header>
        <HairlineEmpty empty={false} asset="./assets/hairline/empty-insights.svg" title={tr("review.trendTitle")}
          help={t("这个月还没有带完成率的日子。先打卡几天，折线会在这里连起来。", "No days with completion data yet this month. Check in for a few days and the line will appear here.", "Noch keine Tage mit Erfüllungsdaten in diesem Monat. Halte ein paar Tage durch, dann erscheint die Linie.")} />
      </>
    );
  }
  const labels = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  return (
    <>
      <header className="insight-chart-heading">{heading}<output id="insightPointReadout" aria-live="polite" ref={readout}></output></header>
      <svg id="insightTrendSvg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("review.trendTitle")} onPointerMove={event => { if (event.pointerType !== "touch") explore(event); }} onClick={explore}>
        <g className="insight-plot-grid">
          {[0, 50, 100].map(p => (
            <React.Fragment key={p}><line x1={LEFT} y1={y(p)} x2={W - RIGHT} y2={y(p)} /><text x="0" y={y(p) + 4}>{p}%</text></React.Fragment>
          ))}
          {labels.map(i => (
            <text key={i} x={x(i)} y={H - 4} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}>
              {formatLocalizedDate(parseDate(points[i].date), { month: "short", day: "numeric" })}
            </text>
          ))}
        </g>
        <path className="insight-plot-line" pathLength="1" d={path} ref={line} />
        <g className="insight-plot-dots" ref={dots}>
          {points.map((p, i) => p.recorded && p.percent != null && <circle key={i} cx={x(i)} cy={y(p.percent)} r="3" />)}
        </g>
        <line id="insightCursorLine" y1={TOP} y2={H - BOTTOM} ref={cursorLine} />
      </svg>
      <label className="insight-chart-explore">
        <span>{t("左右探索日期", "Explore dates", "Datum erkunden")}</span>
        <input id="insightDateScrubber" type="range" min="0" max={points.length - 1} defaultValue={points.length - 1} step="1" ref={input} onInput={event => show(Number(event.currentTarget.value))} />
      </label>
    </>
  );
}

// Daily marks for one habit across the month: done (tall), missed (short), not planned (baseline).
function HabitSpark({ habit, dates }) {
  const w = 84, h = 14, gap = 1;
  const bw = Math.max(1, (w - gap * (dates.length - 1)) / dates.length);
  const labels = { done: t("已完成", "Done", "Erledigt"), miss: t("未完成", "Missed", "Offen"), gap: t("未计划", "Not planned", "Nicht geplant") };
  return (
    <svg className="rv-habit-spark rv-habit-spark--enter" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={displayHabitName(habit)}>
      <g>{dates.map((date, i) => {
        const planned = versionFor(habit, date) && countsTowardDaily(habit, date);
        const done = planned && getLog(date).completed.includes(habit.id);
        const title = <title>{`${formatLocalizedDate(parseDate(date), { month: "short", day: "numeric" })} · ${!planned ? labels.gap : done ? labels.done : labels.miss}`}</title>;
        const common = { key: date, x: (i * (bw + gap)).toFixed(1), width: bw.toFixed(1), style: { "--spark-i": i } };
        if (!planned) return <rect {...common} y={h - 3} height="3" className="rv-spark-gap">{title}</rect>;
        const barH = done ? h - 3 : 4;
        return <rect {...common} y={done ? 1 : h - barH - 1} height={barH} className={done ? "rv-spark-on" : "rv-spark-miss"}>{title}</rect>;
      })}</g>
    </svg>
  );
}

export function ReviewHabitCompare() {
  const [tick, m] = useReport();
  return (
    <div className="review-habit-compare" id="reviewHabitCompare">
      {m?.current && <HabitCompare key={tick} m={m} />}
    </div>
  );
}

function HabitCompare({ m }) {
  const { dates, current, previous } = m;
  const habits = readData().habits;
  const rows = [...current.rows].sort((a, b) => b.percent - a.percent);
  return (
    <>
      <section className="insight-habit-panel rv-panel">
        <header>
          <h3>{t("每个习惯", "Habit by habit", "Gewohnheit für Gewohnheit")}</h3>
          <p>{t("完成率 = 完成次数 ÷ 这个月按计划应做的次数；右列是和上个月相比的百分点。", "Completion = times done ÷ times planned this month; the last column is the change vs last month in percentage points.", "Quote = erledigt ÷ in diesem Monat geplant; rechts die Änderung zum Vormonat in Prozentpunkten.")}</p>
        </header>
        {rows.length ? (
          <table className="rv-table rv-table--sparks">
            <thead><tr>
              <th>{t("习惯", "Habit", "Gewohnheit")}</th><th>{t("每日", "Daily", "Täglich")}</th><th>{t("完成 / 应做", "Done / planned", "Erledigt / geplant")}</th>
              <th>{t("完成率", "Rate", "Quote")}</th><th>{t("比上月（百分点）", "vs last month (pp)", "zum Vormonat (Pp.)")}</th>
            </tr></thead>
            <tbody>{rows.map(row => {
              const habit = habits.find(h => h.id === row.id), old = previous.rows.find(p => p.id === row.id);
              return (
                <tr style={cssVars(habitStyle(habit))} key={row.id}>
                  <th scope="row"><span className="insight-habit-icon" dangerouslySetInnerHTML={{ __html: renderIcon(iconKey(habit)) }}></span>{displayHabitName(habit)}</th>
                  <td className="rv-spark-cell"><HabitSpark habit={habit} dates={dates} /></td>
                  <td>{row.completed} / {row.eligible}</td>
                  <td><span className="rv-bar"><i style={{ width: `${row.percent}%` }}></i></span><b>{row.percent}%</b></td>
                  <td><Delta value={old ? diff(m, row.percent, old.percent) : null} /></td>
                </tr>
              );
            })}</tbody>
          </table>
        ) : (
          <HairlineEmpty asset="./assets/hairline/empty-insights.svg" title={tr("review.insufficient")}
            help={t("这个月还没有足够的习惯数据。先坚持打卡几天再来看对比。", "Not enough habit data this month yet. Check in for a few days to see comparisons.", "Noch zu wenig Gewohnheitsdaten in diesem Monat. Halte ein paar Tage durch, dann siehst du Vergleiche.")} />
        )}
      </section>
      <section className="insight-weekday-panel rv-panel">
        <header>
          <h3>{t("一周里哪天最稳", "Your steadiest weekday", "Dein stärkster Wochentag")}</h3>
          <p>{t("这个月每个星期几的平均完成率。", "Average completion per weekday this month.", "Durchschnitt je Wochentag in diesem Monat.")}</p>
        </header>
        <div className="rv-weekdays rv-weekdays--enter">{current.weekdays.map((r, i) => (
          <div className="rv-weekday" key={i}>
            <span>{pageState.i18n[pageState.currentLang].calendar.weekdays[i]}</span>
            <div className="insight-weekday-track" aria-hidden="true"><i style={{ height: `${r.percent || 0}%` }}></i></div>
            <strong>{r.eligible ? `${r.percent}%` : "—"}</strong>
          </div>
        ))}</div>
      </section>
    </>
  );
}

export function ReviewPeriodHabits() {
  const [tick, m] = useReport();
  const list = useRef(null);
  const items = m?.current ? periodHabits(m.dates) : [];
  useLayoutEffect(() => {
    if (!list.current) return;
    const frame = requestAnimationFrame(() => list.current?.classList.add("review-period-habits-list--enter"));
    return () => cancelAnimationFrame(frame);
  }, [tick]);
  return (
    <section id="reviewPeriodHabits" className="insight-period-habits">
      {items.length > 0 && (
        <React.Fragment key={tick}>
          <h3>{t("按周、按月计的习惯", "Weekly & monthly habits", "Wöchentliche & monatliche Gewohnheiten")}</h3>
          <div className="review-period-habits-list review-period-habits-list--live" ref={list}>{items}</div>
        </React.Fragment>
      )}
    </section>
  );
}

function periodHabits(dates) {
  const end = dates.at(-1);
  return activeHabits(end).filter(h => !countsTowardDaily(h, end) && ["weekly", "monthly"].includes(versionFor(h, end)?.frequency)).map(h => {
    const v = versionFor(h, end);
    const start = v.frequency === "monthly" ? dates[0] : isoDate(weekDatesFromKey(isoWeekKey(parseDate(end))).monday);
    const count = dates.filter(d => d >= start && versionFor(h, d)?.frequency === v.frequency && getLog(d).completed.includes(h.id)).length;
    const total = v.frequency === "monthly" ? count : dates.filter(d => versionFor(h, d)?.frequency === "weekly" && getLog(d).completed.includes(h.id)).length;
    return (
      <article style={cssVars(habitStyle(h))} key={h.id}>
        <span className="insight-habit-icon" dangerouslySetInnerHTML={{ __html: renderIcon(iconKey(h)) }}></span>
        <div><strong>{displayHabitName(h)}</strong><small>{frequencyLabel(v)}</small></div>
        <b>{v.frequency === "monthly" ? `${count} / ${periodTargetFor(v)}` : t(`本月 ${total} 次`, `${total} this month`, `${total} im Monat`)}</b>
      </article>
    );
  });
}
