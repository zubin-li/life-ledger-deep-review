// Review → Health: steps, sleep and vitals history for the statistics window (7/30/90 days). Repaints when the
// review renderer asks (LifeLedgerViews.render("reviewHealth")), like the rest of the review page.
import React, { useEffect, useLayoutEffect, useState } from "react";
import * as S from "../../core/health-stats.js";
import { readData, useViewTick } from "../data-store.js";
import { pageState } from "../page.js";
import { reviewHealthEnd, setAnalyticsWindow } from "../calendar-review.js";
import { assess } from "../../core/health-guide.js";
import { HealthSummary, HrvGuide, RhrGuide, SleepGuide, StepsGuide, Vo2Guide } from "./HealthGuide.jsx";
import { barsModel, monthLabel, num, partial, sleepNote, text, timingModel, trendModel } from "../health-charts.js";

const Chart = ({ width = 640, label, role = "img", children, ...rest }) => (
  <svg className="health-chart" viewBox={`0 0 ${width} 160`} role={role} aria-label={label} {...rest}>{children}</svg>
);

function Bars({ model, interactive, onScrub }) {
  const scrub = event => {
    const bar = event.target.closest("[data-health-bar-day]"); if (!bar) return;
    if (event.type === "keydown" && !["Enter", " "].includes(event.key)) return;
    if (event.type === "keydown") event.preventDefault();
    onScrub(`${bar.dataset.healthBarDay} · ${num(+bar.dataset.healthBarValue)} ${text("步", "steps", "Schritte")}`);
  };
  const handlers = interactive ? { role: "group", onPointerOver: scrub, onClick: scrub, onFocus: scrub, onKeyDown: scrub } : {};
  return (
    <Chart width={model.width} label={model.label} {...handlers}>
      {model.reference && <path className="health-reference" d={`M36 ${model.reference.y}H${model.reference.right}`} />}
      {model.rows.map(r => (
        <React.Fragment key={r.day}>
          {r.bar && <rect {...(interactive ? { tabIndex: 0, role: "button", "data-health-bar-day": r.day, "data-health-bar-value": r.value, "aria-label": `${r.day}: ${num(r.value)}` } : {})}
            x={r.bar.x} y={r.bar.y} width={r.bar.width} height={r.bar.height} rx="2" />}
          {r.valueText && <text x={r.valueText.x} y={r.valueText.y} textAnchor="middle">{r.valueText.text}</text>}
          {r.dayText && <text x={r.dayText.x} y="151" textAnchor="middle">{r.dayText.text}</text>}
        </React.Fragment>
      ))}
    </Chart>
  );
}

function Timing({ model }) {
  return (
    <Chart width={model.width} label={model.label}>
      {model.grid.map(g => (
        <React.Fragment key={g.y}><text x="0" y={g.y + 4}>{g.text}</text><path className="health-grid" d={`M36 ${g.y}H${g.right}`} /></React.Fragment>
      ))}
      {model.rows.map(r => (
        <React.Fragment key={r.day}>
          {r.bar && <rect x={r.bar.x} y={r.bar.y} width={r.bar.width} height={r.bar.height} rx="3" />}
          {r.dayText && <text x={r.dayText.x} y="151">{r.dayText.text}</text>}
        </React.Fragment>
      ))}
    </Chart>
  );
}

function Trend({ model }) {
  if (model.empty) return <Chart label={model.label} />;
  return (
    <Chart label={model.label}>
      {model.band && <rect className="health-band" x="36" y={model.band.y} width="594" height={model.band.height} />}
      {model.dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r="2.5" />)}
      <path className="health-trend" d={model.path} />
      <text x="0" y="22">{model.hi}</text><text x="0" y="132">{model.lo}</text>
      <text x="38" y="151">{model.first}</text><text x="570" y="151">{model.last}</text>
    </Chart>
  );
}

const Stat = ({ name, value }) => <div><dt>{name}</dt><dd>{value}</dd></div>;
// Collapsed (default) shows only the overall verdict with each key number; the charts open on demand. The choice
// lasts for the session (ponytail: not saved across launches; persist via shell prefs if he wants it remembered).
let expandedPref = false;
export function expandReviewHealth() { expandedPref = true; window.dispatchEvent(new Event("life-ledger-health-expand")); }
const Metric = ({ id, title, children }) => <article id={`reviewHealth-${id}`} className="health-metric" tabIndex={-1}><h3>{title}</h3>{children}</article>;

export function ReviewHealth() {
  const tick = useViewTick("reviewHealth");
  const [scrubbed, setScrubbed] = useState(null);
  const [expanded, setExpandedState] = useState(expandedPref);
  const setExpanded = on => { expandedPref = on; setExpandedState(on); };
  useEffect(() => { const on = () => setExpandedState(true); window.addEventListener("life-ledger-health-expand", on); return () => window.removeEventListener("life-ledger-health-expand", on); }, []);
  const health = tick ? readData().health : null;
  const has = Boolean(health && [health.steps, health.sleep, ...Object.values(health.vitals || {})].some(d => Object.keys(d || {}).length));
  const n = pageState.analyticsWindow;
  // The page's own 7/30/90 switch follows the window too (it can change from here or from Today's health card).
  useLayoutEffect(() => {
    if (!has) return;
    document.querySelectorAll("[data-analytics-window]").forEach(button => {
      const active = +button.dataset.analyticsWindow === n;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }, [tick, has, n]);
  if (!has) return <section className="panel review-health" id="reviewHealth" hidden aria-label="Health"></section>;

  const end = reviewHealthEnd();
  const days = S.dates(end, n), steps = health.steps || {}, sleep = health.sleep || {}, v = health.vitals || {};
  const xs = S.values(steps, end, n), avg = S.mean(xs), baseline = S.windowMean(steps, end, 30, n), ss = S.sleepStats(sleep, end, n);
  const comparison = (data, other) => { const c = S.compare(data, end, n, other); return c ? `${c.percent >= 0 ? "+" : ""}${c.percent.toFixed(1)}%` : text("记录不足7天", "Need 7 recorded days per period", "Je Zeitraum 7 erfasste Tage nötig"); };
  const best = days.filter(d => steps[d] > 0).sort((a, b) => steps[b] - steps[a])[0];
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(`${end}T12:00:00`); d.setDate(1); d.setMonth(d.getMonth() - 11 + i);
    const last = S.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)), cutoff = last > end ? end : last;
    return { day: S.iso(d), label: monthLabel(d), value: Math.round(S.windowMean(steps, cutoff, new Date(`${cutoff}T12:00:00`).getDate())) };
  });
  const vo2 = v.vo2 || {}, vo2Days = Object.keys(vo2).filter(d => d <= end && d >= S.shift(end, -399) && vo2[d] > 0).sort(), [first, lastVo2] = [vo2Days[0], vo2Days.at(-1)];
  const dash = "—", guide = assess(health, end, n);
  return (
    <section className={`panel review-health${expanded ? "" : " is-collapsed"}`} id="reviewHealth" aria-label={text("健康", "Health", "Gesundheit")}>
      <header className="panel-heading">
        <div>
          <span className="kicker">{text("健康历史", "HEALTH HISTORY", "GESUNDHEITSVERLAUF")}</span>
          <h2>{text("健康", "Health", "Gesundheit")}</h2>
          <p>{`${days[0]} — ${end} · ${n} ${text("天", "days", "Tage")}`}</p>
        </div>
        <div className="health-periods">
          {[7, 30, 90].map(k => <button key={k} type="button" data-health-window={k} aria-pressed={String(k === n)} onClick={() => setAnalyticsWindow(k)}>{`${k} ${text("天", "days", "Tage")}`}</button>)}
          <button type="button" className="health-expand" data-health-expand aria-expanded={String(expanded)} aria-controls="reviewHealthDetails" onClick={() => setExpanded(!expanded)}>
            {expanded ? text("收起", "Collapse", "Einklappen") : text("展开详情", "Show details", "Details zeigen")}
          </button>
        </div>
      </header>
      <HealthSummary a={guide} />
      {expanded && <div id="reviewHealthDetails" className="health-details">
      <Metric id="steps" title={text("步数", "Steps", "Schritte")}>
        <p className="health-headline">{scrubbed?.tick === tick ? scrubbed.text : <>{xs.length ? num(avg) : dash} <small>{text("日均", "daily average", "Tagesmittel")}</small></>}</p>
        <p>{`${xs.length}/${n} ${text("天有记录", "days recorded", "Tage erfasst")} · ${partial(health, end)}`}</p>
        <Bars model={barsModel(days.map(day => ({ day, value: steps[day] })), avg, text("每日步数；虚线为本期日均", "Daily steps; dashed period mean", "Tagesschritte; gestrichelt: Periodenmittel"))} interactive onScrub={t => setScrubbed({ tick, text: t })} />
        <dl className="health-stats">
          <Stat name={text("总步数", "Total", "Gesamt")} value={num(xs.reduce((a, b) => a + b, 0))} />
          <Stat name={text("最佳一天", "Best day", "Bester Tag")} value={best ? `${best} · ${num(steps[best])}` : dash} />
          <Stat name={text("高于此前30天日均的天数", "Days above prior 30-day mean", "Tage über Mittel der 30 Tage davor")} value={baseline ? `${xs.filter(x => x > baseline).length} · ${text("日均", "mean", "Mittel")} ${num(baseline)}` : dash} />
          <Stat name={text("较前期", "Previous period", "Vorperiode")} value={comparison(steps, S.shift(end, -n))} />
          <Stat name={text("较去年同期", "Same period last year", "Vorjahreszeitraum")} value={comparison(steps, S.lastYear(end))} />
        </dl>
        <h4>{text("近12个月日均", "12-month daily averages", "Tagesmittel der letzten 12 Monate")}</h4>
        <Bars model={barsModel(months, 0, text("月度日均步数", "Monthly daily steps", "Monatliches Tagesmittel"), true)} />
        <StepsGuide a={guide} />
      </Metric>
      <Metric id="sleep" title={text("睡眠", "Sleep", "Schlaf")}>
        <p className="health-headline">{ss.count ? S.duration(ss.duration) : dash}</p>
        <p>{`${ss.count}/${n} ${text("晚有记录", "nights recorded", "Nächte erfasst")}`}</p>
        <Timing model={timingModel(sleep, end, n, text("入睡至起床", "Bedtime to wake", "Schlafens- bis Aufwachzeit"))} />
        <p>{sleepNote(ss)}</p>
        <dl className="health-stats">
          <Stat name={text("入睡标准差", "Bedtime SD", "Schlafenszeit-SD")} value={ss.beds.count > 1 ? S.duration(ss.beds.sd) : dash} />
          <Stat name={text("起床标准差", "Wake time SD", "Aufwachzeit-SD")} value={ss.wakes.count > 1 ? S.duration(ss.wakes.sd) : dash} />
          <Stat name={text("平均深睡", "Average deep", "Ø Tiefschlaf")} value={ss.deep ? S.duration(ss.deep) : dash} />
          <Stat name={text("平均REM", "Average REM", "Ø REM")} value={ss.rem ? S.duration(ss.rem) : dash} />
          <Stat name={text("周末−工作日入睡差", "Weekend − weekday bedtime", "Wochenende − Werktag Schlafenszeit")} value={ss.jetlag === null ? dash : `${ss.jetlag < 0 ? "−" : "+"}${S.duration(Math.abs(ss.jetlag))}`} />
        </dl>
        <SleepGuide a={guide} />
      </Metric>
      <Metric id="vitals" title={text("生命体征", "Vitals", "Körperwerte")}>
        {["rhr", "hrv"].map(k => {
          const data = v[k] || {}, label = k === "rhr" ? text("静息心率", "Resting HR", "Ruhepuls") : "HRV", unit = k === "rhr" ? "bpm" : "ms", count = S.values(data, end, n).length;
          return (
            <React.Fragment key={k}>
              <h4>{label}</h4>
              <p>{`${count}/${n} · ${count ? num(S.windowMean(data, end, n)) : dash} ${unit} · ${text("较前期", "Previous period", "Vorperiode")} ${comparison(data, S.shift(end, -n))}`}</p>
              <Trend model={trendModel(data, end, n, label)} />
              <p>{text("每日点 · 7天均线 · 截至7天前的60天常态范围（均值±1标准差）", "Daily dots · 7-day mean · 60-day typical range ending 7 days earlier (mean ± 1 SD)", "Tagespunkte · 7-Tage-Mittel · 60-Tage-Bereich bis vor 7 Tagen (Mittel ± 1 SD)")}</p>
              {k === "rhr" ? <RhrGuide a={guide} /> : <HrvGuide a={guide} />}
            </React.Fragment>
          );
        })}
        <h4>VO2 max</h4>
        <p>{first ? `${first}: ${vo2[first]} → ${lastVo2}: ${vo2[lastVo2]} · Δ ${(vo2[lastVo2] - vo2[first]).toFixed(1)} ml/kg/min` : dash}</p>
        <Trend model={trendModel(vo2, end, 400, "VO2 max", true)} />
        <Vo2Guide a={guide} />
      </Metric>
      <details className="health-daily">
        <summary>{text("全部每日数据", "All daily data", "Alle Tagesdaten")}</summary>
        <div className="health-table-scroll">
          <table>
            <caption>{`${days[0]} — ${end}`}</caption>
            <thead><tr>{[text("日期", "Date", "Datum"), text("步数", "Steps", "Schritte"), text("睡眠", "Sleep", "Schlaf"), text("入睡", "Bed", "Schlafenszeit"), text("起床", "Wake", "Aufwachzeit"), "RHR (bpm)", "HRV (ms)"].map(s => <th key={s} scope="col">{s}</th>)}</tr></thead>
            <tbody>
              {[...days].reverse().map(day => (
                <tr key={day} data-health-date={day}>
                  <th scope="row">{day}</th>
                  <td>{steps[day] > 0 ? num(steps[day]) : dash}</td>
                  <td>{sleep[day]?.asleep > 0 ? S.duration(sleep[day].asleep) : dash}</td>
                  <td>{sleep[day]?.bed || dash}</td>
                  <td>{sleep[day]?.wake || dash}</td>
                  <td>{v.rhr?.[day] > 0 ? num(v.rhr[day]) : dash}</td>
                  <td>{v.hrv?.[day] > 0 ? num(v.hrv[day]) : dash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      </div>}
      
    </section>
  );
}
