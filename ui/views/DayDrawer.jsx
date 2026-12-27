import { syncEditorInput, setEditorText } from "../../core/text-edit.js";
// The day panel that slides in from the right (open a calendar day, a journal photo, "open day" on Today):
// habits ticked that day, schedule, mood (+ reason and photos) and the day's note. Data writes go through
// updateData(); openDrawer/closeDrawer/renderDrawer stay global for the old page code that opens it.

import { pageState } from "../page.js";
import React, { useLayoutEffect, useRef, useState } from "react";
import { T } from "../kit/T.jsx";
import { cssVars, dataReady, renderView, updateData, useData, useViewTick } from "../data-store.js";
import { DrawerScheduleCount, DrawerScheduleList } from "./TodayTop.jsx";
import { tr } from "../i18n.js";
import { parseDate, countsTowardDaily, versionFor } from "../../core/model.js";
import { moodLabel, monthName, weekdayName, displayHabitName, iconKey, renderIcon } from "../page-language.js";
import { moodCalendarIcon } from "../calendar-review.js";
import { setMood, isFutureDate, loadCalendarPhotoMonth, toggleHabit, renderDailyGoals } from "../today-actions.js";
import { showToast } from "../toast-store.js";
import { renderAll } from "../page-render.js";
import { getLog, dailyHabits, activeHabits, habitMetaLabel, habitStyle } from "../habit-model.js";
import { openMoodReasonDialog } from "./DailyToolCard.jsx";
import { calendarPhotosByDate } from "../runtime.js";
import { renderTimelineDetail } from "../week-journal.js";

let open = false;
export const drawerIsOpen = () => open;

export function renderDrawer() {
  renderView("drawer");
  renderView("drawerSchedule");
}
let drawerOpener = null;
export function openDrawer(date) {
  pageState.selectedDate = date;
  const wasOpen = open;
  if (!wasOpen) drawerOpener = document.activeElement;
  open = true;
  renderDrawer();
  // Keyboard focus moves into the drawer and comes back to where it was on close (M5-39).
  if (!wasOpen) requestAnimationFrame(() => document.querySelector("#closeDrawer")?.focus({ preventScroll: true }));
}
export function closeDrawer() {
  open = false;
  renderDrawer();
  if (drawerOpener?.isConnected) drawerOpener.focus({ preventScroll: true });
  drawerOpener = null;
  renderDailyGoals();
  if (document.querySelector("#timelineView")?.classList.contains("active")) void renderTimelineDetail();
}

export function DrawerBackdrop() {
  useViewTick("drawer");
  return <div className={`drawer-backdrop${open ? " open" : ""}`} id="drawerBackdrop" onClick={closeDrawer}></div>;
}

const MOODS = [["很好", "good"], ["平静", "calm"], ["低落", "low"]];

function StaticMoodButtons() {
  return (
    <>
      <button data-mood="很好"><span>{"☀"}</span>{"很好"}</button>{" "}
      <button data-mood="平静">
        <span className="mood-option-icon mood-calm">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 4C10.4 4.5 4.3 9.8 4 19c7.1.8 14.7-3.1 16-15Z" />
            <path d="M4 21c3.4-7.5 8-11.8 14.4-16" />
          </svg>
        </span>
        {"平静"}
      </button>{" "}
      <button data-mood="低落"><span>{"☂"}</span>{"低落"}</button>
    </>
  );
}

function DrawerHabit({ habit, date, log, future }) {
  const done = log.completed.includes(habit.id);
  const version = versionFor(habit, date);
  const note = String(version?.note || "").trim();
  return (
    <details className={`drawer-habit ${done ? "done" : ""}`} data-id={habit.id} style={cssVars(habitStyle(habit))}>
      <summary>
        <span><span className="habit-icon" dangerouslySetInnerHTML={{ __html: renderIcon(iconKey(habit)) }} /><strong>{displayHabitName(habit)}</strong></span>
        <span className="habit-check">{done ? "✓" : "⌄"}</span>
      </summary>
      <div className="drawer-habit-details">
        <p>{habitMetaLabel(version)}</p>
        {note && <p className="drawer-habit-note">{note}</p>}
        {!countsTowardDaily(habit, date) && <small className="period-note">{tr(version.frequency === "monthly" ? "drawer.periodMonthly" : "drawer.periodWeekly")}</small>}
        <button className="drawer-habit-toggle" type="button" disabled={future} onClick={() => toggleHabit(date, habit.id)}>
          {tr(done ? "drawer.undoComplete" : "drawer.markComplete")}
        </button>
      </div>
    </details>
  );
}

export function DayDrawer() {
  const tick = useViewTick("drawer");
  useData();
  const live = Boolean(tick) && dataReady();
  const note = useRef(null);
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef(null);
  const date = live ? pageState.selectedDate : "";
  const log = live ? getLog(date) : null;

  // The note follows the day each time the panel is (re)drawn, like the old renderer; typing doesn't redraw it.
  useLayoutEffect(() => {
    const field = note.current;
    if (live && field && (field.dataset.date !== date || (document.activeElement !== field && field.dataset.composing !== "1"))) {
      setEditorText(field, log.note || ""); field.dataset.baseline = log.note || ""; field.dataset.date = date;
    }
  }, [tick, date, log?.note]);
  useLayoutEffect(() => { if (live && open) void loadCalendarPhotoMonth(parseDate(date)); }, [tick]);

  if (!live) {
    return (
      <aside className="day-drawer" id="dayDrawer" aria-hidden="true">
        <header>
          <div><span className="kicker" id="drawerWeekday">{"SUNDAY"}</span><h2 id="drawerDate">{"6月28日"}</h2></div>{" "}
          <button className="icon-button" id="closeDrawer" aria-label="关闭">{"×"}</button>
        </header>
        <div className="drawer-content">
          <p className="drawer-future-notice" id="drawerFutureNotice" hidden></p>
          <section>
            <div className="drawer-section-title"><h3>{"今日目标"}</h3><span id="drawerProgress">{"0 / 4"}</span></div>
            <div className="drawer-habits" id="drawerHabits"></div>
          </section>
          <section className="drawer-schedule-section">
            <div className="drawer-section-title">
              <h3 id="drawerScheduleTitle"><T k="dayPlan.schedule">{"日程安排"}</T></h3>
              <DrawerScheduleCount />
            </div>
            <DrawerScheduleList />
          </section>
          <section>
            <div className="drawer-section-title"><h3>{"今日心情"}</h3></div>
            <div className="mood-options compact" id="drawerMood"><StaticMoodButtons /></div>{" "}
            <button className="mood-reason-summary drawer-mood-reason" id="drawerMoodReason" type="button" hidden></button>{" "}
            <div className="drawer-memory-photos" id="drawerMemoryPhotos" hidden></div>{" "}
            <button className="drawer-memory-edit" id="drawerMemoryEdit" type="button" hidden>{"照片与原因"}</button>
          </section>
          <section>
            <label className="drawer-section-title" htmlFor="dayNote"><h3>{"日记与事件"}</h3><span>{"Markdown"}</span></label>{" "}
            <textarea id="dayNote" placeholder="今天发生了什么？推进了什么？有什么值得记住？" />
          </section>
        </div>
        <footer>
          <span id="saveState">{"修改将自动保存"}</span>
          <button className="primary-button" id="completeDay">{"完成记录"}</button>
        </footer>
      </aside>
    );
  }

  const d = parseDate(date);
  const future = isFutureDate(date);
  const habits = activeHabits(date);
  const scored = dailyHabits(date);
  const photos = calendarPhotosByDate.get(date) || [];
  const reason = String(log.moodReason || "").replace(/\s+/g, " ").trim();
  const editMemory = () => { if (getLog(date).mood) openMoodReasonDialog(date, getLog(date).mood); };
  const writeNote = event => {
    if (isFutureDate(date)) return;
    const field = event.currentTarget;
    if (event.nativeEvent?.isComposing || field.dataset.composing === "1") return;
    const text = syncEditorInput(field, getLog(date).note);
    updateData(data => { data.logs[date] = { ...getLog(date), note: text }; });
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 1300);
  };
  const complete = () => { closeDrawer(); renderAll(); showToast(tr("drawer.completeToast")); };

  return (
    <aside className={`day-drawer${open ? " open" : ""}`} id="dayDrawer" aria-hidden={open ? "false" : "true"} role="dialog" aria-modal={open ? "true" : undefined} aria-labelledby="drawerDate" inert={!open}>
      <header>
        <div>
          <span className="kicker" id="drawerWeekday">{weekdayName(d.getDay()).toUpperCase()}</span>
          <h2 id="drawerDate">{tr("calendar.dayTitle", { month: d.getMonth() + 1, monthName: monthName(d.getMonth()), day: d.getDate() })}</h2>
        </div>{" "}
        <button className="icon-button" id="closeDrawer" aria-label={tr("drawer.close")} onClick={closeDrawer}>{"×"}</button>
      </header>
      <div className="drawer-content">
        <p className="drawer-future-notice" id="drawerFutureNotice" hidden={!future}>{future ? tr("drawer.futureLocked") : ""}</p>
        <section>
          <div className="drawer-section-title">
            <h3>{tr("drawer.goalTitle")}</h3>
            <span id="drawerProgress">{`${log.completed.filter(id => scored.some(h => h.id === id)).length} / ${scored.length}`}</span>
          </div>
          <div className="drawer-habits" id="drawerHabits">
            {habits.map(habit => <DrawerHabit habit={habit} date={date} log={log} future={future} key={`${date}:${habit.id}`} />)}
          </div>
        </section>
        <section className="drawer-schedule-section">
          <div className="drawer-section-title">
            <h3 id="drawerScheduleTitle">{tr("dayPlan.schedule")}</h3>
            <DrawerScheduleCount />
          </div>
          <DrawerScheduleList />
        </section>
        <section>
          <div className="drawer-section-title"><h3>{tr("drawer.moodTitle")}</h3></div>
          <div className="mood-options compact" id="drawerMood">
            {MOODS.map(([mood, tone]) => (
              <button data-mood={mood} key={mood} className={log.mood === mood ? "selected" : ""} aria-pressed={log.mood === mood} disabled={future}
                onClick={event => setMood(date, mood, true, event.currentTarget)}>
                <span className={`mood-option-icon mood-${tone}`} dangerouslySetInnerHTML={{ __html: moodCalendarIcon(mood) }} />
                {moodLabel(mood)}
              </button>
            ))}
          </div>{" "}
          <button className="mood-reason-summary drawer-mood-reason" id="drawerMoodReason" type="button" hidden={!reason} title={reason} onClick={editMemory}>
            {reason ? tr("moodReason.summary", { reason }) : ""}
          </button>{" "}
          <div className="drawer-memory-photos" id="drawerMemoryPhotos" hidden={!photos.length}>
            {photos.map(photo => <img src={photo.url} width={photo.width || 720} height={photo.height || 720} loading="lazy" alt="" key={photo.id || photo.url} />)}
          </div>{" "}
          <button className="drawer-memory-edit" id="drawerMemoryEdit" type="button" hidden={future || !log.mood} onClick={editMemory}
            title={photos.length ? tr("drawer.photoCount", { count: photos.length }) : tr("drawer.memoryEdit")}>{tr("drawer.memoryEdit")}</button>
        </section>
        <section>
          <label className="drawer-section-title" htmlFor="dayNote"><h3>{tr("drawer.noteTitle")}</h3><span>{tr("drawer.markdown")}</span></label>{" "}
          <textarea id="dayNote" ref={note} placeholder={tr("drawer.notePlaceholder")} disabled={future} onCompositionStart={e => { e.currentTarget.dataset.composing = "1"; e.currentTarget.dataset.composeDate = date; }} onCompositionEnd={e => { e.currentTarget.dataset.composing = ""; if (e.currentTarget.dataset.composeDate === date) writeNote(e); }} onInput={writeNote} />
        </section>
      </div>
      <footer>
        <span id="saveState">{tr(saved ? "drawer.saved" : "drawer.saveIdle")}</span>
        <button className="primary-button" id="completeDay" disabled={future} onClick={complete}>{tr("drawer.complete")}</button>
      </footer>
    </aside>
  );
}

