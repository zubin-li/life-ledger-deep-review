// Today's Apple Health cards (sleep, steps, vitals), converted from the string renderers in public/today-widgets.js.
// Data: health records from the Apple Health import (core/health-import.js); windows end on the selected day.
// Repaints on data saves and on LifeLedgerViews.render("todayWidgets") (selection changes, today-widgets.js render()).
import React, { useLayoutEffect, useRef, useState } from "react";
import * as H from "../../core/health-stats.js";
import { monthKey } from "../../core/model.js";
import { dataReady, readData, useData, useViewTick } from "../data-store.js";
import { pageState } from "../page.js";
import { tr } from "../i18n.js";
import { switchToView } from "../boot.js";
import { partial, sleepNote, text as say } from "../health-charts.js";
import { useTw } from "./today-widget-text.js";
import { Chip, paintStyle } from "./TodayWidgetShells.jsx";

const locale = () => globalThis.document?.documentElement.lang || "zh";
const fmtN = n => Math.round(n).toLocaleString(locale());
const hm = m => (m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`);
// Card charts are HTML, not scaled SVG: text stays 10–11px at every card size, bars stretch to fit.
const wdFmt = d => new Intl.DateTimeFormat(locale(), { weekday: "narrow" }).format(new Date(`${d}T12:00:00`));
const compactN = n => new Intl.NumberFormat(locale(), { notation: "compact", maximumFractionDigits: 1 }).format(n);
// "Sleep, Rhythm": the hit names the card and where it leads (the i18n table loads with the data core).
const hit = (t, id) => (dataReady() ? `${t(id)}, ${tr("review.rhythm")}` : t(id));
const editing = () => document.getElementById("todayView")?.classList.contains("tc-editing");

function useHealthDay() {
  useData();
  useViewTick("todayWidgets");
  const ready = dataReady();
  return { health: ready ? readData().health || {} : {}, day: ready ? pageState.selectedPlanningDate : H.iso(new Date()) };
}

// Card tap: Review's health block for this metric, with the selected day's row picked out.
function openHealthReview(metric) {
  const day = pageState.selectedPlanningDate;
  pageState.cursor = new Date(`${day}T12:00:00`);
  const end = monthKey(pageState.cursor) === H.iso(new Date()).slice(0, 7) ? H.iso(new Date()) : H.iso(new Date(pageState.cursor.getFullYear(), pageState.cursor.getMonth() + 1, 0, 12));
  const needed = H.dates(end, 31).indexOf(day);
  if (!H.dates(end, pageState.analyticsWindow).includes(day)) pageState.analyticsWindow = needed === 0 ? 90 : 30;
  Promise.resolve(switchToView("review")).then(() => requestAnimationFrame(() => {
    const block = document.getElementById(`reviewHealth-${metric}`);
    block?.scrollIntoView({ block: "start" });
    block?.focus({ preventScroll: true });
    const row = document.querySelector(`[data-health-date="${day}"]`);
    row?.classList.add("is-selected");
    if (row) {
      document.querySelector("#reviewHealth .health-daily").open = true;
      const detail = document.createElement("p");
      detail.className = "health-selected-day";
      const headings = document.querySelectorAll("#reviewHealth thead th");
      detail.textContent = Array.from(row.cells).map((c, i) => `${i ? headings[i].textContent + " " : ""}${c.textContent}`).join(" · ");
      block?.querySelector("h3")?.after(detail);
    }
  }));
}

// The original .daily-goals-card shell; the whole card opens Review, except its own buttons.
function HealthArticle({ id, empty, side, hitLabel, children }) {
  const t = useTw();
  const ref = useRef(null);
  useLayoutEffect(() => { ref.current.classList.toggle("is-empty", Boolean(empty)); });
  const open = event => {
    if (editing() || (event.target.closest("button, a, input, select, textarea") && !event.target.closest(".tc-card-hit"))) return;
    openHealthReview(id);
  };
  return (
    <article ref={ref} className={`daily-goals-card tw-card tw-${id}`} style={paintStyle(id)} onClick={open}>
      <button type="button" className="tc-card-hit" aria-label={hitLabel || t(id)} />
      <div className="daily-goals-heading">
        <div className="ll-head"><Chip id={id} /><span className="kicker">{t(`${id}K`)}</span><h3>{t(id)}</h3></div>
        {side}
        <span className="tc-card-chevron" aria-hidden="true">›</span>
      </div>
      <div className="tw-body">{children}</div>
    </article>
  );
}

// "Import / Update" button; shows the importer's progress text while it runs.
function ImportButton({ className, has }) {
  const t = useTw();
  const [busy, setBusy] = useState("");
  return (
    <button type="button" className={`text-button ${className}`}
      onClick={() => globalThis.LifeLedgerHealth?.pickAndImport(status => setBusy(status || ""))}>
      {busy || t(has ? "sleepUpdate" : "sleepImport")}
    </button>
  );
}

function StepBars({ data, day, baseline }) {
  const week = H.dates(day, 7), top = Math.max(1, baseline, ...week.map(d => data[d] || 0)) * 1.12;
  return (
    <ol className="tw-hchart" style={{ "--base": `${baseline / top * 100}%` }} aria-label={week.map(d => `${d} ${data[d] ? fmtN(data[d]) : "—"}`).join("; ")}>
      {week.map(d => {
        const v = data[d] || 0;
        return (
          <li key={d} className={d === day ? "is-today" : undefined} title={`${d} · ${v ? fmtN(v) : "—"}`}>
            <em><i style={{ height: `${v / top * 100}%` }} /><b style={{ bottom: `${v / top * 100}%` }}>{v ? compactN(v) : ""}</b></em>
            <span>{wdFmt(d)}</span>
          </li>
        );
      })}
    </ol>
  );
}

// Oura-style timing: one bar per night from bedtime (top) to wake time (bottom) on a shared clock axis.
function TimingBars({ data, day }) {
  const rows = H.dates(day, 7).map(d => {
    const v = data[d], bed = v?.asleep > 0 ? H.clock(v.bed) : null, wake = v?.asleep > 0 ? H.clock(v.wake) : null;
    if (bed == null || wake == null) return { d };
    const a = bed < 1080 ? bed + 1440 : bed;
    let b = wake + 1440;
    while (b <= a) b += 1440;
    return { d, a, b, v };
  });
  const ok = rows.filter(r => r.a);
  const lo = Math.floor(Math.min(1320, ...ok.map(r => r.a)) / 60) * 60, hi = Math.ceil(Math.max(1440 + 480, ...ok.map(r => r.b)) / 60) * 60;
  const pct = m => (m - lo) / (hi - lo) * 100;
  return (
    <ol className="tw-hchart tw-timing" aria-label={ok.map(r => `${r.d} ${r.v.bed}–${r.v.wake}`).join("; ")}>
      <li className="tw-axis" aria-hidden="true">
        <em><b style={{ top: 0 }}>{H.time(lo)}</b><b style={{ top: "50%" }}>{H.time((lo + hi) / 2)}</b><b style={{ top: "100%" }}>{H.time(hi)}</b></em>
        <span />
      </li>
      {rows.map(r => (
        <li key={r.d} className={r.d === day ? "is-today" : undefined} title={r.a ? `${r.d} · ${r.v.bed} → ${r.v.wake} · ${hm(r.v.asleep)}` : r.d}>
          <em>{r.a ? <i style={{ top: `${pct(r.a)}%`, height: `${pct(r.b) - pct(r.a)}%` }} /> : null}</em>
          <span>{wdFmt(r.d)}</span>
        </li>
      ))}
    </ol>
  );
}

// Sparkline without text: band = usual range (prior 60 days ±1 SD), line = 7-day mean over 30 days.
function Spark({ data, day }) {
  const days = H.dates(day, 30), base = H.values(data, day, 60, 7), m = H.mean(base), sd = H.sd(base);
  const line = days.map(d => data[d] > 0 ? H.windowMean(data, d, 7) : null);
  const vals = line.filter(Boolean);
  if (vals.length < 2) return null;
  const lo = Math.min(...vals, m ? m - sd : Infinity), hi = Math.max(...vals, m ? m + sd : -Infinity), y = v => 28 - (v - lo) / (hi - lo || 1) * 26;
  let path = "", on = false;
  line.forEach((v, i) => { if (v == null) { on = false; return; } path += `${on ? "L" : "M"}${(i / 29 * 100).toFixed(1)} ${y(v).toFixed(1)}`; on = true; });
  return (
    <svg className="tw-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      {m ? <rect x="0" y={y(m + sd)} width="100" height={Math.max(1, y(m - sd) - y(m + sd))} /> : null}
      <path d={path} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function SleepCard() {
  const t = useTw();
  const { health, day } = useHealthDay();
  const data = health.sleep || {}, n = data[day], days = Object.keys(data);
  const mins = n ? n.asleep || n.inBed : 0;
  const staged = n && (n.deep || n.core || n.rem);
  const parts = staged ? [["deep", n.deep], ["core", n.core], ["rem", n.rem], ["awake", n.awake]].filter(p => p[1]) : [];
  const sum = parts.reduce((a, p) => a + p[1], 0) || 1;
  const stats = H.sleepStats(data, day, 7);
  const note = !days.length ? t("sleepEmpty") : stats.count ? t("sleepAvg7", { h: hm(Math.round(stats.duration)) }) + " · " + sleepNote(stats) : t("sleepNone");
  return (
    <HealthArticle id="sleep" empty={!days.length} hitLabel={hit(t, "sleep")} side={<ImportButton className="tw-sleep-import" has={days.length > 0} />}>
      <div className="tw-sleep-main"><strong className="tw-sleep-total">{mins ? hm(mins) : "—"}</strong><span className="tw-sleep-span">{mins ? `${n.bed} → ${n.wake}` : ""}</span></div>
      <div className="tw-sleep-bar" aria-hidden="true" hidden={!staged}>{parts.map(([k, m]) => <i key={k} className={`is-${k}`} style={{ flex: m / sum }} />)}</div>
      <p className="tw-sleep-legend">
        {parts.map(([k, m]) => <span key={k} className={`is-${k}`}>{t("sleep" + k[0].toUpperCase() + k.slice(1))} {hm(m)}</span>)}
        {n?.nap ? <span className="is-nap">{t("sleepNap")} {hm(n.nap)}</span> : null}
      </p>
      <div className="tw-sleep-week" hidden={!days.length}><TimingBars data={data} day={day} /></div>
      <p className="tw-caption tw-sleep-note">{note}</p>
    </HealthArticle>
  );
}

export function StepsCard() {
  const t = useTw();
  const { health, day } = useHealthDay();
  const data = health.steps || {}, n = data[day], days = Object.keys(data);
  const baseline = H.windowMean(data, day, 30, 7), yesterday = data[H.shift(day, -1)];
  const part = partial(health, day);
  const delta = [yesterday > 0 ? `${say("昨天", "Yesterday", "Gestern")} ${fmtN(yesterday)}${n > 0 && !part ? ` · ${n - yesterday >= 0 ? "+" : "−"}${fmtN(Math.abs(n - yesterday))}` : ""}` : "", part].filter(Boolean).join(" · ");
  const m30 = H.windowMean(data, day, 30), y30 = H.windowMean(data, H.lastYear(day), 30), comp = H.compare(data, day, 30, H.lastYear(day));
  const note = !days.length ? t("stepsEmpty") : comp ? t("stepsYear", { a: fmtN(m30), b: fmtN(y30), p: `${comp.percent > 0 ? "+" : ""}${Math.round(comp.percent)}%` }) : "";
  return (
    <HealthArticle id="steps" empty={!days.length} hitLabel={hit(t, "steps")} side={<ImportButton className="tw-steps-import" has={days.length > 0} />}>
      <div className="tw-sleep-main"><strong className="tw-sleep-total tw-steps-total">{n ? n.toLocaleString(locale()) : "—"}</strong><span className="tw-sleep-span tw-steps-unit">{n ? t("stepsUnit") : ""}</span></div>
      <p className="tw-caption tw-steps-delta">{delta}</p>
      <div className="tw-steps-week" hidden={!days.length}><StepBars data={data} day={day} baseline={baseline} /></div>
      <p className="tw-caption tw-steps-baseline">{`${say("虚线 = 前30天日均", "Dashed = prior 30-day mean", "Gestrichelt = Mittel der 30 Tage davor")} ${baseline ? fmtN(baseline) : "—"}`}</p>
      <p className="tw-caption tw-sleep-note tw-steps-note">{note}</p>
    </HealthArticle>
  );
}

// Bevel/Athlytic style: last 7 days against the 60 days before; small moves read as flat.
function VitalRow({ data, day, label, unit, worseUp, flat }) {
  const t = useTw();
  const lastDay = Object.keys(data).filter(d => d <= day && d > H.shift(day, -7)).sort().at(-1), now = lastDay && data[lastDay], base = H.windowMean(data, day, 60, 7);
  if (!now) return null;
  const d = base ? now - base : 0, dir = Math.abs(d) < flat ? "" : (d > 0) === worseUp ? "is-worse" : "is-better";
  return (
    <div className={`tw-vital ${dir}`}>
      <dt>{t(label)}</dt>
      <Spark data={data} day={day} />
      <dd><strong>{fmtN(now)}</strong> {t(unit)}<span>{base ? (dir ? (d > 0 ? "↑ " : "↓ ") : "") + t("vUsual", { n: fmtN(base) }) : ""}</span></dd>
    </div>
  );
}

export function VitalsCard() {
  const t = useTw();
  const { health, day } = useHealthDay();
  const v = health.vitals || {};
  const has = ["rhr", "hrv", "vo2"].some(k => Object.keys(v[k] || {}).length);
  const vo2 = v.vo2 || {}, last = Object.keys(vo2).filter(d => d <= day).sort().at(-1);
  const ago = last && Object.keys(vo2).filter(d => d <= H.shift(last, -330) && d >= H.shift(last, -400)).sort().at(-1);
  return (
    <HealthArticle id="vitals" empty={!has}>
      <dl className="tw-vital-list">
        <VitalRow data={v.rhr || {}} day={day} label="vRhr" unit="vRhrU" worseUp flat={2} />
        <VitalRow data={v.hrv || {}} day={day} label="vHrv" unit="vHrvU" worseUp={false} flat={4} />
        {last ? (
          <div className={`tw-vital ${ago && Math.abs(vo2[last] - vo2[ago]) >= 1 ? (vo2[last] > vo2[ago] ? "is-better" : "is-worse") : ""}`}>
            <dt>{t("vVo2")}</dt>
            <dd><strong>{vo2[last]}</strong><span>{ago ? (vo2[last] > vo2[ago] ? "↑ " : vo2[last] < vo2[ago] ? "↓ " : "") + t("vYearAgo", { n: vo2[ago] }) : ""}</span></dd>
          </div>
        ) : null}
      </dl>
      <p className="tw-caption tw-vitals-note" hidden={has}>{has ? "" : t("vitalsEmpty")}</p>
    </HealthArticle>
  );
}

export const HEALTH_CARDS = { sleep: SleepCard, steps: StepsCard, vitals: VitalsCard };
