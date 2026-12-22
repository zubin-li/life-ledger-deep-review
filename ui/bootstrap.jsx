import { mountToday, mountWeek, mountReview } from "./index.jsx";

// The application explicitly starts each island; importing page components has no side effects.
const today = mountToday(globalThis.LifeLedgerFoundation);
const week = mountWeek(globalThis.LifeLedgerFoundation.week);
const review = mountReview(globalThis.LifeLedgerFoundation.review);
globalThis.LifeLedgerUI = { notify() { today?.notify(); week?.notify(); review?.notify(); } };
