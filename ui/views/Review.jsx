// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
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
        <h2 id="reviewTitle">{"June 2026"}</h2>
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
      <div className="review-insights" id="reviewInsights" aria-live="polite"></div>
      <section className="review-ledger-summary" id="reviewLedgerSummary" hidden></section>
      <section className="panel review-health" id="reviewHealth" hidden aria-label="Health"></section>
      <section id="reviewObservations" className="insight-observations" aria-live="polite"></section>
      <div className="review-trend-chart" id="reviewTrendChart" aria-label="Monthly completion trend"></div>
      <div className="review-heatmap-card" id="reviewHeatmap"></div>
      <div className="review-habit-compare" id="reviewHabitCompare"></div>
      <section id="reviewPeriodHabits" className="insight-period-habits"></section>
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
      <details className="review-detailed-metrics" id="reviewDetailedMetrics">
        <summary id="reviewDetailedSummary">{"Detailed metrics"}</summary>
        <article className="panel focus-review-panel">
          <div className="panel-heading">
            <div>
              <span className="kicker" id="focusReviewKicker"><T k="focus.reviewKicker">{"FOCUS REVIEW"}</T></span>
              <h3 id="focusReviewTitle"><T k="focus.reviewTitle">{"Focused time"}</T></h3>
            </div>
            <div className="focus-review-controls">
              <div className="focus-review-scope" id="focusReviewScope" role="group" aria-label="Focus review period">
                <button className="active" type="button" data-focus-review-scope="week">{"Week"}</button>
                <button type="button" data-focus-review-scope="month">{"Month"}</button>
              </div>
              {" "}
              <label className="review-week-select" id="focusReviewWeekField">
                <span id="focusReviewWeekLabel"><T k="focus.reviewWeek">{"Week"}</T></span>
                <select id="focusReviewWeekSelect"></select>
              </label>
              {" "}
              <label className="review-week-select" id="focusReviewMonthField" hidden>
                <span id="focusReviewMonthLabel"><T k="focus.reviewMonth">{"Month"}</T></span>
                <select id="focusReviewMonthSelect"></select>
              </label>
            </div>
          </div>
          <div className="focus-review-content">
            <div className="focus-review-summary">
              <span id="focusReviewRange">{"10 Aug — 16 Aug"}</span>
              {" "}
              <strong>
                <b id="focusReviewTotal">{"0"}</b>
                <small id="focusReviewUnit"><T k="focus.reviewUnit">{"min"}</T></small>
              </strong>
              {" "}
              <p id="focusReviewComparison">{"No focus time recorded this week."}</p>
              <div className="focus-review-breakdown" id="focusReviewBreakdown" hidden></div>
            </div>
            <div className="focus-review-chart" id="focusReviewBars" aria-label="Focused minutes by day"></div>
          </div>
          <footer className="focus-review-footer">
            <span id="focusReviewMonthTotal">{"August · 0 min total"}</span>
          </footer>
        </article>
        <div className="score-grid" id="scoreGrid"></div>
        <div className="review-grid">
          <article className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <span className="kicker">{"RHYTHM"}</span>
                <h3>{"每日完成节奏"}</h3>
              </div>
              <span className="panel-meta">{"按日期"}</span>
            </div>
            <div className="bar-chart" id="barChart"></div>
          </article>
          <article className="panel resistance-panel">
            <div className="panel-heading analytics-dashboard-heading">
              <div>
                <span className="kicker">{"METRIC TRENDS"}</span>
                <h3>{"Habit comparison"}</h3>
              </div>
              {" "}
              <button className="period-add-button" id="addPeriodTarget" type="button">{"＋ Add metric"}</button>
            </div>
            <div className="analytics-dashboard-controls">
              <div>
                <span className="analytics-control-label" id="analyticsMetricLabel"><T k="review.selectMetrics">{"Choose up to 2"}</T></span>
                <div className="analytics-metric-picker" id="analyticsMetricPicker"></div>
              </div>
              <div className="chart-mode-switch" id="analyticsChartMode" role="group" aria-label="Chart type">
                <button className="active" type="button" data-analytics-chart="line">{"Line"}</button>
                {" "}
                <button type="button" data-analytics-chart="bar">{"Bars"}</button>
              </div>
            </div>
            <div className="comparison-dashboard" id="weeklyResistance"></div>
          </article>
        </div>
      </details>
    </section>
  );
}
