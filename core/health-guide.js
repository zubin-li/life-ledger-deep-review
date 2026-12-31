// Health review guide: where each imported measure stands against published references.
// Pure functions; the review page adds the wording. Levels: "good" | "ok" | "low" (needs attention) | "alert"
// (worth asking a doctor). Sources (cited in the UI):
// - Steps: Paluch et al., Lancet Public Health 2022 (benefit levels off ~8,000–10,000/day under 60, 6,000–8,000 from 60);
//   Ding et al., Lancet Public Health 2025 (7,000/day ≈ 47% lower mortality than 2,000).
// - Exercise: WHO 2020 physical activity guidelines, 150–300 min moderate activity a week.
// - Sleep: AASM/SRS adult consensus (Watson 2015) ≥7 h; National Sleep Foundation (Hirshkowitz 2015) 7–9 h, 7–8 h from 65.
// - Resting heart rate: AHA normal 60–100 bpm; risk rises with every 10 bpm (Zhang et al., CMAJ 2016).
// - HRV (SDNN, short recordings): Nunan et al., PACE 2010, normal 32–93 ms; judged against the person's own baseline.
// - VO2 max: FRIEND treadmill reference standards (Kaminsky et al., Mayo Clin Proc 2022), percentiles by age and sex.
import * as S from "./health-stats.js";

// FRIEND 2022 treadmill, RER ≥ 1.0: 10th…90th percentile per decade from 20–29 to 80–89.
const FRIEND = {
  male: [[28.6, 35.2, 40.0, 43.6, 46.5, 49.0, 51.9, 54.5, 58.6], [24.9, 29.8, 33.5, 37.0, 39.7, 43.4, 46.4, 50.0, 55.5], [22.1, 26.7, 29.7, 32.4, 35.3, 37.9, 40.9, 45.2, 50.8], [18.6, 22.2, 24.5, 26.9, 29.2, 31.8, 34.3, 38.3, 43.4], [15.8, 18.5, 20.7, 22.8, 24.6, 26.5, 28.7, 32.0, 37.1], [13.6, 15.9, 17.3, 19.1, 20.6, 22.2, 23.8, 25.9, 29.4], [12.9, 14.8, 16.1, 16.6, 17.6, 18.4, 20.0, 21.4, 22.8]],
  female: [[22.5, 27.2, 30.8, 34.0, 36.6, 39.0, 41.8, 44.8, 49.0], [18.6, 21.9, 24.2, 26.4, 28.3, 31.0, 33.6, 37.0, 42.1], [17.2, 19.7, 21.8, 23.9, 25.7, 27.7, 30.0, 33.0, 37.8], [16.5, 18.5, 20.1, 21.5, 22.9, 24.6, 26.3, 28.4, 32.4], [13.4, 15.4, 17.0, 18.3, 19.6, 20.9, 22.4, 24.3, 27.3], [12.3, 14.0, 15.2, 16.2, 17.2, 18.3, 19.6, 20.8, 22.8], [11.4, 12.6, 13.7, 14.7, 15.4, 16.0, 17.3, 18.4, 20.8]],
};

export function age(birth, day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth || "")) return null;
  const years = +day.slice(0, 4) - +birth.slice(0, 4) - (day.slice(5) < birth.slice(5) ? 1 : 0);
  return years >= 0 && years < 130 ? years : null;
}

// Percentile band of a VO2 max for age and sex: "<10", "10–20" … ">90" as [low, high] percentiles.
export function vo2Percentile(value, years, sex) {
  const table = FRIEND[sex];
  if (!table || !(value > 0) || years == null || years < 20) return null;
  const row = table[Math.min(6, Math.floor((years - 20) / 10))];
  const i = row.findIndex(x => value < x);
  return { low: i < 0 ? 90 : i * 10, high: i < 0 ? 100 : (i + 1) * 10, median: row[4] };
}

export function stepsLevel(avg, years) {
  if (!(avg > 0)) return null;
  const [ok, good] = years >= 60 ? [5000, 6000] : [5000, 7000];
  return avg >= good ? "good" : avg >= ok ? "ok" : "low";
}

// Weekly exercise minutes from the window's daily totals (days without a record count as 0 once anything
// was recorded in the window, like Health's own weekly ring summary).
export function exerciseWeek(exercise, end, n) {
  const days = S.dates(end, n), rec = days.filter(d => exercise?.[d] > 0);
  if (!rec.length) return null;
  const total = rec.reduce((a, d) => a + exercise[d], 0);
  return { weekly: total / n * 7, activeDays: rec.length };
}
export const exerciseLevel = weekly => weekly == null ? null : weekly >= 150 ? "good" : weekly >= 75 ? "ok" : "low";

export function sleepLevel(minutes, years) {
  if (!(minutes > 0)) return null;
  const top = years >= 65 ? 8 * 60 : 9 * 60;
  return minutes >= 7 * 60 && minutes <= top ? "good" : minutes >= 6 * 60 && minutes <= top + 60 ? "ok" : "low";
}
export const regularityLevel = sdMinutes => !(sdMinutes >= 0) ? null : sdMinutes <= 30 ? "good" : sdMinutes <= 60 ? "ok" : "low";

export function rhrLevel(bpm) {
  if (!(bpm > 0)) return null;
  return bpm > 100 || bpm < 40 ? "alert" : bpm < 70 ? "good" : bpm < 80 ? "ok" : "low";
}

// HRV against the person's own 60-day range ending a week ago (same band as the chart).
export function hrvLevel(hrv, end) {
  const recent = S.values(hrv, end, 7), base = S.values(hrv, end, 60, 7);
  if (recent.length < 3 || base.length < 14) return null;
  const m = S.mean(recent), b = S.mean(base), sd = S.sd(base);
  return { level: m < b - sd ? "low" : "good", recent: m, baseline: b, sd };
}

export function vo2Level(p) {
  if (!p) return null;
  return p.low >= 60 ? "good" : p.low >= 30 ? "ok" : "low";
}

// Everything the review needs for one statistics window.
export function assess(health, end, n) {
  const h = health || {}, v = h.vitals || {}, years = age(h.profile?.birth, end), sex = h.profile?.sex || "";
  const stepAvg = S.windowMean(h.steps, end, n), ss = S.sleepStats(h.sleep, end, n);
  const ex = exerciseWeek(h.exercise, end, n);
  const rhr = S.windowMean(v.rhr, end, n);
  const vo2Days = Object.keys(v.vo2 || {}).filter(d => d <= end && v.vo2[d] > 0).sort(), vo2 = vo2Days.length ? v.vo2[vo2Days.at(-1)] : 0;
  const pct = vo2Percentile(vo2, years, sex);
  const hrv = hrvLevel(v.hrv, end);
  return {
    years, sex,
    steps: { value: stepAvg, level: stepsLevel(stepAvg, years) },
    exercise: ex ? { ...ex, level: exerciseLevel(ex.weekly) } : null,
    sleep: { value: ss.count ? ss.duration : 0, level: ss.count ? sleepLevel(ss.duration, years) : null, regularity: ss.beds.count > 2 ? regularityLevel(ss.beds.sd) : null, bedSd: ss.beds.sd },
    rhr: { value: rhr, level: rhrLevel(rhr) },
    hrv: hrv ? { value: S.windowMean(v.hrv, end, n), ...hrv } : { value: S.windowMean(v.hrv, end, n), level: null },
    vo2: { value: vo2, day: vo2Days.at(-1) || "", percentile: pct, level: vo2Level(pct) },
  };
}
