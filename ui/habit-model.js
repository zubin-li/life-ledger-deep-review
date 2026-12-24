// The habit and date helpers the page code calls by bare name: the rules come from core/model.js, applied to
// the current data; labels and date ranges in the current language live here. Registered with the page
// runtime (ui/app/index.js).

import { readData } from "./data-store.js";
import {
  isoDate, parseDate, monthKey, weekNumber, isoWeekKey, shiftWeekKey, weekDistance, weekDatesFromKey, versionFor,
  countsTowardDaily, periodTargetFor, scheduleLabel, trackingModeFor, unitIsSchedule, focusSessionMinutes,
  logOn, activeHabitsOn, dailyHabitsOn, completionOn, focusSessionsIn,
} from "../core/model.js";
import { pageState } from "./page.js";
import { tr } from "./i18n.js";
import { displayUnit } from "./page-language.js";
import { colors } from "./runtime.js";

export function getLog(date) { return logOn(readData(), date); }
export function activeHabits(date) { return activeHabitsOn(readData(), date); }
export function dailyHabits(date) { return dailyHabitsOn(readData(), date); }
export function completionFor(date) { return completionOn(readData(), date); }
export function focusSessionsBetween(start, end) { return focusSessionsIn(readData(), start, end); }

export function frequencyLabel(version) {
  if (version.frequency === "weekly") return tr("habits.weekly", { target: periodTargetFor(version) });
  if (version.frequency === "monthly") return tr("habits.monthly", { target: periodTargetFor(version) });
  return tr("habits.daily");
}
export function habitMetaLabel(version) {
  if (!version) return "";
  const unit = String(version.unit || "").trim();
  const quantity = trackingModeFor(version) === "check" || unitIsSchedule(unit) ? "" : `${version.target}${displayUnit(unit)}`;
  return [frequencyLabel(version), scheduleLabel(version), quantity].filter(Boolean).join(" · ");
}
export function habitStyle(habit) {
  const c = colors[habit.color] || colors.sage;
  return `--habit-color:${c.solid};--habit-soft:${c.soft}`;
}

export function formatWeekRange(key) {
  const { monday, sunday } = weekDatesFromKey(key);
  const sameYear = monday.getFullYear() === sunday.getFullYear();
  if (pageState.currentLang === "zh") {
    return sameYear
      ? `${monday.getFullYear()}年${monday.getMonth() + 1}月${monday.getDate()}日 — ${sunday.getMonth() + 1}月${sunday.getDate()}日`
      : `${monday.getFullYear()}年${monday.getMonth() + 1}月${monday.getDate()}日 — ${sunday.getFullYear()}年${sunday.getMonth() + 1}月${sunday.getDate()}日`;
  }
  const locale = pageState.currentLang === "de" ? "de-DE" : "en-GB";
  const dayMonth = date => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(date);
  const fullDate = date => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(date);
  return sameYear ? `${dayMonth(monday)} — ${dayMonth(sunday)} ${sunday.getFullYear()}` : `${fullDate(monday)} — ${fullDate(sunday)}`;
}
export function formatCompactDateSpan(startValue, endValue) {
  const start = typeof startValue === "string" ? parseDate(startValue) : startValue;
  const end = typeof endValue === "string" ? parseDate(endValue) : endValue;
  if (pageState.currentLang === "zh") {
    return start.getMonth() === end.getMonth()
      ? `${start.getMonth() + 1}月${start.getDate()}—${end.getDate()}日`
      : `${start.getMonth() + 1}月${start.getDate()}日—${end.getMonth() + 1}月${end.getDate()}日`;
  }
  const locale = pageState.currentLang === "de" ? "de-DE" : "en-GB";
  const formatter = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  return start.getTime() === end.getTime() ? formatter.format(start) : `${formatter.format(start)} — ${formatter.format(end)}`;
}
// The week picker names the whole Monday–Sunday week, the same span the numbers under it cover (user 10/27:
// "26 Oct — 31 Oct" above "26 Oct — 1 Nov" was a mismatch).
export function formatWeekRangeFull(key) {
  const { monday, sunday } = weekDatesFromKey(key);
  return formatCompactDateSpan(monday, sunday);
}
// Focus minutes per day for Review and the Today widgets; the timer itself is ui/views/Focus.jsx.
export function focusTodayStats() {
  const today = isoDate(new Date());
  return { minutes: Math.round(focusSessionsBetween(today, today).reduce((sum, session) => sum + focusSessionMinutes(session), 0)) };
}

export function init() {}
export const functions = {
  isoDate, parseDate, monthKey, getLog, activeHabits, versionFor, countsTowardDaily, dailyHabits, periodTargetFor,
  frequencyLabel, scheduleLabel, trackingModeFor, habitMetaLabel, habitStyle, completionFor, weekNumber, isoWeekKey,
  shiftWeekKey, weekDistance, weekDatesFromKey, formatWeekRange, formatCompactDateSpan, formatWeekRangeFull,
  focusSessionMinutes, focusSessionsBetween, focusTodayStats,
};
export const variables = {};
