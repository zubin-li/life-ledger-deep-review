// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { pageState } from "../page.js";
import React, { useState } from "react";
import { ReviewLedgerSummary } from "./ReviewLedgerSummary.jsx";
import { ReviewHabitCompare, ReviewMetrics, ReviewObservations, ReviewPeriodHabits, ReviewTitle, ReviewTrendChart } from "./ReviewDashboard.jsx";
import { ReviewDetails } from "./ReviewDetails.jsx";
import { T, L, Tx } from "../kit/T.jsx";
import { renderReview } from "../calendar-review.js";
// Report view tabs. Only the selection changes: the desk layout always shows the trend report.
const INSIGHT_VIEWS = [["trend", "insightViewTrend", "review.viewTrend", "Trend"], ["heatmap", "insightViewHeatmap", "review.viewCalendar", "Calendar"], ["habits", "insightViewHabits", "review.viewHabits", "Habits"]];
function pickAnalyticsWindow(event) {
  const button = event.currentTarget, next = Number(button.dataset.analyticsWindow);
  if (![7, 30, 90].includes(next) || next === pageState.analyticsWindow) return;
  pageState.analyticsWindow = next;
  document.querySelectorAll("[data-analytics-window]").forEach(item => {
    const active = item === button;
    item.classList.toggle("active", active);
    item.setAttribute("aria-pressed", String(active));
  });
  renderReview();
}

function InsightViewSwitch() {
  const [view, setView] = useState("trend");
  return (
    <Tx as="div" className="insight-view-switch" id="insightViewSwitch" role="tablist" aria-label="Report view" attrs={{ "aria-label": { zh: "报表视图", en: "Report view", de: "Berichtansicht" } }}>
      {INSIGHT_VIEWS.map(([key, id, label, fallback], i) => (
        <React.Fragment key={key}>
          {i > 0 && " "}
          <button type="button" className={view === key ? "active" : undefined} role="tab" data-insight-view={key} aria-selected={String(view === key)} id={id} onClick={() => setView(key)}><T k={label}>{fallback}</T></button>
        </React.Fragment>
      ))}
    </Tx>
  );
}

export function ReviewView() {
  return (
    <section className="view review-document review-manuscript" id="reviewView" data-disclosure-group="review" data-insight-view="trend">
      <header className="view-scroll-header">
        <h2 className="view-large-title" id="insightsScrollTitle"><T k="viewTitles.review">{"Insights"}</T></h2>
        {" "}
        <span className="view-scroll-sentinel" data-scroll-title-sentinel="" aria-hidden="true"></span>
      </header>
      <div className="review-intro quiet-intro">
        <img className="review-page-art" src="./assets/hairline/review-section-quiet.svg" alt="" aria-hidden="true" />
        {" "}
        <ReviewTitle />
        <InsightViewSwitch />
        <Tx as="div" className="analytics-period" id="analyticsPeriod" data-segment="" role="group" aria-label="Statistics window" attrs={{ "aria-label": "review.windowAria" }}>
          <button type="button" data-analytics-window="7" onClick={pickAnalyticsWindow}><T k="review.window7">{"7 days"}</T></button>
          {" "}
          <button type="button" className="active" data-analytics-window="30" onClick={pickAnalyticsWindow} aria-pressed="true"><T k="review.window30">{"30 days"}</T></button>
          {" "}
          <button type="button" data-analytics-window="90" onClick={pickAnalyticsWindow}><T k="review.window90">{"90 days"}</T></button>
        </Tx>
      </div>
      <ReviewMetrics />
      <ReviewLedgerSummary />
      <section className="panel review-health" id="reviewHealth" hidden aria-label="Health"></section>
      <ReviewObservations />
      <ReviewTrendChart />
      <div className="review-heatmap-card" id="reviewHeatmap"></div>
      <ReviewHabitCompare />
      <ReviewPeriodHabits />
      <section className="review-narrative monthly-reflection-panel">
        <header className="review-narrative-header">
          <h3 id="reviewNarrativeTitle">{"Monthly reflection"}</h3>
          <div className="reflection-actions">
            <span className="review-narrative-autosave" id="reviewNarrativeAutosave">{"Autosaved"}</span>
          </div>
        </header>
        {" "}
        <textarea id="reviewText" placeholder="What changed this month? What deserves to continue, and what should change next month?" />
      </section>
      <ReviewDetails />
    </section>
  );
}
