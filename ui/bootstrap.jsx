export { mount } from "./app.jsx";
export { runtime } from "./app/index.js";
import { mountToday, mountWeek, mountReview } from "./index.jsx";

// Called by state-store.js after the page scripts ran: starts the live React parts that read their data.
export function start() {
  const today = mountToday(globalThis.LifeLedgerFoundation);
  const week = mountWeek(globalThis.LifeLedgerFoundation.week);
  const review = mountReview(globalThis.LifeLedgerFoundation.review);
  globalThis.LifeLedgerUI = { notify() { today?.notify(); week?.notify(); review?.notify(); } };
}
