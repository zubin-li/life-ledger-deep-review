// Figures the pages show, as pure functions over the data (no page state, no language).
import { focusSessionsIn } from "./model.js";

/** Variable spending against a monthly budget above 0: share used (1 = all of it) and minor units left (negative = over). */
export function budgetUse(budgetMinor, spentMinor) {
  return { used: spentMinor / budgetMinor, left: budgetMinor - spentMinor };
}

/** Whole focus minutes in [start, end]. */
export function focusMinutesIn(data, start, end) {
  return Math.round(focusSessionsIn(data, start, end).filter(s => ["completed", "finishedEarly", "interrupted"].includes(s.outcome)) // "End now" minutes count too (M5-33)
    .reduce((sum, s) => sum + (Number(s.actualMinutes || s.durationMinutes) || 0), 0)); // round the total once, like Review (ARCH-6)
}
