// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { ReviewLedgerSummary } from "./ReviewLedgerSummary.jsx";
import { ReviewHabitCompare, ReviewMetrics, ReviewObservations, ReviewPeriodHabits, ReviewTitle, ReviewTrendChart } from "./ReviewDashboard.jsx";
import { ReviewDetails } from "./ReviewDetails.jsx";
import { T, L } from "../kit/T.jsx";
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
        <div className="insight-view-switch" id="insightViewSwitch" role="tablist" aria-label="Report view">
          <button type="button" className="active" role="tab" data-insight-view="trend" aria-selected="true" id="insightViewTrend"><T k="review.viewTrend">{"Trend"}</T></button>
          {" "}
          <button type="button" role="tab" data-insight-view="heatmap" aria-selected="false" id="insightViewHeatmap"><T k="review.viewCalendar">{"Calendar"}</T></button>
          {" "}
          <button type="button" role="tab" data-insight-view="habits" aria-selected="false" id="insightViewHabits"><T k="review.viewHabits">{"Habits"}</T></button>
        </div>
        <div className="analytics-period" id="analyticsPeriod" data-segment="" role="group" aria-label="Statistics window">
          <button type="button" data-analytics-window="7">{"7 days"}</button>
          {" "}
          <button type="button" className="active" data-analytics-window="30" aria-pressed="true">{"30 days"}</button>
          {" "}
          <button type="button" data-analytics-window="90">{"90 days"}</button>
        </div>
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
