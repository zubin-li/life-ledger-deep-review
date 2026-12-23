// Converted 1:1 from the static markup of public/index.html (2026-12-23); the DOM is identical, so the
// existing styles and page scripts keep working while each part becomes a live React component.
import { T, L } from "../kit/T.jsx";
function DrawerBackdrop() {
  return (
    <div className="drawer-backdrop" id="drawerBackdrop"></div>
  );
}

function DayDrawer() {
  return (
    <aside className="day-drawer" id="dayDrawer" aria-hidden="true">
      <header>
        <div>
          <span className="kicker" id="drawerWeekday">{"SUNDAY"}</span>
          <h2 id="drawerDate">{"6月28日"}</h2>
        </div>
        {" "}
        <button className="icon-button" id="closeDrawer" aria-label="关闭">{"×"}</button>
      </header>
      <div className="drawer-content">
        <p className="drawer-future-notice" id="drawerFutureNotice" hidden></p>
        <section>
          <div className="drawer-section-title">
            <h3>{"今日目标"}</h3>
            <span id="drawerProgress">{"0 / 4"}</span>
          </div>
          <div className="drawer-habits" id="drawerHabits"></div>
        </section>
        <section className="drawer-schedule-section">
          <div className="drawer-section-title">
            <h3 id="drawerScheduleTitle"><T k="dayPlan.schedule">{"日程安排"}</T></h3>
            <span id="drawerScheduleCount">{"0 项"}</span>
          </div>
          <div className="drawer-schedule-list" id="drawerScheduleList"></div>
        </section>
        <section>
          <div className="drawer-section-title">
            <h3>{"今日心情"}</h3>
          </div>
          <div className="mood-options compact" id="drawerMood">
            <button data-mood="很好">
              <span>{"☀"}</span>
              {"很好"}
            </button>
            {" "}
            <button data-mood="平静">
              <span className="mood-option-icon mood-calm">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 4C10.4 4.5 4.3 9.8 4 19c7.1.8 14.7-3.1 16-15Z" />
                  <path d="M4 21c3.4-7.5 8-11.8 14.4-16" />
                </svg>
              </span>
              {"平静"}
            </button>
            {" "}
            <button data-mood="低落">
              <span>{"☂"}</span>
              {"低落"}
            </button>
          </div>
          {" "}
          <button className="mood-reason-summary drawer-mood-reason" id="drawerMoodReason" type="button" hidden></button>
          {" "}
          <div className="drawer-memory-photos" id="drawerMemoryPhotos" hidden></div>
          {" "}
          <button className="drawer-memory-edit" id="drawerMemoryEdit" type="button" hidden>{"照片与原因"}</button>
        </section>
        <section>
          <label className="drawer-section-title" htmlFor="dayNote">
            <h3>{"日记与事件"}</h3>
            <span>{"Markdown"}</span>
          </label>
          {" "}
          <textarea id="dayNote" placeholder="今天发生了什么？推进了什么？有什么值得记住？" />
        </section>
      </div>
      <footer>
        <span id="saveState">{"修改将自动保存"}</span>
        <button className="primary-button" id="completeDay">{"完成记录"}</button>
      </footer>
    </aside>
  );
}

function DayPlanDialog() {
  return (
    <dialog className="day-plan-dialog" id="dayPlanDialog">
      <div className="day-plan-dialog-shell">
        <header>
          <div>
            <span className="kicker" id="dayPlanDialogKicker"><T k="todayGoals.kicker">{"DAY PLAN"}</T></span>
            <h2 id="dayPlanDialogDate">{"August 25 · Tuesday"}</h2>
          </div>
          {" "}
          <button className="icon-button close-day-plan" type="button" aria-label="Close day plan">{"×"}</button>
        </header>
        <div className="day-plan-dialog-body">
          <section>
            <div className="day-plan-dialog-section">
              <span></span>
              <h3 id="dayPlanDialogScheduleTitle"><T k="dayPlan.schedule">{"Schedule"}</T></h3>
            </div>
            <div className="day-plan-timeline" id="dayPlanTimeline"></div>
          </section>
        </div>
      </div>
    </dialog>
  );
}

function CalendarSettingsDialog() {
  return (
    <dialog className="calendar-settings-dialog" id="calendarSettingsDialog">
      <div className="calendar-settings-shell">
        <header>
          <div>
            <span className="kicker" id="calendarSettingsKicker"><T k="calendarSync.kicker">{"CALENDAR CONNECTION"}</T></span>
            <h2 id="calendarSettingsTitle"><T k="calendarSync.title">{"Google Calendar"}</T></h2>
          </div>
          {" "}
          <button className="icon-button close-calendar-settings" type="button" aria-label="Close calendar settings">{"×"}</button>
        </header>
        <div className="calendar-settings-body">
          <p className="calendar-privacy-note" id="calendarSettingsIntro"><T k="calendarSync.intro">{"Read-only access. Life Ledger only keeps the title and time needed for your review."}</T></p>
          <section className="calendar-disconnected-state" id="calendarDisconnectedState">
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
            <button className="primary-button" id="calendarConnectButton" type="button">{"Connect Google Calendar"}</button>
          </section>
          <section className="calendar-connected-state" id="calendarConnectedState" hidden>
            <div className="calendar-connected-summary">
              <span className="calendar-status-dot" aria-hidden="true"></span>
              {" "}
              <div>
                <strong id="calendarConnectedLabel">{"Calendar connected"}</strong>
                <small id="calendarLastSync"></small>
              </div>
              {" "}
              <button className="secondary-button" id="calendarRefreshButton" type="button">{"Refresh"}</button>
            </div>
            <div className="calendar-picker-fieldset">
              <p className="calendar-picker-legend" id="calendarPickerLegend"><T k="calendarSync.choose">{"Calendars to include"}</T></p>
              <div className="calendar-accounts-list" id="calendarAccountsList"></div>
            </div>
            {" "}
            <button className="calendar-add-account" id="calendarAddAccountButton" type="button">{"＋ Add another Google account"}</button>
            {" "}
            <label className="calendar-routine-setting">
              <input id="calendarHideRecurring" type="checkbox" defaultChecked />
              {" "}
              <span>
                <strong id="calendarHideRecurringLabel"><T k="calendarSync.hideRecurring">{"Collapse recurring routines"}</T></strong>
                <small id="calendarHideRecurringHelp"><T k="calendarSync.hideRecurringHelp">{"Keep routine events available without letting them dominate the day."}</T></small>
              </span>
            </label>
            {" "}
            <p className="calendar-settings-status" id="calendarSettingsStatus" role="status"></p>
          </section>
        </div>
        <footer>
          <span className="dialog-footer-spacer"></span>
          {" "}
          <button className="secondary-button close-calendar-settings" id="calendarSettingsCancel" type="button"><T k="calendarSync.close">{"Close"}</T></button>
          {" "}
          <button className="primary-button" id="calendarPreferencesSave" type="button" hidden>{"Save selection"}</button>
        </footer>
      </div>
    </dialog>
  );
}

function HabitDialog() {
  return (
    <dialog id="habitDialog">
      <form method="dialog" id="habitForm">
        <header>
          <div>
            <span className="kicker">{"HABIT VERSION"}</span>
            <h2 id="habitDialogTitle">{"新增习惯"}</h2>
          </div>
          <button className="icon-button close-habit-dialog" type="button" aria-label="取消并关闭">{"×"}</button>
        </header>
        <div className="form-grid">
          <label className="full">
            <span id="habitNameLabel"><T k="dialog.name">{"习惯名称"}</T></span>
            <input name="name" required placeholder="例如：阅读" />
          </label>
          {" "}
          <label className="full">
            <span id="habitNoteLabel"><T k="dialog.note">{"备注（可选）"}</T></span>
            <textarea name="note" maxLength="500" rows="3" placeholder="这项习惯具体意味着什么？" />
          </label>
          {" "}
          <div role="group" aria-labelledby="habitIconLabel" className="icon-picker-field">
            <span id="habitIconLabel"><T k="dialog.icon">{"图标"}</T></span>
            <input name="icon" type="hidden" required defaultValue="target" />
            <button className="icon-picker-trigger" id="iconPickerTrigger" type="button" aria-expanded="false" aria-haspopup="dialog" aria-controls="iconPickerPopover">
              <span id="iconPickerPreview"></span>
              <span id="iconPickerName">{"目标"}</span>
              <b>{"⌄"}</b>
            </button>
            <div className="icon-picker-popover" id="iconPickerPopover" role="dialog" aria-label="选择图标" hidden></div>
          </div>
          <div role="group" aria-labelledby="habitColorLabel" className="color-picker-field">
            <span id="habitColorLabel"><T k="dialog.color">{"强调色"}</T></span>
            <input name="color" type="hidden" defaultValue="sage" />
            <button className="color-picker-trigger" id="colorPickerTrigger" type="button" aria-expanded="false" aria-haspopup="dialog" aria-controls="colorPickerPopover">
              <i id="colorPickerPreview" aria-hidden="true"></i>
              <span id="colorPickerName">{"鼠尾草绿"}</span>
              <b>{"⌄"}</b>
            </button>
            <div className="color-picker-popover" id="colorPickerPopover" role="dialog" aria-label="选择强调色" hidden></div>
          </div>
          <fieldset className="full tracking-mode-choice">
            <legend id="habitTrackingModeLabel"><T k="dialog.trackingMode">{"打卡方式"}</T></legend>
            {" "}
            <label>
              <input name="trackingMode" type="radio" defaultValue="check" defaultChecked />
              <span>
                <strong id="habitTrackingCheckLabel"><T k="dialog.trackingCheck">{"简单打卡"}</T></strong>
                <small id="habitTrackingCheckHelp"><T k="dialog.trackingCheckHelp">{"完成或未完成，不需要数值。"}</T></small>
              </span>
            </label>
            {" "}
            <label>
              <input name="trackingMode" type="radio" defaultValue="measured" />
              <span>
                <strong id="habitTrackingMeasuredLabel"><T k="dialog.trackingMeasured">{"带目标值"}</T></strong>
                <small id="habitTrackingMeasuredHelp"><T k="dialog.trackingMeasuredHelp">{"显示目标数值与单位。"}</T></small>
              </span>
            </label>
          </fieldset>
          {" "}
          <label id="habitTargetField">
            <span id="habitTargetLabel"><T k="dialog.target">{"目标值"}</T></span>
            <input name="target" type="number" min="1" defaultValue="30" />
          </label>
          {" "}
          <label id="habitUnitField">
            <span id="habitUnitLabel"><T k="dialog.unit">{"单位"}</T></span>
            <input name="unit" defaultValue="分钟" />
          </label>
          {" "}
          <label>
            <span id="habitFrequencyLabel"><T k="dialog.frequency">{"统计周期"}</T></span>
            <select name="frequency">
              <option value="daily">{"每日"}</option>
              <option value="weekly">{"每周"}</option>
              <option value="monthly">{"每月"}</option>
            </select>
          </label>
          {" "}
          <label id="habitScheduleField">
            <span id="habitScheduleLabel"><T k="dialog.schedule">{"具体时间（可选）"}</T></span>
            <input name="scheduleTime" type="time" />
          </label>
          {" "}
          <label id="periodTargetField">
            <span id="habitPeriodTargetLabel"><T k="dialog.periodTarget">{"周期内目标次数"}</T></span>
            <input name="periodTarget" type="number" min="1" max="31" defaultValue="3" />
          </label>
          {" "}
          <label className="full daily-score-choice">
            <input name="countsTowardDaily" type="checkbox" />
            {" "}
            <span>
              <strong>{"计入当天完成度"}</strong>
              <small>{"关闭后仍可每天打卡，但只影响每周或每月的周期达标。"}</small>
            </span>
          </label>
          {" "}
          <div className="habit-live-preview full" id="habitLivePreview" style={{ "--habit-color": "#6f8f7d", "--habit-soft": "#dbe6dc" }}>
            <span className="habit-icon" id="habitPreviewIcon"></span>
            {" "}
            <div>
              <small id="habitPreviewKicker"><T k="dialog.preview">{"即时预览"}</T></small>
              <strong id="habitPreviewName">{"新习惯"}</strong>
              <span id="habitPreviewMeta">{"每日"}</span>
              <p id="habitPreviewNote" hidden></p>
            </div>
            {" "}
            <i aria-hidden="true">{"✓"}</i>
          </div>
          {" "}
          <label className="full">
            <span id="habitEffectiveDateLabel"><T k="dialog.effectiveDate">{"生效日期"}</T></span>
            <input name="effectiveDate" required type="date" />
          </label>
        </div>
        <p className="form-hint">{"已有习惯的修改会创建新版本，之前的打卡标准保持不变。"}</p>
        <footer>
          <button className="danger-button" id="deleteHabitButton" type="button">{"删除习惯"}</button>
          {" "}
          <span className="dialog-footer-spacer"></span>
          {" "}
          <button className="secondary-button close-habit-dialog" type="button">{"取消"}</button>
          {" "}
          <button className="primary-button" type="submit" id="saveHabit"><T k="dialog.save">{"保存版本"}</T></button>
        </footer>
      </form>
    </dialog>
  );
}

function MoodReasonDialog() {
  return (
    <dialog id="moodReasonDialog" className="mood-reason-dialog">
      <form method="dialog" id="moodReasonForm">
        <header>
          <div>
            <span className="kicker" id="moodReasonKicker"><T k="moodReason.kicker">{"MOOD NOTE"}</T></span>
            <h2 id="moodReasonTitle">{"为什么今天感觉很好？"}</h2>
          </div>
          <button className="icon-button close-mood-reason" type="button" aria-label="关闭">{"×"}</button>
        </header>
        <div className="mood-reason-body">
          <div className="mood-reason-selection">
            <span id="moodReasonIcon" aria-hidden="true">{"☀"}</span>
            <div>
              <strong id="moodReasonMood">{"很好"}</strong>
              <small id="moodReasonDate"></small>
            </div>
          </div>
          <p id="moodReasonHelp"><T k="moodReason.help">{"这完全是可选的。留下一句话，未来回看时会更容易理解这一天。"}</T></p>
          {" "}
          <label htmlFor="moodReasonText">
            <span id="moodReasonLabel"><T k="moodReason.label">{"今天为什么会有这样的感受？"}</T></span>
            <textarea id="moodReasonText" maxLength="800" placeholder="例如：完成了一件拖了很久的事情……" />
          </label>
          {" "}
          <section className="mood-photo-section" id="moodPhotoSection" hidden>
            <div className="mood-photo-heading">
              <div>
                <strong id="moodPhotoTitle">{"照片记忆"}</strong>
                <small id="moodPhotoHelp">{"为这一天留下最多三张私人照片。"}</small>
              </div>
              <span id="moodPhotoCount">{"0 / 3"}</span>
            </div>
            <div className="mood-photo-list" id="moodPhotoList"></div>
            {" "}
            <button className="mood-photo-add" id="moodPhotoAdd" type="button">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="5" width="18" height="15" rx="3" />
                <circle cx="9" cy="11" r="2" />
                <path d="m5 18 5-4 3 2 3-3 3 5" />
              </svg>
              <span>{"添加照片"}</span>
            </button>
            {" "}
            <input id="moodPhotoInput" type="file" accept="image/*" hidden />
            {" "}
            <p className="mood-photo-status" id="moodPhotoStatus" role="status" hidden></p>
          </section>
        </div>
        <footer>
          <button className="secondary-button close-mood-reason" id="skipMoodReason" type="button"><T k="moodReason.skip">{"暂不记录"}</T></button>
          <button className="primary-button" id="saveMoodReason" type="submit"><T k="moodReason.save">{"保存原因"}</T></button>
        </footer>
      </form>
    </dialog>
  );
}

function VoiceReflectionDialog() {
  return (
    <dialog id="voiceReflectionDialog" className="voice-reflection-dialog" aria-labelledby="voiceTitle">
      <div className="voice-dialog-shell">
        <header>
          <div>
            <span className="kicker" id="voiceKicker">{"VOICE REFLECTION"}</span>
            <h2 id="voiceTitle">{"Speak freely. Keep what matters."}</h2>
          </div>
          {" "}
          <button className="icon-button" id="voiceClose" type="button" aria-label="Close voice reflection">{"×"}</button>
        </header>
        <section className="voice-capture-panel">
          <div className="voice-orb" id="voiceOrb" style={{ "--voice-progress": "0" }} aria-hidden="true">
            <span className="voice-orb-ring"></span>
            {" "}
            <svg viewBox="0 0 24 24">
              <rect x="8" y="3" width="8" height="12" rx="4" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
            </svg>
            {" "}
            <i></i>
            <i></i>
            <i></i>
            <i></i>
            <i></i>
          </div>
          {" "}
          <strong className="voice-time" id="voiceTime">{"00:00"}</strong>
          {" "}
          <h3 id="voiceStatus" aria-live="polite">{"Ready when you are"}</h3>
          <p id="voiceHelp">{"Up to 10 minutes. Your audio is discarded after processing."}</p>
          <p className="voice-error" id="voiceError" role="alert" hidden></p>
          <div className="voice-capture-actions">
            <button className="secondary-button" id="voiceCancel" type="button">{"Cancel"}</button>
            {" "}
            <button className="secondary-button" id="voicePause" type="button" hidden>{"Pause"}</button>
            {" "}
            <button className="primary-button" id="voicePrimary" type="button">{"Start recording"}</button>
            {" "}
            <button className="secondary-button" id="voiceRetry" type="button" hidden>{"Try again"}</button>
          </div>
        </section>
        <section className="voice-draft-panel" hidden>
          <div className="voice-draft-heading">
            <div>
              <span className="kicker" id="voiceDraftKicker">{"YOUR DRAFT"}</span>
              <h3 id="voiceDraftTitle">{"A clearer version of your day"}</h3>
            </div>
            <small id="voiceAllowance"></small>
          </div>
          {" "}
          <textarea id="voiceDraft" maxLength="12000" placeholder="Your refined reflection will appear here." />
          {" "}
          <details className="voice-transcript">
            <summary id="voiceTranscriptSummary">{"View original transcript"}</summary>
            <p id="voiceTranscript"></p>
          </details>
          <div className="voice-draft-actions">
            <button className="secondary-button" id="voiceAgain" type="button">{"Record again"}</button>
            <button className="primary-button" id="voiceSave" type="button">{"Add to today’s reflection"}</button>
          </div>
        </section>
      </div>
    </dialog>
  );
}

function FocusDialog() {
  return (
    <dialog id="focusDialog" className="focus-dialog">
      <div className="focus-dialog-content">
        <header>
          <div>
            <span className="kicker" id="focusDialogKicker"><T k="focus.dialogKicker">{"FOCUS TIMER"}</T></span>
            <h2 id="focusDialogTitle"><T k="focus.dialogTitle">{"Make this time count."}</T></h2>
          </div>
          {" "}
          <button className="icon-button close-focus-dialog" type="button" aria-label="Close focus timer">{"×"}</button>
        </header>
        <div className="focus-dialog-body">
          <div className="focus-clock" id="focusClock" style={{ "--focus-progress": "0" }}>
            <svg viewBox="0 0 260 260" aria-hidden="true">
              <circle className="focus-clock-track" cx="130" cy="130" r="114" />
              <circle className="focus-clock-progress" id="focusProgressCircle" cx="130" cy="130" r="114" />
            </svg>
            <div className="focus-clock-copy">
              <span id="focusPhase">{"Focus"}</span>
              <strong id="focusTime">{"25:00"}</strong>
              <small id="focusCurrentLabel">{"Ready when you are"}</small>
            </div>
          </div>
          <section className="focus-setup" id="focusSetup">
            <label>
              <span id="focusCustomLabelText"><T k="focus.customLabel">{"Focus topic"}</T></span>
              <input id="focusCustomLabel" list="focusTopicSuggestions" maxLength="100" placeholder="What deserves your attention?" />
              <datalist id="focusTopicSuggestions"></datalist>
            </label>
            {" "}
            <div className="focus-preset-group" id="focusPresetGroup" role="group" aria-label="Timer length">
              <button className="active" type="button" data-focus-preset="classic">
                <strong>{"25"}</strong>
                <small>{"+ 5"}</small>
              </button>
              {" "}
              <button type="button" data-focus-preset="deep">
                <strong>{"50"}</strong>
                <small>{"+ 10"}</small>
              </button>
              {" "}
              <button type="button" data-focus-preset="custom">
                <strong>{"•••"}</strong>
                <small id="focusCustomPresetLabel"><T k="focus.custom">{"Custom"}</T></small>
              </button>
            </div>
            <div className="focus-custom-fields" id="focusCustomFields" hidden>
              <label>
                <span id="focusMinutesLabel"><T k="focus.focusMinutes">{"Focus minutes"}</T></span>
                <input id="focusMinutes" type="number" min="1" max="180" defaultValue="25" />
              </label>
              {" "}
              <label>
                <span id="focusBreakMinutesLabel"><T k="focus.breakMinutes">{"Break minutes"}</T></span>
                <input id="focusBreakMinutes" type="number" min="1" max="60" defaultValue="5" />
              </label>
            </div>
            <div className="focus-options">
              <label>
                <input id="focusSound" type="checkbox" defaultChecked />
                <span id="focusSoundLabel"><T k="focus.sound">{"Sound"}</T></span>
              </label>
              {" "}
              <label>
                <input id="focusNotify" type="checkbox" defaultChecked />
                <span id="focusNotifyLabel"><T k="focus.notify">{"Notification"}</T></span>
              </label>
              {" "}
              <label>
                <input id="focusWakeLock" type="checkbox" defaultChecked />
                <span id="focusWakeLockLabel"><T k="focus.wakeLock">{"Keep screen awake"}</T></span>
              </label>
            </div>
          </section>
          <div className="focus-actions" id="focusActions">
            <button className="primary-button" id="focusPrimary" type="button">{"Start focus"}</button>
            {" "}
            <button className="secondary-button" id="focusFinish" type="button" hidden>{"Finish now"}</button>
            {" "}
            <button className="text-button focus-interrupt" id="focusInterrupt" type="button" hidden>{"End session"}</button>
            {" "}
            <button className="text-button" id="focusSkipBreak" type="button" hidden>{"Skip break"}</button>
          </div>
          <p className="focus-caveat" id="focusCaveat"><T k="focus.caveat">{"The timer stays accurate when this tab is in the background. Completed sessions become part of your review."}</T></p>
        </div>
      </div>
    </dialog>
  );
}

function ModeDialog() {
  return (
    <dialog id="modeDialog" className="settings-dialog profile-dialog mode-dialog" aria-labelledby="modeDialogTitle">
      <form method="dialog" className="settings-form" id="modeForm">
        <header>
          <h2 id="modeDialogTitle">{"切换到同步模式"}</h2>
          <button className="icon-button close-settings" type="submit" value="cancel" aria-label="关闭">{"×"}</button>
        </header>
        <p className="mode-intro" id="modeIntro"></p>
        {" "}
        <label className="profile-name-field" id="modeUrlField">
          <span id="modeUrlLabel"><L zh="你的云端地址" en="Your cloud address" de="Deine Cloud-Adresse">{"你的云端地址"}</L></span>
          <input id="modeUrl" type="url" inputMode="url" autoComplete="url" spellCheck="false" placeholder="https://your-life-ledger.pages.dev" />
        </label>
        {" "}
        <p className="profile-feedback" id="modeFeedback" role="status"></p>
        <p className="mode-note" id="modeNote"></p>
        <footer className="mode-actions">
          <button type="button" className="secondary-button" id="modeBackup">{"先导出备份"}</button>
          {" "}
          <button type="button" className="primary-button" id="modeGo">{"打开同步版"}</button>
        </footer>
      </form>
    </dialog>
  );
}

function ProfileDialog() {
  return (
    <dialog id="profileDialog" className="settings-dialog profile-dialog" aria-labelledby="profileDialogTitle">
      <form method="dialog" className="settings-form">
        <header>
          <h2 id="profileDialogTitle"><L zh="你的空间" en="Your space" de="Dein Bereich">{"你的空间"}</L></h2>
          <button className="icon-button close-settings" type="submit" aria-label="关闭">{"×"}</button>
        </header>
        <div className="profile-editor-row">
          <span className="avatar profile-dialog-avatar" id="profileDialogAvatar" tabIndex="0"></span>
          {" "}
          <div className="profile-editor-actions">
            <button type="button" className="secondary-button" id="profileChoosePhoto">{"选择头像"}</button>
            {" "}
            <button type="button" className="text-button" id="profileRemovePhoto">{"移除"}</button>
          </div>
        </div>
        {" "}
        <input id="profilePhotoFile" type="file" accept="image/png,image/jpeg,image/webp" hidden />
        {" "}
        <label className="profile-zoom-field" hidden>
          <span id="profileZoomLabel"><L zh="缩放" en="Zoom" de="Zoom">{"缩放"}</L></span>
          <input id="profilePhotoZoom" type="range" min="1" max="3" step="0.01" defaultValue="1" />
        </label>
        {" "}
        <label className="profile-name-field">
          <span id="profileNameLabel"><L zh="显示名称" en="Display name" de="Anzeigename">{"显示名称"}</L></span>
          <input id="profileDisplayName" type="text" maxLength="60" autoComplete="nickname" />
        </label>
        {" "}
        <p className="profile-note" id="profileDeviceNote"></p>
        <p className="profile-feedback" id="profileFeedback" role="status"></p>
      </form>
    </dialog>
  );
}

function JournalPopout() {
  return (
    <dialog id="journalPopout" className="journal-popout" aria-labelledby="journalPopoutTitle">
      <form method="dialog" className="journal-popout-shell">
        <header>
          <div>
            <span className="kicker" id="journalPopoutKicker"><L zh="每日复盘" en="JOURNAL" de="TAGEBUCH">{"JOURNAL"}</L></span>
            <h2 id="journalPopoutTitle"><T k="journal.title">{"每日复盘"}</T></h2>
            <small id="journalPopoutDate"></small>
          </div>
          <div className="journal-popout-actions">
            <button className="journal-icon-button" id="journalPopoutDictate" type="button" aria-label="Dictate">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
              </svg>
            </button>
            {" "}
            <button className="primary-button" id="journalPopoutDone" type="submit"><L zh="完成" en="Done" de="Fertig">{"完成"}</L></button>
          </div>
        </header>
        {" "}
        <textarea id="journalPopoutText" />
      </form>
    </dialog>
  );
}

function SettingsDialog() {
  return (
    <dialog id="settingsDialog" className="settings-dialog" aria-labelledby="settingsTitle">
      <form method="dialog" className="settings-form">
        <header>
          <h2 id="settingsTitle"><L zh="设置" en="Settings" de="Einstellungen">{"设置"}</L></h2>
          <button className="icon-button close-settings" type="submit" aria-label="关闭">{"×"}</button>
        </header>
        <section className="settings-group">
          <h3 id="settingsAppearanceTitle"><L zh="外观" en="Appearance" de="Darstellung">{"外观"}</L></h3>
          <div className="settings-row">
            <span id="settingsThemeLabel"><L zh="颜色模式" en="Colour mode" de="Farbmodus">{"颜色模式"}</L></span>
            {" "}
            <label className="settings-select" id="themeControl" htmlFor="themeSelect">
              <span className="theme-current-icon" id="themeCurrentIcon" hidden aria-hidden="true">{"◐"}</span>
              {" "}
              <select id="themeSelect" aria-label="外观">
                <option value="system">{"跟随系统"}</option>
                <option value="light">{"浅色模式"}</option>
                <option value="dark">{"深色模式"}</option>
              </select>
            </label>
          </div>
          <div className="settings-row">
            <span id="settingsFontLabel"><L zh="字体" en="Font" de="Schrift">{"字体"}</L></span>
            {" "}
            <label className="settings-select" id="fontControl" htmlFor="fontSelect">
              <select id="fontSelect" aria-label="字体">
                <option value="system">{"苹方 / SF"}</option>
                <option value="rounded">{"圆体"}</option>
                <option value="serif">{"宋体 / New York"}</option>
              </select>
            </label>
          </div>
          <p className="settings-font-preview" id="settingsFontPreview"><L zh="不积跬步，无以至千里。 Aa 123" en="Small steady steps. Aa 123" de="Kleine, stetige Schritte. Aa 123">{"不积跬步，无以至千里。 Aa 123"}</L></p>
        </section>
        <section className="settings-group">
          <h3 id="settingsQuotesTitle"><L zh="名言" en="Quotes" de="Zitate">{"名言"}</L></h3>
          <div className="settings-row">
            <span id="settingsQuoteModeLabel"><L zh="名言来源" en="Quote source" de="Zitatquelle">{"名言来源"}</L></span>
            {" "}
            <label className="settings-select" htmlFor="quoteModeSelect">
              <select id="quoteModeSelect">
                <option value="auto">{"自动"}</option>
                <option value="custom">{"自定义"}</option>
              </select>
            </label>
          </div>
          <div className="settings-quotes" id="settingsQuotes" hidden>
            <textarea id="customQuotesText" rows="4" placeholder={"每行一条。出处写在 —— 后面，例如：\n慎终如始，则无败事。——《道德经》"} />
            {" "}
            <small id="customQuotesHelp"><L zh="写一条就一直显示它；写几条就每天轮换。" en="One quote stays put; several rotate day by day." de="Ein Zitat bleibt stehen; mehrere wechseln täglich.">{"写一条就一直显示它；写几条就每天轮换。"}</L></small>
          </div>
        </section>
        <section className="settings-group">
          <h3 id="settingsNavTitle"><L zh="页面顺序" en="Page order" de="Seitenreihenfolge">{"页面顺序"}</L></h3>
          <ol className="settings-nav-order" id="navOrderList"></ol>
        </section>
        <section className="settings-group">
          <h3 id="settingsDataTitle"><L zh="数据" en="Data" de="Daten">{"数据"}</L></h3>
          {" "}
          <button type="button" className="settings-action" id="settingsBackup">
            <span id="settingsBackupLabel"><L zh="导入与导出" en="Import & export" de="Import & Export">{"导入与导出"}</L></span>
            <small id="settingsBackupHelp"><L zh="备份到文件，或从备份恢复" en="Back up to a file or restore one" de="In Datei sichern oder wiederherstellen">{"备份到文件，或从备份恢复"}</L></small>
          </button>
          {" "}
          <button type="button" className="settings-action" id="settingsHealthImport">
            <span id="settingsHealthLabel"><L zh="导入 Apple 健康睡眠" en="Import Apple Health sleep" de="Apple-Health-Schlaf importieren">{"导入 Apple 健康睡眠"}</L></span>
            <small id="settingsHealthHelp"><L zh="选 iPhone“健康”导出的 export.zip，只读取睡眠" en="Pick the export.zip from iPhone Health; only sleep is read" de="export.zip aus iPhone Health wählen; nur Schlaf wird gelesen">{"选 iPhone“健康”导出的 export.zip，只读取睡眠"}</L></small>
          </button>
          {" "}
          <button type="button" className="settings-action" id="settingsSwitchMode">
            <span id="settingsSwitchLabel">{"切换到同步模式"}</span>
            <small id="settingsSwitchHelp">{"连接你自己部署的云端，所有设备同步"}</small>
          </button>
          {" "}
          <button type="button" className="settings-action" id="settingsInstallApp" data-install-app="">
            <span id="settingsInstallLabel"><T k="pwa.install">{"安装为应用"}</T></span>
            <small id="settingsInstallHelp"><L zh="放到桌面或主屏幕，像应用一样打开" en="Add it to your desktop or home screen and open it like an app" de="Auf Desktop oder Home-Bildschirm legen und wie eine App öffnen">{"放到桌面或主屏幕，像应用一样打开"}</L></small>
          </button>
          {" "}
          <button type="button" className="settings-action" id="settingsLoadDemo" hidden>
            <span id="settingsLoadDemoLabel"><L zh="载入示例数据" en="Load sample data" de="Beispieldaten laden">{"载入示例数据"}</L></span>
            <small id="settingsLoadDemoHelp"><L zh="看看用了三个月之后的样子" en="See what three months of use look like" de="So sieht es nach drei Monaten aus">{"看看用了三个月后的样子"}</L></small>
          </button>
          {" "}
          <button type="button" className="settings-action" id="settingsRestoreLocal" hidden>
            <span id="settingsRestoreLabel"><L zh="恢复之前的本机记录" en="Restore earlier records" de="Frühere Einträge wiederherstellen">{"恢复之前的本机记录"}</L></span>
            <small id="settingsRestoreHelp"><L zh="换回示例数据出现之前你在这台设备上的记录" en="Bring back what you recorded on this device before the sample" de="Holt zurück, was du vor den Beispieldaten auf diesem Gerät erfasst hast">{"换回示例数据出现之前你在这台设备上的记录"}</L></small>
          </button>
          {" "}
          <button type="button" className="settings-action danger" id="settingsClearLocal">
            <span id="settingsClearLabel"><L zh="清除本机数据，从空白开始" en="Clear this device and start fresh" de="Gerät leeren und neu beginnen">{"清除本机数据，从空白开始"}</L></span>
            <small id="settingsClearHelp"><L zh="删除这台设备上的记录、照片和示例数据；外观设置保留" en="Removes records, photos and sample data on this device; appearance stays" de="Löscht Einträge, Fotos und Beispieldaten auf diesem Gerät; Darstellung bleibt">{"删除这台设备上的所有记录、照片和示例数据"}</L></small>
          </button>
        </section>
        <p className="settings-version" id="settingsVersion"></p>
        <p className="settings-version">
          <button type="button" className="text-button" id="settingsCheckUpdates" hidden>{"检查更新"}</button>
        </p>
      </form>
    </dialog>
  );
}

function ExportDialog() {
  return (
    <dialog id="exportDialog" className="export-dialog">
      <form method="dialog" id="exportForm">
        <header>
          <div>
            <span className="kicker" id="backupKicker"><T k="backup.kicker">{"YOUR DATA"}</T></span>
            <h2 id="exportDialogTitle"><T k="export.title">{"导入与导出"}</T></h2>
          </div>
          <button className="icon-button close-export-dialog" type="button" aria-label="关闭">{"×"}</button>
        </header>
        <div className="backup-intro">
          <span className="backup-intro-icon" aria-hidden="true">{"✓"}</span>
          {" "}
          <div>
            <strong id="backupIntroTitle"><T k="backup.introTitle">{"记录保存在这台设备"}</T></strong>
            <small id="backupIntroHelp"><T k="backup.introHelp">{"定期导出完整备份，即可在换设备或换浏览器后恢复。"}</T></small>
          </div>
        </div>
        <div className="backup-tabs" role="tablist" aria-label="选择数据操作">
          <button id="backupExportTab" className="active" type="button" role="tab" aria-selected="true" aria-controls="backupExportPanel" data-backup-tab="export"><T k="backup.tabExport">{"导出"}</T></button>
          {" "}
          <button id="backupImportTab" type="button" role="tab" aria-selected="false" aria-controls="backupImportPanel" data-backup-tab="import"><T k="backup.tabImport">{"导入"}</T></button>
        </div>
        <section className="backup-section" id="backupExportPanel" role="tabpanel" aria-labelledby="backupExportTab" data-backup-panel="export">
          <div className="backup-section-heading">
            <div>
              <span className="kicker">{"EXPORT"}</span>
              <h3 id="exportSectionTitle"><T k="backup.exportTitle">{"导出备份"}</T></h3>
            </div>
            <small id="exportSectionHelp"><T k="backup.exportHelp">{"JSON 文件只在你选择的位置保存。"}</T></small>
          </div>
          <div className="export-options">
            <label>
              <input type="radio" name="exportScope" defaultValue="all" defaultChecked />
              <span>
                <strong id="exportAllTitle"><T k="export.all">{"全部历史"}</T></strong>
                <small id="exportAllHelp"><T k="export.allHelp">{"所有习惯、心情、记录、目标和复盘"}</T></small>
              </span>
            </label>
            {" "}
            <label>
              <input type="radio" name="exportScope" defaultValue="month" />
              <span>
                <strong id="exportMonthTitle"><T k="export.month">{"指定月份"}</T></strong>
                <small id="exportMonthHelp"><T k="export.monthHelp">{"选择一个月份"}</T></small>
              </span>
            </label>
            {" "}
            <label>
              <input type="radio" name="exportScope" defaultValue="week" />
              <span>
                <strong id="exportWeekTitle"><T k="export.week">{"指定一周"}</T></strong>
                <small id="exportWeekHelp"><T k="export.weekHelp">{"输入该周中的任意日期"}</T></small>
              </span>
            </label>
            {" "}
            <label>
              <input type="radio" name="exportScope" defaultValue="day" />
              <span>
                <strong id="exportDayTitle"><T k="export.day">{"指定一天"}</T></strong>
                <small id="exportDayHelp"><T k="export.dayHelp">{"仅导出当天内容"}</T></small>
              </span>
            </label>
            {" "}
            <div className="export-date-fields">
              <input id="exportMonth" type="month" />
              <input id="exportDate" type="date" />
            </div>
          </div>
          {" "}
          <label className="media-backup-option" id="mediaBackupOption" hidden>
            <input id="includePhotos" type="checkbox" />
            <span>
              <strong id="mediaBackupTitle"><T k="backup.mediaTitle">{"包含照片"}</T></strong>
              <small id="mediaBackupHelp"><T k="backup.mediaHelp">{"照片备份按月份生成独立的便携文件。"}</T></small>
            </span>
          </label>
        </section>
        <section className="backup-section restore-section" id="backupImportPanel" role="tabpanel" aria-labelledby="backupImportTab" data-backup-panel="import" hidden>
          <div className="backup-section-heading">
            <div>
              <span className="kicker">{"RESTORE"}</span>
              <h3 id="restoreSectionTitle"><T k="backup.restoreTitle">{"从备份恢复"}</T></h3>
            </div>
            <small id="restoreSectionHelp"><T k="backup.restoreHelp">{"支持新版备份和早期导出的 JSON。"}</T></small>
          </div>
          <div className="conflict-recovery-card" id="conflictRecoveryRow" hidden>
            <div className="conflict-recovery-copy">
              <strong id="conflictRecoveryTitle"><T k="backup.conflictTitle">{"同步冲突后已保留本机副本"}</T></strong>
              {" "}
              <small id="conflictRecoveryHelp"><T k="backup.conflictHelp">{"同步冲突后保留了这台设备的副本；决定是否恢复前请先下载。"}</T></small>
              {" "}
              <div className="conflict-ledger-preview" id="conflictLedgerPreview" hidden></div>
            </div>
            <div className="conflict-recovery-actions">
              <button className="secondary-button" id="downloadConflictRecovery" type="button">{"下载保留副本"}</button>
              {" "}
              <button className="text-button" id="dismissConflictRecovery" type="button">{"移除保留副本"}</button>
            </div>
          </div>
          {" "}
          <input id="importFile" type="file" accept="application/json,.json,application/x-life-ledger-media,.llmedia" hidden />
          {" "}
          <button className="restore-file-button" id="chooseImportFile" type="button">
            <span className="restore-file-icon" aria-hidden="true">{"＋"}</span>
            {" "}
            <span>
              <strong id="chooseImportTitle"><T k="backup.chooseTitle">{"选择备份文件"}</T></strong>
              <small id="chooseImportHelp"><T k="backup.chooseHelp">{"文件会先在本机检查，不会上传。"}</T></small>
            </span>
          </button>
          {" "}
          <p className="import-error" id="importError" role="alert" hidden></p>
          <div className="import-preview" id="importPreview" hidden>
            <div className="import-preview-copy">
              <span className="import-file-badge">{"JSON"}</span>
              <div>
                <strong id="importFileName"></strong>
                <small id="importSummary"></small>
              </div>
            </div>
            <div className="import-preview-actions">
              <button className="secondary-button" id="clearImportFile" type="button">{"重新选择"}</button>
              {" "}
              <button className="primary-button" id="restoreImport" type="button">{"恢复此备份"}</button>
            </div>
            <p id="importSafetyNote"><T k="backup.safety">{"恢复前会在本机保留一份安全副本。完整备份将替换当前记录，部分备份将合并到现有记录。"}</T></p>
          </div>
          {" "}
          <button className="text-button undo-restore-button" id="undoRestore" type="button" hidden>{"撤销上一次恢复"}</button>
        </section>
        <footer>
          <button className="secondary-button close-export-dialog" type="button" id="exportCancel"><T k="export.cancel">{"完成"}</T></button>
          <button className="primary-button" type="submit" id="exportConfirm">{"导出备份"}</button>
        </footer>
      </form>
    </dialog>
  );
}

function ReminderDialog() {
  return (
    <dialog id="reminderDialog" className="reminder-dialog">
      <div className="reminder-dialog-content">
        <header>
          <div>
            <span className="kicker" id="reminderKicker"><T k="reminder.kicker">{"DAILY RHYTHM"}</T></span>
            <h2 id="reminderDialogTitle"><T k="reminder.title">{"Daily review reminder"}</T></h2>
          </div>
          <button className="icon-button close-reminder-dialog" type="button" aria-label="Close">{"×"}</button>
        </header>
        <div className="reminder-body">
          <label className="reminder-toggle">
            <input id="reminderEnabled" type="checkbox" />
            <span>
              <strong id="reminderEnableTitle"><T k="reminder.enable">{"Remind me every day"}</T></strong>
              <small id="reminderEnableHelp"><T k="reminder.enableHelp">{"A quiet prompt to close the day with intention."}</T></small>
            </span>
          </label>
          {" "}
          <label className="reminder-time">
            <span id="reminderTimeLabel"><T k="reminder.time">{"Reminder time"}</T></span>
            <input id="reminderTime" type="time" defaultValue="21:00" />
          </label>
          {" "}
          <div className="reminder-status-card">
            <span className="reminder-status-dot" aria-hidden="true"></span>
            <div>
              <strong id="reminderStatusTitle">{"Notifications are not enabled"}</strong>
              <small id="reminderStatusHelp">{"Permission will only be requested after you save."}</small>
            </div>
          </div>
          <p className="reminder-caveat" id="reminderCaveat"><T k="reminder.caveat">{"Local preview can remind you while the app is open. Reliable background reminders require the installed PWA and cloud push service."}</T></p>
        </div>
        <footer>
          <button className="secondary-button" id="testReminderButton" type="button">{"Send test"}</button>
          <span className="dialog-footer-spacer"></span>
          <button className="secondary-button close-reminder-dialog" type="button" id="reminderCancel"><T k="reminder.cancel">{"Cancel"}</T></button>
          <button className="primary-button" id="saveReminderButton" type="button">{"Save reminder"}</button>
        </footer>
      </div>
    </dialog>
  );
}

function CloudbaseAuthDialog() {
  return (
    <dialog id="cloudbaseAuthDialog" className="cloudbase-auth-dialog">
      <form method="dialog" id="cloudbaseAuthForm">
        <header>
          <div>
            <span className="kicker" id="cloudbaseAuthKicker"><T k="cloudbase.kicker">{"PRIVATE SYNC"}</T></span>
            <h2 id="cloudbaseAuthTitle"><T k="cloudbase.title">{"连接腾讯云同步"}</T></h2>
          </div>
          <button className="icon-button close-cloudbase-auth" type="button" aria-label="关闭">{"×"}</button>
        </header>
        <div className="cloudbase-auth-body">
          <p id="cloudbaseAuthIntro"><T k="cloudbase.intro">{"使用邮箱验证码登录。会话有效期间无需重复验证，数据只写入你自己的 CloudBase 环境。"}</T></p>
          {" "}
          <label>
            <span id="cloudbaseEmailLabel"><T k="cloudbase.email">{"邮箱"}</T></span>
            <input id="cloudbaseEmail" type="email" autoComplete="email" required placeholder="you@example.com" />
          </label>
          {" "}
          <div className="cloudbase-code-row">
            <label>
              <span id="cloudbaseCodeLabel"><T k="cloudbase.code">{"验证码"}</T></span>
              <input id="cloudbaseCode" inputMode="numeric" autoComplete="one-time-code" pattern={"[0-9]{6}"} maxLength="6" required placeholder="6位验证码" />
            </label>
            {" "}
            <button className="secondary-button" id="cloudbaseSendCode" type="button">{"发送验证码"}</button>
          </div>
          <p className="cloudbase-auth-status" id="cloudbaseAuthStatus" role="status"></p>
          <p className="cloudbase-auth-note" id="cloudbaseAuthNote"><T k="cloudbase.note">{"首次部署者需要在 CloudBase 控制台开启“邮箱验证码 → 邮件代发”。这是一次性免费设置。"}</T></p>
        </div>
        <footer>
          <button className="secondary-button" id="cloudbaseSignOut" type="button" hidden>{"退出登录"}</button>
          {" "}
          <span className="dialog-footer-spacer"></span>
          {" "}
          <button className="secondary-button close-cloudbase-auth" id="cloudbaseAuthCancel" type="button"><T k="cloudbase.later">{"稍后"}</T></button>
          {" "}
          <button className="primary-button" id="cloudbaseAuthConfirm" type="submit">{"登录并同步"}</button>
        </footer>
      </form>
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
  return (
    <div className="toast" id="toast" role="status" aria-live="polite">
      <span>{"✓"}</span>
      <p>{"已保存"}</p>
      <button className="toast-action" id="toastAction" type="button" hidden></button>
    </div>
  );
}

function HabitContextMenu() {
  return (
    <div className="habit-context-menu" id="habitContextMenu" role="menu" hidden>
      <button type="button" role="menuitem" data-habit-context="toggle" id="habitContextToggle">{"Mark done"}</button>
      {" "}
      <button type="button" role="menuitem" data-habit-context="edit" id="habitContextEdit">{"Edit"}</button>
      {" "}
      <button type="button" role="menuitem" data-habit-context="disable" id="habitContextDisable">{"Disable"}</button>
      {" "}
      <button type="button" role="menuitem" data-habit-context="delete" id="habitContextDelete"><T k="dialog.delete">{"Delete"}</T></button>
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
      <ExportDialog />
      <ReminderDialog />
      <CloudbaseAuthDialog />
      <Celebration />
      <Toast />
      <HabitContextMenu />
      <SubmitLiveRegion />
    </>
  );
}
