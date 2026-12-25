// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L } from "../kit/T.jsx";
import { InsightsWorkspace } from "./InsightsWorkspace.jsx";
export function InsightsView() {
  return (
    <section className="view insights-workspace" id="insightsView">
      <header className="view-scroll-header">
        <h2 className="view-large-title" id="insightsPageTitle"><T k="viewTitles.insights">{"洞见"}</T></h2>
        {" "}
        <span className="view-scroll-sentinel" data-scroll-title-sentinel="" aria-hidden="true"></span>
      </header>
      <InsightsWorkspace />
    </section>
  );
}
