// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L } from "../kit/T.jsx";
export function TimelineView() {
  return (
    <section className="view timeline-journal" id="timelineView" data-journal-layout="weeks">
      <header className="view-scroll-header">
        <h2 className="view-large-title" id="journalScrollTitle"><T k="viewTitles.timeline">{"Timeline"}</T></h2>
        {" "}
        <span className="view-scroll-sentinel" data-scroll-title-sentinel="" aria-hidden="true"></span>
      </header>
      <div className="journal-mode-switch" id="journalModeSwitch" data-segment="" role="tablist" aria-label="Journal mode">
        <button type="button" className="active" role="tab" data-journal-mode="timeline" aria-selected="true" id="journalModeTimeline"><L zh="日度" en="Daily" de="Täglich">{"Daily"}</L></button>
        {" "}
        <button type="button" role="tab" data-journal-mode="weeks" aria-selected="false" id="journalModeWeeks"><L zh="周度" en="Weekly" de="Wöchentlich">{"Weekly"}</L></button>
        {" "}
        <button type="button" role="tab" data-journal-mode="months" aria-selected="false" id="journalModeMonths"><L zh="月度" en="Monthly" de="Monatlich">{"Monthly"}</L></button>
        {" "}
        <button type="button" role="tab" data-journal-mode="photos" aria-selected="false" id="journalModePhotos"><L zh="照片" en="Photos" de="Fotos">{"Photos"}</L></button>
        {" "}
        <button type="button" role="tab" data-journal-mode="calendar" aria-selected="false" id="journalModeCalendar"><L zh="日历" en="Calendar" de="Kalender">{"Calendar"}</L></button>
      </div>
      <section id="journalFeedPane" aria-label="Timeline">
        <header className="journal-feed-heading">
          <div>
            <span className="kicker" id="journalFeedKicker"></span>
            <h2 id="journalFeedTitle"></h2>
            <p id="journalFeedDescription"></p>
          </div>
          <img className="journal-page-art" src="./assets/hairline/journal-section-quiet.svg" alt="" aria-hidden="true" />
          <div className="journal-feed-filter">
            <label htmlFor="journalMonthFilter" id="journalMonthFilterLabel">{"Month"}</label>
            <select id="journalMonthFilter">
              <option value="">{"All months"}</option>
            </select>
            <button type="button" id="journalAllMonths" className="text-button" hidden>{"All months"}</button>
          </div>
        </header>
        <div id="journalFeed" className="ll-paint-host" aria-live="polite"></div>
        {" "}
        <button type="button" id="journalLoadMore" className="secondary-button" hidden>{"Load more"}</button>
      </section>
      <div className="timeline-layout" data-journal-layout="timeline">
        <aside className="timeline-sidebar">
          <section className="calendar-embedded timeline-calendar-column" aria-labelledby="journalCalendarTitle">
            <div className="calendar-toolbar">
              <h2 className="calendar-month-title" id="journalCalendarTitle">{"October 2026"}</h2>
              <div className="calendar-controls">
                <div className="calendar-view-switch" id="journalCalendarViewSwitch" role="group" aria-label="日历显示方式">
                  <button className="active" type="button" data-calendar-view="mood">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="3.5" />
                      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
                    </svg>
                    <span>{"心情"}</span>
                  </button>
                  {" "}
                  <button type="button" data-calendar-view="heatmap">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="3" y="3" width="7" height="7" rx="2" />
                      <rect x="14" y="3" width="7" height="7" rx="2" />
                      <rect x="3" y="14" width="7" height="7" rx="2" />
                      <rect x="14" y="14" width="7" height="7" rx="2" />
                    </svg>
                    <span>{"热力图"}</span>
                  </button>
                </div>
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
              <div className="weekdays">
                <span>{"一"}</span>
                <span>{"二"}</span>
                <span>{"三"}</span>
                <span>{"四"}</span>
                <span>{"五"}</span>
                <span>{"六"}</span>
                <span>{"日"}</span>
              </div>
              <div className="calendar-grid" id="journalCalendarGrid"></div>
            </div>
            <form className="journal-composer" id="journalComposer">
              <label className="sr-only" htmlFor="journalQuickNote" id="journalComposerLabel">{"Note"}</label>
              {" "}
              <textarea id="journalQuickNote" rows="2" placeholder="Any thoughts for this day?" />
              {" "}
              <div className="journal-composer-actions">
                <button className="secondary-button submit-state-button" id="journalComposerSave" type="button">{"Save"}</button>
                {" "}
                <span className="journal-composer-status" id="journalQuickSave" role="status" aria-live="polite"></span>
              </div>
            </form>
            <div className="timeline-filter" id="timelineFilter" role="group" aria-label="Timeline filter">
              <button type="button" className="active" data-timeline-filter="all">{"All"}</button>
              {" "}
              <button type="button" data-timeline-filter="photos">{"Photos"}</button>
              {" "}
              <button type="button" data-timeline-filter="notes">{"Notes"}</button>
            </div>
            <div className="timeline-entry-list" id="timelineEntryList" role="list" aria-label="Timeline entries"></div>
            <div className="calendar-legend timeline-calendar-legend"></div>
            {" "}
            <span id="journalCalendarMonthMark" hidden></span>
            {" "}
            <span id="journalMonthCompletion" hidden></span>
          </section>
        </aside>
        <article className="timeline-detail" id="timelineDetail" aria-live="polite" aria-label="Entry detail"></article>
      </div>
      <div className="journal-photo-library" id="journalPhotoLibrary"></div>
      <div className="journal-calendar-empty hairline-mount is-empty" id="journalCalendarEmptyArt" hidden aria-hidden="true"></div>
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
