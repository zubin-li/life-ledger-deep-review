// Weather: the Today card (hourly curve, rain alerts), the hero chip and the city search, converted from
// public/today-widgets.js (data, 858ede8 today-extras) and public/weather-widget.js (drawing, uPlot).
/* global __LL_OFFLINE__ */
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { dataReady, readData, useData, useViewTick } from "../data-store.js";
import { pageState } from "../page.js";
import { useTw, twText } from "./today-widget-text.js";
import { readPref, savePref } from "./today-prefs.js";
import { CardArticle, Art } from "./TodayWidgetShells.jsx";

const CITY = "life-ledger-weather-city", CACHE = "life-ledger-weather-cache";
const symbols = { clear: "☀", cloud: "☁", rain: "☂", snow: "❄", storm: "ϟ" };
const ICONS = {
  clear: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  cloud: <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />,
  rain: <><path d="M16 13V8.5A4.5 4.5 0 0 0 7.2 7 4 4 0 0 0 7 15h10a3 3 0 0 0 0-6" /><path d="M8 19v2M12 18v2M16 19v2" /></>,
  snow: <><path d="M17.5 13A4.5 4.5 0 0 0 16 4.3 6 6 0 0 0 4 9a4 4 0 0 0 3 4" /><path d="M8 16h.01M8 20h.01M12 18h.01M12 22h.01M16 16h.01M16 20h.01" /></>,
  storm: <><path d="M6 16.3A4.5 4.5 0 0 1 7.5 7.6 6 6 0 0 1 19 9a4 4 0 0 1-1 7.6" /><path d="m13 12-3 5h4l-3 5" /></>,
};
const LOCALE = { en: "en-GB", zh: "zh-CN", de: "de-DE" };
const kind = code => ((code >= 71 && code <= 77) || code === 85 || code === 86) ? "snow" : code >= 95 ? "storm" : ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) ? "rain" : code > 1 ? "cloud" : "clear";
const validCity = c => (c && Number.isFinite(c.latitude) && Number.isFinite(c.longitude) ? c : null);
const valid = d => d?.current?.time && Array.isArray(d.hourly?.time) && d.hourly.time.length > 2;

// ---- the weather store: chosen city, forecast, status; shared by the card, the hero chip and the search ----
let saved = JSON.stringify(readPref(CITY));
let city = validCity(readPref(CITY)), forecast = null, fid = 0, stamp = 0, busy = false, status = null, version = 0;
const listeners = new Set();
const emit = () => { version += 1; listeners.forEach(fn => fn()); };
const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const snapshot = () => version;
const useWeather = () => useSyncExternalStore(subscribe, snapshot, snapshot);
const setStatus = (key, attention = false, time = "") => { status = { key, attention, time }; emit(); };

// Until a city is chosen (user 10/27): Germany → Berlin, UK → London, Chinese → Beijing, from the system region
// first, then the app language. The sample persona lives in Berlin. Not saved, so choosing a city always wins.
function regionCity() {
  const lang = pageState.currentLang, tag = (navigator.languages?.[0] || navigator.language || "").toLowerCase(), region = tag.split("-").slice(1).find(p => p.length === 2) || "";
  const by = { de: ["Berlin", 52.52, 13.405], at: ["Berlin", 52.52, 13.405], ch: ["Berlin", 52.52, 13.405], gb: ["London", 51.5072, -0.1276], uk: ["London", 51.5072, -0.1276], cn: ["北京", 39.9042, 116.4074] };
  const hit = by[region] || (tag.startsWith("zh") ? by.cn : null) || { de: by.de, zh: by.cn, en: by.gb }[lang] || by.gb;
  return { name: hit[0] === "北京" && lang !== "zh" ? "Beijing" : hit[0], latitude: hit[1], longitude: hit[2] };
}
// No city chosen: the sample has its own, otherwise the region's. Asked again when the sample ends or comes back.
let guessedInSample = null;
function guessCity() {
  const sample = Boolean(globalThis.LifeLedgerDemoWorkspace?.isDemoActive?.(readData()));
  if (city && (guessedInSample === null || guessedInSample === sample)) return;
  guessedInSample = sample; forecast = null;
  city = sample ? { name: "Berlin", latitude: 52.52, longitude: 13.405 } : regionCity();
  emit();
}
// The offline Android build has no network (and no weather addresses): every request fails and the card shows its cache.
const FORECAST = __LL_OFFLINE__ ? "" : "https://api.open-meteo.com/v1/forecast";
const GEOCODE = __LL_OFFLINE__ ? "" : "https://geocoding-api.open-meteo.com/v1/search";
const json = __LL_OFFLINE__ ? async () => { throw new Error("offline"); } : async (url, signal) => {
  const ctl = new AbortController(), abort = () => ctl.abort(), timer = setTimeout(abort, 12000);
  signal?.addEventListener("abort", abort, { once: true });
  try { const r = await fetch(url, { signal: ctl.signal, credentials: "omit" }); if (!r.ok) throw new Error(String(r.status)); return await r.json(); }
  finally { clearTimeout(timer); signal?.removeEventListener("abort", abort); }
};
async function loadWeather(force = false) {
  guessCity();
  if (!city || busy) return;
  const key = `${city.latitude},${city.longitude},31-16`, cache = readPref(CACHE);
  if (!forecast && cache?.city === key && valid(cache.data)) { forecast = cache.data; fid += 1; stamp = cache.stamp; emit(); }
  if (!force && forecast && Date.now() - stamp < 30 * 60 * 1000) { setStatus("updated", false, forecast.current.time.slice(11, 16)); return; }
  const asked = city;
  busy = true;
  setStatus("loading", !forecast);
  try {
    const url = new URL(FORECAST || "about:blank");
    url.search = new URLSearchParams({ latitude: city.latitude, longitude: city.longitude, current: "temperature_2m,weather_code", hourly: "temperature_2m,precipitation_probability,precipitation,snowfall,weather_code", past_days: "31", forecast_days: "16", timezone: "auto" });
    const data = await json(url);
    if (!valid(data)) throw new Error("invalid");
    if (city !== asked) return;
    forecast = data; fid += 1; stamp = Date.now(); savePref(CACHE, { city: key, stamp, data });
    setStatus("updated", false, data.current.time.slice(11, 16));
  } catch { setStatus(forecast ? "cached" : "unavailable", true); }
  finally { busy = false; if (city !== asked) void loadWeather(true); }
}
function setCity(place) {
  city = { name: place.name, latitude: place.latitude, longitude: place.longitude }; guessedInSample = null;
  savePref(CITY, city); saved = JSON.stringify(city); forecast = null; emit(); void loadWeather(true);
}
// Another device or a restored backup changed the saved city: use it.
function reloadCity() {
  const next = readPref(CITY);
  if (JSON.stringify(next) === saved) return;
  saved = JSON.stringify(next); city = validCity(next); guessedInSample = null; forecast = null; emit(); void loadWeather(true);
}

// ---- drawing model (weather-widget.js) ----
// The city's own wall clock right now, "YYYY-MM-DDTHH:MM" (user 10/27): Open-Meteo gives the city's UTC offset.
const cityNow = data => (Number.isFinite(data.utc_offset_seconds) ? new Date(Date.now() + data.utc_offset_seconds * 1000).toISOString().slice(0, 16) : data.current.time.slice(0, 16));
function dataWindow(data, day) {
  const times = data.hourly.time, today = cityNow(data).slice(0, 10);
  const here = new Date(), deviceToday = `${here.getFullYear()}-${String(here.getMonth() + 1).padStart(2, "0")}-${String(here.getDate()).padStart(2, "0")}`;
  if (day === deviceToday) day = today;   // "today" means the city's today, even across the date line
  if (!day || !times.some(time => time === `${day}T00:00`)) day = today;   // outside the forecast range: show today
  const start = times.findIndex(time => time === `${day}T00:00`);
  const hours = times.slice(start, start + 25).map((time, i) => ({ time, temperature: data.hourly.temperature_2m[start + i], probability: data.hourly.precipitation_probability?.[start + i] ?? 0, code: data.hourly.weather_code?.[start + i] ?? 0 })).filter(h => Number.isFinite(h.temperature));
  const dayTemps = hours.filter(h => h.time.startsWith(day)).map(h => h.temperature);
  return { day, isToday: day === today, hours, high: dayTemps.length ? Math.max(...dayTemps) : null, low: dayTemps.length ? Math.min(...dayTemps) : null };
}
function weatherModel(day) {
  if (!forecast || !city) return null;
  const w = dataWindow(forecast, day);
  if (w.hours.length < 2) return null;
  const nowHour = cityNow(forecast).slice(0, 13), now = w.hours.findIndex(h => h.time.slice(0, 13) === nowHour);
  return { ...w, data: forecast, fid, city, nowHour, currentIndex: Math.max(0, now >= 0 ? now : 12) };
}
const timeLabel = (model, time, lang) => `${time.slice(0, 10) !== model.day ? { zh: "次日 ", en: "Next ", de: "Morgen " }[lang] : ""}${time.slice(11, 16)}`;

// Keeps the clock, the dashed "now" line and the current hour live between forecast refreshes; loads the forecast
// on every Today repaint (the hero chip needs it even with the card hidden) and every 30 minutes.
function useWeatherDriver() {
  const data = useData(), tick = useViewTick("todayWidgets");
  const [, setClock] = useState(0);
  useEffect(() => { if (dataReady()) { reloadCity(); void loadWeather(); } }, [data, tick]);
  useEffect(() => {
    const clock = setInterval(() => { if (!document.hidden) setClock(n => n + 1); }, 30000);
    const refresh = setInterval(() => { if (!document.hidden) void loadWeather(); }, 30 * 60 * 1000);
    return () => { clearInterval(clock); clearInterval(refresh); };
  }, []);
}

export function HeroWeather() {
  useWeather();
  useWeatherDriver();
  useViewTick("todayWidgets");
  const model = weatherModel(pageState.selectedPlanningDate);
  const data = model?.data;
  const at = data ? data.hourly.time.findIndex(time => time.slice(0, 13) === data.current.time.slice(0, 13)) : -1;
  const temp = !data ? NaN : Number.isFinite(data.current.temperature_2m) ? data.current.temperature_2m : data.hourly.temperature_2m[at];
  const k = data && kind(data.current.weather_code ?? 0);
  return (
    <span id="heroWeather" className="date-chip hero-weather" hidden={!Number.isFinite(temp)}
      aria-label={Number.isFinite(temp) ? `${model.city.name} · ${data.current.time} · ${twText(k)} · ${Math.round(temp)}°` : undefined}>
      {Number.isFinite(temp) ? `${symbols[k]} ${Math.round(temp)}° · ${model.city.name}` : ""}
    </span>
  );
}

// The hourly curve (uPlot, from the widget bundle): the whole day in four quarters, a dashed line at "now".
function usePlot(host, model, index, pick, lang) {
  const plot = useRef(null), sig = useRef(""), live = useRef({});
  const pointer = useRef(false);
  live.current = { model, index, pick };
  const [, repaint] = useState(0);
  const draw = () => {
    const uPlot = globalThis.LifeLedgerWidgetUI?.uPlot, el = host.current, m = live.current.model;
    if (!el) return;
    if (!m || !uPlot || el.closest("[data-module]")?.hidden) { plot.current?.destroy(); plot.current = null; sig.current = ""; if (!m) el.replaceChildren(); return; }
    const width = Math.floor(el.clientWidth), height = Math.floor(el.clientHeight);
    if (width < 100 || height < 44) return;
    const mini = width < 260;   // small card: no y axis, the curve gets the width
    const dark = document.documentElement.dataset.theme === "dark";
    const clock = m.isToday ? cityNow(m.data) : "";
    const key = JSON.stringify([width, height, dark, lang, m.hours, clock]);
    if (key === sig.current) return;
    sig.current = key;
    plot.current?.destroy(); el.replaceChildren(); pointer.current = false;
    const ink = dark ? "#9eafbe" : "#738495", grid = dark ? "rgba(200,220,235,.09)" : "rgba(60,90,120,.09)";
    const ticks = [0, 6, 12, 18, 24].filter(i => i < m.hours.length);
    const nowAt = m.isToday ? Math.min(m.hours.length - 1, Number(clock.slice(11, 13)) + Number(clock.slice(14, 16)) / 60) : null;
    const accent = dark ? "#72c7ff" : "#339de1";
    const p = new uPlot({ width, height, pxAlign: 1, padding: [10, mini ? 12 : 14, 0, mini ? 12 : 0], legend: { show: false }, select: { show: false },
      cursor: { drag: { x: false, y: false }, y: false, points: { size: 7, fill: "#fff", stroke: "#249de8", width: 2 } },
      scales: { x: { time: false }, y: { auto: true, range: (_u, min, max) => [Math.floor(min - 2), Math.ceil(max + 2)] } },
      series: [{}, { label: "°C", stroke: dark ? "#72c7ff" : "#339de1", fill: dark ? "rgba(83,175,241,.12)" : "rgba(72,163,225,.10)", width: 2, points: { show: false } }],
      axes: [{ stroke: ink, font: "10px -apple-system, system-ui", size: 20, grid: { stroke: grid, width: 1 }, ticks: { show: false }, splits: () => ticks, values: (_u, values) => values.map(i => `${String(i).padStart(2, "0")}:00`) },
        mini ? { show: false } : { stroke: ink, font: "10px -apple-system, system-ui", size: 30, space: 26, incrs: [1, 2, 5, 10, 20], grid: { show: false }, ticks: { show: false }, values: (_u, values) => values.map(v => `${Math.round(v)}°`) }],
      hooks: { draw: [u => {
        if (nowAt == null) return;
        const ctx = u.ctx, x = Math.round(u.valToPos(nowAt, "x", true)), r = devicePixelRatio || 1;
        ctx.save(); ctx.strokeStyle = accent; ctx.globalAlpha = 0.75; ctx.lineWidth = r; ctx.setLineDash([3 * r, 3 * r]);
        ctx.beginPath(); ctx.moveTo(x, u.bbox.top); ctx.lineTo(x, u.bbox.top + u.bbox.height); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
        const lo = Math.floor(nowAt), t = lo + 1 < m.hours.length ? m.hours[lo].temperature + (m.hours[lo + 1].temperature - m.hours[lo].temperature) * (nowAt - lo) : m.hours[lo].temperature, y = u.valToPos(t, "y", true);
        ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(x, y, 3.5 * r, 0, 7); ctx.fill(); ctx.restore();
      }],
      setCursor: [u => {
        if (u.cursor.idx == null || !live.current.model) return;
        if (pointer.current) live.current.pick(u.cursor.idx);
        else u.setCursor({ left: u.valToPos(live.current.index, "x"), top: 0 }, false);
      }] } },
    [m.hours.map((_, i) => i), m.hours.map(h => h.temperature)], el);
    p.over.addEventListener("pointermove", () => { pointer.current = true; });
    p.over.addEventListener("mouseleave", () => { if (pointer.current) { pointer.current = false; live.current.pick(null); p.setCursor({ left: p.valToPos(live.current.model.currentIndex, "x"), top: 0 }, false); } });
    plot.current = p;
  };
  useLayoutEffect(() => {
    draw();
    if (plot.current && !pointer.current) plot.current.setCursor({ left: plot.current.valToPos(index, "x"), top: 0 }, false);
  });
  useEffect(() => {
    let frame;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => repaint(n => n + 1)); });
    ro.observe(host.current);
    const mo = new MutationObserver(() => { sig.current = ""; requestAnimationFrame(() => repaint(n => n + 1)); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { ro.disconnect(); mo.disconnect(); cancelAnimationFrame(frame); plot.current?.destroy(); plot.current = null; };
  }, []);
  return pointer;
}

export function WeatherCard() {
  const t = useTw();
  useWeather();
  useData();
  useViewTick("todayWidgets");
  const lang = pageState.currentLang;
  const model = dataReady() ? weatherModel(pageState.selectedPlanningDate) : null;
  // The hour the user picked stays until the forecast or the day changes.
  const [chosen, setChosen] = useState({ key: "", index: null });
  const key = model ? `${model.fid}|${model.day}` : "";
  const index = model ? Math.max(0, Math.min(model.hours.length - 1, chosen.key === key && chosen.index != null ? chosen.index : model.currentIndex)) : 0;
  const pick = i => setChosen({ key, index: i });
  const host = useRef(null);
  const pointer = usePlot(host, model, index, pick, lang);
  const hour = model?.hours[index], k = hour && kind(hour.code);
  const valuetext = hour ? `${timeLabel(model, hour.time, lang)} · ${Math.round(hour.temperature)}° · ${hour.probability}%` : undefined;
  // The card's label names the current hour (the old script relabelled it only when the forecast redrew).
  const now = model?.hours[model.currentIndex];
  const temp = now ? `${Math.round(now.temperature)}°` : city ? "" : t("weatherEmptyTitle");
  const range = !model ? "" : model.isToday ? ({ zh: "今日", en: "Today", de: "Heute" }[lang] || "Today") : new Intl.DateTimeFormat(LOCALE[lang] || "en-GB", { month: "numeric", day: "numeric" }).format(new Date(`${model.day}T12:00`));
  const precip = model?.hours.find(h => (!model.isToday || h.time.slice(0, 13) >= model.nowHour) && (h.probability >= 60 || ["rain", "snow", "storm"].includes(kind(h.code))));
  const keys = event => {
    if (!model || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    pointer.current = false;
    pick(Math.max(0, Math.min(model.hours.length - 1, event.key === "Home" ? 0 : event.key === "End" ? model.hours.length - 1 : index + (event.key === "ArrowLeft" ? -1 : 1))));
  };
  return (
    <CardArticle id="weather" empty={!city} hitLabel={[t("weather"), temp, t("setCity")].filter(Boolean).join(", ")}
      onOpen={() => globalThis.LifeLedgerTodayCards?.openSettings("weather")}
      side={<span className="tw-side" id="weatherCityName">{model ? model.city.name : ""}</span>}>
      <div className="weather-empty" hidden={Boolean(city)}><Art name="today-morning" /><strong>{t("weatherEmptyTitle")}</strong><p>{t("chooseCity")}</p></div>
      <div className="weather-current-line">
        <div id="weatherDetail" data-kind={k}>
          {hour && <>
            <span className="weather-symbol"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[k]}</svg></span>
            <span className="weather-temp">{`${Math.round(hour.temperature)}°`}</span>
            <span className="weather-time">{`${model.isToday && index === model.currentIndex ? cityNow(model.data).slice(11, 16) : timeLabel(model, hour.time, lang)} · ${t(k)} · ${hour.probability}%`}</span>
          </>}
        </div>
        <span id="weatherDailyRange">{model && model.high != null ? `${range} ↑${Math.round(model.high)}° ↓${Math.round(model.low)}°` : ""}</span>
      </div>
      <div id="weatherPlot" ref={host} tabIndex={0} role="group" onKeyDown={keys} onClick={e => e.stopPropagation()} data-hour={hour?.time}
        aria-label={hour ? `${model.city.name} · ${valuetext}` : undefined} />
      <input id="weatherHour" className="sr-only" type="range" min={0} max={model ? model.hours.length - 1 : 23} value={index} readOnly hidden
        aria-label={t("hour")} aria-valuetext={valuetext} />
      <span id="weatherPrecipHint" className="weather-rain-hint">{model ? (precip ? `${t(kind(precip.code) === "snow" ? "snowSoon" : "rainSoon")} · ${timeLabel(model, precip.time, lang)}` : t("noRain")) : ""}</span>
      <div className="weather-footer">
        <span id="weatherStatus" className="tw-caption" role="status" hidden={!status?.attention}>{status ? `${t(status.key)}${status.time ? ` ${status.time}` : ""}` : ""}</span>
        {__LL_OFFLINE__ ? <span className="tw-caption">Offline</span> : <a className="tw-caption" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo · CC BY 4.0</a>}
      </div>
    </CardArticle>
  );
}

// City search, shown in the weather card's settings (edit mode). No nested <form>: the sheet is already a form.
export function WeatherSettings() {
  const t = useTw();
  useWeather();
  const [query, setQuery] = useState(city?.name || "");
  const [found, setFound] = useState(null);   // null | "loading" | "error" | "none" | places[] | { done: name }
  const abort = useRef(null);
  const search = async () => {
    const name = query.trim();
    if (name.length < 2) return;
    abort.current?.abort(); abort.current = new AbortController(); setFound("loading");
    try {
      const data = await json(`${GEOCODE}?${new URLSearchParams({ name, count: "5", language: pageState.currentLang, format: "json" })}`, abort.current.signal);
      const places = (data.results || []).filter(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
      setFound(places.length ? places : "none");
    } catch (err) { if (err.name !== "AbortError") setFound("error"); }
  };
  return (
    <>
      <div className="tw-city-form">
        <label><span>{t("city")}</span><input type="search" maxLength={100} autoComplete="off" value={query} onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void search(); } }} /></label>
        <button type="button" className="secondary-button" onClick={() => void search()}>{t("search")}</button>
      </div>
      <div className="tw-city-results">
        {found === "loading" ? t("loading") : found === "error" ? t("unavailable") : found === "none" ? t("noCity") : found?.done ? `✓ ${found.done}`
          : Array.isArray(found) && found.map((p, i) => (
            <button key={i} type="button" className="tw-city" data-i={i} onClick={() => { setCity(p); setQuery(city.name); setFound({ done: city.name }); }}>
              {[p.name, p.admin1, p.country].filter(Boolean).join(" · ")}
            </button>
          ))}
      </div>
    </>
  );
}
