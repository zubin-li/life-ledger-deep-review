// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L } from "../kit/T.jsx";
export function TodayView() {
  return (
    <section className="view active" id="todayView">
      <div className="hero-grid">
        <article className="hero-card">
          <div className="hero-copy">
            <span className="date-chip" id="todayDateChip"></span>
            {" "}
            <h2>
              {"不积小流，"}
              <br />
              {"无以成江海。"}
            </h2>
            {" "}
            <span className="quote-source">{"《荀子·劝学》"}</span>
            {" "}
            <p id="heroProgressText">{"0 / 4 项完成"}</p>
          </div>
          <div className="progress-orbit" id="progressOrbit" style={{ "--progress": "0" }}>
            <span className="progress-orbit-ring" aria-hidden="true"></span>
            {" "}
            <div>
              <strong id="progressNumber">
                <b>{"0"}</b>
                <small>{"/ 3"}</small>
              </strong>
              <span className="progress-orbit-label">{"今日完成"}</span>
            </div>
          </div>
        </article>
        <article className="mood-card">
          <button type="button" className="tc-card-hit" id="moodCardHit" aria-label="今天整体感觉如何？, —, 今日心情"></button>
          {" "}
          <div className="section-heading">
            <div>
              <span className="kicker">{"MOOD"}</span>
              <h3>{"今天整体感觉如何？"}</h3>
            </div>
            {" "}
            <span className="tc-card-chevron" aria-hidden="true">{"›"}</span>
          </div>
          <div className="mood-options" id="quickMood">
            <button data-mood="很好">
              <span>{"☀"}</span>
              {"很好"}
            </button>
            {" "}
            <button data-mood="平静">
              <span className="mood-option-icon mood-calm">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 4C10.4 4.5 4.3 9.8 4 19c7.1.8 14.7-3.1 16-15Z" />
                  <path d="M4 21c3.4-7.5 8-11.8 14.4-16" />
                </svg>
              </span>
              {"平静"}
            </button>
            {" "}
            <button data-mood="低落">
              <span>{"☂"}</span>
              {"低落"}
            </button>
          </div>
          {" "}
          <button className="mood-reason-summary" id="quickMoodReason" type="button" hidden></button>
        </article>
      </div>
      <div className="section-heading habits-heading">
        <button type="button" className="tc-card-hit" id="foundationsCardHit" aria-label="今日基础目标, 0/0, 调整目标"></button>
        {" "}
        <div>
          <span className="kicker">{"FOUNDATIONS"}</span>
          <h2>{"今日基础目标"}</h2>
        </div>
        {" "}
        <span className="tc-core-wrap">
          <b className="tc-core" id="foundationsCount">{"0/0"}</b>
          <span className="tc-card-chevron" aria-hidden="true">{"›"}</span>
        </span>
      </div>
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
        <article className="daily-goals-card" data-plan="selected-day">
          <div className="daily-goals-heading">
            <div>
              <span className="kicker">{"CALENDAR"}</span>
              <h3>{"Daily Calendar"}</h3>
              <p>{"Calendar events for the selected day."}</p>
              <small id="todayPlanDate"></small>
            </div>
            <div className="day-plan-heading-actions">
              <button className="calendar-sync-trigger" id="calendarConnectionButton" type="button" hidden>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="16" rx="3" />
                  <path d="M8 3v4M16 3v4M3 10h18" />
                  <circle cx="17" cy="16" r="2.5" />
                </svg>
                {" "}
                <span>{"Connect Google Calendar"}</span>
              </button>
              {" "}
              <button className="day-plan-expand" id="openDayPlan" type="button">
                <span>{"Open day"}</span>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
                </svg>
              </button>
            </div>
          </div>
          <div className="day-roll-control">
            <button className="day-roll-arrow" id="previousPlanDay" type="button" aria-label="Previous day">{"←"}</button>
            {" "}
            <div className="day-roll" id="dayRoll"></div>
            {" "}
            <button className="day-roll-arrow" id="nextPlanDay" type="button" aria-label="Next day">{"→"}</button>
          </div>
          <div className="day-plan-columns">
            <section className="day-schedule-column" id="daySchedulePanel">
              <div className="day-schedule-list" id="dayScheduleList"></div>
              {" "}
              <button className="routine-disclosure" id="toggleRoutineEvents" type="button" aria-expanded="false" hidden>
                <span></span>
                <b>{"⌄"}</b>
              </button>
              {" "}
              <div className="routine-event-list" id="routineEventList" hidden></div>
            </section>
          </div>
        </article>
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
          <div>
            <span className="kicker">{"MONTH IN VIEW"}</span>
            {" "}
            <h2 id="calendarTitle">{"2026年 6月"}</h2>
            <p>{"点开任意一天，完成打卡或补上一段记录。"}</p>
          </div>
          <div className="calendar-controls">
            <div className="calendar-view-switch" id="calendarViewSwitch" role="group" aria-label="日历显示方式">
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
              <button className="icon-button" id="prevMonth" aria-label="上个月">{"←"}</button>
              {" "}
              <button className="icon-button" id="nextMonth" aria-label="下个月">{"→"}</button>
            </div>
          </div>
        </div>
        <div className="calendar-card">
          <div className="calendar-atmosphere">
            <span id="calendarMonthMark">{"06"}</span>
            {" "}
            <p>
              <strong id="monthCompletion">{"0%"}</strong>
              {" 本月完成度"}
            </p>
            <div className="month-orbit" aria-hidden="true"></div>
          </div>
          <div className="weekdays">
            <span>{"一"}</span>
            <span>{"二"}</span>
            <span>{"三"}</span>
            <span>{"四"}</span>
            <span>{"五"}</span>
            <span>{"六"}</span>
            <span>{"日"}</span>
          </div>
          <div className="calendar-grid" id="calendarGrid"></div>
        </div>
        <div className="calendar-legend">
          <span>
            <i className="legend-mood mood-good">{"☀"}</i>
            {"很好"}
          </span>
          {" "}
          <span>
            <i className="legend-mood mood-calm">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 4C10.4 4.5 4.3 9.8 4 19c7.1.8 14.7-3.1 16-15Z" />
                <path d="M4 21c3.4-7.5 8-11.8 14.4-16" />
              </svg>
            </i>
            {"平静"}
          </span>
          {" "}
          <span>
            <i className="legend-mood mood-low">{"☂"}</i>
            {"低落"}
          </span>
        </div>
      </section>
    </section>
  );
}
