// Shared, read-only health statistics. Dates are local calendar dates, never UTC offsets.
(() => {
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const shift = (day, n) => { const d = new Date(`${day}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
  const dates = (end, n) => Array.from({ length: n }, (_, i) => shift(end, i - n + 1));
  const values = (data, end, n, from = 0, pick = v => v) => dates(shift(end, -from), n).map(d => data?.[d] == null ? null : pick(data[d])).filter(v => Number.isFinite(v) && v > 0);
  const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  const sd = xs => xs.length > 1 ? Math.sqrt(mean(xs.map(x => (x - mean(xs)) ** 2))) : 0;
  const windowMean = (data, end, n, from = 0, pick = v => v) => mean(values(data, end, n, from, pick));
  const clock = s => /^\d{2}:\d{2}$/.test(s || '') && +s.slice(0, 2) < 24 && +s.slice(3) < 60 ? +s.slice(0, 2) * 60 + +s.slice(3) : null;
  // Unwrap around a circular mean, so midnight neighbours stay neighbours.
  function clockStats(times) {
    const xs = times.map(clock).filter(x => x !== null);
    if (!xs.length) return { count: 0, mean: null, sd: 0, spread: 0 };
    const angle = Math.atan2(mean(xs.map(x => Math.sin(x * Math.PI / 720))), mean(xs.map(x => Math.cos(x * Math.PI / 720))));
    const center = (angle * 720 / Math.PI + 1440) % 1440;
    const unwrapped = xs.map(x => center + ((x - center + 2160) % 1440 - 720));
    return { count: xs.length, mean: (mean(unwrapped) + 1440) % 1440, sd: sd(unwrapped), spread: Math.max(...unwrapped) - Math.min(...unwrapped) };
  }
  const time = m => m == null ? '—' : `${String(Math.floor((Math.round(m) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
  const duration = m => !Number.isFinite(m) ? '—' : `${Math.floor(Math.round(m) / 60)}h ${Math.round(m) % 60}m`;
  function compare(data, end, n, otherEnd, pick = v => v) {
    const a = values(data, end, n, 0, pick), b = values(data, otherEnd, n, 0, pick);
    return a.length >= 7 && b.length >= 7 ? { delta: mean(a) - mean(b), percent: (mean(a) / mean(b) - 1) * 100 } : null;
  }
  function lastYear(day) { const d = new Date(`${day}T12:00:00`), month = d.getMonth(); d.setFullYear(d.getFullYear() - 1); if (d.getMonth() !== month) d.setDate(0); return iso(d); }
  function sleepStats(data, end, n) {
    const rows = dates(end, n).filter(d => data?.[d]?.asleep > 0).map(d => ({ day: d, ...data[d] }));
    const beds = clockStats(rows.map(x => x.bed)), wakes = clockStats(rows.map(x => x.wake));
    const group = weekend => clockStats(rows.filter(x => [0, 6].includes(new Date(`${x.day}T12:00:00`).getDay()) === weekend).map(x => x.bed));
    const weekday = group(false), weekend = group(true);
    const jetlag = weekday.count >= 2 && weekend.count >= 2 ? ((weekend.mean - weekday.mean + 2160) % 1440 - 720) : null;
    return { count: rows.length, duration: mean(rows.map(x => x.asleep)), deep: mean(rows.filter(x => x.deep > 0).map(x => x.deep)), rem: mean(rows.filter(x => x.rem > 0).map(x => x.rem)), beds, wakes, jetlag };
  }
  globalThis.LifeLedgerHealthStats = { iso, shift, dates, values, mean, sd, windowMean, clock, clockStats, time, duration, compare, lastYear, sleepStats };
})();
