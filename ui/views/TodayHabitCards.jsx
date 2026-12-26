// Today's habit cards — 7-day rhythm, month heatmap, weekly/monthly frequency calendar — converted from the string
// renderers in public/today-widgets.js. Repaint on data saves and LifeLedgerViews.render("todayWidgets").
import React, { useState } from "react";
import { isoDate, parseDate, periodTargetFor, versionFor } from "../../core/model.js";
import { dataReady, useData, useViewTick } from "../data-store.js";
import { pageState } from "../page.js";
import { tr } from "../i18n.js";
import { switchToView } from "../boot.js";
import { colors } from "../runtime.js";
import { activeHabits, dailyHabits, getLog } from "../habit-model.js";
import { displayHabitName, weekdayShortName } from "../page-language.js";
import { isFutureDate, selectPlanningDate } from "../today-actions.js";
import { openDrawer } from "./DayDrawer.jsx";
import { Icon } from "../kit/Icon.jsx";
import { useLang } from "../kit/T.jsx";
import { useTw } from "./today-widget-text.js";
import { readPref, savePref } from "./today-prefs.js";
import { Art, CardArticle } from "./TodayWidgetShells.jsx";

const LOCALE = { en: "en-GB", zh: "zh-CN", de: "de-DE" };
const editing = () => document.getElementById("todayView")?.classList.contains("tc-editing");
const Spacer = () => <span className="tw-heat-cell is-spacer" aria-hidden="true" />;
const WEEK = [1, 2, 3, 4, 5, 6, 0];

// The selected day, or null before the page data is up (server-side renders draw the empty shells).
function useSelectedDay() {
  useData();
  useViewTick("todayWidgets");
  return dataReady() ? pageState.selectedPlanningDate : null;
}

const dayScore = key => {
  const habits = dailyHabits(key), done = habits.filter(h => getLog(key).completed.includes(h.id)).length, future = isFutureDate(key);
  return { done, total: habits.length, future, ratio: habits.length && !future ? done / habits.length : 0 };
};

// ---- 7-day rhythm ----
function openRhythmReview() {
  Promise.resolve(switchToView("review")).then(() => requestAnimationFrame(() => {
    const details = document.getElementById("reviewDetailedMetrics");
    if (details) details.open = true;
    document.querySelector(".chart-panel")?.scrollIntoView({ block: "nearest" });
  }));
}

export function RhythmCard() {
  const t = useTw();
  const lang = useLang();
  const date = useSelectedDay();
  const days = [];
  if (date) {
    const end = parseDate(date);
    for (let off = 6; off >= 0; off--) {
      const d = new Date(end);
      d.setDate(end.getDate() - off);
      const key = isoDate(d), scored = dailyHabits(key);
      days.push({ key, label: weekdayShortName(d.getDay()), done: scored.filter(h => getLog(key).completed.includes(h.id)).length, total: scored.length, future: isFutureDate(key) });
    }
  }
  const past = days.filter(d => !d.future), sumDone = past.reduce((s, d) => s + d.done, 0), sumAll = past.reduce((s, d) => s + d.total, 0);
  const pct = date ? `${sumAll ? Math.round(sumDone / sumAll * 100) : 0}%` : "";
  const tomorrow = date && parseDate(date);
  if (tomorrow) tomorrow.setDate(tomorrow.getDate() + 1);
  // One-letter weekday ("日" / "S") for columns too narrow for "周日" / "Sun"; CSS swaps it in via data-n.
  const narrow = label => lang === "zh" ? label.slice(-1) : label.slice(0, 1);
  return (
    <CardArticle id="rhythm" onOpen={openRhythmReview} hitLabel={date ? [t("rhythm"), pct, tr("review.rhythm")].join(", ") : undefined}
      side={<strong className="tw-side tw-rhythm-pct" title={t("rhythmAvg")}>{pct}</strong>}>
      <ol className="tw-rhythm-days">
        {days.map(d => (
          <li key={d.key}>
            <button type="button" data-date={d.key} className={d.key === date ? "is-selected" : ""} disabled={d.future} onClick={() => selectPlanningDate(d.key)}>
              <span data-n={narrow(d.label)}>{d.label}</span>
              <i style={{ "--fill": d.total ? d.done / d.total : 0 }} />
              <b>{d.future ? "—" : `${d.done}/${d.total}`}</b>
            </button>
          </li>
        ))}
      </ol>
      <p className="tw-caption tw-rhythm-tomorrow">{tomorrow ? `${t("tomorrow")} · ${t("tomorrowCount", { n: dailyHabits(isoDate(tomorrow)).length })}` : ""}</p>
    </CardArticle>
  );
}

// ---- habit heatmap: S/L this month, M the last 26 weeks ----
const PAL = { green: "#00ad7c", blue: "#258fe5" };
const PALETTE_KEY = "life-ledger-heatmap-palette";
const heatColor = (p, lv) => p === "spectrum" ? `hsl(${8 + lv * 26} 75% 53%)` : PAL[p] || PAL.green;
const heatBg = (p, lv) => lv ? `color-mix(in srgb, ${heatColor(p, lv)} ${20 + lv * 10}%, var(--tw-surface))` : "var(--tw-heat-empty)";
const level = r => (r ? Math.max(1, Math.ceil(r * 4)) * 2 : 0);   // 0,2,4,6,8 → five visible steps
const palette = () => readPref(PALETTE_KEY) || "green";

function HeatCell({ day, selected, color }) {
  const d = dayScore(day), label = `${day} · ${d.future ? "—" : `${d.done}/${d.total}`}`;
  return (
    <button type="button" className={`tw-heat-cell${d.future ? " is-future" : ""}${day === selected ? " is-selected" : ""}${day === isoDate(new Date()) ? " is-today" : ""}`}
      data-date={day} title={label} aria-label={label} disabled={d.future} style={{ background: heatBg(color, level(d.ratio)) }}
      onClick={() => { if (!editing()) openDrawer(day); }} />
  );
}

export function HeatmapCard({ size = "S" }) {
  const t = useTw();
  const lang = useLang();
  const date = useSelectedDay();
  const pal = palette();
  const cells = [];
  let month = "", stats = [];
  if (date) {
    const sel = parseDate(date), y = sel.getFullYear(), m = sel.getMonth();
    if (size === "M") {
      // Last 26 weeks, Monday rows, newest week on the right — a real contribution heatmap.
      const mon = new Date(sel);
      mon.setDate(sel.getDate() - ((sel.getDay() + 6) % 7) - 25 * 7);
      for (let i = 0; i < 26 * 7; i++) { const d = new Date(mon); d.setDate(mon.getDate() + i); const key = isoDate(d); cells.push(<HeatCell key={key} day={key} selected={date} color={pal} />); }
      month = t("heat26");
    } else {
      const offset = (new Date(y, m, 1).getDay() + 6) % 7;
      for (let i = 0; i < offset; i++) cells.push(<Spacer key={`s${i}`} />);
      for (let day = 1; day <= new Date(y, m + 1, 0).getDate(); day++) { const key = isoDate(new Date(y, m, day, 12)); cells.push(<HeatCell key={key} day={key} selected={date} color={pal} />); }
      while (cells.length < 42) cells.push(<Spacer key={`e${cells.length}`} />);
      month = new Intl.DateTimeFormat(LOCALE[lang], { year: size === "L" ? "numeric" : undefined, month: "short" }).format(new Date(y, m, 1, 12));
    }
    // Month stats — completion rate, full days, best streak.
    let done = 0, all = 0, full = 0, run = 0, best = 0;
    for (let day = 1; day <= new Date(y, m + 1, 0).getDate(); day++) {
      const d = dayScore(isoDate(new Date(y, m, day, 12)));
      if (d.future) break;
      done += d.done; all += d.total;
      if (d.total && d.done === d.total) { full++; run++; best = Math.max(best, run); } else run = 0;
    }
    stats = [[t("heatRate"), `${all ? Math.round(done / all * 100) : 0}%`], [t("heatFull"), `${full}`], [t("heatBest"), `${best} ${t("days")}`]];
  }
  return (
    <CardArticle id="heatmap" tappable={false} side={<span className="tw-side tw-heat-month">{month}</span>}>
      <div className="tw-heat-stats">{stats.map(([k, v]) => <div key={k}><b>{v}</b><span>{k}</span></div>)}</div>
      <div className="tw-heat-box">
        <div className="tw-heat-weekdays" aria-hidden="true">{date ? WEEK.map(d => <span key={d}>{weekdayShortName(d).slice(0, 2)}</span>) : null}</div>
        <div className="tw-heat-grid">{cells}</div>
      </div>
      <p className="tw-heat-legend">
        <span>{t("less")}</span>
        {[0, 2, 4, 6, 8].map(lv => <i key={lv} style={{ background: heatBg(pal, lv) }} />)}
        <span>{t("more")}</span>
      </p>
    </CardArticle>
  );
}

// Card settings sheet: the heatmap palette.
export function HeatmapSettings() {
  const t = useTw();
  const [value, setValue] = useState(palette);
  return (
    <label className="tw-setting">
      <span>{t("palette")}</span>
      <select value={value} onChange={e => { setValue(e.target.value); savePref(PALETTE_KEY, e.target.value); globalThis.LifeLedgerViews.render("todayWidgets"); }}>
        {["green", "blue", "spectrum"].map(p => <option key={p} value={p}>{t(p)}</option>)}
      </select>
    </label>
  );
}

// ---- frequency habits (weekly / monthly targets): this month's record distribution (user 10/21) ----
const PICK_KEY = "life-ledger-freq-habit";
const freqHabits = date => activeHabits(date).filter(h => ["weekly", "monthly"].includes(versionFor(h, date)?.frequency));

export function FreqCard() {
  const t = useTw();
  const lang = useLang();
  const date = useSelectedDay();
  const [, repaint] = useState(0);
  const list = date ? freqHabits(date) : [];
  if (!list.length) {
    return (
      <CardArticle id="freq" tappable={false} side={<span className="tw-side tw-freq-month" />}>
        <div className="tw-freq-info">
          <div className="tw-ring"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx={18} cy={18} r="15.5" /><circle className="on" cx={18} cy={18} r="15.5" /></svg><b className="tw-freq-count" /></div>
          <div className="tw-freq-tabs" role="tablist" />
        </div>
        <div className="tw-heat-box">
          <div className="tw-heat-weekdays" aria-hidden="true" />
          <div className="tw-freq-grid tw-heat-grid">
            {date ? <div className="tw-empty tw-freq-empty"><Art name="empty-habits" /><strong>{t("freqEmptyTitle")}</strong><p>{t("freqEmpty")}</p></div> : null}
          </div>
        </div>
      </CardArticle>
    );
  }
  const sel = parseDate(date), y = sel.getFullYear(), m = sel.getMonth();
  const pick = readPref(PICK_KEY);
  const habit = list.find(h => h.id === pick) || list[0], v = versionFor(habit, date), color = (colors[habit.color] || colors.sage).solid;
  const cells = [];
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  for (let i = 0; i < offset; i++) cells.push(<Spacer key={`s${i}`} />);
  let monthDone = 0;
  for (let day = 1; day <= new Date(y, m + 1, 0).getDate(); day++) {
    const key = isoDate(new Date(y, m, day, 12)), done = getLog(key).completed.includes(habit.id), future = isFutureDate(key);
    if (done) monthDone++;
    cells.push(
      <button key={key} type="button" className={`tw-heat-cell tw-freq-day${done ? " is-done" : ""}${future ? " is-future" : ""}${key === date ? " is-selected" : ""}`}
        data-date={key} aria-pressed={done} aria-label={key} disabled={future} style={{ "--c": color }} onClick={() => openDrawer(key)}>{day}</button>,
    );
  }
  while (cells.length < 42) cells.push(<Spacer key={`e${cells.length}`} />);
  // Week target counts Monday–Sunday of the selected date; month target counts the month.
  let n = monthDone;
  if (v.frequency === "weekly") {
    const mon = new Date(sel);
    mon.setDate(sel.getDate() - ((sel.getDay() + 6) % 7));
    n = 0;
    for (let i = 0; i < 7; i++) { const d = new Date(mon); d.setDate(mon.getDate() + i); if (getLog(isoDate(d)).completed.includes(habit.id)) n++; }
  }
  const target = periodTargetFor(v) || 1;
  const title = t(v.frequency === "weekly" ? "freqWeek" : "freqMonth", { done: n, target });
  const choose = id => { savePref(PICK_KEY, id); repaint(x => x + 1); };
  return (
    // The ring shows this period's progress; its colour stays the card's own (as shipped; the old script's
    // per-habit colour never reached the card).
    <CardArticle id="freq" tappable={false} style={{ "--p": Math.min(1, n / target) }}
      side={<span className="tw-side tw-freq-month">{new Intl.DateTimeFormat(LOCALE[lang], { month: "short" }).format(new Date(y, m, 1, 12))}</span>}>
      <div className="tw-freq-info">
        <div className="tw-ring" aria-label={title}>
          <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx={18} cy={18} r="15.5" /><circle className="on" cx={18} cy={18} r="15.5" /></svg>
          <b className="tw-freq-count" title={title}>{`${n}/${target}`}</b>
        </div>
        <div className="tw-freq-tabs" role="tablist">
          <span className="tw-freq-icon" style={{ "--c": color }}><Icon name={habit.icon} /></span>
          {list.length > 1
            ? list.map(h => <button key={h.id} type="button" role="tab" data-h={h.id} aria-selected={h === habit} onClick={() => choose(h.id)}>{displayHabitName(h)}</button>)
            : <strong>{displayHabitName(habit)}</strong>}
        </div>
      </div>
      <div className="tw-heat-box">
        <div className="tw-heat-weekdays" aria-hidden="true">{WEEK.map(d => <span key={d}>{weekdayShortName(d)}</span>)}</div>
        <div className="tw-freq-grid tw-heat-grid">{cells}</div>
      </div>
    </CardArticle>
  );
}
