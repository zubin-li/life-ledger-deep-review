// The extra Today cards' markup and the card chips, converted from the HTML strings of public/today-widgets.js
// (htmltojsx, 2026-12-25). React owns these elements; today-widgets.js fills the empty leaves (text, lists, charts).
/* global __LL_OFFLINE__ */
import React, { useLayoutEffect, useRef } from "react";
import { colors } from "../runtime.js";
import { useTw } from "./today-widget-text.js";

// The offline Android build (no network): build-ui.mjs defines the flag.
export const OFFLINE = __LL_OFFLINE__;

const ICON = {
  weather: <><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" /></>,
  rhythm: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
  heatmap: <><rect x={3} y={3} width={7} height={7} rx="1.5" /><rect x={14} y={3} width={7} height={7} rx="1.5" /><rect x={3} y={14} width={7} height={7} rx="1.5" /><rect x={14} y={14} width={7} height={7} rx="1.5" /></>,
  focus: <><circle cx={12} cy={13} r={8} /><path d="M12 9v4l2.5 2.5M9 2h6" /></>,
  sleep: <><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></>,
  vitals: <><path d="M3 12h4l2-5 4 10 2-5h6" /></>,
  steps: <><path d="M7 3c1.7 0 2.5 1.8 2.5 4.2S8.6 12 7 12 4.5 9.6 4.5 7.2 5.3 3 7 3Zm-1.8 11h3.6v2.3a1.8 1.8 0 0 1-3.6 0V14Zm11.8-6c1.7 0 2.5 1.8 2.5 4.2S18.6 17 17 17s-2.5-2.4-2.5-4.8S15.3 8 17 8Zm-1.8 11h3.6v.2a1.8 1.8 0 0 1-3.6 0V19Z" /></>,
  spending: <><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>,
  photos: <><rect x={3} y={4} width={18} height={16} rx={3} /><circle cx={9} cy={10} r={2} /><path d="m21 16-5-5-9 9" /></>,
  freq: <><rect x={3} y={4} width={18} height={17} rx={3} /><path d="M8 2v4M16 2v4M3 10h18" /><path d="m9 15 2 2 4-4" /></>,
  mood: <><circle cx={12} cy={12} r={9} /><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" /></>,
  habits: <><circle cx={12} cy={12} r={9} /><circle cx={12} cy={12} r={5} /><circle cx={12} cy={12} r="1.5" /></>,
  calendar: <><rect x={3} y={4} width={18} height={17} rx={3} /><path d="M8 2v4M16 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" /></>,
  dayplan: <><circle cx={12} cy={12} r={9} /><path d="M12 7v5l3 2" /></>,
  tools: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
};

// Accent per card chip (same as the old tone table).
const TONE = { vitals: "coral", steps: "sage", sleep: "violet", weather: "blue", rhythm: "sage", heatmap: "sage", focus: "violet", photos: "amber", freq: "coral", spending: "coral", mood: "amber", habits: "sage", calendar: "blue", dayplan: "cyan", tools: "violet" };
export const paint = name => { const c = colors[name] || colors.sage; return { "--w-solid": c.solid, "--w-soft": c.soft }; };
export const paintStyle = id => paint(TONE[id]);
const editing = () => document.getElementById("todayView")?.classList.contains("tc-editing");

// A hairline illustration (hairline.js inlines and caches the SVG; it redraws only when the name changes).
export function Art({ name, className = "" }) {
  const ref = useRef(null);
  useLayoutEffect(() => globalThis.LifeLedgerHairline?.mount(ref.current, name), [name]);
  return <div className={`tw-art${className}`} data-art={name} ref={ref} />;
}

// The original .daily-goals-card shell for converted cards. Tappable cards open onOpen from the hit or anywhere on
// the card except its own controls. `empty` toggles "is-empty" without touching classes motion code adds.
export function CardArticle({ id, tappable = true, side, hitLabel, onOpen, empty, style, children }) {
  const t = useTw();
  const ref = useRef(null);
  useLayoutEffect(() => { if (empty !== undefined) ref.current.classList.toggle("is-empty", Boolean(empty)); });
  const click = event => {
    if (!onOpen || editing()) return;
    if (!event.target.closest(".tc-card-hit") && event.target.closest("button, a, input, select, textarea")) return;
    onOpen(event);
  };
  return (
    <article ref={ref} className={`daily-goals-card tw-card tw-${id}`} style={{ ...paintStyle(id), ...style }} onClick={click}>
      {tappable && <button type="button" className="tc-card-hit" aria-label={hitLabel || t(id)} />}
      <div className="daily-goals-heading">
        <div className="ll-head"><Chip id={id} /><span className="kicker">{t(`${id}K`)}</span><h3>{t(id)}</h3></div>
        {side}
        {tappable && <span className="tc-card-chevron" aria-hidden="true">›</span>}
      </div>
      <div className="tw-body">{children}</div>
    </article>
  );
}

// A card title block with its chip, painted in the card's accent.
export function CardHead({ id, children }) {
  return <div className="ll-head" style={paintStyle(id)}><Chip id={id} />{children}</div>;
}

export function Chip({ id }) {
  return (
    <span className="ll-chip" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[id]}</svg>
    </span>
  );
}

const SHELL = {
  weather: { tappable: true,
    side: <><span className="tw-side" id="weatherCityName" /></>,
    body: <><div className="weather-empty" hidden><div className="tw-art" data-art="today-morning" /><strong data-tw="weatherEmptyTitle" /><p data-tw="chooseCity" /></div><div className="weather-current-line"><div id="weatherDetail" /><span id="weatherDailyRange" /></div><div id="weatherPlot" tabIndex={0} role="group" /><input id="weatherHour" className="sr-only" type="range" min={0} max={23} defaultValue={0} hidden /><span id="weatherPrecipHint" className="weather-rain-hint" /><div className="weather-footer"><span id="weatherStatus" className="tw-caption" role="status" hidden />{__LL_OFFLINE__ ? <span className="tw-caption">Offline</span> : <a className="tw-caption" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo · CC BY 4.0</a>}</div></> },
  photos: { tappable: false,
    side: <><button type="button" className="text-button tw-open-day" data-tw="openDay" /></>,
    body: <><div className="tw-photo-list" /><p className="tw-caption tw-photo-note" /></> },
  focus: { tappable: true,
    side: null,
    body: <><div className="tw-art tw-focus-art" /><div className="tw-focus-main"><div className="tw-ring tw-focus-ring"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx={18} cy={18} r="15.5" /><circle className="on" cx={18} cy={18} r="15.5" /></svg><strong /></div><div className="tw-focus-meta"><span className="tw-focus-topic" /><p className="tw-caption tw-focus-today" /><button type="button" className="primary-button tw-focus-start" /></div></div></> },
  spending: { tappable: true,
    side: <><button type="button" className="text-button tw-spend-open"><span data-tw="spendingQuickFull" /> →</button></>,
    body: <><div className="tw-spend-main"><div className="tw-spend-total"><strong className="tw-spend-amount" /><span className="tw-spend-count" /></div><p className="tw-caption tw-spend-empty" data-tw="spendingEmptyQuiet" /><ol className="tw-spend-week-bars" aria-hidden="true" /></div></> },
};

// One extra card body: the original .daily-goals-card shell with chip, kicker and serif title.
export function WidgetArticle({ id }) {
  if (/^wall\d?$/.test(id)) {
    return (
      <article className="daily-goals-card tw-card tw-wall">
        <div className="tw-wall-stage" tabIndex={0} role="group" />
        <button type="button" className="tw-wall-nav" data-wall="prev" />
        <button type="button" className="tw-wall-nav" data-wall="next" />
        <div className="tw-wall-dots" aria-hidden="true" />
      </article>
    );
  }
  const { tappable, side, body } = SHELL[id];
  return (
    <article className={`daily-goals-card tw-card tw-${id}`} style={paintStyle(id)}>
      {tappable && <button type="button" className="tc-card-hit" />}
      <div className="daily-goals-heading">
        <div className="ll-head"><Chip id={id} /><span className="kicker" data-tw={`${id}K`} /><h3 data-tw={id} /></div>
        {side}
        {tappable && <span className="tc-card-chevron" aria-hidden="true">›</span>}
      </div>
      <div className="tw-body">{body}</div>
    </article>
  );
}

export const EXTRA_CARDS = ["weather", "freq", "rhythm", "heatmap", "wall", "wall2", "wall3", "photos", "focus", "spending", "sleep", "steps", "vitals"];
// A card that throws shows empty instead of taking the whole page down (as an old script error stayed in its card).
class CardBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error("Today card failed", error); }
  render() { const { failed } = this.state; return failed ? null : this.props.children; }
}

// today-widgets.js finds the cards it still fills by data-module; converted cards bring their own Article.
export const extraCard = (id, Article) => (props, controls) => (
  <div {...props} data-module={id} className="tc-card">{controls}{Article ? <CardBoundary><Article size={props["data-size"]} /></CardBoundary> : <WidgetArticle id={id} />}</div>
);
