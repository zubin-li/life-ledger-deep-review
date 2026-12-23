// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L } from "../kit/T.jsx";
import { TodayHero, MoodCard, FoundationsHeading, DayPlanCard } from "./TodayTop.jsx";
import { TodayCalendarToolbarText, TodayCalendarCard, ViewSwitch, Legend, MonthButton } from "./MonthCalendar.jsx";
export function TodayView() {
  return (
    <section className="view active" id="todayView">
      <div className="hero-grid">
        <TodayHero />
        <MoodCard />
      </div>
      <FoundationsHeading />
      <section className="habit-carousel" id="todayHabitCarousel" aria-label="今日习惯">
        <div className="habit-carousel-viewport" id="todayHabitViewport" tabIndex="0">
          <div className="habit-carousel-track" id="todayHabits"></div>
        </div>
        <nav className="habit-carousel-nav" id="habitCarouselNav" aria-label="切换习惯组" hidden>
          <button className="habit-carousel-arrow" id="previousHabitPage" type="button" aria-label="上一组习惯">{"←"}</button>
          {" "}
          <div className="habit-carousel-pages" id="habitCarouselPages"></div>
          {" "}
          <span className="habit-carousel-status" id="habitCarouselStatus" aria-live="polite">{"1 / 1"}</span>
          {" "}
          <button className="habit-carousel-arrow" id="nextHabitPage" type="button" aria-label="下一组习惯">{"→"}</button>
        </nav>
      </section>
      <section className="daily-planning-grid" aria-label="Daily calendar and reflection">
        <DayPlanCard />
        <article className="daily-goals-card daily-tool-card">
          <header className="daily-tool-header">
            <div className="daily-tool-tabs" id="dailyToolTabs" role="tablist" aria-label="Reflection and focus">
              <button className="active" id="journalToolTab" type="button" role="tab" aria-selected="true" aria-controls="journalToolPanel" data-daily-tool="journal">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" />
                </svg>
                {" "}
                <span>{"Reflection"}</span>
              </button>
              {" "}
              <button id="focusToolTab" type="button" role="tab" aria-selected="false" aria-controls="focusToolPanel" data-daily-tool="focus">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="8" />
                  <path d="M12 8v4l3 2" />
                </svg>
                {" "}
                <span>{"Focus"}</span>
              </button>
            </div>
            {" "}
            <button className="focus-mini-status" id="focusMiniStatus" type="button" hidden>
              <span className="focus-mini-pulse" aria-hidden="true"></span>
              {" "}
              <strong id="focusMiniTime">{"25:00"}</strong>
              {" "}
              <small id="focusMiniLabel">{"Focus"}</small>
            </button>
          </header>
          <div className="daily-tool-viewport" id="dailyToolViewport" tabIndex="0">
            <div className="daily-tool-track">
              <section className="daily-tool-page daily-journal-card" id="journalToolPanel" role="tabpanel" aria-labelledby="journalToolTab">
                <div className="daily-goals-heading">
                  <div>
                    <span className="kicker">{"JOURNAL & EVENTS"}</span>
                    <h3>{"Daily Reflection"}</h3>
                    <p>{"Capture what happened, what moved, and what matters."}</p>
                    <small id="journalPlanDate"></small>
                  </div>
                  <div className="journal-heading-actions">
                    <button className="voice-reflection-button" id="voiceReflectionButton" type="button" hidden>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="8" y="3" width="8" height="12" rx="4" />
                        <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
                      </svg>
                      {" "}
                      <span>{"Quick record"}</span>
                    </button>
                    {" "}
                    <button className="journal-icon-button" id="journalDictate" type="button" aria-label="Dictate">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="9" y="3" width="6" height="11" rx="3" />
                        <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
                      </svg>
                    </button>
                    {" "}
                    <button className="journal-icon-button" id="journalPopoutButton" type="button" aria-label="Open in a larger window">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
                      </svg>
                    </button>
                    {" "}
                    <span className="autosave" id="homeJournalSave">{"● autosaved"}</span>
                  </div>
                </div>
                {" "}
                <textarea id="homeDayNote" placeholder="What happened today? What moved forward? What is worth remembering?" />
                {" "}
                <p className="journal-availability" id="journalAvailability"></p>
              </section>
              <section className="daily-tool-page daily-focus-page" id="focusToolPanel" role="tabpanel" aria-labelledby="focusToolTab" aria-hidden="true">
                <div className="focus-overview-card" id="focusOverview" aria-labelledby="focusOverviewTitle">
                  <div className="focus-overview-copy">
                    <span className="kicker" id="focusOverviewKicker"><T k="focus.kicker">{"FOCUS"}</T></span>
                    {" "}
                    <h2 id="focusOverviewTitle"><T k="focus.overviewTitle">{"Focus Time"}</T></h2>
                    <p id="focusOverviewHint"><T k="focus.overviewHint">{"Choose one thing. Give it your full attention."}</T></p>
                    <p className="focus-today-summary" id="focusTodaySummary">{"0 min focused today"}</p>
                    <div className="focus-today-breakdown" id="focusTodayBreakdown" hidden></div>
                    <div className="focus-quick-settings">
                      <div className="focus-quick-presets" id="focusQuickPresets" role="group" aria-label="Quick timer length">
                        <button type="button" data-quick-focus-preset="classic">{"25"}</button>
                        {" "}
                        <button type="button" data-quick-focus-preset="deep">{"50"}</button>
                      </div>
                      {" "}
                      <span id="focusPresetSummary">{"25 min focus · 5 min break"}</span>
                      {" "}
                      <button className="focus-settings-button" id="openFocusTimer" type="button" aria-label="Focus settings">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
                          <circle cx="16" cy="7" r="2" />
                          <circle cx="8" cy="17" r="2" />
                        </svg>
                        {" "}
                        <span id="focusSettingsLabel"><T k="focus.settings">{"Settings"}</T></span>
                      </button>
                    </div>
                  </div>
                  <div className="focus-inline-timer" id="focusInlineTimer" style={{ "--focus-inline-progress": "0" }}>
                    <span className="focus-inline-ring" aria-hidden="true">
                      <i></i>
                    </span>
                    {" "}
                    <div className="focus-inline-copy">
                      <span id="focusInlinePhase">{"Ready"}</span>
                      {" "}
                      <strong id="focusInlineTime">{"25:00"}</strong>
                      {" "}
                      <small id="focusInlineLabel">{"Open focus"}</small>
                    </div>
                    <div className="focus-inline-actions">
                      <button className="primary-button" id="focusQuickPrimary" type="button">{"Start focus"}</button>
                      {" "}
                      <button className="secondary-button" id="focusQuickFinish" type="button" hidden>{"Finish"}</button>
                      {" "}
                      <button className="text-button" id="focusQuickSkip" type="button" hidden>{"Skip break"}</button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
          <nav className="daily-tool-pagination" aria-label="Switch reflection or focus">
            <button className="active" type="button" data-daily-tool-page="journal" aria-label="Show reflection">
              <span></span>
            </button>
            {" "}
            <button type="button" data-daily-tool-page="focus" aria-label="Show focus">
              <span></span>
            </button>
          </nav>
        </article>
      </section>
      <section className="calendar-embedded" aria-labelledby="calendarTitle">
        <div className="calendar-toolbar">
          <TodayCalendarToolbarText />
          <div className="calendar-controls">
            <ViewSwitch id="calendarViewSwitch" channel="calendar" />
            <div className="calendar-month-nav">
              <MonthButton id="prevMonth" step={-1} />
              {" "}
              <MonthButton id="nextMonth" step={1} />
            </div>
          </div>
        </div>
        <TodayCalendarCard />
        <Legend className="calendar-legend" channel="calendar" placeholder />
      </section>
    </section>
  );
}
