// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L } from "../kit/T.jsx";
export function LedgerView() {
  return (
    <section className="view ledger-view" id="ledgerView">
      <header className="view-scroll-header">
        <h2 className="view-large-title" id="ledgerScrollTitle"><T k="viewTitles.ledger">{"Money"}</T></h2>
        {" "}
        <span className="view-scroll-sentinel" data-scroll-title-sentinel="" aria-hidden="true"></span>
      </header>
      <div className="ledger-page"></div>
      <div className="ledger-csv-drop-hint" id="ledgerCsvDropHint" aria-hidden="true"></div>
    </section>
  );
}
