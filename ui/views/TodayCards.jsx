// Today's card grid (widget sizes S/M/L/W/X): order, size and visibility per card, edit mode with drag sorting
// (SortableJS), the card settings sheet and the widget library. Converted from public/today-cards.js, which built
// the same DOM by moving the page's sections into wrappers; React now renders the cards in their layout order.
import React, { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { renderToday } from "../today-actions.js";
import { Chip, OFFLINE } from "./TodayWidgetShells.jsx";
import { NS } from "./today-prefs.js";
import { useLang } from "../kit/T.jsx";

const T = {
  zh: { edit: "编辑卡片", done: "完成", add: "添加卡片", reset: "恢复默认", size: "卡片尺寸", hide: "移除卡片", left: "前移", right: "后移", settings: "卡片设置", hint: "拖动排序 · 点卡片设置",
    onboardStrong: "今日页可按你的习惯排列", onboardBody: "点右下角「编辑卡片」可拖动排序、改尺寸；「添加卡片」里还有照片墙、频率记录等组件。", onboardLibrary: "打开组件库", onboardDismiss: "知道了",
    libTitle: "让日常，按你的方式展开", libKicker: "组件库", libHint: "只添加你需要的。添加后，可以在编辑卡片中调整位置。", libAdd: "添加", libAdded: "已添加", libClose: "完成",
    setHint: "设置自动保存。只有在编辑卡片时才能移动和设置。", fixed: "这张卡片只有一种尺寸。", sS: "小", sM: "中", sL: "大", sW: "长条", sX: "整行",
    hero: "今日进度", mood: "心情", habits: "今日基础目标", dayplan: "每日日程", tools: "每日复盘", calendar: "月历", weather: "天气", rhythm: "近期节律", heatmap: "习惯热力图", wall: "照片墙", photos: "照片记忆", focus: "专注", freq: "频率记录", spending: "今日支出", sleep: "睡眠", steps: "步数", vitals: "身体指标",
    d_hero: "名言、日期和今日完成度。", d_mood: "记录今天整体的心情。", d_habits: "点完成后自动移到最后；大卡一页 6 个，长条一行 4 个，整行一页 8 个。", d_dayplan: "Google 日历当天日程（只读）。", d_tools: "写下今天发生了什么；可语音记录，也可展开大窗口。", d_calendar: "这个月每天的心情，点某天可补打卡。",
    d_weather: "当前天气，横轴看各时段，雨雪提醒。", d_rhythm: "最近 7 天的完成情况。", d_heatmap: "本月习惯完成的深浅。", d_wall: "照片铺满卡片；在卡片设置里添加、取景和轮播。", d_photos: "这一天的照片（部署版）。", d_focus: "一键开始专注计时。", d_freq: "每周 / 每月计次的目标：看这个月的记录分布。", d_spending: "所选日期的支出与本月累计；点金额快速记一笔，或打开完整统计页。", d_sleep: "从 iPhone“健康”导入的睡眠：时长、深睡/REM 和最近 7 晚。", d_steps: "从 iPhone“健康”导入的每日步数，和去年同期对比。", d_vitals: "静息心率、心率变异性、最大摄氧量：近 7 天和平时对比。" },
  en: { edit: "Edit cards", done: "Done", add: "Add card", reset: "Reset", size: "Card size", hide: "Remove card", left: "Move earlier", right: "Move later", settings: "Card settings", hint: "Drag to reorder · click a card for settings",
    onboardStrong: "Shape Today your way", onboardBody: "Tap Edit cards (bottom-right) to drag, resize, or hide widgets. Add card opens the library for photo wall, frequency, and more.", onboardLibrary: "Open widget library", onboardDismiss: "Got it",
    libTitle: "Make room for your day", libKicker: "WIDGET LIBRARY", libHint: "Choose what belongs on your desk. Added cards can be moved in Edit cards.", libAdd: "Add", libAdded: "Added", libClose: "Done",
    setHint: "Changes save automatically. Cards only move and change in edit mode.", fixed: "This card has one size.", sS: "Small", sM: "Medium", sL: "Large", sW: "Wide", sX: "Extra large",
    hero: "Today's progress", mood: "Mood", habits: "Foundations", dayplan: "Daily calendar", tools: "Daily reflection", calendar: "Month", weather: "Weather", rhythm: "Recent rhythm", heatmap: "Habit heatmap", wall: "Photo wall", photos: "Photo memories", focus: "Focus", freq: "By frequency", spending: "Spending today", sleep: "Sleep", steps: "Steps", vitals: "Vitals",
    d_hero: "Quote, date and today's progress.", d_mood: "How the whole day felt.", d_habits: "Done habits move to the end; large shows 6, wide 4 in a row, extra large 8.", d_dayplan: "Today's Google Calendar (read-only).", d_tools: "What happened today; dictate or open it larger.", d_calendar: "This month's moods; open a day to catch up.",
    d_weather: "Weather now, hourly curve, rain and snow alerts.", d_rhythm: "The last 7 days at a glance.", d_heatmap: "How full each day of the month was.", d_wall: "Your photo fills the card; add, frame and loop in card settings.", d_photos: "This day's photos (deployed version).", d_focus: "Start a focus session in one tap.", d_freq: "Weekly or monthly habits: how this month is spread.", d_spending: "Spending for the selected day and month total; tap the amount for quick entry or open full stats.", d_sleep: "Sleep imported from iPhone Health: duration, deep/REM and the last 7 nights.", d_steps: "Daily steps from iPhone Health, compared with last year.", d_vitals: "Resting heart rate, HRV and VO2 max: last 7 days against usual." },
  de: { edit: "Karten bearbeiten", done: "Fertig", add: "Karte hinzufügen", reset: "Zurücksetzen", size: "Kartengröße", hide: "Karte entfernen", left: "Nach vorn", right: "Nach hinten", settings: "Karteneinstellungen", hint: "Ziehen zum Sortieren · Karte anklicken zum Einstellen",
    onboardStrong: "Heute nach deinem Rhythmus", onboardBody: "Unten rechts „Karten bearbeiten“: ziehen, Größe ändern, ausblenden. „Karte hinzufügen“ öffnet Fotowand, Häufigkeit und mehr.", onboardLibrary: "Widget-Bibliothek", onboardDismiss: "Verstanden",
    libTitle: "Dein Tag. Dein Platz.", libKicker: "WIDGET-BIBLIOTHEK", libHint: "Wähle, was auf deinen Schreibtisch gehört. Karten lassen sich im Bearbeitungsmodus bewegen.", libAdd: "Hinzufügen", libAdded: "Hinzugefügt", libClose: "Fertig",
    setHint: "Wird automatisch gespeichert. Karten lassen sich nur im Bearbeitungsmodus ändern.", fixed: "Diese Karte hat eine Größe.", sS: "Klein", sM: "Mittel", sL: "Groß", sW: "Breit", sX: "Extragroß",
    hero: "Heutiger Fortschritt", mood: "Stimmung", habits: "Grundlagen", dayplan: "Tageskalender", tools: "Tagesreflexion", calendar: "Monat", weather: "Wetter", rhythm: "Letzte Tage", heatmap: "Gewohnheits-Heatmap", wall: "Fotowand", photos: "Fotoerinnerungen", focus: "Fokus", freq: "Nach Häufigkeit", spending: "Ausgaben heute", sleep: "Schlaf", steps: "Schritte", vitals: "Körperwerte",
    d_hero: "Zitat, Datum und heutiger Fortschritt.", d_mood: "Wie sich der ganze Tag angefühlt hat.", d_habits: "Erledigte rücken ans Ende; groß zeigt 6, breit 4 in einer Reihe, extragroß 8.", d_dayplan: "Google-Kalender des Tages (nur lesen).", d_tools: "Was heute geschah; diktieren oder groß öffnen.", d_calendar: "Stimmungen des Monats; Tag öffnen zum Nachtragen.",
    d_weather: "Wetter jetzt, Stundenkurve, Regen- und Schneehinweis.", d_rhythm: "Die letzten 7 Tage auf einen Blick.", d_heatmap: "Wie voll jeder Tag im Monat war.", d_wall: "Dein Foto füllt die Karte; Hinzufügen, Ausschnitt und Wechsel in den Einstellungen.", d_photos: "Fotos dieses Tages (Server-Version).", d_focus: "Fokus mit einem Tipp starten.", d_freq: "Wöchentliche oder monatliche Ziele: Verteilung im Monat.", d_spending: "Ausgaben für den gewählten Tag und Monatssumme; Betrag tippen für Schnellerfassung oder alle Statistik.", d_sleep: "Schlaf aus iPhone Health: Dauer, Tief/REM und die letzten 7 Nächte.", d_steps: "Tägliche Schritte aus iPhone Health, verglichen mit dem Vorjahr.", d_vitals: "Ruhepuls, HRV und VO2max: letzte 7 Tage gegenüber üblich." },
};
const tr0 = k => (T[globalThis.document?.documentElement.lang?.slice(0, 2)] || T.zh)[k] ?? T.zh[k] ?? k;
// extra instances (wall2, d_wall3…) reuse the base label: "照片墙 2"
const tr = k => { const m = /^(d_)?(wall)(\d)$/.exec(k); return m ? (m[1] ? tr0("d_wall") : `${tr0("wall")} ${m[3]}`) : tr0(k); };

// Widget sizes in grid cells [columns, rows] (iOS/Android widget model, user 10/21): S 1×1, M 2×1, L 2×2,
// W 4×1 (strip), X 4×2. Each card lists its allowed sizes; first = default.
const SIZE = { S: [1, 1], M: [2, 1], L: [2, 2], W: [4, 1], X: [4, 2] };
const WALL = ["L", "S", "M", "X"];
// hidden = only in the widget library at first.
export const CARDS = [
  { id: "habits", sizes: ["L", "W", "X"] }, { id: "calendar", sizes: ["L", "X"] }, { id: "dayplan", sizes: ["L"] },
  { id: "tools", sizes: ["L", "M", "X"] }, { id: "weather", sizes: ["L", "M", "S"] }, { id: "freq", sizes: ["L", "M"] },
  { id: "rhythm", sizes: ["M", "S"] }, { id: "heatmap", sizes: ["S", "M", "L"] },
  { id: "wall", sizes: WALL, hidden: true }, { id: "wall2", sizes: WALL, hidden: true }, { id: "wall3", sizes: WALL, hidden: true },
  { id: "photos", sizes: ["M", "L"], hidden: true }, { id: "focus", sizes: ["S", "M"] }, { id: "spending", sizes: ["S", "M"] },
  // Shown by themselves after the first Apple Health import (health-import.js).
  { id: "sleep", sizes: ["M", "S", "L"], hidden: true }, { id: "steps", sizes: ["M", "S", "L"], hidden: true },
  { id: "vitals", sizes: ["M", "L"], hidden: true },
];
// The offline Android build (no network) leaves the weather and Google Calendar cards out; they still render,
// detached, because today-widgets.js keeps drawing into them.
const OMIT = OFFLINE ? ["weather", "dayplan"] : [];
let offstageEl = null;
const offstage = () => (offstageEl ||= document.createElement("div"));
const byId = Object.fromEntries(CARDS.filter(c => !OMIT.includes(c.id)).map(c => [c.id, c]));
// Default layout = the owner's own arrangement (user 11/15): habits strip, photo S + rhythm S beside the day plan,
// month + tools, a wide photo wall. Other cards wait in the widget library.
const ORDER = ["habits", "wall2", "rhythm", "dayplan", "calendar", "tools", "wall", "spending", "weather", "focus", "freq", "wall3", "heatmap", "photos"];
const START = { habits: ["W"], wall2: ["S"], rhythm: ["S"], dayplan: ["L"], calendar: ["L"], tools: ["L"], wall: ["M"] };

// Demo preview workspace keeps its own layout (same suffix as today-widgets.js).
const KEY = () => "life-ledger-web-today-cards-v4" + NS(), OLD = () => "life-ledger-web-today-cards-v3" + NS();
const ONBOARD_KEY = () => "life-ledger-today-cards-onboarding-dismissed" + NS();
const setPref = (key, value) => globalThis.LifeLedgerCore.devicePrefs.setPref(key, value);
const defaults = () => ORDER.filter(id => byId[id]).concat(Object.keys(byId).filter(id => !ORDER.includes(id)))
  .map(id => ({ id, size: START[id] ? START[id][0] : byId[id].sizes[0], hidden: !START[id] }));
const fit = (id, size) => (byId[id].sizes.includes(size) ? size : byId[id].sizes[0]);
function load() {
  try {
    let saved = JSON.parse(localStorage.getItem(KEY())), old = false;
    // v3 (column spans) → v4 (sizes): keep order and hidden; full row → X where allowed. v3 stays for rollback.
    if (!Array.isArray(saved)) { saved = JSON.parse(localStorage.getItem(OLD())); old = true; }
    if (!Array.isArray(saved)) return defaults();
    const rows = saved.filter(r => byId[r?.id]).map(r => ({ id: r.id, size: old ? fit(r.id, r.span === 12 ? "X" : "") : fit(r.id, r.size), hidden: r.hidden === true }));
    const seen = new Set(rows.map(r => r.id));
    if (seen.size !== rows.length) return defaults();
    return rows.concat(defaults().filter(r => !seen.has(r.id)));
  } catch { return defaults(); }
}

// One store for the grid: layout, edit mode and which sheet is open. The page scripts and the cloud sync reach it
// through window.LifeLedgerTodayCards.
let snap = { layout: null, editing: false, sheet: "", sheetFromView: false, library: false, geo: { cols: 0, row: 0 } };
const listeners = new Set();
const set = patch => { snap = { ...snap, ...patch }; listeners.forEach(fn => fn()); };
const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const layoutNow = () => (snap.layout ||= load());
function saveLayout(layout, { render = false } = {}) {
  setPref(KEY(), JSON.stringify(layout));
  globalThis.LifeLedgerPrefs?.changed();
  set({ layout });
  if (render) renderToday();
}
const hooks = {};   // per card: onShow, settings(box), relabel(box) — registered by today-widgets.js
const view = () => document.getElementById("todayView");
const restart = (el, cls, ms) => el && globalThis.LifeLedgerInteraction?.restartClass(el, cls, ms);
const cardEl = id => view()?.querySelector(`:scope > [data-card="${id}"]`);

let editRequest = 0;
async function setEditing(on, { focus = true, saved = false } = {}) {
  const request = ++editRequest;
  if (on && !globalThis.Sortable) {
    // Without the drag library (offline miss) editing still works through the card buttons.
    try { await globalThis.LifeLedgerLoadScript("./vendor/sortable.min.js"); } catch (error) { console.warn(error); }
    if (request !== editRequest || !view()?.classList.contains("active")) return;
  }
  if (snap.editing === on) return;
  if (on) dismissOnboard();
  set({ editing: on, savedPulse: !on && saved ? Date.now() : snap.savedPulse, ...(on ? {} : { sheet: "", library: false }) });
  if (focus) requestAnimationFrame(() => (on ? view()?.querySelector(".tc-card:not([hidden]) .tc-controls button:not(:disabled)") : document.getElementById("tcEditToggle"))?.focus({ preventScroll: true }));
}
function openSettings(id) {
  if (!byId[id]) return;
  const fromView = !snap.editing;   // e.g. weather "Set location" in normal view
  if (!snap.editing) void setEditing(true, { focus: false });
  set({ sheet: id, sheetFromView: fromView });
}
function openLibrary() {
  if (!snap.editing) void setEditing(true, { focus: false });
  set({ library: true });
}
const onboardDismissed = () => { try { return localStorage.getItem(ONBOARD_KEY()) === "1"; } catch { return false; } };
function dismissOnboard() {
  if (!onboardDismissed()) setPref(ONBOARD_KEY(), "1");
  set({});
}
function showCard(id) {
  const layout = layoutNow(), row = layout.find(r => r.id === id);
  if (row?.hidden) saveLayout(layout.map(r => (r === row ? { ...r, hidden: false } : r)));
}

globalThis.LifeLedgerTodayCards = {
  reload: () => { set({ layout: load() }); renderToday(); },
  isDefault: () => JSON.stringify(layoutNow()) === JSON.stringify(defaults()),
  get: () => layoutNow().map(r => ({ ...r })),
  sizes: () => Object.fromEntries(Object.values(byId).map(c => [c.id, [...c.sizes]])),
  card: id => view()?.querySelector(`:scope > [data-card="${id}"]`) || offstage().querySelector(`[data-card="${id}"]`),
  setEditing, openSettings, openLibrary, show: showCard,
  reset: () => saveLayout(defaults()),
  // today-widgets.js: what a card does when shown, and its settings panel.
  extend(more) {
    Object.assign(hooks, more);
    for (const row of layoutNow()) if (!row.hidden) more[row.id]?.onShow?.();
  },
};

function useGrid() {
  const s = useSyncExternalStore(subscribe, () => snap, () => snap);
  return { ...s, layout: s.layout || layoutNow() };
}
const shownSize = (row, geo) => (geo.cols === 2 ? { W: "M", X: "L" }[row.size] || row.size : row.size);

function Controls({ id, index, count }) {
  useLang();
  return (
    <div className="tc-controls">
      <span className="tc-grip" aria-hidden="true">⠿</span>
      <b className="tc-name">{tr(id)}</b>
      <button type="button" data-tc="left" disabled={index <= 0} aria-label={`${tr("left")} · ${tr(id)}`}>←</button>
      <button type="button" data-tc="right" disabled={index === count - 1} aria-label={`${tr("right")} · ${tr(id)}`}>→</button>
      <button type="button" data-tc="settings" className="tc-gear" aria-label={`${tr("settings")} · ${tr(id)}`} title={tr("settings")}>⚙</button>
      <button type="button" data-tc="hide" className="tc-hide" aria-label={`${tr("hide")} · ${tr(id)}`} title={tr("hide")}>✕</button>
    </div>
  );
}

// The cards inside #todayView, in layout order. `cards` maps id → (wrapper props, card controls) → element.
export function TodayGrid({ cards, panels = {} }) {
  const { layout, editing, geo } = useGrid();
  const shown = layout.filter(r => !r.hidden);
  return (
    <>
      {layout.map(row => {
        const size = shownSize(row, geo), [w, h] = SIZE[size];
        // Foundations per page by size: L 2×3, W 4×1 (2 on two columns), X 4×2. The habit carousel reads data-per.
        const habits = row.id === "habits" ? { X: [4, 2], W: [4, 1], M: [2, 1] }[size] || [2, 3] : null;
        const props = {
          "data-card": row.id, "data-size": size, "data-per": habits ? habits[0] * habits[1] : undefined, hidden: row.hidden,
          style: { gridColumn: `span ${w}`, gridRow: `span ${h}`, ...(habits ? { "--hc": habits[0], "--hr": habits[1] } : {}) },
        };
        return <Fragment key={row.id}>{cards[row.id](props, <Controls id={row.id} index={shown.indexOf(row)} count={shown.length} />)}</Fragment>;
      })}
      {OMIT.length > 0 && createPortal(OMIT.map(id => <Fragment key={id}>{cards[id]({ "data-card": id }, null)}</Fragment>), offstage())}
      <GridBehaviour editing={editing} panels={panels} />
    </>
  );
}

// Everything that is not markup: columns from the canvas width, edit mode, drag sorting, card buttons, the
// toolbar, the two dialogs and the first-run hint (rendered into <body> like before).
function GridBehaviour({ editing, panels }) {
  const { layout, geo, sheet, library } = useGrid();
  const [mounted, setMounted] = useState(false);
  const lastPer = useRef("");
  useEffect(() => setMounted(true), []);

  // Columns and row height follow the canvas width: 4 columns from 860px, else 2 (W shows as M, X as L).
  useLayoutEffect(() => {
    const v = view();
    if (!v) return undefined;
    document.documentElement.classList.add("tc-on");
    const measure = () => {
      const width = v.clientWidth;
      if (!width) return;
      const cols = width >= 860 ? 4 : 2, gap = cols === 4 ? 20 : 14, colW = (width - gap * (cols - 1)) / cols;
      const row = Math.round(Math.min(220, Math.max(170, colW * 0.8)));
      v.classList.toggle("tc-2col", cols === 2); v.style.setProperty("--tc-cols", cols); v.style.setProperty("--tc-gap", gap + "px"); v.style.setProperty("--tc-row", row + "px");
      if (cols !== snap.geo.cols || row !== snap.geo.row) set({ geo: { cols, row } });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    return () => ro.disconnect();
  }, []);

  // After every layout change: Foundations re-page when their size changed, and shown cards draw (onShow).
  useEffect(() => {
    const per = cardEl("habits")?.dataset.per || "";
    if (lastPer.current && per !== lastPer.current) renderToday();
    lastPer.current = per;
    for (const row of layout) if (!row.hidden) hooks[row.id]?.onShow?.();
  }, [layout, geo]);

  // Edit mode: card content is inert (only the card controls take clicks and tab stops); drag sorting on.
  const sortable = useRef(null), dragging = useRef(false);
  useEffect(() => {
    const v = view();
    if (!v) return;
    v.classList.toggle("tc-editing", editing);
    for (const card of v.querySelectorAll(":scope > .tc-card")) for (const k of card.children) if (!k.classList.contains("tc-controls")) k.inert = editing;
    if (editing && globalThis.Sortable && !sortable.current) {
      sortable.current = globalThis.Sortable.create(v, {
        draggable: ".tc-card", filter: ".tc-controls button", preventOnFilter: false, animation: 220,
        forceFallback: true, fallbackTolerance: 4, delay: 160, delayOnTouchOnly: true,
        easing: "cubic-bezier(.2,.8,.2,1)", ghostClass: "tc-ghost", chosenClass: "tc-chosen",
        // Backfill pauses while dragging so cards don't jump under the pointer.
        onStart: () => { dragging.current = true; v.classList.add("tc-dragging"); },
        onEnd: evt => {
          v.classList.remove("tc-dragging");
          setTimeout(() => { dragging.current = false; });
          const order = [...v.querySelectorAll(":scope > .tc-card")].map(el => el.dataset.card);
          // Put the node back where React left it; React then moves it from the new layout.
          const { item, from, oldIndex } = evt;
          item.remove();
          from.insertBefore(item, from.children[oldIndex] ?? null);
          saveLayout([...snap.layout].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)));
          requestAnimationFrame(() => restart(cardEl(item.dataset.card), "tc-drop-success", 560));
        },
      });
    }
    sortable.current?.option("disabled", !editing);
  }, [editing, layout]);

  // Card controls and, in edit mode, a click on a card opens its settings.
  useEffect(() => {
    const v = view();
    if (!v) return undefined;
    const onClick = e => {
      if (!snap.editing || dragging.current) return;
      const b = e.target.closest(".tc-controls button"), card = e.target.closest(".tc-card");
      if (!card || card.parentElement !== v) return;
      const id = card.dataset.card;
      if (!b || b.dataset.tc === "settings") { openSettings(id); return; }
      let next = snap.layout;
      if (b.dataset.tc === "hide") next = next.map(r => (r.id === id ? { ...r, hidden: true } : r));
      if (b.dataset.tc === "left" || b.dataset.tc === "right") {
        const shown = next.filter(r => !r.hidden), i = shown.findIndex(r => r.id === id);
        const other = shown[i + (b.dataset.tc === "left" ? -1 : 1)];
        if (!other) return;
        const a = next.findIndex(r => r.id === id), z = next.indexOf(other);
        next = [...next]; [next[a], next[z]] = [next[z], next[a]];
        restart(card, "tc-drop-success", 560);
      }
      saveLayout(next);
      requestAnimationFrame(() => (b.dataset.tc === "hide" ? document.querySelector(".tc-bar .tc-add-btn")
        : cardEl(id)?.querySelector(`[data-tc="${b.dataset.tc}"]:not(:disabled)`) || cardEl(id)?.querySelector(".tc-gear"))?.focus());
    };
    v.addEventListener("click", onClick);
    const onKey = e => { if (e.key === "Escape" && snap.editing && !document.querySelector("dialog[open], .day-drawer.open")) void setEditing(false); };
    document.addEventListener("keydown", onKey);
    // Leaving Today ends editing, so the toolbar never floats over another view.
    const mo = new MutationObserver(() => {
      if (!v.classList.contains("active")) { ++editRequest; if (snap.editing) void setEditing(false, { focus: false }); }
      set({});
    });
    mo.observe(v, { attributes: true, attributeFilter: ["class"] });
    const drawer = document.getElementById("dayDrawer"), dmo = new MutationObserver(() => set({}));
    if (drawer) dmo.observe(drawer, { attributes: true, attributeFilter: ["class"] });
    return () => { v.removeEventListener("click", onClick); document.removeEventListener("keydown", onKey); mo.disconnect(); dmo.disconnect(); };
  }, []);

  if (!mounted) return null;
  return createPortal(<><EditToggle /><Toolbar /><SettingsSheet id={sheet} Panel={panels[sheet]} /><Library open={library} /><OnboardHint /></>, document.body);
}

function EditToggle() {
  useLang();
  const { editing, savedPulse } = useGrid();
  const ref = useRef(null);
  useEffect(() => { if (savedPulse) restart(ref.current, "tc-edit-saved-flash", 720); }, [savedPulse]);
  return (
    <button type="button" id="tcEditToggle" className="secondary-button tc-edit-toggle" ref={ref} aria-label={tr("edit")} aria-pressed={String(editing)}
      onClick={() => void setEditing(!snap.editing)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="5" rx="2" /><rect x="13" y="10" width="8" height="11" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /></svg>
      <span>{tr("edit")}</span>
    </button>
  );
}

function Toolbar() {
  useLang();
  const { editing, savedPulse } = useGrid();
  const ref = useRef(null);
  const [lingering, setLingering] = useState(false);
  // "Done" keeps the bar a moment for its saved pulse.
  useEffect(() => {
    if (!savedPulse) return undefined;
    setLingering(true);
    restart(ref.current, "is-saved", 720);
    restart(ref.current?.querySelector(".tc-done"), "tc-done--pulse", 720);
    const timer = setTimeout(() => setLingering(false), 720);
    return () => clearTimeout(timer);
  }, [savedPulse]);
  return (
    <div className="tc-bar" role="toolbar" hidden={!editing && !lingering} ref={ref}>
      <p className="tc-hint">{tr("hint")}</p>
      <button type="button" className="secondary-button tc-add-btn" aria-haspopup="dialog" onClick={openLibrary}>{"＋ " + tr("add")}</button>
      <button type="button" className="text-button tc-reset" onClick={() => saveLayout(defaults(), { render: true })}>{tr("reset")}</button>
      <button type="button" className="primary-button tc-done" onClick={() => void setEditing(false, { saved: true })}>{tr("done")}</button>
    </div>
  );
}

// A native modal <dialog>: open while `open` is true.
function useModal(ref, open, onClose) {
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    const d = ref.current, close = () => onClose.current();
    d.addEventListener("close", close);
    return () => d.removeEventListener("close", close);
  }, []);
}

// Panel: a converted card's own settings (React); other cards fill the panel from today-widgets.js hooks.
function SettingsSheet({ id, Panel }) {
  const lang = useLang();
  const { layout } = useGrid();
  const ref = useRef(null), extra = useRef(null), filledFor = useRef("");
  const onClose = useRef();
  onClose.current = () => {
    const was = snap.sheet;
    filledFor.current = "";
    if (snap.sheetFromView) { set({ sheet: "", sheetFromView: false }); void setEditing(false, { focus: false }); return; }
    set({ sheet: "" });
    const el = cardEl(was);
    if (snap.editing && el && !el.hidden) el.querySelector(".tc-gear")?.focus({ preventScroll: true });
  };
  useModal(ref, Boolean(id), onClose);
  // The card's own settings (city search, palette, photo wall) are page-script panels.
  useEffect(() => {
    if (!id || Panel || !extra.current) return;
    if (filledFor.current !== id) { extra.current.replaceChildren(); filledFor.current = id; hooks[id]?.settings?.(extra.current); }
    else hooks[id]?.relabel?.(extra.current);
  }, [id, lang, Panel]);
  const row = layout.find(r => r.id === id), card = byId[id];
  const pickSize = size => {
    saveLayout(snap.layout.map(r => (r.id === id ? { ...r, size } : r)), { render: true });
    requestAnimationFrame(() => ref.current?.querySelector(`.tc-sizes [data-tcsize="${size}"]`)?.focus());
  };
  const remove = () => {
    const fromView = snap.sheetFromView;
    saveLayout(snap.layout.map(r => (r.id === id ? { ...r, hidden: true } : r)));
    ref.current.close();
    if (fromView) setTimeout(() => document.getElementById("tcEditToggle")?.focus());
    else document.querySelector(".tc-bar .tc-add-btn")?.focus();
  };
  return (
    <dialog className="tc-dialog" id="tcSettings" ref={ref}>
      <form method="dialog">
        <header><div><span className="kicker">{tr("settings")}</span><h2>{id ? tr(id) : ""}</h2></div><button type="submit" className="primary-button tc-close">{tr("done")}</button></header>
        <div className="tc-dialog-body">
          <p className="tc-note">{card ? (card.sizes.length > 1 ? tr("setHint") : `${tr("fixed")} ${tr("setHint")}`) : ""}</p>
          <div className="tc-sizes" role="radiogroup">
            {card && card.sizes.length > 1 && <span>{tr("size")}</span>}
            {card && card.sizes.length > 1 && [...card.sizes].sort((a, b) => "SMLWX".indexOf(a) - "SMLWX".indexOf(b)).map(s => (
              <button key={s} type="button" role="radio" data-tcsize={s} aria-checked={String(row?.size === s)} className={row?.size === s ? "is-on" : ""} onClick={() => pickSize(s)}>
                <i className="tc-size-ico" style={{ "--w": SIZE[s][0], "--h": SIZE[s][1] }} aria-hidden="true"></i>{tr("s" + s)}
              </button>
            ))}
          </div>
          {Panel ? <div className="tc-extra" key={id}><Panel /></div> : <div className="tc-extra" ref={extra} key="script"></div>}
          <button type="button" className="text-button tc-remove" onClick={remove}>{tr("hide")}</button>
        </div>
      </form>
    </dialog>
  );
}

function Library({ open }) {
  useLang();
  const { layout } = useGrid();
  const ref = useRef(null), list = useRef(null);
  const [heads, setHeads] = useState({});
  const onClose = useRef(() => set({ library: false }));
  // The chips show each card's current accent (the heatmap palette, the frequency habit's colour).
  useLayoutEffect(() => {
    if (!open) return;
    const next = {};
    for (const { id } of CARDS) {
      const h = view()?.querySelector(`[data-card="${id}"] .ll-chip`)?.closest(".ll-head");
      if (h) next[id] = { "--w-solid": h.style.getPropertyValue("--w-solid"), "--w-soft": h.style.getPropertyValue("--w-soft") };
    }
    setHeads(next);
  }, [open]);
  useModal(ref, open, onClose);
  const atEnd = () => { const l = list.current; l?.classList.toggle("is-end", l.scrollTop + l.clientHeight >= l.scrollHeight - 4); };
  useLayoutEffect(() => { if (open && list.current) { list.current.scrollTop = 0; atEnd(); } }, [open]);
  const add = id => {
    const row = snap.layout.find(r => r.id === id);
    saveLayout(snap.layout.filter(r => r !== row).concat({ ...row, hidden: false }), { render: true });
    ref.current.close();
    requestAnimationFrame(() => {
      const el = cardEl(id);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      restart(el, "tc-new", 1600);
    });
  };
  return (
    <dialog className="tc-dialog tc-library" id="tcLibrary" ref={ref}>
      <form method="dialog">
        <header><div><span className="kicker">{tr("libKicker")}</span><h2>{tr("libTitle")}</h2></div><button type="submit" className="primary-button tc-close">{tr("libClose")}</button></header>
        <div className="tc-dialog-body">
          <p className="tc-note">{tr("libHint")}</p>
          <div className="tc-lib-list" ref={list} onScroll={atEnd}>
            {open && layout.map(r => (
              <div key={r.id} className={`tc-lib-item${r.hidden ? "" : " is-added"}`}>
                <div className="ll-head" style={heads[r.id] || undefined}>
                  {heads[r.id] && <Chip id={r.id} />}
                  <span><strong>{tr(r.id)}</strong><small>{tr("d_" + r.id)}</small></span>
                </div>
                <button type="button" className="secondary-button" data-add={r.id} disabled={!r.hidden} onClick={() => add(r.id)}>{r.hidden ? tr("libAdd") : "✓ " + tr("libAdded")}</button>
              </div>
            ))}
          </div>
        </div>
      </form>
    </dialog>
  );
}

// First-run hint until dismissed (or until edit mode is first opened).
function OnboardHint() {
  useLang();
  const { editing } = useGrid();
  const art = useRef(null);
  const gone = onboardDismissed();
  const visible = !gone && view()?.classList.contains("active") && !editing && !document.querySelector(".day-drawer.open");
  useEffect(() => {
    document.documentElement.classList.toggle("tc-onboard-open", Boolean(visible));
    if (visible && art.current && !art.current.firstChild) globalThis.LifeLedgerHairline?.mount(art.current, "layout-edit-hint");
  });
  if (gone) return null;
  return (
    <aside id="tcOnboardHint" className="tc-onboard-hint ll-polished" hidden={!visible} role="note">
      <div className="ll-art" data-art="layout-edit-hint" aria-hidden="true" ref={art}></div>
      <div className="tc-onboard-copy">
        <strong>{tr("onboardStrong")}</strong>
        <p>{tr("onboardBody")}</p>
        <div className="tc-onboard-actions">
          <button type="button" className="secondary-button" data-tc-onboard-library onClick={() => { dismissOnboard(); openLibrary(); }}>{tr("onboardLibrary")}</button>
          <button type="button" className="text-button" data-tc-onboard-dismiss onClick={() => { dismissOnboard(); document.getElementById("tcEditToggle")?.focus({ preventScroll: true }); }}>{tr("onboardDismiss")}</button>
        </div>
      </div>
    </aside>
  );
}
