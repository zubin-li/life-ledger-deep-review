// Habit library (Habits page): header copy, overview counts, filter + search and the habit table rows with
// drag-to-reorder. Data goes through the data API (readData/updateData); labels and the inspector beside
// the list still come from the old page scripts until the habit model moves to core/.
/* global habitMetaLabel */
import { pageState } from "../page.js";
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { cssVars, dataReady, readData, updateData, useData } from "../data-store.js";

const habitList = () => readData().habits;
import { HairlineEmpty } from "../kit/HairlineEmpty.jsx";
import { rollHabitLibraryOverview } from "../review-helpers.js";
import { openHabitContextMenu, openHabitDialog, populateHabitInspectorForm, renderHabitSettings } from "./HabitEditor.jsx";
import { languageText, tr } from "../i18n.js";
import { scheduleLabel, trackingModeFor, versionFor, isoDate } from "../../core/model.js";
import { displayHabitName, iconKey, renderIcon, displayUnit } from "../page-language.js";
import { showToast } from "../toast-store.js";
import { renderAll } from "../page-render.js";
import { frequencyLabel, habitStyle } from "../habit-model.js";
import { moveHabit } from "../habit-edits.js";

const today = () => isoDate(new Date());
const currentVersion = habit => versionFor(habit, today()) || habit.versions[habit.versions.length - 1];

// Filter and search are shared by the tools row and the list, which sit apart on the page. Only these
// components subscribe: the static page around them (converted markup with hidden form inputs that the old
// scripts fill in) must never re-render, or React would reset those inputs to their default values.
let query = { filter: "all", search: "" };
const queryListeners = new Set();
const setQuery = patch => { query = { ...query, ...patch }; queryListeners.forEach(listener => listener()); };
const subscribeQuery = listener => { queryListeners.add(listener); return () => queryListeners.delete(listener); };

function useHabitLibrary() {
  useData();
  const { filter, search } = useSyncExternalStore(subscribeQuery, () => query, () => query);
  return { ready: dataReady(), filter, search, setFilter: value => setQuery({ filter: value }), setSearch: value => setQuery({ search: value }) };
}

export function HabitHeaderCopy() {
  const lib = useHabitLibrary();
  if (!lib.ready) return <>
    <span className="kicker" id="habitLibraryKicker">{"YOUR DAILY RHYTHM"}</span>
    <h2 id="habitLibraryTitle">{"Small habits, your own rhythm."}</h2>
    <p className="habits-view-summary" id="habitSummary">{"4 active habits"}</p>
  </>;
  const active = habitList().filter(habit => habit.active).length;
  return <>
    <span className="kicker" id="habitLibraryKicker">{languageText("把好习惯，养成自己的节奏", "MAKE GOOD HABITS YOUR OWN", "GUTE GEWOHNHEITEN, DEIN RHYTHMUS")}</span>
    <h2 id="habitLibraryTitle">{languageText("一点一点，变成日常。", "Small things, part of your day.", "Kleine Dinge werden Alltag.")}</h2>
    <p className="habits-view-summary" id="habitSummary">{tr("habits.summary", { count: habitList().length, active })}</p>
  </>;
}

export function HabitOverview() {
  const lib = useHabitLibrary();
  const host = useRef(null);
  const ready = lib.ready;
  const stats = ready ? (() => {
    const active = habitList().filter(habit => habit.active);
    const frequency = habit => versionFor(habit, today())?.frequency;
    return [
      [languageText("启用中", "Active", "Aktiv"), active.length, languageText("按自己的节奏", "At your own pace", "Im eigenen Tempo")],
      [languageText("每天的习惯", "Daily habits", "Tägliche Gewohnheiten"), active.filter(h => frequency(h) === "daily").length, languageText("让小事稳定发生", "Make small things steady", "Kleines beständig tun")],
      [languageText("周期习惯", "Periodic habits", "Periodische Gewohnheiten"), active.filter(h => ["weekly", "monthly"].includes(frequency(h))).length, languageText("按周或按月安排", "Weekly or monthly", "Wöchentlich oder monatlich")],
    ];
  })() : [];
  useLayoutEffect(() => { if (ready) rollHabitLibraryOverview(); });
  return (
    <section id="habitLibraryOverview" aria-label={ready ? languageText("习惯概览", "Habit overview", "Gewohnheiten im Überblick") : "Habit overview"} ref={host}>
      {stats.map(([label, value, note]) => <article key={label}><span>{label}</span><strong className="habit-overview-stat">{value}</strong><small>{note}</small></article>)}
    </section>
  );
}

export function HabitTools() {
  const lib = useHabitLibrary();
  const t = (zh, en, de, fallback) => (lib.ready ? languageText(zh, en, de) : fallback);
  const labels = { all: t("全部", "All", "Alle", "All"), active: t("启用中", "Active", "Aktiv", "Active"), paused: t("已暂停", "Paused", "Pausiert", "Paused") };
  return (
    <div className="habit-library-tools">
      <div id="habitLibraryFilters" role="group" aria-label={t("筛选习惯", "Filter habits", "Gewohnheiten filtern", "Filter habits")}>
        {Object.entries(labels).map(([key, label]) => <button key={key} type="button" data-habit-filter={key} className={lib.filter === key ? "active" : undefined}
          aria-pressed={lib.ready ? String(lib.filter === key) : undefined} onClick={() => lib.setFilter(key)}>{label}</button>)}
      </div>
      <label className="habit-library-search">
        <span id="habitLibrarySearchLabel">{t("寻找一个习惯", "Find a habit", "Gewohnheit suchen", "Find a habit")}</span>
        <input type="search" id="habitLibrarySearch" value={lib.search} placeholder={lib.ready ? languageText("搜索习惯", "Search habits", "Gewohnheiten suchen") : undefined}
          onChange={event => lib.setSearch(event.target.value)} />
      </label>
    </div>
  );
}

// pages-art.js copies the habit colour into --w-solid/--w-soft/--accent only once per row element; React keeps
// the element when the colour changes, so the row sets all five itself.
function rowStyle(habit) {
  const vars = cssVars(habitStyle(habit));
  return { ...vars, "--w-solid": vars["--habit-color"], "--w-soft": vars["--habit-soft"], "--accent": vars["--habit-color"] };
}

function HabitRow({ habit, selected, dragging, onHandleDown }) {
  const v = currentVersion(habit);
  const measured = trackingModeFor(v) === "measured";
  const target = measured ? `${v.target}${displayUnit(v.unit) ? ` ${displayUnit(v.unit)}` : ""}` : "";
  const name = displayHabitName(habit);
  const className = ["setting-row habit-settings-row", !habit.active && "disabled", selected && "selected", dragging && "habit-dragging"].filter(Boolean).join(" ");
  const select = () => {
    pageState.selectedHabitSettingsId = habit.id;
    populateHabitInspectorForm(habit.id);
    renderHabitSettings();
    if (matchMedia("(max-width:1100px)").matches) document.getElementById("habitInspectorForm")?.scrollIntoView({ block: "start" });
  };
  const toggle = event => {
    const active = event.target.checked;
    updateData(data => { data.habits.find(item => item.id === habit.id).active = active; });
    showToast(tr(active ? "habits.resumed" : "habits.paused", { habit: name }));
    renderHabitSettings();
  };
  return (
    <article className={className} data-id={habit.id} style={rowStyle(habit)}
      onContextMenu={event => openHabitContextMenu(event.nativeEvent, habit.id, pageState.selectedPlanningDate)}>
      <button className="habit-drag-handle" type="button" data-id={habit.id} aria-label={tr("habits.reorder", { habit: name })}
        onPointerDown={event => onHandleDown(event, habit.id)}
        onKeyDown={event => {
          const direction = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
          if (!direction) return;
          event.preventDefault();
          moveHabit(habit.id, direction);
        }}>
        <span aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>
      </button>
      <span className="habit-icon habit-list-icon" dangerouslySetInnerHTML={{ __html: renderIcon(iconKey(habit)) }} />
      <button className="setting-main habit-settings-main" type="button" data-id={habit.id} onClick={select}>
        <strong>{name}</strong>
        <span>{[frequencyLabel(v), scheduleLabel(v)].filter(Boolean).join(" · ")}</span>
      </button>
      <span className="habit-settings-target">{target}</span>
      <label className="habit-enabled-switch">
        <input className="desktop-switch habit-enabled-toggle" type="checkbox" role="switch" data-id={habit.id} checked={habit.active} aria-label={name} onChange={toggle} />
        <span className="sr-only">{habit.active ? tr("habits.active") : tr("habits.inactive")}</span>
      </label>
    </article>
  );
}

// Pointer drag reorders a preview list; the new order is saved when the pointer is released.
function useHabitDrag(list) {
  const [drag, setDrag] = useState(null);
  useEffect(() => {
    if (!drag) return;
    const move = event => {
      if (event.pointerId !== drag.pointerId) return;
      event.preventDefault();
      if (event.clientY < 76) window.scrollBy(0, -14);
      else if (event.clientY > window.innerHeight - 76) window.scrollBy(0, 14);
      const row = list.current?.querySelector(`.setting-row[data-id="${CSS.escape(drag.id)}"]`);
      if (row) row.style.pointerEvents = "none";
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(".setting-row");
      if (row) row.style.pointerEvents = "";
      if (!target || target === row || target.parentElement !== list.current) return;
      const after = event.clientY > target.getBoundingClientRect().top + target.offsetHeight / 2;
      setDrag(current => {
        const order = current.order.filter(id => id !== current.id);
        order.splice(order.indexOf(target.dataset.id) + (after ? 1 : 0), 0, current.id);
        return order.join() === current.order.join() ? current : { ...current, order, moved: true };
      });
    };
    const finish = event => {
      if (event.pointerId !== drag.pointerId) return;
      document.body.classList.remove("habit-is-dragging");
      setDrag(null);
      if (!drag.moved) return;
      updateData(data => {
        const byId = new Map(data.habits.map(habit => [habit.id, habit]));
        const moved = new Set(drag.order);
        data.habits = [...drag.order.map(id => byId.get(id)).filter(Boolean), ...data.habits.filter(habit => !moved.has(habit.id))];
      });
      renderAll();
      showToast(tr("habits.moved"));
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
    };
  }, [drag, list]);
  const start = (event, id, visibleIds) => {
    if (event.button !== 0 || drag) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    document.body.classList.add("habit-is-dragging");
    setDrag({ id, pointerId: event.pointerId, order: visibleIds, moved: false });
  };
  return [drag, start];
}

export function HabitList() {
  const lib = useHabitLibrary();
  const list = useRef(null);
  const [drag, startDrag] = useHabitDrag(list);
  if (!lib.ready) return <div className="habit-settings-list" id="habitSettingsList" role="rowgroup" ref={list}></div>;
  if (!habitList().length) {
    return <div className="habit-settings-list" id="habitSettingsList" role="rowgroup" ref={list}>
      <div className="habit-library-empty ll-polished">
        <HairlineEmpty asset="./assets/hairline/empty-habits.svg" title={tr("habits.emptyTitle")} help={tr("habits.emptyHelp")} />
        <button type="button" className="primary-button" id="habitEmptyAddFirst" onClick={() => openHabitDialog()}>
          {languageText("添加第一个习惯", "Add your first habit", "Erste Gewohnheit anlegen")}
        </button>
      </div>
    </div>;
  }
  const needle = lib.search.toLocaleLowerCase();
  let visible = habitList().filter(habit => (lib.filter === "all" || (lib.filter === "active" ? habit.active : !habit.active))
    && displayHabitName(habit).toLocaleLowerCase().includes(needle));
  if (drag) {
    const byId = new Map(visible.map(habit => [habit.id, habit]));
    visible = drag.order.map(id => byId.get(id)).filter(Boolean);
  }
  const visibleIds = visible.map(habit => habit.id);
  return (
    <div className="habit-settings-list" id="habitSettingsList" role="rowgroup" ref={list}>
      {visible.length ? visible.map(habit => <HabitRow key={habit.id} habit={habit} selected={habit.id === pageState.selectedHabitSettingsId}
        dragging={drag?.id === habit.id} onHandleDown={(event, id) => startDrag(event, id, visibleIds)} />)
        : <div className="habit-filter-quiet ll-polished" role="status">
          <HairlineEmpty asset="./assets/hairline/search-empty.svg" title={languageText("没有匹配的习惯", "No matching habits", "Keine passende Gewohnheit")}
            help={languageText("试试其他筛选或清空搜索。", "Try another filter or clear search.", "Anderen Filter wählen oder Suche leeren.")} />
        </div>}
    </div>
  );
}
