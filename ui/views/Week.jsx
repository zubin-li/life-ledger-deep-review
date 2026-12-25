// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { WeekInsights } from "./WeekInsights.jsx";
import { T, L, Tx, useLang } from "../kit/T.jsx";
import { toggleWeekModule, useWeekCollapsed } from "../week-collapse.js";
import { languageText } from "../i18n.js";
import { openLongTermWorkspace } from "../page-render.js";
import { openGoogleCalendarSettings } from "../google-calendar.js";
import { weekCalendarModel, weekReviewEmptyState, startWeekReview, hydrateHairlineMounts } from "../week-journal.js";
import { useViewTick } from "../data-store.js";
import { Tabs } from "../kit/Tabs.jsx";
import { PageArt } from "../kit/PageArt.jsx";
import { useLayoutEffect, useRef } from "react";

const collapseLabel = collapsed => (collapsed ? languageText("展开", "Expand", "Ausklappen") : languageText("收起", "Collapse", "Einklappen"));
// Empty weekly reflection: art, a line and the button that opens the editor (keyed by the sync, as the old redraw).
function WeekReviewEmpty() {
  const tick = useViewTick("weekReviewEmpty");
  const lang = useLang();
  const empty = weekReviewEmptyState(), art = useRef(null);
  useLayoutEffect(() => {
    if (!empty || !art.current) return;
    hydrateHairlineMounts(art.current.parentElement);
  }, [empty, tick, lang]);
  if (empty === null) return null;
  if (!empty) return <div id="weekReviewEmptyHint" hidden className="" />;
  return <div key={tick} id="weekReviewEmptyHint" className="week-review-empty-hint ll-polished">
    <div className="hairline-empty ll-empty-enter ll-empty">
      <div ref={art} className="hairline-mount is-empty" data-hairline-src="./assets/hairline/week-review-empty.svg" aria-hidden="true" />
      <strong>{languageText("本周复盘还是空白", "Weekly reflection is empty", "Wochenrückblick ist leer")}</strong>
      <p>{languageText("有什么值得记住？什么想继续或改变？", "What is worth remembering? What to keep or change?", "Was bleibt? Was ändern?")}</p>
    </div>
    <button type="button" className="primary-button" id="weekEmptyStartReview" onClick={startWeekReview}>{languageText("开始写本周复盘", "Start weekly reflection", "Wochenrückblick beginnen")}</button>
  </div>;
}

// Read-only week calendar. Painted once the week workspace has committed (tick 0 = the page before its first render).
function WeekCalendar() {
  const tick = useViewTick("weekCalendar");
  useLang();
  const m = tick ? weekCalendarModel() : null;
  return <>
    <div className="week-calendar-heading">
      <p id="weekCalendarStatus" role="status">{m?.status}</p>
      <button className="secondary-button" id="weekCalendarConnect" type="button" hidden={m ? !m.available : undefined} onClick={() => openGoogleCalendarSettings()}>{m ? m.connectLabel : "Connect calendar"}</button>
    </div>
    <Tx as="div" className="week-calendar" id="weekCalendar" role="list" aria-label="Week calendar" data-connected={m ? String(m.connected) : undefined} attrs={{ "aria-label": { zh: "周日历", en: "Week calendar", de: "Wochenkalender" } }}>
      {/* Keyed by the repaint so the day cards replay their entry motion, as the old full redraw did. */}
      {m?.days.map(day => <section key={`${tick}:${day.key}`} className={`week-calendar-day ${day.today ? "is-today" : ""}`} role="listitem">
        <header><span>{day.weekday}</span><strong>{day.date}</strong></header>
        <div>{day.events.length ? day.events.map((event, index) => <article key={event.id || index} className="week-calendar-event">
          <time>{event.time}</time><strong>{event.title}</strong>{event.calendarName ? <small>{event.calendarName}</small> : null}
        </article>) : <p className="week-calendar-empty ll-empty-enter">{m.empty}</p>}</div>
      </section>)}
    </Tx>
  </>;
}

export function WeekView() {
  useLang();
  useViewTick("weekReviewEmpty");
  const reviewEmpty = weekReviewEmptyState();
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
        <PageArt name="empty-week" />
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
          <WeekReviewEmpty />
          <div className="week-review-promoted-card" hidden={reviewEmpty === true}>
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
          <Tabs as={Tx} manual selected="week" onSelect={key => key === "long" && openLongTermWorkspace()}
            boxProps={{ className: "goal-horizon-switch", id: "goalHorizonSwitch", "data-segment": "", attrs: { "aria-label": { zh: "目标周期", en: "Goal horizon", de: "Zielhorizont" } } }}
            items={[{ key: "week", "data-goal-horizon": "week", content: <T k="longTerm.tabWeek">{"This week"}</T> },
              { key: "long", "data-goal-horizon": "long", content: <T k="longTerm.tabLong">{"Longer term"}</T> }]} />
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
          <WeekCalendar />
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
