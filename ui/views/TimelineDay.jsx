import { syncEditorInput, setEditorText, forgetSaves } from "../../core/text-edit.js";
// Timeline page (calendar / photos layouts): the month entry list, the editable day page, the photo library and the
// empty-month art. The old renderTimeline still loads the month's photos and picks the selected day; it hands the
// result over (timelineListModel / journalLibraryPhotos / timelineCalendarEmpty) and asks for repaints:
// LifeLedgerViews.render("timelineList" | "timelineDetail" | "journalLibrary" | "timelineSelect").

import { pageState } from "../page.js";
import React, { useLayoutEffect, useRef, useState } from "react";
import { cssVars, dataReady, updateData, useData, useViewTick } from "../data-store.js";
import { HairlineEmpty } from "../kit/HairlineEmpty.jsx";
import { L, useLang } from "../kit/T.jsx";
import { Icon } from "../kit/Icon.jsx";
import { runSubmitButton } from "../kit/submit.js";
import { renderToday, isFutureDate } from "../today-actions.js";
import { languageText, tr } from "../i18n.js";
import { isoDate, parseDate } from "../../core/model.js";
import { getLog, habitStyle, dailyHabits } from "../habit-model.js";
import { renderTimeline, timelineDateLabel } from "../page-render.js";
import { openDrawer } from "./DayDrawer.jsx";
import { displayHabitName, iconKey, moodLabel } from "../page-language.js";
import { moodCalendarClass, moodCalendarIcon } from "../calendar-review.js";
import { showToast } from "../toast-store.js";
import { moodCalendarIcons, calendarPhotosByDate } from "../runtime.js";
import { setJournalMode, renderJournalCalendar } from "../journal.js";
import { goTodayJournal, formatLocalizedDate, renderJournalComposer, applyTimelineFilter, timelineEntriesForMonth } from "../week-journal.js";
import { calendarEventsForDate } from "../google-calendar.js";
import { Tabs } from "../kit/Tabs.jsx";
import { renderTimelineEntryList, renderTimelineDetail } from "../week-journal.js";
import { glideTo, restartClass, retarget } from "../motion.js";
import { frameStyle } from "../photo-memories.js";

const live = tick => tick > 0 && dataReady();
// Interface text in the current language; `fallback` is the static markup text (server renders, before boot).
function useText() {
  const lang = useLang();
  return (zh, en, de, fallback = en) => (globalThis.LifeLedgerCore ? (lang === "zh" ? zh : lang === "de" ? de : en) : fallback);
}
const frame = photo => cssVars(frameStyle(photo));
const PHOTO_ICON = <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3" /><circle cx="9" cy="11" r="2" /><path d="m5 18 5-4 3 2 3-3 3 5" /></svg>;
const refreshList = () => {
  const month = timelineEntriesForMonth(pageState.timelineCursor);
  renderTimelineEntryList(applyTimelineFilter(month), month);
};

function Collage({ photos }) {
  const items = (photos || []).filter(photo => photo?.url);
  if (!items.length) return null;
  const cell = (photo, i, extra = "") => <span className={`journal-collage-cell ${extra}`} key={i}><img style={frame(photo)} src={photo.url} alt="" /></span>;
  if (items.length < 5) {
    const kind = ["is-single", "is-two", "is-mosaic", "is-grid"][items.length - 1];
    return <span className={`journal-collage ${kind}`}>{items.map((photo, i) => cell(photo, i, items.length === 3 && i === 0 ? "is-span" : ""))}</span>;
  }
  const visible = items.slice(0, 6);
  const overflow = items.length - visible.length;
  return (
    <span className="journal-collage is-six">
      {visible.map((photo, i) => <React.Fragment key={i}>{cell(photo, i)}{i === visible.length - 1 && overflow > 0 && <b className="journal-collage-more">{`+${overflow}`}</b>}</React.Fragment>)}
    </span>
  );
}

function EntryRow({ entry }) {
  const label = timelineDateLabel(entry.date);
  const excerpt = String(entry.log.note || "").trim().split("\n").filter(Boolean).slice(0, 2).join(" ");
  const photos = calendarPhotosByDate.get(entry.date) || [];
  const hasCollage = photos.some(photo => photo?.url);
  const mood = entry.log.mood;
  return (
    <button type="button" className={`timeline-entry-row ${entry.date === pageState.selectedTimelineDate ? "selected" : ""}`} data-date={entry.date} role="listitem" onClick={() => {
      pageState.selectedTimelineDate = entry.date;
      refreshList();
      renderTimelineDetail();
      globalThis.LifeLedgerViews.render("timelineSelect");
    }}>
      <span className="timeline-entry-date"><strong>{label.weekday}</strong><span>{label.day}</span></span>
      <span className="timeline-entry-note">{excerpt}</span>
      {(mood || photos.length > 0) && (
        <span className="timeline-entry-trailing">
          {mood && <span className="timeline-entry-mood" aria-label={moodLabel(mood)} dangerouslySetInnerHTML={{ __html: moodCalendarIcon(mood) }}></span>}
          {photos.length > 0 && !hasCollage && <span className="timeline-entry-photos" aria-label={tr("drawer.photoCount", { count: photos.length })}>{PHOTO_ICON}</span>}
          <Collage photos={photos} />
        </span>
      )}
    </button>
  );
}

export function TimelineEntryList() {
  const tick = useViewTick("timelineList");
  const text = useText();
  const list = useRef(null);
  const ready = live(tick);
  const { visible = [], month = [] } = ready ? pageState.timelineListModel : {};
  useLayoutEffect(() => {
    const container = list.current;
    if (!ready || !container || !visible.length) return;
    if (pageState.timelineListEntering) {
      pageState.timelineListEntering = false;
      container.classList.add("timeline-entry-list--entering");
      requestAnimationFrame(() => container.classList.remove("timeline-entry-list--entering"));
    }
    glideTo(container, container.querySelector(".timeline-entry-row.selected"));
  });
  if (ready && !visible.length) pageState.timelineListEntering = false;
  let body = null;
  if (ready && !month.length) {
    body = (
      <div className="timeline-list-empty ll-polished">
        <HairlineEmpty asset="./assets/hairline/empty-journal.svg" title={tr("timeline.emptyTitle")} help={tr("timeline.emptyHelp")} />
        <button type="button" className="primary-button" id="timelineEmptyWriteToday" onClick={goTodayJournal}>{languageText("去写今日复盘", "Write today's reflection", "Heutige Reflexion schreiben")}</button>
      </div>
    );
  } else if (ready && !visible.length) {
    body = (
      <div className="timeline-filter-quiet ll-polished" role="status">
        <HairlineEmpty asset="./assets/hairline/search-empty.svg" title={languageText("没有符合筛选的条目", "Nothing matches this filter", "Keine Einträge für diesen Filter")}
          help={languageText("试试「全部」或换一个月。", "Try All or another month.", "„Alle“ wählen oder einen anderen Monat.")} />
      </div>
    );
  } else if (ready) {
    // the glide is glideTo's (ui/motion.js) selection indicator, kept after the rows as in the old markup
    body = <><React.Fragment key={tick}>{visible.map(entry => <EntryRow entry={entry} key={entry.date} />)}</React.Fragment><span className="selection-glide" aria-hidden="true" ref={el => { if (el && list.current) list.current._selectionGlide = el; }}></span></>;
  }
  return <div className="timeline-entry-list" id="timelineEntryList" role="list" aria-label={text("时间轴条目", "Timeline entries", "Einträge")} ref={list}>{body}</div>;
}

const MOODS = ["很好", "平静", "低落"];

function DayPage({ date }) {
  useData();
  const [, redraw] = useState(0);
  const status = useRef(null);
  const note = useRef(null);
  const pop = el => restartClass(el, "tl-pop");
  const log = getLog(date);
  const showSaved = () => {
    const field = note.current, text = getLog(date).note || "";
    if (field.value !== text) status.current.textContent = "";
    setEditorText(field, text); field.dataset.baseline = text; field.dataset.date = date;
  };
  const forgetIfChanged = () => { if ((getLog(date).note || "") !== note.current.dataset.baseline) { forgetSaves(note.current); status.current.textContent = ""; } };
  // The only writer of the field: a defaultValue would follow the records by itself while nothing was typed yet.
  // With every redraw, but never under someone who is writing: their next character merges, leaving the field catches up.
  useLayoutEffect(() => {
    const field = note.current;
    forgetIfChanged();
    if (!field.dataset.date || (document.activeElement !== field && field.dataset.composing !== "1")) showSaved();
  });
  const label = timelineDateLabel(date);
  const future = isFutureDate(date);
  const events = calendarEventsForDate(date).filter(event => !event.routine);
  const scored = dailyHabits(date);
  const doneCount = scored.filter(habit => log.completed.includes(habit.id)).length;
  const photos = calendarPhotosByDate.get(date) || [];
  const afterEdit = () => {
    renderJournalCalendar(); refreshList();
    if (date === isoDate(new Date())) renderToday();
  };
  const toggleHabit = (id, button) => {
    const on = !getLog(date).completed.includes(id);
    updateData(data => { const current = getLog(date); data.logs[date] = { ...current, completed: on ? [...current.completed, id] : current.completed.filter(x => x !== id) }; });
    redraw(n => n + 1);
    pop(button);
    requestAnimationFrame(() => button.closest(".day-page")?.querySelectorAll(".day-page-habits h3 b").forEach(pop));
    afterEdit();
  };
  const pickMood = (mood, button) => {
    updateData(data => { const current = getLog(date); data.logs[date] = { ...current, mood, moodReason: current.moodReason || "" }; });
    redraw(n => n + 1);
    pop(button); showToast(tr("toast.mood"));
    afterEdit();
  };
  const typed = event => {
    const field = event.currentTarget;
    if (event.nativeEvent?.isComposing || field.dataset.composing === "1") return;
    const text = syncEditorInput(field, getLog(date).note);
    updateData(data => { data.logs[date] = { ...getLog(date), note: text }; });
    status.current.textContent = languageText("已保存", "Saved", "Gespeichert");
    refreshList(); renderJournalComposer();
  };
  return (
    <div className="day-page day-page-composed">
      <header className="day-page-header timeline-detail-header">
        <div className="day-page-title-row">
          <h2 className="timeline-detail-date">{label.detail}</h2>
          <span className="day-page-status">{`${doneCount}/${scored.length} ${tr("today.open")}`}</span>
        </div>
        <div className="mood-options tl-edit-mood" role="group" aria-label={tr("drawer.moodTitle")}>
          {MOODS.map(mood => (
            <button type="button" className={log.mood === mood ? "selected" : ""} data-tl-mood={mood} aria-pressed={String(log.mood === mood)} disabled={future || undefined} key={mood}
              onClick={event => pickMood(mood, event.currentTarget)}>
              <span className={`mood-option-icon ${moodCalendarClass(mood)}`}><svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: moodCalendarIcons[mood] }}></svg></span>
              {moodLabel(mood)}
            </button>
          ))}
        </div>
        <button type="button" className="secondary-button tl-open-day" data-edit-day={date} onClick={() => openDrawer(date)}>{languageText("完整编辑这一天", "Edit this day", "Diesen Tag bearbeiten")}</button>
      </header>
      <section className="day-page-note">
        <h3 className="day-page-label">{tr("today.reflectionLabel")}</h3>
        <textarea ref={note} className="timeline-detail-note tl-note" data-tl-note={date} rows="4" disabled={future || undefined} onCompositionStart={e => { e.currentTarget.dataset.composing = "1"; e.currentTarget.dataset.composeDate = date; }} onCompositionEnd={e => { e.currentTarget.dataset.composing = ""; if (e.currentTarget.dataset.composeDate === date) typed(e); }} onInput={typed} onBlur={e => { forgetIfChanged(); if (e.currentTarget.dataset.composing !== "1") showSaved(); }}
          placeholder={languageText("这一天发生了什么？点这里直接写。", "What happened this day? Write here.", "Was ist an diesem Tag passiert? Hier schreiben.")} aria-label={tr("today.reflectionLabel")} />
        <small className="tl-note-status" role="status" ref={status} key={useLang()}></small>
      </section>
      <section className={`photo-library photo-library-story day-page-photos ${photos.length ? "" : "is-empty"}`} id="timelineDetailPhotos" data-photo-editor="">
        <div className="mood-photo-heading day-page-meta">
          <strong data-photo-title="">{tr("drawer.photos")}</strong>
          <span className="photo-count-inline" data-photo-count="">{`${photos.length} of 3`}</span>
          <small data-photo-help=""></small>
        </div>
        <div className="photo-drop" data-photo-drop="">
          <div className="journal-photo-grid-composed">
            <div className="mood-photo-list" data-photo-list="">
              {photos.length > 0 && (
                <div className="memory-entry-photos" data-count={photos.length}>
                  {photos.map((photo, i) => <figure className="memory-entry-photo" key={i}><img style={frame(photo)} src={photo.url} width={photo.width || 720} height={photo.height || 720} loading="lazy" alt="" /></figure>)}
                </div>
              )}
            </div>
          </div>
          <p className="photo-drop-empty" data-photo-empty="" hidden={photos.length > 0}>{languageText("这一天没有照片", "No photos this day", "Keine Fotos an diesem Tag")}</p>
        </div>
        <p className="mood-photo-status" data-photo-status="" role="status" hidden></p>
      </section>
      <section className="timeline-detail-habits day-page-habits">
        <h3 className="day-page-meta"><span>{tr("timeline.habitsHeading")}</span><b>{`${doneCount}/${scored.length}`}</b></h3>
        <ul className="timeline-habit-list" data-layout="compact-grid">
          {scored.map(habit => {
            const done = log.completed.includes(habit.id);
            return (
              <li className={`timeline-habit-row ${done ? "done" : ""}`} style={cssVars(habitStyle(habit))} key={habit.id}>
                <button type="button" className="tl-habit" data-tl-habit={habit.id} aria-pressed={String(done)} disabled={future || undefined} onClick={event => toggleHabit(habit.id, event.currentTarget)}>
                  <Icon name={iconKey(habit)} />
                  <span>{displayHabitName(habit)}</span>
                  <i className="tl-check" aria-hidden="true">{"✓"}</i>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {events.length > 0 && (
        <section className="timeline-detail-events">
          <h3>{tr("dayPlan.schedule")}</h3>
          <ul>{events.map((event, i) => <li key={i}>{`${event.allDay ? tr("dayPlan.allDay") : event.start} · ${event.title}`}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

export function TimelineDetail() {
  const tick = useViewTick("timelineDetail");
  const text = useText();
  const host = useRef(null);
  const ready = live(tick);
  const date = ready ? pageState.selectedTimelineDate : "";
  useLayoutEffect(() => {
    const container = host.current;
    if (!ready || !container) return;
    if (date && container.dataset.shownDate && container.dataset.shownDate !== date) retarget(container);
    if (date) container.dataset.shownDate = date;
  });
  return (
    <article className="timeline-detail" id="timelineDetail" aria-live="polite" aria-label={text("条目详情", "Entry detail", "Eintrag")} ref={host}>
      {ready && (date ? <DayPage date={date} key={date} /> : <p className="timeline-detail-empty">{tr("timeline.selectDay")}</p>)}
    </article>
  );
}

export function JournalPhotoLibrary() {
  const tick = useViewTick("journalLibrary");
  useLang();
  const host = useRef(null);
  const ready = live(tick) && pageState.journalLibraryPhotos;
  useLayoutEffect(() => {
    const el = host.current;
    if (!ready || !el) return;
    el.classList.remove("journal-library--ready");
    requestAnimationFrame(() => el.classList.add("journal-library--ready"));
  });
  let body = null;
  if (ready && !pageState.journalLibraryPhotos.length) {
    body = <HairlineEmpty asset="./assets/hairline/empty-photos.svg" empty={false} title={languageText("照片", "Photos", "Fotos")}
      help={languageText("还没有照片。在一天的详情里添加，它们会按月份出现在这里。", "No photos yet. Add one from a day and it will appear here by month.", "Noch keine Fotos. Füge eines bei einem Tag hinzu, dann erscheint es hier nach Monat.")} />;
  } else if (ready) {
    const groups = new Map();
    pageState.journalLibraryPhotos.forEach(photo => {
      const key = String(photo.date || "").slice(0, 7);
      if (key) groups.set(key, [...(groups.get(key) || []), photo]);
    });
    body = <React.Fragment key={tick}>{[...groups.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, items]) => (
      <section className="journal-library-month" key={key}>
        <h3>{formatLocalizedDate(parseDate(`${key}-01`), { month: "long", year: "numeric" })}</h3>
        <div className="journal-library-grid">
          {items.map((photo, i) => (
            <button type="button" className="journal-library-card" data-date={photo.date} key={i} onClick={() => { pageState.selectedTimelineDate = photo.date; openDrawer(photo.date); }}>
              <img style={frame(photo)} src={photo.url} alt="" />
              <span>{formatLocalizedDate(parseDate(photo.date), { day: "numeric", month: "short" })}</span>
            </button>
          ))}
        </div>
      </section>
    ))}</React.Fragment>;
  }
  return <div className="journal-photo-library" id="journalPhotoLibrary" ref={host}>{body}</div>;
}

export function JournalCalendarEmptyArt() {
  const tick = useViewTick("timelineList");
  useLang();
  const show = live(tick) && pageState.timelineCalendarEmpty;
  if (!show) return <div className="journal-calendar-empty hairline-mount is-empty" id="journalCalendarEmptyArt" hidden aria-hidden="true"></div>;
  return (
    <div className="journal-calendar-empty ll-polished" id="journalCalendarEmptyArt" aria-hidden="false">
      <HairlineEmpty asset="./assets/hairline/journal-calendar-empty.svg" title={tr("timeline.emptyTitle")} help={tr("timeline.emptyHelp")} />
      <button type="button" className="primary-button" id="timelineCalendarEmptyWriteToday" onClick={goTodayJournal}>{languageText("去写今日复盘", "Write today's reflection", "Heutige Reflexion schreiben")}</button>
    </div>
  );
}

// Monthly tab replaced (2026-12-31, he never writes monthly reviews) by Yearly, a timeline of written year reviews
// next to Weekly, and Year stats at the end; writing and numbers stay separate.
const MODES = [["timeline", "journalModeTimeline", "日度", "Daily", "Täglich"], ["weeks", "journalModeWeeks", "周度", "Weekly", "Wöchentlich"],
  ["years", "journalModeYears", "年度", "Yearly", "Jährlich"], ["photos", "journalModePhotos", "照片", "Photos", "Fotos"],
  ["calendar", "journalModeCalendar", "日历", "Calendar", "Kalender"], ["yearstats", "journalModeYearStats", "年度统计", "Year stats", "Jahreszahlen"]];

// Daily / Weekly / Monthly / Photos / Calendar tabs (setJournalMode repaints them through "journalMode").
export function JournalModeTabs() {
  const tick = useViewTick("journalMode");
  const text = useText();
  const mode = live(tick) ? pageState.journalMode : "timeline";
  return (
    <Tabs label={text("时间轴内容", "Timeline content", "Zeitleisteninhalt", "Journal mode")} selected={mode} onSelect={setJournalMode}
      boxProps={{ className: "journal-mode-switch", id: "journalModeSwitch", "data-segment": "" }}
      items={MODES.map(([value, id, zh, en, de]) => ({ key: value, id, "data-journal-mode": value, content: <L zh={zh} en={en} de={de}>{en}</L> }))} />
  );
}

const FILTERS = [["all", "All"], ["photos", "Photos"], ["notes", "Notes"]];

export function TimelineFilter() {
  const tick = useViewTick("journalMode");
  const text = useText();
  const current = live(tick) ? pageState.timelineFilter : "all";
  const [picked, setPicked] = useState(false);
  return (
    <div className="timeline-filter" id="timelineFilter" role="group" aria-label={text("时间轴筛选", "Timeline filter", "Zeitleisten-Filter")}>
      {FILTERS.map(([value, label], i) => (
        <React.Fragment key={value}>
          {i > 0 && " "}
          <button type="button" className={current === value ? "active" : undefined} data-timeline-filter={value} aria-pressed={picked ? String(current === value) : undefined} onClick={() => {
            pageState.timelineFilter = value;
            setPicked(true);
            globalThis.LifeLedgerViews.render("journalMode");
            pageState.timelineListEntering = true;
            void renderTimeline();
          }}>{label}</button>
        </React.Fragment>
      ))}
    </div>
  );
}

// Quick note under the Timeline calendar: autosaves to the selected day (280 ms after typing) or on Save.
export function JournalComposer() {
  const tick = useViewTick("journalComposer");
  const t = useText();
  const field = useRef(null);
  const status = useRef(null);
  const ready = live(tick);
  useLayoutEffect(() => {
    const el = field.current;
    if (!ready || !el || document.activeElement === el) return;
    const date = pageState.selectedTimelineDate || isoDate(new Date());
    el.dataset.date = date;
    el.value = getLog(date).note || "";
    if (!status.current.dataset.pending) status.current.textContent = languageText("已保存", "Saved", "Gespeichert");
  }, [tick, ready]);
  const save = () => {
    const el = field.current;
    const date = el.dataset.date || pageState.selectedTimelineDate || isoDate(new Date());
    updateData(data => { data.logs[date] = { ...getLog(date), note: el.value }; });
    delete status.current.dataset.pending;
    status.current.textContent = languageText("已保存", "Saved", "Gespeichert");
    pageState.selectedTimelineDate = date;
    if (document.querySelector("#timelineView")?.classList.contains("active")) {
      refreshList();
      void renderTimelineDetail();
    }
  };
  return (
    <form className="journal-composer" id="journalComposer">
      <label className="sr-only" htmlFor="journalQuickNote" id="journalComposerLabel" aria-label={t("日志", "Note", "Notiz", undefined)}>{"Note"}</label>
      {" "}
      <textarea id="journalQuickNote" rows="2" ref={field} placeholder={t("这一天想记下什么？", "Any thoughts for this day?", "Was möchtest du zu diesem Tag notieren?")} onInput={() => {
        status.current.dataset.pending = "1";
        status.current.textContent = languageText("正在保存", "Saving", "Speichert");
        clearTimeout(pageState.journalSaveTimer);
        pageState.journalSaveTimer = setTimeout(save, 280);
      }} />
      {" "}
      <div className="journal-composer-actions">
        <button className="secondary-button submit-state-button" id="journalComposerSave" type="button" onClick={event => runSubmitButton(event.currentTarget, save)}>{t("保存", "Save", "Speichern")}</button>
        {" "}
        <span className="journal-composer-status" id="journalQuickSave" role="status" aria-live="polite" ref={status}></span>
      </div>
    </form>
  );
}
