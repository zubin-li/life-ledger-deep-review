// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { BackupDialog } from "./BackupDialog.jsx";
import { ModeDialog, ProfileDialog, SettingsDialog } from "./SettingsDialogs.jsx";
import { JournalPopout, MoodReasonDialog } from "../views/DailyToolCard.jsx";
import { FocusDialog } from "../views/Focus.jsx";
import { useVoiceView, voiceActions, voiceText } from "../voice-checkin.js";
import { HabitContextMenu, HabitDialog } from "../views/HabitEditor.jsx";
import { T, useLang, Tx } from "../kit/T.jsx";
import { reminderStatus, saveReminder, testReminder, useReminder } from "../reminders.js";
import { useEffect, useState, useSyncExternalStore } from "react";
import { toast, runToastAction, dismissToast } from "../toast-store.js";
import { DayPlanDialogDate, DayPlanTimeline } from "../views/TodayTop.jsx";
import { DayDrawer, DrawerBackdrop } from "../views/DayDrawer.jsx";
import { CloudbaseAuthDialog } from "./CloudbaseAuth.jsx";
import { i18nReady, tr, languageText } from "../i18n.js";
import { saveGoogleCalendarPreferences, connectGoogleCalendar, refreshGoogleCalendar, disconnectGoogleCalendar, calendarView } from "../google-calendar.js";
import { useViewTick } from "../data-store.js";

// Escape and the × buttons close the dialog (preventDefault keeps a cancelled close from firing twice).
function closeDialog(event) {
  event.preventDefault();
  event.currentTarget.closest("dialog").close();
}

function DayPlanDialog() {
  return (
    <dialog className="day-plan-dialog" id="dayPlanDialog" onCancel={closeDialog}>
      <div className="day-plan-dialog-shell">
        <header>
          <div>
            <span className="kicker" id="dayPlanDialogKicker"><T k="todayGoals.kicker">{"DAY PLAN"}</T></span>
            <DayPlanDialogDate />
          </div>
          {" "}
          <Tx as="button" className="icon-button close-day-plan" type="button" aria-label="Close day plan" onClick={closeDialog} attrs={{ "aria-label": "dayPlan.close" }}>{"×"}</Tx>
        </header>
        <div className="day-plan-dialog-body">
          <section>
            <div className="day-plan-dialog-section">
              <span></span>
              <h3 id="dayPlanDialogScheduleTitle"><T k="dayPlan.schedule">{"Schedule"}</T></h3>
            </div>
            <DayPlanTimeline />
          </section>
        </div>
      </div>
    </dialog>
  );
}

// Google Calendar settings. tick 0 = the page before the calendar code first painted it (static defaults).
function CalendarSettingsDialog() {
  const tick = useViewTick("calendarSettings");
  useLang();
  const c = tick ? calendarView() : null;
  const label = (key, fallback) => c ? tr(key) : fallback;
  const busy = name => c?.busy === name;
  const closeLabel = c ? tr("calendarSync.close") : undefined;
  return (
    <dialog className="calendar-settings-dialog" id="calendarSettingsDialog" onCancel={closeDialog}>
      <div className="calendar-settings-shell">
        <header>
          <div>
            <span className="kicker" id="calendarSettingsKicker"><T k="calendarSync.kicker">{"CALENDAR CONNECTION"}</T></span>
            <h2 id="calendarSettingsTitle"><T k="calendarSync.title">{"Google Calendar"}</T></h2>
          </div>
          {" "}
          <button className="icon-button close-calendar-settings" type="button" aria-label={closeLabel || "Close calendar settings"} onClick={closeDialog}>{"×"}</button>
        </header>
        <div className="calendar-settings-body">
          <p className="calendar-privacy-note" id="calendarSettingsIntro"><T k="calendarSync.intro">{"Read-only access. Life Ledger only keeps the title and time needed for your review."}</T></p>
          <section className="calendar-disconnected-state" id="calendarDisconnectedState" hidden={c ? c.connected : undefined}>
            <div className="calendar-connection-illustration" aria-hidden="true">
              <svg viewBox="0 0 48 48">
                <rect x="7" y="10" width="34" height="31" rx="8" />
                <path d="M15 6v8M33 6v8M7 19h34" />
                <path d="m18 30 4 4 9-10" />
              </svg>
            </div>
            <h3 id="calendarConnectTitle"><T k="calendarSync.connectTitle">{"Bring your real schedule into each day."}</T></h3>
            <p id="calendarConnectHelp"><T k="calendarSync.connectHelp">{"Choose the calendars you want to read. Life Ledger never edits or deletes Google Calendar events."}</T></p>
            {" "}
            <button className="primary-button" id="calendarConnectButton" type="button" disabled={busy("connect") && !c.connected} onClick={() => connectGoogleCalendar()}>{busy("connect") && !c.connected ? tr("calendarSync.connecting") : label("calendarSync.connect", "Connect Google Calendar")}</button>
          </section>
          <section className="calendar-connected-state" id="calendarConnectedState" hidden={c ? !c.connected : true}>
            <div className="calendar-connected-summary">
              <span className="calendar-status-dot" aria-hidden="true"></span>
              {" "}
              <div>
                <strong id="calendarConnectedLabel">{c ? tr("calendarSync.connected", { count: c.accounts.length }) : "Calendar connected"}</strong>
                <small id="calendarLastSync">{c?.lastSync}</small>
              </div>
              {" "}
              <button className="secondary-button" id="calendarRefreshButton" type="button" disabled={busy("refresh")} onClick={() => refreshGoogleCalendar()}>{busy("refresh") ? tr("calendarSync.refreshing") : label("calendarSync.refresh", "Refresh")}</button>
            </div>
            <div className="calendar-picker-fieldset">
              <p className="calendar-picker-legend" id="calendarPickerLegend"><T k="calendarSync.choose">{"Calendars to include"}</T></p>
              <div className="calendar-accounts-list" id="calendarAccountsList">{c?.connected ? <CalendarAccounts key={c.synced} accounts={c.accounts} /> : null}</div>
            </div>
            {" "}
            <button className="calendar-add-account" id="calendarAddAccountButton" type="button" hidden={c ? c.accounts.length >= 2 : undefined} disabled={busy("connect") && c.connected} onClick={() => connectGoogleCalendar()}>{busy("connect") && c.connected ? tr("calendarSync.connecting") : label("calendarSync.addAccount", "＋ Add another Google account")}</button>
            {" "}
            <label className="calendar-routine-setting">
              <input key={c?.synced} id="calendarHideRecurring" type="checkbox" defaultChecked={c ? c.hideRecurring : true} />
              {" "}
              <span>
                <strong id="calendarHideRecurringLabel"><T k="calendarSync.hideRecurring">{"Collapse recurring routines"}</T></strong>
                <small id="calendarHideRecurringHelp"><T k="calendarSync.hideRecurringHelp">{"Keep routine events available without letting them dominate the day."}</T></small>
              </span>
            </label>
            {" "}
            <p className={c?.error ? "calendar-settings-status error" : "calendar-settings-status"} id="calendarSettingsStatus" role="status">{c?.status}</p>
          </section>
        </div>
        <footer>
          <span className="dialog-footer-spacer"></span>
          {" "}
          <button className="secondary-button close-calendar-settings" id="calendarSettingsCancel" type="button" onClick={closeDialog}><T k="calendarSync.close">{"Close"}</T></button>
          {" "}
          <button className="primary-button" id="calendarPreferencesSave" type="button" hidden={c ? !c.connected : true} disabled={busy("save")} onClick={() => saveGoogleCalendarPreferences()}>{busy("save") ? tr("calendarSync.saving") : label("calendarSync.save", "Save selection")}</button>
        </footer>
      </div>
    </dialog>
  );
}

function CalendarAccounts({ accounts }) {
  if (!accounts.length) return <p className="calendar-picker-empty">{tr("calendarSync.noCalendars")}</p>;
  return accounts.map(account => {
    const selected = new Set(account.selectedCalendarIds || []);
    const calendars = account.calendars || [];
    return <section key={account.connectionId} className="calendar-account-card" data-connection-id={account.connectionId}>
      <header><div><strong>{account.accountLabel || "Google Calendar"}</strong><small>{account.errorCode ? tr("calendarSync.accountNeedsReconnect") : tr("calendarSync.accountCalendars")}</small></div><button type="button" className="calendar-account-disconnect" aria-label={tr("calendarSync.disconnectAccount")} onClick={() => disconnectGoogleCalendar(account.connectionId)}>×</button></header>
      <div className="calendar-picker-list">{calendars.length ? calendars.map(calendar => <label key={calendar.id} className="calendar-picker-option">
        <input type="checkbox" value={calendar.id} defaultChecked={selected.has(calendar.id)} />
        <i style={{ "--calendar-color": calendar.color || "#6f95c8" }} aria-hidden="true"></i>
        <span><strong>{calendar.name}</strong>{calendar.primary ? <small>{languageText("主日历", "Primary", "Primär")}</small> : null}</span>
      </label>) : <p className="calendar-picker-empty">{account.errorCode ? tr("calendarSync.accountNeedsReconnect") : tr("calendarSync.noCalendars")}</p>}</div>
    </section>;
  });
}

function VoiceReflectionDialog() {
  const v = useVoiceView(), t = voiceText, act = voiceActions();
  const ph = v.phase;
  const orb = ["voice-orb", v.metering && "metering", v.quiet && "quiet", ph === "recording" && "active", ["transcribing", "refining"].includes(ph) && "processing"].filter(Boolean).join(" ");
  return (
    <dialog id="voiceReflectionDialog" onClose={() => act.close?.()} className="voice-reflection-dialog" aria-labelledby="voiceTitle" data-voice-phase={v.enabled ? ph : undefined} onCancel={event => { event.preventDefault(); act.close?.(); }}>
      <div className="voice-dialog-shell">
        <header>
          <div>
            <span className="kicker" id="voiceKicker">{t("kicker")}</span>
            <h2 id="voiceTitle">{t("title")}</h2>
          </div>
          {" "}
          <button className="icon-button" id="voiceClose" type="button" aria-label={t("close")} onClick={() => act.close?.()}>{"×"}</button>
        </header>
        <section className="voice-capture-panel">
          <div className={orb} id="voiceOrb" style={{ "--voice-progress": String(v.progress) }} aria-hidden="true">
            <span className="voice-orb-ring"></span>
            {" "}
            <svg viewBox="0 0 24 24">
              <rect x="8" y="3" width="8" height="12" rx="4" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
            </svg>
            {" "}
            {v.bars.map((height, index) => <i key={index} style={height ? { height: `${height}px` } : undefined}></i>)}
          </div>
          {" "}
          <strong className="voice-time" id="voiceTime">{v.time}</strong>
          {" "}
          <h3 id="voiceStatus" aria-live="polite">{v.status}</h3>
          <p id="voiceHelp">{v.help}</p>
          <p className="voice-error" id="voiceError" role="alert" hidden={!v.error}>{v.error}</p>
          <div className="voice-capture-actions">
            <button className="secondary-button" id="voiceCancel" type="button" hidden={ph === "draft"} onClick={() => act.close?.()}>{t("cancel")}</button>
            {" "}
            <button className="secondary-button" id="voicePause" type="button" hidden={!["recording", "paused"].includes(ph)} onClick={() => act.togglePause?.()}>{t(v.pause)}</button>
            {" "}
            <button className="primary-button" id="voicePrimary" type="button" hidden={!["ready", "recording"].includes(ph)} onClick={() => act.primary?.()}>{t(v.primary)}</button>
            {" "}
            <button className="secondary-button" id="voiceRetry" type="button" hidden={ph !== "error" || !v.hasBlob} onClick={() => act.retry?.()}>{t("retry")}</button>
          </div>
        </section>
        <section className="voice-draft-panel" hidden={ph !== "draft"}>
          <div className="voice-draft-heading">
            <div>
              <span className="kicker" id="voiceDraftKicker">{t("draftKicker")}</span>
              <h3 id="voiceDraftTitle">{t("draftTitle")}</h3>
            </div>
            <small id="voiceAllowance">{v.allowance}</small>
          </div>
          {" "}
          <textarea id="voiceDraft" maxLength="12000" placeholder={t("draftPlaceholder")} value={v.draft} onChange={event => act.setDraft?.(event.target.value)} />
          {" "}
          <details className="voice-transcript" open={v.transcriptOpen} onToggle={event => act.setTranscriptOpen?.(event.currentTarget.open)}>
            <summary id="voiceTranscriptSummary">{t("transcript")}</summary>
            <p id="voiceTranscript">{v.transcript}</p>
          </details>
          <div className="voice-draft-actions">
            <button className="secondary-button" id="voiceAgain" type="button" hidden={ph !== "draft"} onClick={() => act.again?.()}>{t("again")}</button>
            <button className="primary-button" id="voiceSave" type="button" hidden={ph !== "draft"} disabled={v.saving} onClick={() => act.save?.()}>{t(v.saving ? "saving" : "save")}</button>
          </div>
        </section>
      </div>
    </dialog>
  );
}

function ReminderDialog() {
  useLang();
  const current = useReminder();
  const [enabled, setEnabled] = useState(current.enabled);
  const [time, setTime] = useState(current.time);
  useEffect(() => { setEnabled(current.enabled); setTime(current.time); }, [current]);
  const status = reminderStatus(current);
  const close = () => document.querySelector("#reminderDialog")?.close();
  return (
    <dialog id="reminderDialog" className="reminder-dialog">
      <div className="reminder-dialog-content">
        <header>
          <div>
            <span className="kicker" id="reminderKicker"><T k="reminder.kicker">{"DAILY RHYTHM"}</T></span>
            <h2 id="reminderDialogTitle"><T k="reminder.title">{"Daily review reminder"}</T></h2>
          </div>
          <button className="icon-button close-reminder-dialog" type="button" aria-label={i18nReady() ? tr("reminder.close") : "Close"} onClick={close}>{"×"}</button>
        </header>
        <div className="reminder-body">
          <label className="reminder-toggle">
            <input id="reminderEnabled" type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />
            <span>
              <strong id="reminderEnableTitle"><T k="reminder.enable">{"Remind me every day"}</T></strong>
              <small id="reminderEnableHelp"><T k="reminder.enableHelp">{"A quiet prompt to close the day with intention."}</T></small>
            </span>
          </label>
          {" "}
          <label className="reminder-time">
            <span id="reminderTimeLabel"><T k="reminder.time">{"Reminder time"}</T></span>
            <input id="reminderTime" type="time" value={time} onChange={event => setTime(event.target.value)} />
          </label>
          {" "}
          <div className="reminder-status-card">
            <span className={`reminder-status-dot${status.kind ? ` ${status.kind}` : ""}`} aria-hidden="true"></span>
            <div>
              <strong id="reminderStatusTitle">{status.title}</strong>
              <small id="reminderStatusHelp">{status.help}</small>
            </div>
          </div>
          <p className="reminder-caveat" id="reminderCaveat"><T k="reminder.caveat">{"Local preview can remind you while the app is open. Reliable background reminders require the installed PWA and cloud push service."}</T></p>
        </div>
        <footer>
          <button className="secondary-button" id="testReminderButton" type="button" onClick={() => void testReminder()}><T k="reminder.test">{"Send test"}</T></button>
          <span className="dialog-footer-spacer"></span>
          <button className="secondary-button close-reminder-dialog" type="button" id="reminderCancel" onClick={close}><T k="reminder.cancel">{"Cancel"}</T></button>
          <button className="primary-button" id="saveReminderButton" type="button"
            onClick={async () => { if (await saveReminder({ enabled, time })) close(); }}><T k="reminder.save">{"Save reminder"}</T></button>
        </footer>
      </div>
    </dialog>
  );
}

function Celebration() {
  return (
    <div className="celebration" id="celebration" aria-hidden="true">
      <div className="celebration-ring">{"✓"}</div>
      <p id="celebrationText"><T k="celebration">{"今天计入完成度的目标全部完成了。"}</T></p>
    </div>
  );
}

function Toast() {
  const { message, show, actionLabel } = useSyncExternalStore(toast.subscribe, toast.getSnapshot, toast.getSnapshot);
  return (
    <div className={`toast${show ? " show" : ""}${actionLabel ? " has-action" : ""}`} id="toast" role="status" aria-live="polite">
      <span>{"✓"}</span>
      <p>{message}</p>
      <button className="toast-action" id="toastAction" type="button" hidden={!actionLabel} disabled={!actionLabel}
        onClick={event => { event.preventDefault(); runToastAction(); }}
        onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); dismissToast(); } }}>{actionLabel}</button>
    </div>
  );
}

function SubmitLiveRegion() {
  return (
    <div className="sr-only" id="submitLiveRegion" aria-live="polite" aria-atomic="true"></div>
  );
}

export function Overlays() {
  return (
    <>
      <DrawerBackdrop />
      <DayDrawer />
      <DayPlanDialog />
      <CalendarSettingsDialog />
      <HabitDialog />
      <MoodReasonDialog />
      <VoiceReflectionDialog />
      <FocusDialog />
      <ModeDialog />
      <ProfileDialog />
      <JournalPopout />
      <SettingsDialog />
      <BackupDialog />
      <ReminderDialog />
      <CloudbaseAuthDialog />
      <Celebration />
      <Toast />
      <HabitContextMenu />
      <SubmitLiveRegion />
    </>
  );
}
