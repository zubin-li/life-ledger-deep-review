// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { WeekInsights } from "./WeekInsights.jsx";
import { T, L, Tx, useLang } from "../kit/T.jsx";
import { toggleWeekModule, useWeekCollapsed } from "../week-collapse.js";
import { languageText } from "../i18n.js";
import { openLongTermWorkspace } from "../page-render.js";
import { openGoogleCalendarSettings } from "../google-calendar.js";

const collapseLabel = collapsed => (collapsed ? languageText("展开", "Expand", "Ausklappen") : languageText("收起", "Collapse", "Einklappen"));
export function WeekView() {
  useLang();
  const collapsed = useWeekCollapsed();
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
          <Tx as="button" className="icon-button" id="previousWorkspaceWeek" type="button" attrs={{ "aria-label": "week.previous" }}>{"‹"}</Tx>
          <button className="secondary-button" id="currentWorkspaceWeek" type="button">{"This week"}</button>
          <Tx as="button" className="icon-button" id="nextWorkspaceWeek" type="button" attrs={{ "aria-label": "week.next" }}>{"›"}</Tx>
        </div>
      </header>
      <article className={collapsed.includes("review") ? "module-card is-collapsed" : "module-card"} data-module="review">
        <header className="module-header">
          <div>
            <span className="kicker" id="weekReviewKicker"><L zh="深度复盘" en="DEEP REVIEW" de="TIEFER RÜCKBLICK">{"DEEP REVIEW"}</L></span>
            {" "}
            <h3 className="module-title" id="inspectorWeekHeading"><L zh="周复盘" en="Weekly reflection" de="Wochenreflexion">{"Weekly Review"}</L></h3>
          </div>
          {" "}
          <button className="module-collapse-toggle icon-button" type="button" aria-expanded={String(!collapsed.includes("review"))} aria-controls="module-body-review" aria-label={collapseLabel(collapsed.includes("review"))} onClick={() => toggleWeekModule("review")}>
            <svg className="ui-icon" viewBox="0 0 24 24">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </header>
        <div className="module-body" id="module-body-review" hidden={collapsed.includes("review")}>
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
      <article className={collapsed.includes("goals") ? "module-card is-collapsed" : "module-card"} data-module="goals">
        <header className="module-header">
          <div>
            <span className="kicker" id="weekGoalsKicker"><L zh="目标与焦点" en="FOCUS & TARGETS" de="FOKUS & ZIELE">{"FOCUS & TARGETS"}</L></span>
            {" "}
            <h3 className="module-title" id="weeklyGoalsTitle">{"Weekly goals · 0 of 0"}</h3>
          </div>
          <Tx as="div" className="goal-horizon-switch" id="goalHorizonSwitch" data-segment="" role="tablist" aria-label="Goal horizon" attrs={{ "aria-label": { zh: "目标周期", en: "Goal horizon", de: "Zielhorizont" } }}>
            <button className="active" type="button" role="tab" data-goal-horizon="week" aria-selected="true"><T k="longTerm.tabWeek">{"This week"}</T></button>
            {" "}
            <button type="button" role="tab" data-goal-horizon="long" aria-selected="false" onClick={() => openLongTermWorkspace()}><T k="longTerm.tabLong">{"Longer term"}</T></button>
          </Tx>
          {" "}
          <button className="module-collapse-toggle icon-button" type="button" aria-expanded={String(!collapsed.includes("goals"))} aria-controls="module-body-goals" aria-label={collapseLabel(collapsed.includes("goals"))} onClick={() => toggleWeekModule("goals")}>
            <svg className="ui-icon" viewBox="0 0 24 24">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </header>
        <div className="module-body" id="module-body-goals" hidden={collapsed.includes("goals")}>
          <div id="weeklyGoalsPane">
            <div className="weekly-goal-list" id="weeklyGoalList"></div>
            <form className="weekly-goal-inline-add" id="weeklyGoalForm">
              <Tx as="input" id="weeklyGoalInput" maxLength="100" placeholder="添加本周必须完成的事情…" aria-label="Add weekly goal" attrs={{ "aria-label": { zh: "添加本周目标", en: "Add weekly goal", de: "Wochenziel hinzufügen" } }} />
            </form>
          </div>
          <span id="currentWeekNumber" hidden></span>
          {" "}
          <span id="basketYear" hidden></span>
          {" "}
          <span id="weeklyGoalProgress" hidden></span>
        </div>
      </article>
      <article className={collapsed.includes("completed") ? "module-card is-collapsed" : "module-card"} data-module="completed">
        <header className="module-header">
          <div>
            <span className="kicker" id="weekCompletedKicker"><L zh="本周进展" en="THIS WEEK" de="DIESE WOCHE">{"THIS WEEK"}</L></span>
            {" "}
            <h3 className="module-title" id="weekCompletedTitle"><L zh="周日历" en="Week calendar" de="Wochenkalender">{"Completed Days"}</L></h3>
          </div>
          {" "}
          <button className="module-collapse-toggle icon-button" type="button" aria-expanded={String(!collapsed.includes("completed"))} aria-controls="module-body-completed" aria-label={collapseLabel(collapsed.includes("completed"))} onClick={() => toggleWeekModule("completed")}>
            <svg className="ui-icon" viewBox="0 0 24 24">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </header>
        <div className="module-body" id="module-body-completed" hidden={collapsed.includes("completed")}>
          <div className="week-calendar-heading">
            <p id="weekCalendarStatus" role="status"></p>
            <button className="secondary-button" id="weekCalendarConnect" type="button" onClick={() => openGoogleCalendarSettings()}>{"Connect calendar"}</button>
          </div>
          <Tx as="div" className="week-calendar" id="weekCalendar" role="list" aria-label="Week calendar" attrs={{ "aria-label": { zh: "周日历", en: "Week calendar", de: "Wochenkalender" } }} />
          <div hidden>
            <div className="week-all-done hairline-mount is-inline" id="weekAllDoneArt" hidden aria-hidden="true"></div>
            <div className="week-split">
              <Tx as="ol" className="week-agenda" id="weekAgenda" role="list" aria-label="Week agenda" attrs={{ "aria-label": { zh: "本周日程", en: "Week agenda", de: "Wochenagenda" } }} />
              <article className="week-day-detail" id="weekDayDetail" aria-live="polite"></article>
            </div>
          </div>
        </div>
      </article>
      <article className={collapsed.includes("insights") ? "module-card is-collapsed" : "module-card"} data-module="insights">
        <header className="module-header">
          <div>
            <span className="kicker" id="weekInsightsKicker"><L zh="数据洞察" en="PROGRESS" de="FORTSCHRITT">{"PROGRESS"}</L></span>
            {" "}
            <h3 className="module-title" id="weekInsightsTitle"><T k="modules.insights">{"Weekly Insights"}</T></h3>
          </div>
          {" "}
          <button className="module-collapse-toggle icon-button" type="button" aria-expanded={String(!collapsed.includes("insights"))} aria-controls="module-body-insights" aria-label={collapseLabel(collapsed.includes("insights"))} onClick={() => toggleWeekModule("insights")}>
            <svg className="ui-icon" viewBox="0 0 24 24">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </header>
        <WeekInsights collapsed={collapsed.includes("insights")} />
      </article>
    </section>
  );
}
