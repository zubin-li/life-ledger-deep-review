// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L } from "../kit/T.jsx";
export function WeekView() {
  return (
    <section className="view week-board" id="weekView" data-module-board="week">
      <h2 className="sr-only" id="weeklyWorkspaceTitle"><T k="week.title">{"Week"}</T></h2>
      <header className="week-page-header">
        <div>
          <span className="kicker" id="weekPageKicker">{"A WEEK AT A TIME"}</span>
          <h1 id="weekPageTitle"></h1>
          <p className="week-plan-lede" id="weekPlanLede"></p>
        </div>
        {" "}
        <img className="week-page-art" src="./assets/hairline/week-review-empty.svg" alt="" aria-hidden="true" />
        {" "}
        <div className="week-navigation">
          <button className="icon-button" id="previousWorkspaceWeek" type="button">{"‹"}</button>
          <button className="secondary-button" id="currentWorkspaceWeek" type="button">{"This week"}</button>
          <button className="icon-button" id="nextWorkspaceWeek" type="button">{"›"}</button>
        </div>
      </header>
      <article className="module-card" data-module="review">
        <header className="module-header">
          <div>
            <span className="kicker" id="weekReviewKicker"><L zh="深度复盘" en="DEEP REVIEW" de="TIEFER RÜCKBLICK">{"DEEP REVIEW"}</L></span>
            {" "}
            <h3 className="module-title" id="inspectorWeekHeading">{"Weekly Review"}</h3>
          </div>
          {" "}
          <button className="module-collapse-toggle icon-button" type="button" aria-expanded="true" aria-controls="module-body-review" aria-label="Collapse review module">
            <svg className="ui-icon" viewBox="0 0 24 24">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </header>
        <div className="module-body" id="module-body-review">
          <div className="week-review-promoted-card">
            <div className="week-review-art hairline-mount" id="weekReviewHairline" aria-hidden="true"></div>
            <div className="week-review-content">
              <p className="inspector-week-range" id="inspectorWeekRange"></p>
              {" "}
              <textarea id="weeklyOutputText" placeholder="这一周，我输出了什么？" />
              {" "}
              <div className="week-review-footer">
                <span className="inspector-week-autosave" id="inspectorWeekAutosave"><T k="review.autosaved">{"Autosaved"}</T></span>
                {" "}
                <button type="button" className="text-button" id="weekArchiveLink">{"View in timeline →"}</button>
                {" "}
                <span className="inspector-week-status" id="weeklyOutputStatus" hidden></span>
              </div>
            </div>
          </div>
          {" "}
          <span id="weekRange" hidden></span>
          {" "}
          <span id="weekRelativeLabel" hidden></span>
          {" "}
          <span id="basketWeekLabel" hidden></span>
        </div>
      </article>
      <article className="module-card" data-module="goals">
        <header className="module-header">
          <div>
            <span className="kicker" id="weekGoalsKicker"><L zh="目标与焦点" en="FOCUS & TARGETS" de="FOKUS & ZIELE">{"FOCUS & TARGETS"}</L></span>
            {" "}
            <h3 className="module-title" id="weeklyGoalsTitle">{"Weekly goals · 0 of 0"}</h3>
          </div>
          <div className="goal-horizon-switch" id="goalHorizonSwitch" data-segment="" role="tablist" aria-label="Goal horizon">
            <button className="active" type="button" role="tab" data-goal-horizon="week" aria-selected="true">{"This week"}</button>
            {" "}
            <button type="button" role="tab" data-goal-horizon="long" aria-selected="false">{"Longer term"}</button>
          </div>
          {" "}
          <button className="module-collapse-toggle icon-button" type="button" aria-expanded="true" aria-controls="module-body-goals" aria-label="Collapse goals module">
            <svg className="ui-icon" viewBox="0 0 24 24">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </header>
        <div className="module-body" id="module-body-goals">
          <div id="weeklyGoalsPane">
            <div className="weekly-goal-list" id="weeklyGoalList"></div>
            <form className="weekly-goal-inline-add" id="weeklyGoalForm">
              <input id="weeklyGoalInput" maxLength="100" placeholder="添加本周必须完成的事情…" aria-label="Add weekly goal" />
            </form>
          </div>
          <span id="currentWeekNumber" hidden></span>
          {" "}
          <span id="basketYear" hidden></span>
          {" "}
          <span id="weeklyGoalProgress" hidden></span>
        </div>
      </article>
      <article className="module-card" data-module="completed">
        <header className="module-header">
          <div>
            <span className="kicker" id="weekCompletedKicker"><L zh="本周进展" en="THIS WEEK" de="DIESE WOCHE">{"THIS WEEK"}</L></span>
            {" "}
            <h3 className="module-title" id="weekCompletedTitle">{"Completed Days"}</h3>
          </div>
          {" "}
          <button className="module-collapse-toggle icon-button" type="button" aria-expanded="true" aria-controls="module-body-completed" aria-label="Collapse completed days module">
            <svg className="ui-icon" viewBox="0 0 24 24">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </header>
        <div className="module-body" id="module-body-completed">
          <div className="week-calendar-heading">
            <p id="weekCalendarStatus" role="status"></p>
            <button className="secondary-button" id="weekCalendarConnect" type="button">{"Connect calendar"}</button>
          </div>
          <div className="week-calendar" id="weekCalendar" role="list" aria-label="Week calendar"></div>
          <div hidden>
            <div className="week-all-done hairline-mount is-inline" id="weekAllDoneArt" hidden aria-hidden="true"></div>
            <div className="week-split">
              <ol className="week-agenda" id="weekAgenda" role="list" aria-label="Week agenda"></ol>
              <article className="week-day-detail" id="weekDayDetail" aria-live="polite"></article>
            </div>
          </div>
        </div>
      </article>
      <article className="module-card" data-module="insights">
        <header className="module-header">
          <div>
            <span className="kicker" id="weekInsightsKicker"><L zh="数据洞察" en="PROGRESS" de="FORTSCHRITT">{"PROGRESS"}</L></span>
            {" "}
            <h3 className="module-title" id="weekInsightsTitle"><T k="modules.insights">{"Weekly Insights"}</T></h3>
          </div>
          {" "}
          <button className="module-collapse-toggle icon-button" type="button" aria-expanded="true" aria-controls="module-body-insights" aria-label="Collapse weekly insights module">
            <svg className="ui-icon" viewBox="0 0 24 24">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </header>
        <div className="module-body" id="module-body-insights">
          <div className="week-insights-empty hairline-mount is-empty" id="weekInsightsEmptyArt" hidden aria-hidden="true"></div>
          <ol className="week-top-insights" id="weekTopInsights" hidden></ol>
          <div className="week-insights-grid" id="weekInsightsGrid">
            <div className="week-insight-card">
              <span className="week-insight-label" id="weekRateLabel"><T k="week.completionRate">{"Completion Rate"}</T></span>
              {" "}
              <strong className="week-insight-value" id="weekCompletionRate">{"0%"}</strong>
              {" "}
              <small className="week-insight-hint" id="weekCompletionHint" hidden></small>
            </div>
            <div className="week-insight-card">
              <span className="week-insight-label" id="weekBestDayLabel"><T k="week.bestDay">{"Best Day"}</T></span>
              {" "}
              <strong className="week-insight-value" id="weekBestDay">{"—"}</strong>
            </div>
            <div className="week-insight-card">
              <span className="week-insight-label" id="weekStreakLabel">{"Active Streak"}</span>
              {" "}
              <strong className="week-insight-value" id="weekStreak">{"0 days"}</strong>
            </div>
            <div className="week-insight-card">
              <span className="week-insight-label" id="weekFocusMinutesLabel"><T k="week.focusTime">{"Focus Time"}</T></span>
              {" "}
              <strong className="week-insight-value" id="weekFocusMinutes">{"0 min"}</strong>
              {" "}
              <small className="week-insight-hint" id="weekJournalHint" hidden></small>
            </div>
            {" "}
            <button type="button" className="week-insight-card week-insight-card--ledger" id="weekSpendingCard" aria-label="">
              <span className="week-insight-label" id="weekSpendingLabel"><T k="week.spending">{"Week spending"}</T></span>
              {" "}
              <strong className="week-insight-value" id="weekSpendingValue">{"—"}</strong>
              {" "}
              <small className="week-insight-hint" id="weekSpendingHint" hidden></small>
            </button>
          </div>
        </div>
      </article>
    </section>
  );
}
