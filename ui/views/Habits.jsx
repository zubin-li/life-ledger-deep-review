// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, useLang, Tx } from "../kit/T.jsx";
import { openReminderDialog, reminderStatus, useReminder } from "../reminders.js";
import { HabitHeaderCopy, HabitList, HabitOverview, HabitTools } from "./HabitLibrary.jsx";
import { HabitInspector, openHabitDialog } from "./HabitEditor.jsx";
import { i18nReady, tr } from "../i18n.js";

function ReminderCard() {
  useLang();
  const status = reminderStatus(useReminder());
  return (
    <button className={`habit-reminder-card${status.kind ? ` ${status.kind}` : ""}`} id="habitReminderCard" type="button"
      aria-label={i18nReady() ? tr("reminder.title") : undefined} onClick={openReminderDialog}>
      <span className="habit-reminder-icon">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
      </span>
      {" "}
      <span className="habit-reminder-copy">
        <small id="habitReminderKicker"><T k="reminder.kicker">{"DAILY RHYTHM"}</T></small>
        <strong id="habitReminderTitle"><T k="reminder.title">{"Daily review reminder"}</T></strong>
        <span id="habitReminderStatus">{status.card}</span>
      </span>
      {" "}
      <span className="habit-reminder-arrow" aria-hidden="true">{"→"}</span>
    </button>
  );
}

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
        <button className="primary-button" id="addHabitButton" onClick={() => openHabitDialog()}><T k="habits.add">{"＋ Add habit"}</T></button>
      </header>
      {" "}
      <ReminderCard />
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
      <Tx as="div" className="habit-settings-table" role="table" aria-label="Habits" attrs={{ "aria-label": { zh: "习惯列表", en: "Habits", de: "Gewohnheiten" } }}>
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
      </Tx>
      <HabitInspector />
      {" "}
      <span id="inspectorHabitHeading" hidden></span>
    </section>
  );
}
