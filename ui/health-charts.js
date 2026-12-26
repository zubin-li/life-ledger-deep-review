// Health review: language helpers and chart geometry (pure; the SVG markup is in ui/views/ReviewHealth.jsx).
import * as S from "../core/health-stats.js";

const lang = () => globalThis.document?.documentElement.lang || "en";
export const text = (zh, en, de) => lang().startsWith("zh") ? zh : lang().startsWith("de") ? de : en;
export const num = n => Number.isFinite(n) ? Math.round(n).toLocaleString(lang()) : "—";
const compact = n => new Intl.NumberFormat(lang(), { notation: "compact", maximumFractionDigits: 1 }).format(n);
export const monthLabel = d => new Intl.DateTimeFormat(lang(), { month: "short" }).format(d);

export const sleepNote = s => `${text("平均入睡", "Average bedtime", "Ø Schlafenszeit")} ${S.time(s.beds.mean)} · ${text("平均起床", "Average wake time", "Ø Aufwachzeit")} ${S.time(s.wakes.mean)} · ${text("入睡相差", "Bedtime spread", "Schlafenszeit-Spanne")} ${s.beds.count > 1 ? S.duration(s.beds.spread) : "—"} · ${text("起床相差", "Wake spread", "Aufwachzeit-Spanne")} ${s.wakes.count > 1 ? S.duration(s.wakes.spread) : "—"}`;

export function partial(health, day) {
  const at = new Date(health?.importedAt);
  if (!(day === S.iso(new Date()) && Number.isFinite(+at) && S.iso(at) === day)) return "";
  const time = S.time(at.getHours() * 60 + at.getMinutes());
  return text(`截至 ${time} 导入（当日未结束）`, `Imported at ${time} · partial day`, `Import ${time} · Tag unvollständig`);
}

// Bars: one per row with a value; optional dashed baseline; value labels when small; day labels thinned to ~7.
export function barsModel(rows, baseline, label, small = false) {
  const width = small && rows.length === 7 ? 360 : 640;
  const top = Math.max(1, baseline || 0, ...rows.map(r => r.value || 0)), w = (width - 50) / rows.length;
  return {
    width,
    label: label + ": " + rows.filter(r => r.value > 0).map(r => `${r.day} ${num(r.value)}`).join("; "),
    reference: baseline ? { y: 130 - baseline / top * 105, right: width - 10 } : null,
    rows: rows.map((r, i) => {
      const x = 38 + i * w, h = (r.value || 0) / top * 105;
      return {
        day: r.day, value: r.value,
        bar: r.value > 0 ? { x, y: 130 - h, width: Math.max(1, w * .65), height: h } : null,
        valueText: small && r.value > 0 ? { x: x + w * .32, y: Math.max(12, 125 - h), text: compact(r.value) } : null,
        dayText: small || rows.length <= 12 || i % Math.ceil(rows.length / 7) === 0 ? { x: x + w * .32, text: r.label || r.day.slice(5) } : null,
      };
    }),
  };
}

// Sleep timing: a bar from bedtime to wake per night, on a clock axis that always spans 21:00–10:00.
export function timingModel(data, end, n, label) {
  const width = n === 7 ? 360 : 640;
  const rows = S.dates(end, n).map(day => {
    const v = data?.[day], bed = v?.asleep > 0 ? S.clock(v.bed) : null, wake = v?.asleep > 0 ? S.clock(v.wake) : null;
    const a = bed == null ? null : bed < 1080 ? bed + 1440 : bed;
    let b = wake; if (a !== null && b !== null) while (b <= a) b += 1440;
    return { day, a, b };
  });
  const valid = rows.filter(r => r.a !== null && r.b !== null);
  const lo = Math.floor(Math.min(1260, ...valid.map(r => r.a)) / 60) * 60, hi = Math.ceil(Math.max(2040, ...valid.map(r => r.b)) / 60) * 60;
  const y = m => 14 + (m - lo) / (hi - lo) * 115, w = (width - 50) / n;
  return {
    width,
    label: label + ": " + valid.map(r => `${r.day} ${S.time(r.a)}–${S.time(r.b)}`).join("; "),
    grid: [lo, (lo + hi) / 2, hi].map(m => ({ y: y(m), text: S.time(m), right: width - 10 })),
    rows: rows.map((r, i) => ({
      day: r.day,
      bar: r.a !== null && r.b !== null ? { x: 38 + i * w, y: y(r.a), width: Math.max(2, w * .6), height: y(r.b) - y(r.a) } : null,
      dayText: n <= 7 || i % Math.ceil(n / 7) === 0 ? { x: 38 + i * w, text: r.day.slice(5) } : null,
    })),
  };
}

// Trend: daily dots, a 7-day mean line (or the raw values when all), and the typical range of the 60 days ending a week earlier.
export function trendModel(data, end, n, label, all = false) {
  const days = S.dates(end, n), base = S.values(data, end, 60, 7), mean = S.mean(base), sd = S.sd(base);
  const vals = S.values(data, end, n), lo = Math.min(...vals, mean ? mean - sd : Infinity), hi = Math.max(...vals, mean ? mean + sd : 0);
  if (!vals.length) return { empty: true, label: label + " —" };
  const y = v => 130 - (v - lo) / (hi - lo || 1) * 110, x = i => 38 + i * 590 / Math.max(1, n - 1);
  const dots = []; let path = "", prior = false;
  days.forEach((day, i) => {
    if (!(data?.[day] > 0)) { if (!all) prior = false; return; }
    dots.push({ x: x(i), y: y(data[day]) });
    path += `${prior ? "L" : "M"}${x(i)} ${y(all ? data[day] : S.windowMean(data, day, 7))} `; prior = true;
  });
  return {
    label: `${label}: ${num(S.mean(vals))}; ${text("每日点 · 7天均线 · 常态范围", "daily dots · 7-day mean · typical range", "Tagespunkte · 7-Tage-Mittel · üblicher Bereich")}`,
    band: mean && !all ? { y: y(mean + sd), height: Math.max(1, y(mean - sd) - y(mean + sd)) } : null,
    dots, path, hi: num(hi), lo: num(lo), first: days[0].slice(5), last: end.slice(5),
  };
}
