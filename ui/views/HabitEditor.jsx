// Habit editing: the "new / edit habit" dialog, the inspector form beside the habit list and the habit
// right-click menu. Both forms edit the same draft (name, look, tracking, schedule) and save it as a habit
// version from the effective date on. Old callers: openHabitDialog(id), populateHabitInspectorForm(id),
// renderHabitSettings(); deleting with undo is ui/habit-edits.js.
/* global habitStreak */
import { pageState } from "../page.js";
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { dataReady, notifyData, readData, updateData, useData } from "../data-store.js";
import { Icon } from "../kit/Icon.jsx";
import { T, useLang } from "../kit/T.jsx";
import { runSubmitButton } from "../kit/submit.js";
import { toggleHabit } from "../today-actions.js";
import { tr, languageText } from "../i18n.js";
import { isoDate, parseDate, countsTowardDaily, periodTargetFor, trackingModeFor, versionFor } from "../../core/model.js";
import { displayHabitName, iconKey } from "../page-language.js";
import { getLog, habitMetaLabel } from "../habit-model.js";
import { deleteHabitFromInspector, deleteHabit } from "../habit-edits.js";
import { renderAll } from "../page-render.js";
import { showToast } from "../toast-store.js";
import { colors, iconLabels, iconCatalog } from "../runtime.js";

const today = () => isoDate(new Date());
const L = (zh, en, de) => languageText(zh, en, de);
const findHabit = id => (id ? readData().habits.find(habit => habit.id === id) : null);
const latest = habit => versionFor(habit, today()) || habit.versions[habit.versions.length - 1];
// Both catalogs are top-level consts of the old page scripts (not window properties): only read them once
// those scripts have run (dataReady()).
const colorKey = key => (dataReady() && colors[key] ? key : "sage");
const iconName = key => (dataReady() && iconCatalog[key] ? key : "target");

function store(initial) {
  let value = initial;
  const listeners = new Set();
  return {
    get: () => value,
    set(next) { value = next; listeners.forEach(listener => listener()); },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}
const useStore = s => useSyncExternalStore(s.subscribe, s.get, s.get);

function versionFromDraft(d) {
  const measured = d.trackingMode === "measured";
  return {
    trackingMode: measured ? "measured" : "check",
    note: String(d.note || "").trim(),
    target: measured ? +d.target : 1,
    unit: measured ? String(d.unit || "").trim() : "",
    frequency: d.frequency,
    scheduleTime: d.scheduleTime || "",
    periodTarget: d.frequency === "daily" ? null : +d.periodTarget,
    weeklyTarget: d.frequency === "weekly" ? +d.periodTarget : null,
    countsTowardDaily: Boolean(d.countsTowardDaily),
    effectiveDate: d.effectiveDate,
  };
}
function writeVersion(habit, version) {
  habit.versions = habit.versions.filter(item => item.effectiveDate !== version.effectiveDate);
  habit.versions.push(version);
}
const frequencyOptions = () => (
  <>
    <option value="daily">{tr("habits.daily")}</option>
    <option value="weekly">{L("每周", "Weekly", "Wöchentlich")}</option>
    <option value="monthly">{L("每月", "Monthly", "Monatlich")}</option>
  </>
);

// ── Dialog ───────────────────────────────────────────────────────────────────────────────────────────────
const BLANK = { name: "", note: "", icon: "target", color: "sage", target: 30, unit: "分钟", trackingMode: "check", frequency: "daily", scheduleTime: "", periodTarget: 3, countsTowardDaily: false, effectiveDate: "" };
const dialog = store({ draft: BLANK, opened: 0, habitId: null });

export function openHabitDialog(id = null) {
  pageState.editingHabitId = id;
  const habit = findHabit(id);
  const v = habit ? latest(habit) : null;
  dialog.set({
    opened: dialog.get().opened + 1,
    habitId: id,
    draft: {
      name: habit?.name || "",
      note: v?.note || "",
      icon: habit ? iconKey(habit) : "target",
      color: habit?.color || "sage",
      target: v?.target || 30,
      unit: v?.unit || "分钟",
      trackingMode: v ? trackingModeFor(v) : "check",
      frequency: v?.frequency || "daily",
      scheduleTime: v?.scheduleTime || String(v?.unit || "").match(/^(\d{1,2}:\d{2})/)?.[1] || "",
      periodTarget: v ? periodTargetFor(v) : 3,
      countsTowardDaily: v ? countsTowardDaily(habit, today()) : true,
      effectiveDate: today(),
    },
  });
}
export function closeHabitDialog() {
  document.querySelector("#habitDialog")?.close();
  pageState.editingHabitId = null;
  // Like the old form.reset(): fields clear, the title and the hidden icon/colour keep their last values.
  const { draft } = dialog.get();
  dialog.set({ ...dialog.get(), draft: { ...BLANK, icon: draft.icon, color: draft.color } });
}

export function HabitDialog() {
  const { draft: d, opened, habitId } = useStore(dialog);
  useData();
  useLang();
  const live = dataReady();
  const [picker, setPicker] = useState("");
  const ref = useRef(null);
  const set = patch => dialog.set({ ...dialog.get(), draft: { ...dialog.get().draft, ...patch } });
  const field = name => ({ name, value: d[name], onChange: event => set({ [name]: event.target.value }) });

  useLayoutEffect(() => {
    if (!opened) return;
    setPicker("");
    if (!ref.current.open) ref.current.showModal();
  }, [opened]);
  // Clicking or tabbing outside a picker closes it; Escape closes the picker first, not the dialog.
  useEffect(() => {
    if (!picker) return undefined;
    const outside = event => { if (!event.target.closest?.(".icon-picker-field, .color-picker-field")) setPicker(""); };
    const escape = event => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      document.querySelector(`#${picker}PickerTrigger`)?.focus({ preventScroll: true });
      setPicker("");
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("keydown", escape, true);
    };
  }, [picker]);

  const habit = live ? findHabit(habitId) : null;
  const measured = d.trackingMode === "measured";
  const icon = iconName(d.icon), color = colorKey(d.color);
  const save = event => {
    event.preventDefault();
    const isEditing = Boolean(pageState.editingHabitId);
    const version = versionFromDraft(d);
    updateData(data => {
      if (isEditing) {
        const h = data.habits.find(item => item.id === pageState.editingHabitId);
        Object.assign(h, { name: d.name, icon: d.icon, color: d.color });
        writeVersion(h, version);
      } else {
        data.habits.push({ id: pageState.createId(), name: d.name, icon: d.icon, color: d.color, active: true, versions: [version] });
      }
    });
    closeHabitDialog();
    renderAll();
    showToast(tr(isEditing ? "habits.updated" : "habits.added"));
  };
  const toggle = key => setPicker(picker === key ? "" : key);
  const choose = patch => { set(patch); setPicker(""); };
  const preview = {
    trackingMode: d.trackingMode, note: d.note.trim(), target: Math.max(1, Number(d.target) || 1), unit: d.unit.trim(),
    frequency: d.frequency, periodTarget: Number(d.periodTarget) || 1, scheduleTime: d.scheduleTime,
  };
  return (
    <dialog id="habitDialog" ref={ref} onCancel={event => { event.preventDefault(); closeHabitDialog(); }}>
      <form method="dialog" id="habitForm" onSubmit={save}>
        <header>
          <div>
            <span className="kicker">{live ? tr("dialog.kicker") : "HABIT VERSION"}</span>
            <h2 id="habitDialogTitle">{live ? (habit ? tr("dialog.editTitle", { habit: displayHabitName(habit) }) : tr("dialog.addTitle")) : "新增习惯"}</h2>
          </div>
          <button className="icon-button close-habit-dialog" type="button" aria-label={live ? tr("dialog.close") : "取消并关闭"} onClick={closeHabitDialog}>{"×"}</button>
        </header>
        <div className="form-grid">
          <label className="full">
            <span id="habitNameLabel"><T k="dialog.name">{"习惯名称"}</T></span>
            <input required placeholder={live ? tr("dialog.namePlaceholder") : "例如：阅读"} {...field("name")} />
          </label>
          {" "}
          <label className="full">
            <span id="habitNoteLabel"><T k="dialog.note">{"备注（可选）"}</T></span>
            <textarea maxLength="500" rows="3" placeholder={live ? tr("dialog.notePlaceholder") : "这项习惯具体意味着什么？"} {...field("note")} />
          </label>
          {" "}
          <div role="group" aria-labelledby="habitIconLabel" className="icon-picker-field">
            <span id="habitIconLabel"><T k="dialog.icon">{"图标"}</T></span>
            <input name="icon" type="hidden" required value={d.icon} />
            <button className="icon-picker-trigger" id="iconPickerTrigger" type="button" aria-expanded={String(picker === "icon")} aria-haspopup="dialog" aria-controls="iconPickerPopover" onClick={() => toggle("icon")}>
              <span id="iconPickerPreview">{live && <Icon name={icon} />}</span>
              <span id="iconPickerName">{live ? iconLabels[pageState.currentLang][icon] : "目标"}</span>
              <b>{"⌄"}</b>
            </button>
            <div className="icon-picker-popover" id="iconPickerPopover" role="dialog" aria-label={live ? tr("dialog.icon") : "选择图标"} hidden={picker !== "icon"}>
              {live && Object.keys(iconCatalog).map(key => (
                <button key={key} type="button" className={`icon-choice ${key === icon ? "selected" : ""}`} data-icon={key} title={iconLabels[pageState.currentLang][key]} onClick={() => choose({ icon: key })}>
                  <Icon name={key} />
                  <span>{iconLabels[pageState.currentLang][key]}</span>
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-labelledby="habitColorLabel" className="color-picker-field">
            <span id="habitColorLabel"><T k="dialog.color">{"强调色"}</T></span>
            <input name="color" type="hidden" value={d.color} />
            <button className="color-picker-trigger" id="colorPickerTrigger" type="button" aria-expanded={String(picker === "color")} aria-haspopup="dialog" aria-controls="colorPickerPopover" onClick={() => toggle("color")}>
              <i id="colorPickerPreview" aria-hidden="true" style={live ? { background: colors[color].solid } : undefined}></i>
              <span id="colorPickerName">{live ? tr(`dialog.colors.${color}`) : "鼠尾草绿"}</span>
              <b>{"⌄"}</b>
            </button>
            <div className="color-picker-popover" id="colorPickerPopover" role="dialog" aria-label={live ? tr("dialog.color") : "选择强调色"} hidden={picker !== "color"}>
              {live && Object.entries(colors).map(([key, value]) => (
                <button key={key} type="button" className={`color-choice ${key === color ? "selected" : ""}`} data-color={key} onClick={() => choose({ color: key })}>
                  <i style={{ "--choice-color": value.solid, "--choice-soft": value.soft }} aria-hidden="true"></i>
                  <span>{tr(`dialog.colors.${key}`)}</span>
                  <b aria-hidden="true">{key === color ? "✓" : ""}</b>
                </button>
              ))}
            </div>
          </div>
          <fieldset className="full tracking-mode-choice">
            <legend id="habitTrackingModeLabel"><T k="dialog.trackingMode">{"打卡方式"}</T></legend>
            {" "}
            <label>
              <input name="trackingMode" type="radio" value="check" checked={!measured} onChange={() => set({ trackingMode: "check" })} />
              <span>
                <strong id="habitTrackingCheckLabel"><T k="dialog.trackingCheck">{"简单打卡"}</T></strong>
                <small id="habitTrackingCheckHelp"><T k="dialog.trackingCheckHelp">{"完成或未完成，不需要数值。"}</T></small>
              </span>
            </label>
            {" "}
            <label>
              <input name="trackingMode" type="radio" value="measured" checked={measured} onChange={() => set({ trackingMode: "measured" })} />
              <span>
                <strong id="habitTrackingMeasuredLabel"><T k="dialog.trackingMeasured">{"带目标值"}</T></strong>
                <small id="habitTrackingMeasuredHelp"><T k="dialog.trackingMeasuredHelp">{"显示目标数值与单位。"}</T></small>
              </span>
            </label>
          </fieldset>
          {" "}
          <label id="habitTargetField" hidden={!measured}>
            <span id="habitTargetLabel"><T k="dialog.target">{"目标值"}</T></span>
            <input type="number" min="1" required={measured} {...field("target")} />
          </label>
          {" "}
          <label id="habitUnitField" hidden={!measured}>
            <span id="habitUnitLabel"><T k="dialog.unit">{"单位"}</T></span>
            <input required={measured} {...field("unit")} />
          </label>
          {" "}
          <label>
            <span id="habitFrequencyLabel"><T k="dialog.frequency">{"统计周期"}</T></span>
            <select {...field("frequency")}>{live ? frequencyOptions() : <><option value="daily">{"每日"}</option><option value="weekly">{"每周"}</option><option value="monthly">{"每月"}</option></>}</select>
          </label>
          {" "}
          <label id="habitScheduleField">
            <span id="habitScheduleLabel"><T k="dialog.schedule">{"具体时间（可选）"}</T></span>
            <input type="time" {...field("scheduleTime")} />
          </label>
          {" "}
          <label id="periodTargetField" style={d.frequency === "daily" ? { display: "none" } : undefined}>
            <span id="habitPeriodTargetLabel"><T k="dialog.periodTarget">{"周期内目标次数"}</T></span>
            <input type="number" min="1" max={d.frequency === "weekly" ? 7 : 31} required={d.frequency !== "daily"} {...field("periodTarget")} />
          </label>
          {" "}
          <label className="full daily-score-choice">
            <input name="countsTowardDaily" type="checkbox" checked={d.countsTowardDaily} onChange={event => set({ countsTowardDaily: event.target.checked })} />
            {" "}
            <span>
              <strong>{live ? tr("dialog.dailyScore") : "计入当天完成度"}</strong>
              <small>{live ? tr("dialog.dailyScoreHelp") : "关闭后仍可每天打卡，但只影响每周或每月的周期达标。"}</small>
            </span>
          </label>
          {" "}
          <div className="habit-live-preview full" id="habitLivePreview" style={{ "--habit-color": live ? colors[color].solid : "#6f8f7d", "--habit-soft": live ? colors[color].soft : "#dbe6dc" }}>
            <span className="habit-icon" id="habitPreviewIcon">{live && <Icon name={icon} />}</span>
            {" "}
            <div>
              <small id="habitPreviewKicker"><T k="dialog.preview">{"即时预览"}</T></small>
              <strong id="habitPreviewName">{live ? d.name.trim() || tr("dialog.previewName") : "新习惯"}</strong>
              <span id="habitPreviewMeta">{live ? habitMetaLabel(preview) : "每日"}</span>
              <p id="habitPreviewNote" hidden={!preview.note}>{preview.note}</p>
            </div>
            {" "}
            <i aria-hidden="true">{"✓"}</i>
          </div>
          {" "}
          <label className="full">
            <span id="habitEffectiveDateLabel"><T k="dialog.effectiveDate">{"生效日期"}</T></span>
            <input required type="date" {...field("effectiveDate")} />
          </label>
        </div>
        <p className="form-hint">{live ? tr("dialog.hint") : "已有习惯的修改会创建新版本，之前的打卡标准保持不变。"}</p>
        <footer>
          <button className="danger-button" id="deleteHabitButton" type="button" hidden={!habit} onClick={() => deleteHabit()}>{live ? tr("dialog.delete") : "删除习惯"}</button>
          {" "}
          <span className="dialog-footer-spacer"></span>
          {" "}
          <button className="secondary-button close-habit-dialog" type="button" onClick={closeHabitDialog}>{live ? tr("dialog.cancel") : "取消"}</button>
          {" "}
          <button className="primary-button" type="submit" id="saveHabit"><T k="dialog.save">{"保存版本"}</T></button>
        </footer>
      </form>
    </dialog>
  );
}

// ── Inspector beside the habit list ──────────────────────────────────────────────────────────────────────
const edits = store(null); // null = showing the saved habit; otherwise the unsaved draft

export function populateHabitInspectorForm() { edits.set(null); }
export function renderHabitSettings() {
  const habits = readData().habits;
  document.querySelector("#habitsView")?.classList.toggle("habits-view--empty", !habits.length);
  if (!habits.some(habit => habit.id === pageState.selectedHabitSettingsId)) pageState.selectedHabitSettingsId = null;
  if (!pageState.selectedHabitSettingsId && habits[0]) {
    pageState.selectedHabitSettingsId = habits[0].id;
    edits.set(null);
  }
  notifyData();
}

function inspectorDraft(habit) {
  const v = latest(habit);
  return {
    name: displayHabitName(habit), note: v?.note || "", icon: iconKey(habit), color: habit.color || "sage",
    target: v?.target || 30, unit: v?.unit || "min", trackingMode: trackingModeFor(v), frequency: v?.frequency || "daily",
    scheduleTime: v?.scheduleTime || "", periodTarget: periodTargetFor(v), countsTowardDaily: countsTowardDaily(habit, today()),
    active: habit.active, effectiveDate: today(),
  };
}
const solidColor = value => (/^#[0-9a-fA-F]{6}$/.test(value) ? value : colors.sage.solid);

function PeriodStepper({ value, onChange }) {
  const valueRef = useRef(null);
  useLayoutEffect(() => {
    const el = valueRef.current;
    if (el && el.textContent !== String(value)) el.textContent = String(value);
  });
  const step = delta => {
    const el = valueRef.current, previous = el.textContent;
    const next = LifeLedgerInteraction.clampStepper((Number(value) || 1) + delta, 1, 7, 1);
    onChange(next);
    LifeLedgerInteraction.rollText(el, String(next), previous);
  };
  return (
    <div className="stepper-chip" role="group" aria-label={tr("dialog.periodTarget")}>
      <button type="button" className="stepper-minus" aria-label="-" onClick={() => step(-1)}><svg viewBox="0 0 24 24"><path d="M5 12h14" /></svg></button>
      <span className="stepper-value" data-stepper-value="" ref={valueRef}></span>
      <button type="button" className="stepper-plus" aria-label="+" onClick={() => step(1)}><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg></button>
    </div>
  );
}

function StreakCalendar({ habitId }) {
  if (!habitId) return null;
  const end = today(), start = parseDate(end);
  start.setDate(start.getDate() - 27);
  const streak = habitStreak(habitId, end);
  return (
    <>
      <p>{L(`${streak} 天连续`, `${streak}-day streak`, `${streak} Tage in Folge`)}</p>
      <div className="habit-streak-grid" aria-hidden="true">
        {Array.from({ length: 28 }, (_, index) => {
          const date = new Date(start);
          date.setDate(start.getDate() + index);
          const key = isoDate(date);
          return <i key={key} className={getLog(key).completed.includes(habitId) ? "done" : ""} style={{ "--cell-i": index }} title={key}></i>;
        })}
      </div>
    </>
  );
}

export function HabitInspector() {
  useData();
  useLang();
  const pending = useStore(edits);
  const [iconOpen, setIconOpen] = useState(null); // null until first toggled: the trigger has no aria-expanded before
  const live = dataReady();
  const habits = live ? readData().habits : [];
  const habit = live ? findHabit(pageState.selectedHabitSettingsId) : null;
  const d = pending || (habit ? inspectorDraft(habit) : { ...BLANK, unit: "min", active: true, countsTowardDaily: false });
  const set = patch => edits.set({ ...d, ...patch });
  const field = name => ({ name, value: d[name], onChange: event => set({ [name]: event.target.value }) });
  const measured = d.trackingMode === "measured";
  const icon = iconName(d.icon), color = colorKey(d.color);
  const label = (id, text) => <span id={id}>{text}</span>;
  const save = event => {
    event.preventDefault();
    if (!pageState.selectedHabitSettingsId) { openHabitDialog(); return; }
    const id = pageState.selectedHabitSettingsId, draft = d;
    void runSubmitButton(document.querySelector("#inspectorSaveHabitButton"), () => {
      if (!findHabit(id)) return;
      updateData(data => {
        const h = data.habits.find(item => item.id === id);
        Object.assign(h, { name: draft.name.trim(), icon: draft.icon, color: draft.color, active: draft.active ?? h.active });
        writeVersion(h, versionFromDraft(draft));
      });
      edits.set(null);
      renderAll();
      showToast(tr("habits.updated"));
    });
  };
  return (
    <form className="habit-inspector-form habit-management-editor" id="habitInspectorForm" hidden={live && !habits.length} onSubmit={save}>
      <header className="habit-editor-heading">
        <span className="kicker" id="habitEditorKicker">{live ? L("习惯设置", "HABIT SETTINGS", "GEWOHNHEIT EINSTELLEN") : "EDIT HABIT"}</span>
        <h3 id="habitEditorTitle">{live ? (habit ? displayHabitName(habit) : L("选择一个习惯", "Choose a habit", "Gewohnheit wählen")) : ""}</h3>
        <p id="habitEditorHelp">{live ? L("频率、目标与备注按生效日期保存；名称、图标和启用状态全局更新。", "Frequency, targets and notes use the effective date. Name, icon and enabled state change globally.", "Häufigkeit, Ziele und Notizen gelten ab dem gewählten Datum. Name, Symbol und Aktivierung ändern sich global.") : ""}</p>
      </header>
      <fieldset className="habit-inspector-group">
        <legend className="inspector-heading" id="habitInspectorBasicsLegend">{live ? L("基础", "Basics", "Grundlagen") : "Basics"}</legend>
        {" "}
        <label className="habit-form-row">
          {label("habitInspectorNameLabel", live ? tr("dialog.name") : "Name")}
          <input required placeholder="e.g. Reading" {...field("name")} />
        </label>
        {" "}
        <label className="habit-form-row">
          {label("habitInspectorNoteLabel", live ? tr("dialog.note") : "Note")}
          <textarea maxLength="500" rows="2" {...field("note")} />
        </label>
        {" "}
        <div role="group" aria-labelledby="habitInspectorIconLabel" className="habit-form-row icon-picker-field">
          {label("habitInspectorIconLabel", live ? tr("dialog.icon") : "Icon")}
          <input name="icon" type="hidden" value={d.icon} />
          <button className="icon-picker-trigger" id="inspectorIconPickerTrigger" type="button" aria-expanded={iconOpen === null ? undefined : String(iconOpen)} onClick={() => setIconOpen(!iconOpen)}>
            <span id="inspectorIconPickerPreview">{live && <Icon name={icon} />}</span>
            <span id="inspectorIconPickerName">{live ? iconLabels[pageState.currentLang][icon] : "Target"}</span>
          </button>
          <div className="icon-picker-popover" id="inspectorIconPickerPopover" hidden={!iconOpen}>
            {live && Object.keys(iconCatalog).map(key => (
              <button key={key} type="button" className={`icon-choice ${key === icon ? "selected" : ""}`} data-icon={key} title={iconLabels[pageState.currentLang][key]}
                onClick={() => { set({ icon: key }); setIconOpen(false); }}>
                <Icon name={key} />
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-labelledby="habitInspectorColorLabel" className="habit-form-row color-picker-field">
          {label("habitInspectorColorLabel", live ? tr("dialog.color") : "Color")}
          <input name="color" type="hidden" value={d.color} />
          <div className="color-swatch-row" id="inspectorColorSwatches">
            {live && Object.keys(colors).map(key => (
              // !important: the swatch must show its own colour whatever the habit row styles around it say.
              <button key={key} type="button" className={`color-swatch ${key === color ? "selected" : ""}`} data-color={key} aria-label={tr(`dialog.colors.${key}`)}
                ref={node => node?.style.setProperty("background-color", solidColor(colors[key].solid), "important")}
                onClick={() => set({ color: key })}></button>
            ))}
          </div>
        </div>
      </fieldset>
      <fieldset className="habit-inspector-group">
        <legend className="inspector-heading" id="habitInspectorTrackingLegend">{live ? L("记录方式", "Tracking", "Erfassung") : "Tracking"}</legend>
        <div className="habit-form-row tracking-mode-segmented" role="group" aria-labelledby="habitInspectorTrackingModeLabel">
          {label("habitInspectorTrackingModeLabel", live ? tr("dialog.trackingMode") : "Mode")}
          {" "}
          <div className="segmented-control">
            <label>
              <input name="trackingMode" type="radio" value="check" checked={!measured} onChange={() => set({ trackingMode: "check" })} />
              {label("habitInspectorTrackingCheckLabel", live ? tr("dialog.trackingCheck") : "Check")}
            </label>
            {" "}
            <label>
              <input name="trackingMode" type="radio" value="measured" checked={measured} onChange={() => set({ trackingMode: "measured" })} />
              {label("habitInspectorTrackingMeasuredLabel", live ? tr("dialog.trackingMeasured") : "Measured")}
            </label>
          </div>
        </div>
        {" "}
        <label className="habit-form-row habit-target-row" id="habitInspectorTargetField" hidden={live && !measured}>
          {label("habitInspectorTargetLabel", live ? tr("dialog.target") : "Target")}
          <span className="habit-target-inputs">
            <input type="number" min="1" {...field("target")} />
            <input aria-labelledby="habitInspectorUnitLabel" {...field("unit")} />
            <span className="sr-only" id="habitInspectorUnitLabel">{live ? tr("dialog.unit") : "Unit"}</span>
          </span>
        </label>
      </fieldset>
      <fieldset className="habit-inspector-group">
        <legend className="inspector-heading" id="habitInspectorScheduleLegend">{live ? L("安排", "Schedule", "Zeitplan") : "Schedule"}</legend>
        {" "}
        <label className="habit-form-row">
          {label("habitInspectorFrequencyLabel", live ? tr("dialog.frequency") : "Frequency")}
          <select {...field("frequency")}>{live ? frequencyOptions() : <><option value="daily">{"Daily"}</option><option value="weekly">{"Weekly"}</option><option value="monthly">{"Monthly"}</option></>}</select>
        </label>
        {" "}
        <label className="habit-form-row" id="habitInspectorScheduleField">
          {label("habitInspectorScheduleLabel", live ? tr("dialog.schedule") : "Time")}
          <input type="time" {...field("scheduleTime")} />
        </label>
        {" "}
        <label className="habit-form-row" id="habitInspectorPeriodTargetField" style={d.frequency === "daily" ? { display: "none" } : undefined}>
          {label("habitInspectorPeriodTargetLabel", live ? tr("dialog.periodTarget") : "Period target")}
          <input type="number" min="1" max="31" {...field("periodTarget")} />
          <div id="habitInspectorPeriodStepper">{live && d.frequency !== "daily" && <PeriodStepper value={d.periodTarget} onChange={value => set({ periodTarget: String(value) })} />}</div>
        </label>
        {" "}
        <label className="habit-form-row">
          {label("habitInspectorEffectiveDateLabel", <T k="dialog.effectiveDate">{"Effective date"}</T>)}
          <input required type="date" {...field("effectiveDate")} />
        </label>
        {" "}
        <label className="habit-form-row habit-switch-row">
          {label("habitInspectorCountsLabel", live ? tr("dialog.dailyScore") : "Counts toward score")}
          <input className="desktop-switch" name="countsTowardDaily" type="checkbox" role="switch" checked={d.countsTowardDaily} onChange={event => set({ countsTowardDaily: event.target.checked })} />
        </label>
        {" "}
        <label className="habit-form-row habit-switch-row">
          {label("habitInspectorActiveLabel", <T k="habits.active">{"Active"}</T>)}
          <input className="desktop-switch" name="active" type="checkbox" role="switch" checked={d.active} onChange={event => set({ active: event.target.checked })} />
        </label>
      </fieldset>
      <div className="habit-streak-calendar" id="habitStreakCalendar" aria-label={live ? L("连续记录", "Habit streak", "Serie") : "Habit streak"}>
        {live && <StreakCalendar habitId={habit?.id} />}
      </div>
      <div className="habit-inspector-actions">
        <button className="danger-button text-destructive" id="inspectorDeleteHabitButton" type="button" onClick={() => deleteHabitFromInspector()}>{live ? tr("dialog.delete") : "Delete"}</button>
        {" "}
        <button className="primary-button" id="inspectorSaveHabitButton" type="submit">{live ? tr("dialog.save") : "Save"}</button>
      </div>
    </form>
  );
}

// ── Right-click menu on a habit ──────────────────────────────────────────────────────────────────────────
const menu = store({ open: false, habitId: "", date: "", x: null, y: null });

export function openHabitContextMenu(event, habitId, date = globalThis.selectedPlanningDate) {
  event.preventDefault();
  menu.set({ open: true, habitId, date, x: event.clientX, y: event.clientY });
}
const closeMenu = () => { if (menu.get().open) menu.set({ ...menu.get(), open: false }); };

function act(action) {
  const { habitId, date } = menu.get();
  const habit = findHabit(habitId);
  closeMenu();
  if (!habit) return;
  if (action === "toggle") toggleHabit(date, habitId);
  else if (action === "edit") {
    if (document.body.dataset.activeView === "habits") {
      pageState.selectedHabitSettingsId = habitId;
      populateHabitInspectorForm(habitId);
      renderHabitSettings();
    } else openHabitDialog(habitId);
  } else if (action === "disable") {
    updateData(data => { const h = data.habits.find(item => item.id === habitId); h.active = !h.active; });
    renderAll();
  } else if (action === "delete") {
    pageState.selectedHabitSettingsId = habitId;
    deleteHabitFromInspector();
  }
}

export function HabitContextMenu() {
  const m = useStore(menu);
  useData();
  useLang();
  const ref = useRef(null);
  const live = dataReady() && m.habitId;
  const habit = live ? findHabit(m.habitId) : null;
  useLayoutEffect(() => { if (m.open) ref.current.querySelector("[data-habit-context]")?.focus(); }, [m]);
  useEffect(() => {
    if (!m.open) return undefined;
    const click = event => { if (!event.target.closest("#habitContextMenu")) closeMenu(); };
    const keys = event => {
      const items = [...ref.current.querySelectorAll("[role='menuitem']")];
      const index = items.indexOf(document.activeElement);
      if (event.key === "Escape") { event.preventDefault(); closeMenu(); }
      if (event.key === "ArrowDown") { event.preventDefault(); items[(index + 1) % items.length]?.focus(); }
      if (event.key === "ArrowUp") { event.preventDefault(); items[(index - 1 + items.length) % items.length]?.focus(); }
    };
    document.addEventListener("click", click);
    document.addEventListener("keydown", keys);
    return () => { document.removeEventListener("click", click); document.removeEventListener("keydown", keys); };
  }, [m.open]);
  const done = live ? getLog(m.date).completed.includes(m.habitId) : false;
  const item = (action, id, text) => <button type="button" role="menuitem" data-habit-context={action} id={id} onClick={() => act(action)}>{text}</button>;
  return (
    <div className="habit-context-menu" id="habitContextMenu" role="menu" hidden={!m.open} ref={ref}
      style={m.x == null ? undefined : { left: `${m.x}px`, top: `${m.y}px` }}>
      {item("toggle", "habitContextToggle", live ? tr(done ? "drawer.undoComplete" : "drawer.markComplete") : "Mark done")}
      {" "}
      {item("edit", "habitContextEdit", live ? tr("habits.editLabel", { habit: displayHabitName(habit || { name: "" }) }) : "Edit")}
      {" "}
      {item("disable", "habitContextDisable", live ? tr(habit?.active ? "habits.inactive" : "habits.active") : "Disable")}
      {" "}
      {item("delete", "habitContextDelete", <T k="dialog.delete">{"Delete"}</T>)}
    </div>
  );
}

Object.assign(globalThis, { openHabitDialog, closeHabitDialog, populateHabitInspectorForm, renderHabitSettings, openHabitContextMenu });
