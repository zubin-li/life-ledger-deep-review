// Month calendars: the Today page calendar (cursor month, channel "calendar") and the Timeline sidebar calendar
// (timelineCursor month, channel "journalCalendar"). Both share the day cells, view switch, weekday row and legend.
// The old renderers (renderCalendar / renderJournalCalendar) now only ask for a repaint; the grid is remounted per
// repaint like the old innerHTML swap, so entrance motion keyed to fresh cells still runs.

import { CardHead } from "./TodayWidgetShells.jsx";
import { pageState } from "../page.js";
import React, { useEffect } from "react";
import { dataReady, useViewTick } from "../data-store.js";
import { T, useLang } from "../kit/T.jsx";
import { selectPlanningDate, isFutureDate, loadCalendarPhotoMonth } from "../today-actions.js";
import { tr } from "../i18n.js";
import { isoWeekKey, isoDate } from "../../core/model.js";
import { renderTimeline, renderAll } from "../page-render.js";
import { openDrawer } from "./DayDrawer.jsx";
import { moodCalendarIcon, setCalendarViewMode, calendarHeatLevel, moodCalendarClass } from "../calendar-review.js";
import { formatDateChip, moodLabel, monthName } from "../page-language.js";
import { dailyHabits, getLog } from "../habit-model.js";
import { calendarPhotosByDate } from "../runtime.js";
import { loadGoogleCalendarMonth, calendarEventsForDate } from "../google-calendar.js";

const ZH_WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
const MOOD_KIND = { 很好: "good", 平静: "calm", 低落: "low" };

function useCalendar(channel) {
  const tick = useViewTick(channel);
  useLang();
  return { tick, live: tick > 0 && dataReady() };
}

// 42 cells (6 weeks from the Monday on/before the 1st) plus the month's average completion.
function monthModel(viewDate) {
  const year = viewDate.getFullYear(), month = viewDate.getMonth();
  const start = new Date(year, month, 1 - (new Date(year, month, 1, 12).getDay() + 6) % 7, 12);
  const today = isoDate(new Date());
  const currentWeek = isoWeekKey(new Date());
  let total = 0;
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = isoDate(d), log = getLog(key), scored = dailyHabits(key);
    const done = scored.filter(h => log.completed.includes(h.id)).length;
    const progress = scored.length ? Math.round(done / scored.length * 100) : 0;
    if (d.getMonth() === month) total += progress;
    return {
      d, key, log, progress, inMonth: d.getMonth() === month, today: key === today, future: key > today, currentWeek: isoWeekKey(d) === currentWeek,
      events: calendarEventsForDate(key).length, photos: (calendarPhotosByDate.get(key) || []).length, reason: String(log.moodReason || "").trim(),
    };
  });
  return { year, month, cells, completion: `${Math.round(total / new Date(year, month + 1, 0).getDate())}%` };
}

const title = (year, month) => tr("calendar.title", { year, month: month + 1, monthName: monthName(month) });

function DayCell({ cell, selected, onPick }) {
  const mode = pageState.calendarViewMode;
  const { d, log, progress, reason, photos, events } = cell;
  const moodText = log.mood ? moodLabel(log.mood) : tr("calendar.empty");
  const memory = [reason ? tr("moodReason.summary", { reason }) : "", photos ? tr("drawer.photoCount", { count: photos }) : ""].filter(Boolean).join(" · ");
  const status = [mode === "mood" ? moodText : `${progress}%`, memory].filter(Boolean).join(" · ");
  const classes = ["calendar-day", mode === "mood" ? moodCalendarClass(log.mood) : "", mode === "heatmap" ? `heat-${calendarHeatLevel(progress)}` : "",
    cell.inMonth ? "" : "outside", cell.today ? "today" : "", cell.future ? "future" : "", cell.currentWeek ? "current-week" : "", selected ? "selected" : ""];
  return (
    <button className={classes.join(" ")} data-date={cell.key} aria-label={`${formatDateChip(d)} · ${status}`} onClick={() => onPick(cell.key)}>
      <span className="day-number">{d.getDate()}</span>
      {mode === "mood" && log.mood && <span className={`day-mood mood-${MOOD_KIND[log.mood] || "good"}`} dangerouslySetInnerHTML={{ __html: moodCalendarIcon(log.mood) }}></span>}
      {(reason || photos > 0) && (
        <span className="day-memory-status">
          {photos > 0 && (
            <i className="day-photo-marker" title={tr("drawer.photoCount", { count: photos })}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3" /><circle cx="9" cy="11" r="2" /><path d="m5 18 5-4 3 2 3-3 3 5" /></svg>
              <b>{photos}</b>
            </i>
          )}
          {reason && <i className="day-reason-marker" title={reason}>{"“"}</i>}
        </span>
      )}
      {events > 0 && (
        <span className="day-calendar-status" title={tr("calendarSync.calendarEvents")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M8 3v4M16 3v4M3.5 9.5h17" /></svg>
          <b>{events}</b>
        </span>
      )}
      {mode === "heatmap" && <span className="day-percent">{`${progress}%`}</span>}
    </button>
  );
}

function Grid({ id, model, tick, selected, onPick }) {
  return (
    <div className="calendar-grid" id={id} data-mode={model ? pageState.calendarViewMode : undefined}>
      {model && <React.Fragment key={tick}>{model.cells.map(cell => <DayCell cell={cell} key={cell.key} selected={selected === cell.key} onPick={onPick} />)}</React.Fragment>}
    </div>
  );
}

export function Weekdays() {
  const lang = useLang();
  const days = globalThis.LifeLedgerCore?.i18n ? pageState.i18n[lang || pageState.currentLang]?.calendar.weekdays || ZH_WEEKDAYS : ZH_WEEKDAYS;
  return <div className="weekdays">{days.map((day, i) => <span key={i}>{day}</span>)}</div>;
}

const SUN = <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" /></svg>;
const TILES = <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></svg>;

export function ViewSwitch({ id, channel }) {
  // renderCalendar used to mark every switch on the page, so a switch is live once either calendar painted
  const own = useCalendar(channel), today = useCalendar("calendar");
  const live = own.live || today.live;
  const mode = live ? pageState.calendarViewMode : "mood";
  const button = (value, icon, key, fallback) => (
    <button className={mode === value ? "active" : undefined} type="button" data-calendar-view={value} aria-pressed={live ? String(mode === value) : undefined} onClick={() => setCalendarViewMode(value)}>
      {icon}
      <span>{live ? tr(key) : fallback}</span>
    </button>
  );
  return (
    <div className="calendar-view-switch" id={id} role="group" aria-label={live ? tr("calendar.viewMode") : "日历显示方式"}>
      {button("mood", SUN, "calendar.viewMood", "心情")}
      {" "}
      {button("heatmap", TILES, "calendar.viewHeatmap", "热力图")}
    </div>
  );
}

const CALM = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4C10.4 4.5 4.3 9.8 4 19c7.1.8 14.7-3.1 16-15Z" /><path d="M4 21c3.4-7.5 8-11.8 14.4-16" /></svg>;

export function Legend({ className, channel, placeholder = false }) {
  const { live } = useCalendar(channel);
  if (!live) {
    return (
      <div className={className}>
        {placeholder && <>
          <span><i className="legend-mood mood-good">{"☀"}</i>{"很好"}</span>
          {" "}
          <span><i className="legend-mood mood-calm">{CALM}</i>{"平静"}</span>
          {" "}
          <span><i className="legend-mood mood-low">{"☂"}</i>{"低落"}</span>
        </>}
      </div>
    );
  }
  const mood = pageState.calendarViewMode === "mood";
  return (
    <div className={className} data-mode={pageState.calendarViewMode}>
      {mood ? [["很好", "good", "calendar.moodGood"], ["平静", "calm", "calendar.moodCalm"], ["低落", "low", "calendar.moodLow"]].map(([value, kind, key]) => (
        <span key={kind}><i className={`legend-mood mood-${kind}`} dangerouslySetInnerHTML={{ __html: moodCalendarIcon(value) }}></i>{tr(key)}</span>
      )) : [["0", "calendar.heatNone"], ["1", "calendar.heatLow"], ["2", "calendar.heatMedium"], ["4", "calendar.heatHigh"]].map(([level, key]) => (
        <span key={level}><i className={`legend-heat heat-${level}`}></i>{tr(key)}</span>
      ))}
    </div>
  );
}

// ——— Today page ———
function useTodayModel(loadPhotos = false) {
  const { tick, live } = useCalendar("calendar");
  const model = live ? monthModel(pageState.cursor) : null;
  useEffect(() => { if (live && loadPhotos) void loadCalendarPhotoMonth(pageState.cursor); });
  return { tick, model };
}

export function TodayCalendarTitle() {
  const { model } = useTodayModel();
  return <h2 id="calendarTitle">{model ? title(model.year, model.month) : "2026年 6月"}</h2>;
}

export function TodayCalendarCard({ toolbar }) {
  const { tick, model } = useTodayModel(true);
  return (
    <div className="calendar-card">
      {toolbar}
      <div className="calendar-atmosphere">
        <span id="calendarMonthMark">{model ? String(model.month + 1).padStart(2, "0") : "06"}</span>
        {" "}
        <p>
          <strong id="monthCompletion">{model ? model.completion : "0%"}</strong>
          {model ? ` ${tr("calendar.monthCompletion")}` : " 本月完成度"}
        </p>
        <div className="month-orbit" aria-hidden="true"></div>
      </div>
      <Weekdays />
      <Grid id="calendarGrid" model={model} tick={tick} onPick={date => {
        if (isFutureDate(date)) selectPlanningDate(date, { scroll: true });
        else openDrawer(date);
      }} />
    </div>
  );
}

export function TodayCalendarToolbarText() {
  return (
    <CardHead id="calendar">
      <span className="kicker"><T k="calendar.kicker">{"MONTH IN VIEW"}</T></span>
      {" "}
      <TodayCalendarTitle />
      <p><T k="calendar.desc">{"点开任意一天，完成打卡或补上一段记录。"}</T></p>
    </CardHead>
  );
}

export function MonthButton({ id, step }) {
  const { live } = useCalendar("calendar");
  return (
    <button className="icon-button" id={id} aria-label={live ? tr(step < 0 ? "calendar.prev" : "calendar.next") : step < 0 ? "上个月" : "下个月"}
      onClick={() => { pageState.cursor.setMonth(pageState.cursor.getMonth() + step, 15); renderAll(); /* day 15: from the 31st no month is skipped (M5-3) */ void loadGoogleCalendarMonth(pageState.cursor); }}>{step < 0 ? "←" : "→"}</button>
  );
}

// ——— Timeline sidebar ———
export function JournalCalendarTitle() {
  const { live } = useCalendar("journalCalendar");
  return <h2 className="calendar-month-title" id="journalCalendarTitle">{live ? title(pageState.timelineCursor.getFullYear(), pageState.timelineCursor.getMonth()) : "October 2026"}</h2>;
}

export function JournalCalendarGrid() {
  const { tick, live } = useCalendar("journalCalendar");
  useViewTick("timelineSelect"); // entry-list picks move the selection without a full repaint
  const model = live ? monthModel(pageState.timelineCursor) : null;
  useEffect(() => { if (live) void loadCalendarPhotoMonth(pageState.timelineCursor); });
  return <Grid id="journalCalendarGrid" model={model} tick={tick} selected={live ? pageState.selectedTimelineDate : null} onPick={date => {
    pageState.selectedTimelineDate = date;
    void renderTimeline().then(() => {
      // phones: the detail sits under the calendar — bring it into view so the tap visibly does something
      if (!document.documentElement.hasAttribute("data-workspace")) document.querySelector("#timelineDetail")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
  }} />;
}

export function JournalCalendarMarks() {
  const { live } = useCalendar("journalCalendar");
  const model = live ? monthModel(pageState.timelineCursor) : null;
  return (
    <>
      <span id="journalCalendarMonthMark" hidden>{model ? String(model.month + 1).padStart(2, "0") : ""}</span>
      {" "}
      <span id="journalMonthCompletion" hidden>{model ? model.completion : ""}</span>
    </>
  );
}
