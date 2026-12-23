// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L } from "../kit/T.jsx";
import { HabitHeaderCopy, HabitList, HabitOverview, HabitTools } from "./HabitLibrary.jsx";

export function HabitsView() {
  return (
    <section className="view habit-library" id="habitsView">
      <header className="view-scroll-header">
        <h2 className="view-large-title" id="habitsScrollTitle"><T k="viewTitles.habits">{"Habits"}</T></h2>
        {" "}
        <span className="view-scroll-sentinel" data-scroll-title-sentinel="" aria-hidden="true"></span>
      </header>
      <header className="habits-view-header">
        <div>
          <HabitHeaderCopy />
        </div>
        {" "}
        <img className="habits-page-art" src="./assets/hairline/habits-library-quiet.svg" alt="" aria-hidden="true" />
        {" "}
        <button className="primary-button" id="addHabitButton">{"＋ Add habit"}</button>
      </header>
      {" "}
      <button className="habit-reminder-card" id="habitReminderCard" type="button">
        <span className="habit-reminder-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
          </svg>
        </span>
        {" "}
        <span className="habit-reminder-copy">
          <small id="habitReminderKicker"><T k="reminder.kicker">{"DAILY RHYTHM"}</T></small>
          <strong id="habitReminderTitle"><T k="reminder.title">{"Daily review reminder"}</T></strong>
          <span id="habitReminderStatus">{"Off"}</span>
        </span>
        {" "}
        <span className="habit-reminder-arrow" aria-hidden="true">{"→"}</span>
      </button>
      {" "}
      <HabitOverview />
      <HabitTools />
      <div className="widget-status-card" id="widgetStatusCard" hidden>
        <div className="widget-status-copy">
          <strong id="widgetStatusTitle"></strong>
          {" "}
          <p id="widgetStatusDesc"></p>
          {" "}
          <small id="widgetStatusState"></small>
        </div>
      </div>
      <div className="habit-settings-table" role="table" aria-label="Habits">
        <div className="habit-settings-header" role="row">
          <span className="habit-col-spacer" aria-hidden="true"></span>
          {" "}
          <span className="habit-col-spacer" aria-hidden="true"></span>
          {" "}
          <span role="columnheader" id="habitColName"><T k="habits.colName">{"Name"}</T></span>
          {" "}
          <span role="columnheader" id="habitColTarget"><T k="habits.colTarget">{"Target"}</T></span>
          {" "}
          <span role="columnheader" id="habitColActive"><T k="habits.colActive">{"Active"}</T></span>
        </div>
        <HabitList />
      </div>
      <form className="habit-inspector-form habit-management-editor" id="habitInspectorForm">
        <header className="habit-editor-heading">
          <span className="kicker" id="habitEditorKicker">{"EDIT HABIT"}</span>
          <h3 id="habitEditorTitle"></h3>
          <p id="habitEditorHelp"></p>
        </header>
        <fieldset className="habit-inspector-group">
          <legend className="inspector-heading" id="habitInspectorBasicsLegend"><L zh="基础" en="Basics" de="Grundlagen">{"Basics"}</L></legend>
          {" "}
          <label className="habit-form-row">
            <span id="habitInspectorNameLabel">{"Name"}</span>
            <input name="name" required placeholder="e.g. Reading" />
          </label>
          {" "}
          <label className="habit-form-row">
            <span id="habitInspectorNoteLabel">{"Note"}</span>
            <textarea name="note" maxLength="500" rows="2" />
          </label>
          {" "}
          <div role="group" aria-labelledby="habitInspectorIconLabel" className="habit-form-row icon-picker-field">
            <span id="habitInspectorIconLabel">{"Icon"}</span>
            <input name="icon" type="hidden" defaultValue="target" />
            <button className="icon-picker-trigger" id="inspectorIconPickerTrigger" type="button">
              <span id="inspectorIconPickerPreview"></span>
              <span id="inspectorIconPickerName">{"Target"}</span>
            </button>
            <div className="icon-picker-popover" id="inspectorIconPickerPopover" hidden></div>
          </div>
          <div role="group" aria-labelledby="habitInspectorColorLabel" className="habit-form-row color-picker-field">
            <span id="habitInspectorColorLabel">{"Color"}</span>
            <input name="color" type="hidden" defaultValue="sage" />
            <div className="color-swatch-row" id="inspectorColorSwatches"></div>
          </div>
        </fieldset>
        <fieldset className="habit-inspector-group">
          <legend className="inspector-heading" id="habitInspectorTrackingLegend"><L zh="追踪" en="Tracking" de="Tracking">{"Tracking"}</L></legend>
          <div className="habit-form-row tracking-mode-segmented" role="group" aria-labelledby="habitInspectorTrackingModeLabel">
            <span id="habitInspectorTrackingModeLabel">{"Mode"}</span>
            {" "}
            <div className="segmented-control">
              <label>
                <input name="trackingMode" type="radio" defaultValue="check" defaultChecked />
                <span id="habitInspectorTrackingCheckLabel">{"Check"}</span>
              </label>
              {" "}
              <label>
                <input name="trackingMode" type="radio" defaultValue="measured" />
                <span id="habitInspectorTrackingMeasuredLabel">{"Measured"}</span>
              </label>
            </div>
          </div>
          {" "}
          <label className="habit-form-row habit-target-row" id="habitInspectorTargetField">
            <span id="habitInspectorTargetLabel">{"Target"}</span>
            <span className="habit-target-inputs">
              <input name="target" type="number" min="1" defaultValue="30" />
              <input name="unit" defaultValue="min" aria-labelledby="habitInspectorUnitLabel" />
              <span className="sr-only" id="habitInspectorUnitLabel">{"Unit"}</span>
            </span>
          </label>
        </fieldset>
        <fieldset className="habit-inspector-group">
          <legend className="inspector-heading" id="habitInspectorScheduleLegend"><L zh="计划" en="Schedule" de="Rhythmus">{"Schedule"}</L></legend>
          {" "}
          <label className="habit-form-row">
            <span id="habitInspectorFrequencyLabel">{"Frequency"}</span>
            <select name="frequency">
              <option value="daily">{"Daily"}</option>
              <option value="weekly">{"Weekly"}</option>
              <option value="monthly">{"Monthly"}</option>
            </select>
          </label>
          {" "}
          <label className="habit-form-row" id="habitInspectorScheduleField">
            <span id="habitInspectorScheduleLabel">{"Time"}</span>
            <input name="scheduleTime" type="time" />
          </label>
          {" "}
          <label className="habit-form-row" id="habitInspectorPeriodTargetField">
            <span id="habitInspectorPeriodTargetLabel">{"Period target"}</span>
            <input name="periodTarget" type="number" min="1" max="31" defaultValue="3" />
            <div id="habitInspectorPeriodStepper"></div>
          </label>
          {" "}
          <label className="habit-form-row">
            <span id="habitInspectorEffectiveDateLabel"><T k="dialog.effectiveDate">{"Effective date"}</T></span>
            <input name="effectiveDate" required type="date" />
          </label>
          {" "}
          <label className="habit-form-row habit-switch-row">
            <span id="habitInspectorCountsLabel"><L zh="计入分数" en="Counts toward score" de="Zählt zur Wertung">{"Counts toward score"}</L></span>
            <input className="desktop-switch" name="countsTowardDaily" type="checkbox" role="switch" />
          </label>
          {" "}
          <label className="habit-form-row habit-switch-row">
            <span id="habitInspectorActiveLabel"><T k="habits.active">{"Active"}</T></span>
            <input className="desktop-switch" name="active" type="checkbox" role="switch" defaultChecked />
          </label>
        </fieldset>
        <div className="habit-streak-calendar" id="habitStreakCalendar" aria-label="Habit streak"></div>
        <div className="habit-inspector-actions">
          <button className="danger-button text-destructive" id="inspectorDeleteHabitButton" type="button">{"Delete"}</button>
          {" "}
          <button className="primary-button" id="inspectorSaveHabitButton" type="submit">{"Save"}</button>
        </div>
      </form>
      {" "}
      <span id="inspectorHabitHeading" hidden></span>
    </section>
  );
}
