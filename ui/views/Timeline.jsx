// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L } from "../kit/T.jsx";
import { TimelineEntryList, TimelineDetail, JournalPhotoLibrary, JournalCalendarEmptyArt, JournalModeTabs, TimelineFilter, JournalComposer } from "./TimelineDay.jsx";
import { JournalCalendarTitle, JournalCalendarGrid, JournalCalendarMarks, ViewSwitch, Weekdays, Legend } from "./MonthCalendar.jsx";
import { JournalAllMonths, JournalFeed, JournalFeedHeading, JournalLoadMore, JournalMonthFilterLabel } from "./JournalFeed.jsx";
export function TimelineView() {
  return (
    <section className="view timeline-journal" id="timelineView" data-journal-layout="weeks">
      <header className="view-scroll-header">
        <h2 className="view-large-title" id="journalScrollTitle"><T k="viewTitles.timeline">{"Timeline"}</T></h2>
        {" "}
        <span className="view-scroll-sentinel" data-scroll-title-sentinel="" aria-hidden="true"></span>
      </header>
      <JournalModeTabs />
      <section id="journalFeedPane" aria-label="Timeline">
        <header className="journal-feed-heading">
          <div>
            <JournalFeedHeading />
          </div>
          <img className="journal-page-art" src="./assets/hairline/journal-section-quiet.svg" alt="" aria-hidden="true" />
          <div className="journal-feed-filter">
            <JournalMonthFilterLabel />
            <select id="journalMonthFilter">
              <option value="">{"All months"}</option>
            </select>
            <JournalAllMonths />
          </div>
        </header>
        <JournalFeed />
        {" "}
        <JournalLoadMore />
      </section>
      <div className="timeline-layout" data-journal-layout="timeline">
        <aside className="timeline-sidebar">
          <section className="calendar-embedded timeline-calendar-column" aria-labelledby="journalCalendarTitle">
            <div className="calendar-toolbar">
              <JournalCalendarTitle />
              <div className="calendar-controls">
                <ViewSwitch id="journalCalendarViewSwitch" channel="journalCalendar" />
                <div className="calendar-month-nav">
                  <button className="icon-button" id="journalPrevMonth" aria-label="上个月">
                    <svg className="ui-icon" viewBox="0 0 24 24">
                      <path d="m14 7-5 5 5 5" />
                    </svg>
                  </button>
                  {" "}
                  <button className="icon-button" id="journalNextMonth" aria-label="下个月">
                    <svg className="ui-icon" viewBox="0 0 24 24">
                      <path d="m10 7 5 5-5 5" />
                    </svg>
                  </button>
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
      <span id="timelineKicker" hidden></span>
      {" "}
      <span id="timelineTitle" hidden></span>
      {" "}
      <span id="timelineDescription" hidden></span>
      {" "}
      <span id="timelineMonthLabel" hidden></span>
      {" "}
      <button id="timelinePreviousMonth" type="button" hidden aria-hidden="true"></button>
      {" "}
      <button id="timelineNextMonth" type="button" hidden aria-hidden="true"></button>
      {" "}
      <span id="timelineSummary" hidden></span>
    </section>
  );
}
