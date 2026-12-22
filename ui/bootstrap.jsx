import { mountToday, mountWeek } from "./index.jsx";

// The application explicitly starts each island; importing page components has no side effects.
const today = mountToday(globalThis.LifeLedgerFoundation);
const week = mountWeek(globalThis.LifeLedgerFoundation.week);
globalThis.LifeLedgerUI = { notify() { today?.notify(); week?.notify(); } };
