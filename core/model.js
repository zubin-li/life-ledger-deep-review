// Dates, ISO weeks and the habit rules every page uses: which habits are active on a day, which version of a
// habit applies, what counts toward the daily score. Pure functions over the data (no page state, no language).

export function isoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
export function parseDate(value) { const [y, m, d] = value.split("-").map(Number); return new Date(y, m - 1, d, 12); }
export function monthKey(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`; }

export function weekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}
// The year of the week's Thursday (ISO 8601): 1–3 Jan 2027 belong to 2026-W53. The calendar year made them
// "2027-W53", a week in January 2028.
export function isoWeekYear(date) {
  const thursday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 3 - ((date.getDay() + 6) % 7), 12);
  return thursday.getFullYear();
}
export function isoWeekKey(date) { return `${isoWeekYear(date)}-W${String(weekNumber(date)).padStart(2, "0")}`; }
export function weekDatesFromKey(key) {
  const [yearText, weekText] = key.split("-W");
  const year = +yearText, week = +weekText;
  const jan4 = new Date(year, 0, 4, 12);
  const monday = new Date(jan4);
  monday.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (week - 1) * 7);
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
  return { monday, sunday };
}
export function shiftWeekKey(key, amount) {
  const { monday } = weekDatesFromKey(key);
  monday.setDate(monday.getDate() + amount * 7);
  return isoWeekKey(monday);
}
export function weekDistance(fromKey, toKey) {
  return Math.round((weekDatesFromKey(toKey).monday - weekDatesFromKey(fromKey).monday) / 604800000);
}

const EMPTY_LOG = () => ({ completed: [], mood: "", moodReason: "", note: "" });
// A stored day may lack fields (older saves, hand-written records); readers always get the full shape.
export function logOn(data, date) { const log = data.logs[date]; return log?.completed ? log : { ...EMPTY_LOG(), ...log }; }
export function activeHabitsOn(data, date) {
  return data.habits.filter(h => h.active && h.versions.some(v => v.effectiveDate <= date));
}
export function versionFor(habit, date) {
  let latest;
  for (const version of habit.versions) {
    if (version.effectiveDate <= date && (!latest || version.effectiveDate.localeCompare(latest.effectiveDate) > 0)) latest = version;
  }
  return latest;
}
export function countsTowardDaily(habit, date) {
  const version = versionFor(habit, date);
  if (!version) return false;
  return version.countsTowardDaily ?? version.frequency === "daily";
}
export function dailyHabitsOn(data, date) { return activeHabitsOn(data, date).filter(habit => countsTowardDaily(habit, date)); }
export function completionOn(data, date) {
  const habits = dailyHabitsOn(data, date);
  const log = logOn(data, date);
  return habits.length ? Math.round((log.completed.filter(id => habits.some(h => h.id === id)).length / habits.length) * 100) : 0;
}
export function periodTargetFor(version) { return version?.periodTarget ?? version?.weeklyTarget ?? 1; }

// A time written into the unit field ("07:30", "7:00–8:00") was the schedule before scheduleTime existed.
const TIME_UNIT = /^\d{1,2}:\d{2}(?:\s*[–—-]\s*\d{1,2}:\d{2})?$/;
export const unitIsSchedule = unit => TIME_UNIT.test(String(unit || "").trim());
export function scheduleLabel(version) {
  const explicit = String(version?.scheduleTime || "").trim();
  if (explicit) return explicit;
  const legacyUnit = String(version?.unit || "").trim();
  return unitIsSchedule(legacyUnit) ? legacyUnit : "";
}
export function trackingModeFor(version) {
  if (version?.trackingMode === "check" || version?.trackingMode === "measured") return version.trackingMode;
  return unitIsSchedule(version?.unit) ? "check" : "measured";
}

export function focusSessionMinutes(session) { return Math.max(0, Number(session?.actualMinutes) || 0); }
export function focusSessionsIn(data, start, end) {
  return (data.focusSessions || []).filter(session => session.date >= start && session.date <= end);
}
