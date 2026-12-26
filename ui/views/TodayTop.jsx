// Today page, top half: the quote / progress hero, the mood card, the Foundations heading and the day-plan card
// (day roll + schedule), plus the schedule inside the "Open day" dialog. Repainted when the old renderers ask:
// LifeLedgerViews.render("today") (renderToday), render("dayPlan") (renderDailyGoals / calendar loads) and
// render("dayPlanDialog"). Classes that motion code adds at runtime (just-picked, is-progress-bump, pointer
// aura…) are never overwritten: state classes are toggled in layout effects, not through className.
import { CardHead } from "./TodayWidgetShells.jsx";
import { HeroWeather } from "./TodayWeatherCard.jsx";
import { pageState } from "../page.js";
import React, { useLayoutEffect, useRef } from "react";
import { dataReady, useViewTick } from "../data-store.js";
import { Roll } from "../kit/Roll.jsx";
import { T, useLang } from "../kit/T.jsx";
import { openDayPlanDialog, selectPlanningDate, shiftPlanningDay, isFutureDate, setMood } from "../today-actions.js";
import { tr, languageText } from "../i18n.js";
import { parseDate, isoDate } from "../../core/model.js";
import { weekdayName, weekdayShortName, formatDateChip, moodLabel, quoteFor } from "../page-language.js";
import { switchToView } from "../boot.js";
import { openMoodReasonDialog } from "./DailyToolCard.jsx";
import { getLog, dailyHabits } from "../habit-model.js";
import { openDrawer } from "./DayDrawer.jsx";
import { moodCalendarIcon } from "../calendar-review.js";
import { calendarEventsForDate, openGoogleCalendarSettings, calendarView } from "../google-calendar.js";
import { restartClass } from "../motion.js";
import { PageArt } from "../kit/PageArt.jsx";

const translated = (lang, key, fallback) => globalThis.LifeLedgerCore ? globalThis.LifeLedgerCore.i18n.translate(lang, key) : fallback;
const restart = (el, cls, ms) => el && restartClass(el, cls, ms);
const editing = () => document.querySelector("#todayView")?.classList.contains("tc-editing");
const useToggle = (ref, cls, on) => useLayoutEffect(() => { ref.current?.classList.toggle(cls, Boolean(on)); });

// The selected planning day and its daily-habit progress; null until the old scripts are up.
function useDay(channel) {
  const tick = useViewTick(channel);
  useLang();
  if (!(tick > 0 && dataReady())) return null;
  const date = pageState.selectedPlanningDate;
  const log = getLog(date);
  const scored = dailyHabits(date);
  const complete = log.completed.filter(id => scored.some(h => h.id === id)).length;
  return {
    tick, date, log, complete, total: scored.length,
    viewingToday: date === isoDate(new Date()), future: isFutureDate(date),
    progress: scored.length ? Math.round(complete / scored.length * 100) : 0,
  };
}

const daypart = () => {
  const hour = new Date().getHours();
  return hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 18 ? "afternoon" : hour >= 18 && hour < 23 ? "evening" : "night";
};

// Today's "Connect Google Calendar" chip: shown in the connected edition once the calendar status is known.
function CalendarTrigger() {
  const tick = useViewTick("calendarSettings");
  useLang();
  const c = tick ? calendarView() : null;
  const text = c ? tr(c.connected ? "calendarSync.connectedTrigger" : "calendarSync.trigger") : "Connect Google Calendar";
  return <button className={c?.connected ? "calendar-sync-trigger connected" : "calendar-sync-trigger"} id="calendarConnectionButton" type="button" hidden={c ? !c.available : true} aria-label={c ? text : undefined} onClick={() => openGoogleCalendarSettings()}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M8 3v4M16 3v4M3 10h18" />
      <circle cx="17" cy="16" r="2.5" />
    </svg>
    {" "}
    <span>{text}</span>
  </button>;
}

export function TodayHero() {
  const day = useDay("today");
  const card = useRef(null);
  const number = useRef(null);
  const shownDate = useRef("");
  const shownCount = useRef("");
  const count = day ? `${day.complete} / ${day.total}` : "";
  useLayoutEffect(() => {
    if (!day) return;
    if (shownDate.current && shownDate.current !== day.date) restart(card.current, "is-day-retarget", 480);
    shownDate.current = day.date;
    if (shownCount.current !== count) restart(number.current, "number-pop");
    shownCount.current = count;
  });
  const quote = day ? quoteFor(0) : null;
  return (
    <article className="hero-card" ref={card} data-viewing-today={day ? String(day.viewingToday) : undefined}
      data-daypart={day?.viewingToday ? daypart() : undefined} data-plan-date={day?.date}>
      <div className="hero-copy">
        <span className="date-chip" id="todayDateChip">{day ? formatDateChip(parseDate(day.date)) : ""}</span>
        <HeroWeather />
        {" "}
        <h2>{quote ? quote.text : <>{"不积小流，"}<br />{"无以成江海。"}</>}</h2>
        {" "}
        <span className="quote-source">{quote ? quote.source : "《荀子·劝学》"}</span>
        {" "}
        <p id="heroProgressText">{!day ? "0 / 4 项完成" : day.future
          ? languageText("这一天还没到 · 可以先安排目标和日程", "This day hasn't come yet · plan goals and schedule now", "Dieser Tag kommt noch · Ziele und Termine jetzt planen")
          : tr("hero.progressText", { done: day.complete, total: day.total })}</p>
      </div>
      <div className="progress-orbit" id="progressOrbit" style={{ "--progress": day ? day.progress : "0" }}>
        <span className="progress-orbit-ring" aria-hidden="true"></span>
        {" "}
        <div>
          <strong id="progressNumber" ref={number} data-value={day ? count : undefined} data-complete={day ? String(day.complete) : undefined}>
            {day ? <Roll as="b" value={day.complete} /> : <b>{"0"}</b>}
            <small>{day ? `/ ${day.total}` : "/ 3"}</small>
          </strong>
          <span className="progress-orbit-label">{day ? tr(day.viewingToday ? "hero.progress" : "hero.selectedProgress") : "今日完成"}</span>
        </div>
      </div>
      <PageArt hero name={new Date().getHours() < 17 ? "today-morning" : "today-evening"} />
    </article>
  );
}

const MOODS = [["很好", "good", "☀"], ["平静", "calm", null], ["低落", "low", "☂"]];
const CALM_ICON = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4C10.4 4.5 4.3 9.8 4 19c7.1.8 14.7-3.1 16-15Z" /><path d="M4 21c3.4-7.5 8-11.8 14.4-16" /></svg>;

function MoodButton({ mood, kind, glyph, day }) {
  const el = useRef(null);
  useToggle(el, "selected", day && day.log.mood === mood);
  return (
    <button data-mood={mood} disabled={day?.future || undefined} ref={el} onClick={event => setMood(pageState.selectedPlanningDate, mood, true, event.currentTarget)}>
      {day ? <span className={`mood-option-icon mood-${kind}`} dangerouslySetInnerHTML={{ __html: moodCalendarIcon(mood) }}></span>
        : glyph ? <span>{glyph}</span> : <span className="mood-option-icon mood-calm">{CALM_ICON}</span>}
      {day ? moodLabel(mood) : mood}
    </button>
  );
}

export function MoodCard() {
  const day = useDay("today");
  const card = useRef(null);
  useToggle(card, "is-future", day?.future);
  const title = day ? tr(day.viewingToday ? "mood.title" : "mood.selectedTitle") : "今天整体感觉如何？";
  const reason = day ? String(day.log.moodReason || "").replace(/\s+/g, " ").trim() : "";
  const openDay = () => { if (!editing()) openDrawer(pageState.selectedPlanningDate); };
  return (
    <article className="mood-card" ref={card} data-future-hint={day ? (day.future ? languageText("当天再记录心情", "Mood opens on the day", "Stimmung am Tag selbst") : "") : undefined}>
      <button type="button" className="tc-card-hit" id="moodCardHit" onClick={openDay}
        aria-label={day ? `${title}, ${day.log.mood ? moodLabel(day.log.mood) : "—"}, ${tr("drawer.moodTitle")}` : "今天整体感觉如何？, —, 今日心情"}></button>
      {" "}
      <div className="section-heading">
        <div>
          <span className="kicker"><T k="mood.kicker">{"MOOD"}</T></span>
          <h3>{title}</h3>
        </div>
        {" "}
        <span className="tc-card-chevron" aria-hidden="true">{"›"}</span>
      </div>
      <div className="mood-options" id="quickMood" onClick={event => { if (!event.target.closest("button")) openDay(); }}>
        {MOODS.map(([mood, kind, glyph], i) => <React.Fragment key={mood}>{i > 0 && " "}<MoodButton mood={mood} kind={kind} glyph={glyph} day={day} /></React.Fragment>)}
      </div>
      {" "}
      <button className="mood-reason-summary" id="quickMoodReason" type="button" hidden={!reason} title={day ? reason : undefined}
        onClick={() => { const log = getLog(pageState.selectedPlanningDate); if (log.mood) openMoodReasonDialog(pageState.selectedPlanningDate, log.mood); }}>
        {reason ? tr("moodReason.summary", { reason }) : ""}
      </button>
    </article>
  );
}

export function FoundationsHeading() {
  const day = useDay("today");
  const title = day ? tr(day.viewingToday ? "foundations.title" : "foundations.selectedTitle") : "今日基础目标";
  const count = day ? `${day.complete}/${day.total}` : "0/0";
  return (
    <div className="section-heading habits-heading">
      <button type="button" className="tc-card-hit" id="foundationsCardHit" aria-label={day ? `${title}, ${count}, ${tr("foundations.adjust")}` : "今日基础目标, 0/0, 调整目标"}
        onClick={() => { if (!editing()) switchToView("habits"); }}></button>
      {" "}
      <CardHead id="habits">
        <span className="kicker"><T k="foundations.kicker">{"FOUNDATIONS"}</T></span>
        <h2>{title}</h2>
      </CardHead>
      {" "}
      <span className="tc-core-wrap">
        <b className="tc-core" id="foundationsCount">{count}</b>
        <span className="tc-card-chevron" aria-hidden="true">{"›"}</span>
      </span>
    </div>
  );
}

function eventDuration(event) {
  if (event.allDay || !event.start || !event.end) return "";
  const [startHour, startMinute] = event.start.split(":").map(Number);
  const [endHour, endMinute] = event.end.split(":").map(Number);
  const minutes = Math.max(0, (endHour * 60 + endMinute) - (startHour * 60 + startMinute));
  if (!minutes) return "";
  const hours = minutes >= 60 && minutes % 60 === 0;
  if (pageState.currentLang === "zh") return hours ? `${minutes / 60} 小时` : `${minutes} 分钟`;
  if (pageState.currentLang === "de") return hours ? `${minutes / 60} Std.` : `${minutes} Min.`;
  return hours ? `${minutes / 60} hr` : `${minutes} min`;
}

// One calendar event row (day-plan card, "Open day" dialog and the day drawer).
export function ScheduleEvent({ event, compact = false }) {
  const details = [...new Set([eventDuration(event), event.calendarName, event.accountLabel].filter(Boolean))];
  return (
    <article className={`day-schedule-event ${event.routine ? "routine" : ""} ${event.allDay ? "all-day" : ""}`} style={{ "--event-color": event.calendarColor || "#6f95c8" }}>
      <time>{event.allDay ? tr("dayPlan.allDay") : event.start}</time>
      <div><strong>{event.title}</strong>{details.length > 0 && <small>{details.join(" · ")}</small>}</div>
      {event.routine && !compact && <span className="routine-label">{tr("dayPlan.routine")}</span>}
    </article>
  );
}

export function DayPlanCard() {
  const day = useDay("dayPlan");
  const lang = useLang();
  const t = (key, fallback) => translated(lang, key, fallback);
  const today = day ? isoDate(new Date()) : "";
  const events = day ? calendarEventsForDate(day.date) : [];
  const important = events.filter(event => !event.routine);
  const routines = events.filter(event => event.routine);
  const roll = day ? Array.from({ length: 5 }, (_, index) => {
    const date = parseDate(day.date);
    date.setDate(date.getDate() + index - 2);
    return date;
  }) : [];
  return (
    <article className="daily-goals-card" data-plan="selected-day">
      <div className="daily-goals-heading">
        <CardHead id="dayplan">
          <span className="kicker"><T k="todayGoals.kicker">{"CALENDAR"}</T></span>
          <h3><T k="todayGoals.title">{"Daily Calendar"}</T></h3>
          <p><T k="todayGoals.desc">{"Calendar events for the selected day."}</T></p>
          <small id="todayPlanDate">{day ? formatDateChip(parseDate(day.date)) : ""}</small>
        </CardHead>
        <div className="day-plan-heading-actions">
          <CalendarTrigger />
          {" "}
          <button className="day-plan-expand" id="openDayPlan" type="button" aria-label={t("dayPlan.open", "Open day")} onClick={() => openDayPlanDialog()}>
            <span><T k="dayPlan.open">{"Open day"}</T></span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
            </svg>
          </button>
        </div>
      </div>
      <div className="day-roll-control">
        <button className="day-roll-arrow" id="previousPlanDay" type="button" aria-label={t("todayGoals.previous", "Previous day")} onClick={() => shiftPlanningDay(-1)}>{"←"}</button>
        {" "}
        <div className="day-roll" id="dayRoll">
          {day && <React.Fragment key={day.tick}>{roll.map(date => {
            const key = isoDate(date);
            return (
              <button type="button" className={`day-roll-item ${key === day.date ? "active" : ""} ${key === today ? "today" : ""}`} data-date={key} key={key} onClick={() => selectPlanningDate(key)}>
                <span>{weekdayShortName(date.getDay())}</span><strong>{date.getDate()}</strong>
              </button>
            );
          })}</React.Fragment>}
        </div>
        {" "}
        <button className="day-roll-arrow" id="nextPlanDay" type="button" aria-label={t("todayGoals.next", "Next day")} onClick={() => shiftPlanningDay(1)}>{"→"}</button>
      </div>
      <div className="day-plan-columns">
        <section className="day-schedule-column" id="daySchedulePanel">
          <div className="day-schedule-list" id="dayScheduleList">
            {day && <React.Fragment key={day.tick}>{important.length
              ? important.slice(0, 3).map((event, i) => <ScheduleEvent event={event} compact key={event.id || i} />)
              : <p className="day-schedule-empty">{tr("dayPlan.noEvents")}</p>}</React.Fragment>}
          </div>
          {" "}
          <button className="routine-disclosure" id="toggleRoutineEvents" type="button" aria-expanded={day ? String(pageState.dayPlanRoutinesExpanded) : "false"} hidden={!routines.length}
            onClick={() => { pageState.dayPlanRoutinesExpanded = !pageState.dayPlanRoutinesExpanded; globalThis.LifeLedgerViews.render("dayPlan"); }}>
            <span>{day ? (pageState.dayPlanRoutinesExpanded ? tr("dayPlan.routinesShown") : tr("dayPlan.routinesHidden", { count: routines.length })) : ""}</span>
            <b>{day && pageState.dayPlanRoutinesExpanded ? "⌃" : "⌄"}</b>
          </button>
          {" "}
          <div className="routine-event-list" id="routineEventList" hidden={!day || !pageState.dayPlanRoutinesExpanded}>
            {day && <React.Fragment key={day.tick}>{routines.map((event, i) => <ScheduleEvent event={event} key={event.id || i} />)}</React.Fragment>}
          </div>
        </section>
      </div>
    </article>
  );
}

function dialogDate(date) {
  const value = parseDate(date);
  if (pageState.currentLang === "zh") return `${value.getMonth() + 1}月${value.getDate()}日 · ${weekdayName(value.getDay())}`;
  const locale = pageState.currentLang === "de" ? "de-DE" : "en-GB";
  return `${new Intl.DateTimeFormat(locale, { month: "long", day: "numeric" }).format(value)} · ${weekdayName(value.getDay())}`;
}

// Day drawer: the selected day's schedule count and list (selectedDate, set by openDrawer).
function useDrawerEvents() {
  const tick = useViewTick("drawerSchedule");
  const live = tick > 0 && dataReady();
  return { tick, live, events: live ? calendarEventsForDate(pageState.selectedDate) : [] };
}
export function DrawerScheduleCount() {
  const { live, events } = useDrawerEvents();
  return <span id="drawerScheduleCount">{live ? tr("dayPlan.events", { count: events.length }) : "0 项"}</span>;
}
export function DrawerScheduleList() {
  const { tick, live, events } = useDrawerEvents();
  return (
    <div className="drawer-schedule-list" id="drawerScheduleList">
      {live && <React.Fragment key={tick}>{events.map((event, i) => <ScheduleEvent event={event} key={event.id || i} />)}</React.Fragment>}
    </div>
  );
}

// "Open day" dialog: heading date and the full ordered schedule.
export function DayPlanDialogDate() {
  const tick = useViewTick("dayPlanDialog");
  return <h2 id="dayPlanDialogDate">{tick && dataReady() ? dialogDate(pageState.selectedPlanningDate) : "August 25 · Tuesday"}</h2>;
}

export function DayPlanTimeline() {
  const tick = useViewTick("dayPlanDialog");
  const live = tick > 0 && dataReady();
  const ordered = live ? [...calendarEventsForDate(pageState.selectedPlanningDate)]
    .sort((a, b) => Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || String(a.start || "").localeCompare(String(b.start || ""))) : [];
  return (
    <div className="day-plan-timeline" id="dayPlanTimeline">
      {live && <React.Fragment key={tick}>{ordered.map((event, i) => <ScheduleEvent event={event} key={event.id || i} />)}</React.Fragment>}
    </div>
  );
}
