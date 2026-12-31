// Timeline → "Year in review" (2026-12-31, replaced the Monthly tab): one year at a time, the current year first,
// stepping back to the earliest year with data. Built only from what is already recorded (daily notes, moods,
// habits, spending, Apple Health), so nothing has to be written by hand.
import React, { useState } from "react";
import { readData, useData } from "../data-store.js";
import { pageState } from "../page.js";
import { languageText } from "../i18n.js";
import { completionOn } from "../../core/model.js";
import { moodLabel } from "../page-language.js";
import * as S from "../../core/health-stats.js";
import { formatLocalizedDate } from "../week-journal.js";
import { parseDate } from "../../core/model.js";
import { effectiveDemoTodayIso } from "../demo.js";

const t = (...args) => languageText(...args);
const pad = n => String(n).padStart(2, "0");

function yearsWithData(data, thisYear) {
  const keys = [...Object.keys(data.logs || {}), ...Object.keys(data.health?.steps || {}), ...(data.ledger?.transactions || []).map(tx => tx.date || "")];
  const years = new Set([thisYear]);
  for (const k of keys) if (/^\d{4}-/.test(k) && Number(k.slice(0, 4)) <= thisYear) years.add(Number(k.slice(0, 4)));
  return [...years].sort((a, b) => b - a);
}

// Pure: everything the year page shows. Exported for tests.
export function yearModel(data, year, todayIso, ledger, L) {
  const last = String(year) === todayIso.slice(0, 4) ? todayIso : `${year}-12-31`;
  const months = [];
  const moods = new Map();
  let noted = 0, completionSum = 0, completionDays = 0, logged = 0;
  for (let m = 1; m <= 12; m++) {
    const ym = `${year}-${pad(m)}`;
    if (`${ym}-01` > last) break;
    const days = new Date(year, m, 0).getDate();
    let mNoted = 0, mSum = 0, mDays = 0;
    for (let d = 1; d <= days; d++) {
      const date = `${ym}-${pad(d)}`;
      if (date > last) break;
      const log = data.logs?.[date];
      if (log) {
        logged++;
        if (String(log.note || log.moodReason || "").trim()) { noted++; mNoted++; }
        if (log.mood) moods.set(log.mood, (moods.get(log.mood) || 0) + 1);
        if ((log.completed || []).length || log.mood) { const c = completionOn(data, date); mSum += c; mDays++; }
      }
    }
    completionSum += mSum; completionDays += mDays;
    const end = `${ym}-${pad(Math.min(days, ym === last.slice(0, 7) ? Number(last.slice(8)) : days))}`;
    const span = Number(end.slice(8));
    const spend = ledger && L ? -L.monthSummary(ledger, ym).expenseMinor : null;
    months.push({ ym, noted: mNoted, completion: mDays ? Math.round(mSum / mDays) : null, spend, steps: Math.round(S.windowMean(data.health?.steps || {}, end, span)) || null });
  }
  const steps = data.health?.steps || {}, sleep = data.health?.sleep || {};
  const daysSoFar = Math.round((Date.parse(`${last}T12:00:00Z`) - Date.parse(`${year}-01-01T12:00:00Z`)) / 864e5) + 1;
  const sleepStats = S.sleepStats(sleep, last, daysSoFar);
  const spendTotal = months.every(m => m.spend === null) ? null : months.reduce((n, m) => n + (m.spend || 0), 0);
  return {
    year, last, logged, noted,
    completion: completionDays ? Math.round(completionSum / completionDays) : null,
    moods: [...moods.entries()].sort((a, b) => b[1] - a[1]),
    spendTotal,
    steps: Math.round(S.windowMean(steps, last, daysSoFar)) || null,
    sleep: sleepStats.count ? sleepStats.duration : null,
    months,
  };
}

function ledgerNow(data) {
  const L = globalThis.LifeLedgerLedger;
  if (!L || !data.ledger) return {};
  const ledger = L.readNormalized(data.ledger, { lang: pageState.currentLang });
  return ledger?.transactions?.length ? { ledger, L } : {};
}

export function YearReview() {
  useData();
  const data = readData();
  const todayIso = effectiveDemoTodayIso();
  const thisYear = Number(todayIso.slice(0, 4));
  const years = yearsWithData(data, thisYear);
  const [picked, setPicked] = useState(thisYear);
  const year = years.includes(picked) ? picked : thisYear;
  const { ledger, L } = ledgerNow(data);
  const m = yearModel(data, year, todayIso, ledger, L);
  const locale = pageState.i18n?.[pageState.currentLang]?.locale || "de-DE";
  const money = minor => L ? L.formatMoney(minor, ledger.settings.defaultCurrency, locale, { maximumFractionDigits: 0, minimumFractionDigits: 0 }) : "—";
  const num = v => v === null || v === undefined ? "—" : Number(v).toLocaleString(locale);
  const i = years.indexOf(year);
  const stats = [
    [t("记录的天数", "Days logged", "Erfasste Tage"), num(m.logged)],
    [t("写下文字的天数", "Days with a note", "Tage mit Notiz"), num(m.noted)],
    [t("习惯平均完成率", "Average habit completion", "Ø Gewohnheiten erledigt"), m.completion === null ? "—" : `${m.completion}%`],
    [t("全年支出", "Spending", "Ausgaben"), m.spendTotal === null ? "—" : money(m.spendTotal)],
    [t("日均步数", "Daily steps", "Schritte pro Tag"), num(m.steps)],
    [t("平均睡眠", "Average sleep", "Ø Schlaf"), m.sleep ? S.duration(m.sleep) : "—"],
  ];
  const maxMood = Math.max(1, ...m.moods.map(([, n]) => n));
  return (
    <section className="year-review" id="yearReview" aria-labelledby="yearReviewTitle">
      <header className="year-review-head">
        <button type="button" className="icon-button" data-year-step="prev" disabled={i >= years.length - 1} aria-label={t("上一年", "Previous year", "Vorheriges Jahr")} onClick={() => setPicked(years[i + 1])}>‹</button>
        <h2 id="yearReviewTitle">{t(`${year} 年终总结`, `${year} in review`, `Jahresrückblick ${year}`)}</h2>
        <button type="button" className="icon-button" data-year-step="next" disabled={i <= 0} aria-label={t("下一年", "Next year", "Nächstes Jahr")} onClick={() => setPicked(years[i - 1])}>›</button>
      </header>
      <p className="year-review-span">{`${year}-01-01 — ${m.last}`}</p>
      <dl className="year-review-stats">{stats.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      {m.moods.length > 0 && (
        <section className="year-review-moods">
          <h3>{t("心情", "Mood", "Stimmung")}</h3>
          <ul>{m.moods.map(([mood, n]) => <li key={mood}><span>{moodLabel(mood)}</span><i style={{ width: `${n / maxMood * 100}%` }}></i><b>{n}</b></li>)}</ul>
        </section>
      )}
      <section className="year-review-months">
        <h3>{t("逐月", "Month by month", "Monat für Monat")}</h3>
        <table>
          <thead><tr>{[t("月份", "Month", "Monat"), t("写下文字", "Notes", "Notizen"), t("习惯", "Habits", "Gewohnheiten"), t("支出", "Spending", "Ausgaben"), t("日均步数", "Steps/day", "Schritte/Tag")].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{m.months.map(row => (
            <tr key={row.ym}>
              <th scope="row">{formatLocalizedDate(parseDate(`${row.ym}-01`), { month: "long" })}</th>
              <td>{num(row.noted)}</td>
              <td>{row.completion === null ? "—" : `${row.completion}%`}</td>
              <td>{row.spend === null ? "—" : money(row.spend)}</td>
              <td>{num(row.steps)}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
    </section>
  );
}
