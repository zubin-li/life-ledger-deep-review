// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { pageState } from "../page.js";
import { T, Tx, useLang } from "../kit/T.jsx";
import { TimelineEntryList, TimelineDetail, JournalPhotoLibrary, JournalCalendarEmptyArt, JournalModeTabs, TimelineFilter, JournalComposer } from "./TimelineDay.jsx";
import { JournalCalendarTitle, JournalCalendarGrid, JournalCalendarMarks, ViewSwitch, Weekdays, Legend } from "./MonthCalendar.jsx";
import { JournalAllMonths, JournalFeed, JournalFeedHeading, JournalLoadMore, JournalMonthFilterLabel } from "./JournalFeed.jsx";
import { renderTimeline } from "../page-render.js";

// The journal calendar's month arrows (M5-18: they had no handler).
function shiftJournalMonth(step) {
  pageState.timelineCursor.setMonth(pageState.timelineCursor.getMonth() + step, 1);
  void renderTimeline();
}
import { pulseJournalFeedFilter, journalMonths, formatLocalizedDate } from "../week-journal.js";
import { useData, dataReady } from "../data-store.js";
import { languageText } from "../i18n.js";
import { PageArt } from "../kit/PageArt.jsx";
// Options follow the saved entries and the language; a month that disappears falls back to "All months".
function JournalMonthOptions() {
  useData();
  useLang();
  if (!dataReady()) return <option value="">{"All months"}</option>;
  // A chosen month whose last entry was just removed stays until the feed reloads (loadJournalFeed resets it).
  const months = journalMonths(), chosen = document.getElementById("journalMonthFilter")?.value;
  if (chosen && !months.includes(chosen)) months.push(chosen), months.sort().reverse();
  return <>
    <option value="">{languageText("全部月份", "All months", "Alle Monate")}</option>
    {months.map(m => <option key={m} value={m}>{formatLocalizedDate(new Date(`${m}-01T12:00:00`), { year: "numeric", month: "long" })}</option>)}
  </>;
}

export function TimelineView() {
  return (
    <section className="view timeline-journal" id="timelineView" data-journal-layout="weeks">
      <header className="view-scroll-header">
        <h2 className="view-large-title" id="journalScrollTitle"><T k="viewTitles.timeline">{"Timeline"}</T></h2>
        {" "}
        <span className="view-scroll-sentinel" data-scroll-title-sentinel="" aria-hidden="true"></span>
      </header>
      <JournalModeTabs />
      <Tx as="section" id="journalFeedPane" aria-label="Timeline" attrs={{ "aria-label": { zh: "时间轴", en: "Timeline", de: "Zeitleiste" } }}>
        <header className="journal-feed-heading">
          <div>
            <JournalFeedHeading />
          </div>
          <PageArt name="journal-section-quiet" />
          <div className="journal-feed-filter">
            <JournalMonthFilterLabel />
            <select id="journalMonthFilter" onChange={() => { pageState.journalVisibleCount = 24; pulseJournalFeedFilter(); void renderTimeline(); }}>
              <JournalMonthOptions />
            </select>
            <JournalAllMonths />
          </div>
        </header>
        <JournalFeed />
        {" "}
        <JournalLoadMore />
      </Tx>
      <div className="timeline-layout" data-journal-layout="timeline">
        <aside className="timeline-sidebar">
          <section className="calendar-embedded timeline-calendar-column" aria-labelledby="journalCalendarTitle">
            <div className="calendar-toolbar">
              <JournalCalendarTitle />
              <div className="calendar-controls">
                <ViewSwitch id="journalCalendarViewSwitch" channel="journalCalendar" />
                <div className="calendar-month-nav">
                  <Tx as="button" className="icon-button" id="journalPrevMonth" aria-label="上个月" attrs={{ "aria-label": "calendar.prev" }} onClick={() => shiftJournalMonth(-1)}>
                    <svg className="ui-icon" viewBox="0 0 24 24">
                      <path d="m14 7-5 5 5 5" />
                    </svg>
                  </Tx>
                  {" "}
                  <Tx as="button" className="icon-button" id="journalNextMonth" aria-label="下个月" attrs={{ "aria-label": "calendar.next" }} onClick={() => shiftJournalMonth(1)}>
                    <svg className="ui-icon" viewBox="0 0 24 24">
                      <path d="m10 7 5 5-5 5" />
                    </svg>
                  </Tx>
                </div>
              </div>
            </div>
            <div className="calendar-card timeline-calendar-card ll-paint-host ll-paint-host--ready">
              <div className="ll-skeleton ll-skeleton--calendar" aria-hidden="true"></div>
              <Weekdays />
              <JournalCalendarGrid />
            </div>
            <JournalComposer />
            <TimelineFilter />
            <TimelineEntryList />
            <Legend className="calendar-legend timeline-calendar-legend" channel="journalCalendar" />
            {" "}
            <JournalCalendarMarks />
          </section>
        </aside>
        <TimelineDetail />
      </div>
      <JournalPhotoLibrary />
      <JournalCalendarEmptyArt />
      {" "}
      <span id="timelineMonthLabel" hidden></span>
      {" "}
      <span id="timelineSummary" hidden></span>
    </section>
  );
}
