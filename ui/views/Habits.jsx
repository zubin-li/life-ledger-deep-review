// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
export function HabitsView() {
  return (
    <section className="view habit-library" id="habitsView">
      <header className="view-scroll-header">
        <h2 className="view-large-title" id="habitsScrollTitle">{"Habits"}</h2>
        {" "}
        <span className="view-scroll-sentinel" data-scroll-title-sentinel="" aria-hidden="true"></span>
      </header>
      <header className="habits-view-header">
        <div>
          <span className="kicker" id="habitLibraryKicker">{"YOUR DAILY RHYTHM"}</span>
          <h2 id="habitLibraryTitle">{"Small habits, your own rhythm."}</h2>
          <p className="habits-view-summary" id="habitSummary">{"4 active habits"}</p>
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
          <small id="habitReminderKicker">{"DAILY RHYTHM"}</small>
          <strong id="habitReminderTitle">{"Daily review reminder"}</strong>
          <span id="habitReminderStatus">{"Off"}</span>
        </span>
        {" "}
        <span className="habit-reminder-arrow" aria-hidden="true">{"→"}</span>
      </button>
      {" "}
      <section id="habitLibraryOverview" aria-label="Habit overview"></section>
      <div className="habit-library-tools">
        <div id="habitLibraryFilters" role="group" aria-label="Filter habits">
          <button type="button" className="active" data-habit-filter="all">{"All"}</button>
          <button type="button" data-habit-filter="active">{"Active"}</button>
          <button type="button" data-habit-filter="paused">{"Paused"}</button>
        </div>
        <label className="habit-library-search">
          <span id="habitLibrarySearchLabel">{"Find a habit"}</span>
          <input type="search" id="habitLibrarySearch" />
        </label>
      </div>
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
          <span role="columnheader" id="habitColName">{"Name"}</span>
          {" "}
          <span role="columnheader" id="habitColTarget">{"Target"}</span>
          {" "}
          <span role="columnheader" id="habitColActive">{"Active"}</span>
        </div>
        <div className="habit-settings-list" id="habitSettingsList" role="rowgroup"></div>
      </div>
      <form className="habit-inspector-form habit-management-editor" id="habitInspectorForm">
        <header className="habit-editor-heading">
          <span className="kicker" id="habitEditorKicker">{"EDIT HABIT"}</span>
          <h3 id="habitEditorTitle"></h3>
          <p id="habitEditorHelp"></p>
        </header>
        <fieldset className="habit-inspector-group">
          <legend className="inspector-heading" id="habitInspectorBasicsLegend">{"Basics"}</legend>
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
          <legend className="inspector-heading" id="habitInspectorTrackingLegend">{"Tracking"}</legend>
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
          <legend className="inspector-heading" id="habitInspectorScheduleLegend">{"Schedule"}</legend>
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
            <span id="habitInspectorEffectiveDateLabel">{"Effective date"}</span>
            <input name="effectiveDate" required type="date" />
          </label>
          {" "}
          <label className="habit-form-row habit-switch-row">
            <span id="habitInspectorCountsLabel">{"Counts toward score"}</span>
            <input className="desktop-switch" name="countsTowardDaily" type="checkbox" role="switch" />
          </label>
          {" "}
          <label className="habit-form-row habit-switch-row">
            <span id="habitInspectorActiveLabel">{"Active"}</span>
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
