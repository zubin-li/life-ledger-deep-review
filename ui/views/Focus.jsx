// Focus timer: the inline timer on Today's Focus page, the small running badge in the card header and the
// timer dialog. The countdown itself is public/focus-timer.js (survives reloads and background tabs); this
// module creates it, keeps its snapshot, records finished sessions and handles wake lock, chime and
// notifications. Old callers: initFocusTimer() at boot, handleFocusQuickPrimary() from the Today widgets.
import React, { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { dataReady, readData, updateData, useData, useViewTick } from "../data-store.js";
import { T, useLang } from "../kit/T.jsx";
import { setDailyToolPage } from "./DailyToolCard.jsx";
import { tr, languageText } from "../i18n.js";
import { focusSessionMinutes, isoDate } from "../../core/model.js";
import { focusTodayStats, focusSessionsBetween } from "../habit-model.js";
import { showToast } from "../toast-store.js";
import { reminderPermission, requestNotificationPermission } from "../reminders.js";
import { pageState } from "../page.js";
import { renderReview } from "../calendar-review.js";
import { restartClass } from "../motion.js";

let timer = null, snap = null, wakeLock = null, audio = null;
const listeners = new Set();
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
const useSnapshot = () => useSyncExternalStore(subscribe, () => snap, () => null);
const settings = () => ({ ...pageState.seed.focusSettings, ...(readData().focusSettings || {}) });
const pick = (zh, en, de) => languageText(zh, en, de);

export function formatFocusTime(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil((Number(milliseconds) || 0) / 1000));
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}
function presetValues(preset) {
  if (preset === "deep") return { focusMinutes: 50, breakMinutes: 10 };
  if (preset === "custom") {
    const saved = readData().focusSettings || {};
    return {
      focusMinutes: Math.max(1, Number(document.querySelector("#focusMinutes")?.value) || saved.focusMinutes || 25),
      breakMinutes: Math.max(1, Number(document.querySelector("#focusBreakMinutes")?.value) || saved.breakMinutes || 5),
    };
  }
  return { focusMinutes: 25, breakMinutes: 5 };
}

// What every view shows for the current snapshot.
function view(s) {
  const isFocus = s?.phase === "focus", isBreak = s?.phase === "break";
  const running = s?.status === "running", paused = s?.status === "paused";
  const readyBreak = isBreak && s?.status === "ready";
  // Idle custom time comes from the saved setting, not the dialog's not-yet-filled input (M5-34).
  const fs = readData().focusSettings || {};
  const duration = s?.durationMs || (fs.preset === "custom" ? Math.max(1, Number(fs.focusMinutes) || 25) : presetValues(fs.preset || "classic").focusMinutes) * 60000;
  const remaining = s?.remainingMs ?? duration;
  return {
    isFocus, isBreak, running, paused, readyBreak,
    time: formatFocusTime(remaining),
    progress: s ? Math.max(0, Math.min(1, 1 - remaining / Math.max(1, duration))) : 0,
    phase: tr(isBreak ? "focus.phaseBreak" : "focus.phaseFocus"),
    primary: tr(readyBreak ? "focus.startBreak" : running ? "focus.pause" : paused ? "focus.resume" : "focus.start"),
    primaryDisabled: isBreak && !readyBreak && !running && !paused,
    topic: s?.label || readData().focusSettings?.defaultTopic || tr("focus.untitled"),
  };
}

async function acquireWakeLock() {
  if (!readData().focusSettings?.wakeLock || document.hidden || !navigator.wakeLock?.request || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; }, { once: true });
  } catch (error) {
    console.warn("Focus wake lock was not available", error);
  }
}
async function releaseWakeLock() {
  const lock = wakeLock;
  wakeLock = null;
  try { await lock?.release(); } catch { /* already released */ }
}
// Created and resumed inside the click that starts or resumes a session, so Safari lets it play later (M5-12).
function unlockAudio() {
  if (!readData().focusSettings?.sound) return;
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); void audio.resume?.(); } catch { /* no audio */ }
}
function chime() {
  if (!readData().focusSettings?.sound) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const now = audio.currentTime;
    [0, .18].forEach((offset, index) => {
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = index ? 659.25 : 523.25;
      gain.gain.setValueAtTime(.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(.12, now + offset + .025);
      gain.gain.exponentialRampToValueAtTime(.0001, now + offset + .28);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + .3);
    });
  } catch (error) {
    console.warn("Focus chime could not play", error);
  }
}
async function notify(title, body, tag) {
  if (!readData().focusSettings?.notify || reminderPermission() !== "granted") return;
  const options = { body, icon: "./assets/app-icon-192.png", badge: "./assets/app-icon-192.png", tag, renotify: false };
  try {
    const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (registration) await registration.showNotification(title, options);
    else new Notification(title, options);
  } catch (error) {
    console.warn("Focus notification could not be sent", error);
  }
}

function onFocusComplete(session) {
  if (session && !(readData().focusSessions || []).some(existing => existing.id === session.id)) {
    updateData(data => { data.focusSessions = [...(data.focusSessions || []), session]; });
    renderReview();
  }
  void releaseWakeLock();
  const label = session.label || tr("focus.untitled");
  // Ended early or interrupted: saved, but no "focus complete" chime and notification (M5-29).
  if (session.outcome === "completed") chime();
  if (session.outcome === "completed") void notify(tr("focus.completed"), tr("focus.notificationBody", { label, minutes: Math.round(session.actualMinutes) }), `life-ledger-focus-${session.id}`);
  showToast(session.outcome === "completed" ? tr("focus.completed") : tr("focus.interrupted"));
  restartClass(document.querySelector("#focusClock"), "focus-complete");
}
function onPhaseComplete(phase) {
  if (phase === "focus") { showToast(tr("focus.breakReady")); return; }
  void releaseWakeLock();
  chime();
  void notify(tr("focus.breakDone"), tr("focus.breakDone"), "life-ledger-focus-break");
  showToast(tr("focus.breakDone"));
}

export function initFocusTimer() {
  if (!window.LifeLedgerFocusTimer) return;
  timer = window.LifeLedgerFocusTimer.createTimer({
    storageKey: pageState.FOCUS_ACTIVE_KEY,
    onChange: next => { snap = next; listeners.forEach(listener => listener()); },
    onFocusComplete,
    onPhaseComplete,
  });
  const active = timer.initialize();
  if (active?.status === "running") void acquireWakeLock();
  window.addEventListener("storage", event => { if (event.key === null || event.key === pageState.FOCUS_ACTIVE_KEY) timer.refresh(); }); // other tabs (M5-19)
  document.addEventListener("visibilitychange", () => {
    timer.refresh();
    if (!document.hidden && timer.snapshot()?.status === "running") void acquireWakeLock();
  });
}

function startSession(config) {
  if (config.notify) requestNotificationPermission();
  unlockAudio();
  timer.start({ date: isoDate(new Date()), label: config.label, linkedGoalId: "", preset: config.preset, durationMinutes: config.focusMinutes, breakMinutes: config.breakMinutes });
  setDailyToolPage("focus");
  void acquireWakeLock();
}
function primary() {
  const s = timer?.snapshot();
  if (!s) { startFromDialog(); return; }
  if (s.phase === "break" && s.status === "ready") { timer.startBreak(); void acquireWakeLock(); return; }
  if (s.status === "running") { timer.pause(); void releaseWakeLock(); }
  else if (s.status === "paused") { unlockAudio(); timer.resume(); void acquireWakeLock(); }
}
export function handleFocusQuickPrimary() {
  if (timer?.snapshot()) { primary(); return; }
  const current = settings();
  startSession({ ...current, label: current.defaultTopic || tr("focus.untitled") });
}
function skipBreak() { timer?.skipBreak(); void releaseWakeLock(); }
function savePreset(preset, base = readData().focusSettings) {
  updateData(data => { data.focusSettings = { ...base, preset, ...presetValues(preset) }; });
}
function startFromDialog() {
  const preset = settings().preset || "classic";
  const values = presetValues(preset);
  const label = document.querySelector("#focusCustomLabel").value.trim() || tr("focus.untitled");
  const checked = id => document.querySelector(id).checked;
  const next = { preset, ...values, defaultTopic: label === tr("focus.untitled") ? "" : label, sound: checked("#focusSound"), notify: checked("#focusNotify"), wakeLock: checked("#focusWakeLock") };
  updateData(data => { data.focusSettings = next; });
  startSession({ ...next, label });
}
function openFocusTimerDialog() {
  if (!timer?.snapshot()) {
    const saved = readData().focusSettings || {};
    document.querySelector("#focusCustomLabel").value = saved.defaultTopic || "";
    document.querySelector("#focusMinutes").value = saved.focusMinutes || 25;
    document.querySelector("#focusBreakMinutes").value = saved.breakMinutes || 5;
    document.querySelector("#focusSound").checked = saved.sound !== false;
    document.querySelector("#focusNotify").checked = saved.notify !== false;
    document.querySelector("#focusWakeLock").checked = saved.wakeLock !== false;
  }
  document.querySelector("#focusDialog").showModal();
}

// State classes are toggled, never set through className: motion code adds its own classes to these nodes.
const useClasses = (ref, map) => useLayoutEffect(() => { Object.entries(map).forEach(([cls, on]) => ref.current?.classList.toggle(cls, Boolean(on))); });

// The timer as every view shows it (time, progress, phase, button text), for the Today focus card; null before data loads.
export function useFocusView() {
  const s = useSnapshot();
  useData();
  useLang();
  return dataReady() ? view(s) : null;
}

export function FocusMiniStatus() {
  const s = useSnapshot();
  useData();
  useLang();
  const live = dataReady();
  const button = useRef(null);
  const v = live ? view(s) : null;
  useClasses(button, { running: v?.running });
  return (
    <button className="focus-mini-status" id="focusMiniStatus" type="button" ref={button} hidden={!s}
      aria-label={v ? (s ? `${v.time} · ${v.topic}` : tr("journal.showFocus")) : undefined} onClick={() => setDailyToolPage("focus")}>
      <span className="focus-mini-pulse" aria-hidden="true"></span>
      {" "}
      <strong id="focusMiniTime">{v ? v.time : "25:00"}</strong>
      {" "}
      <small id="focusMiniLabel">{v ? v.topic : "Focus"}</small>
    </button>
  );
}

export function FocusOverview() {
  const s = useSnapshot();
  useData();
  useViewTick("today");
  useLang();
  const live = dataReady();
  const inline = useRef(null);
  const v = live ? view(s) : null;
  const current = live ? settings() : null;
  useClasses(inline, { "is-active": s, "is-running": v?.running, "is-paused": v?.paused, "is-break": v?.isBreak });
  useLayoutEffect(() => {
    if (v) document.title = s ? `${v.time} · ${tr("title")}` : tr("title");
  });
  let byTopic = [];
  if (live) {
    const today = isoDate(new Date());
    byTopic = [...focusSessionsBetween(today, today).reduce((groups, session) => {
      const label = String(session.label || tr("focus.untitled")).trim() || tr("focus.untitled");
      return groups.set(label, (groups.get(label) || 0) + focusSessionMinutes(session));
    }, new Map()).entries()].filter(([, minutes]) => minutes >= .5).sort((a, b) => b[1] - a[1]);
  }
  const quick = preset => ({
    className: current?.preset === preset ? "active" : undefined, disabled: Boolean(s),
    onClick: () => { if (!timer?.snapshot()) savePreset(preset, settings()); },
  });
  return (
    <div className="focus-overview-card" id="focusOverview" aria-labelledby="focusOverviewTitle">
      <div className="focus-overview-copy">
        <span className="kicker" id="focusOverviewKicker"><T k="focus.kicker">{"FOCUS"}</T></span>
        {" "}
        <h2 id="focusOverviewTitle"><T k="focus.overviewTitle">{"Focus Time"}</T></h2>
        <p id="focusOverviewHint"><T k="focus.overviewHint">{"Choose one thing. Give it your full attention."}</T></p>
        <p className="focus-today-summary" id="focusTodaySummary">{live ? tr("focus.todaySummary", { minutes: focusTodayStats().minutes }) : "0 min focused today"}</p>
        <div className="focus-today-breakdown" id="focusTodayBreakdown" hidden={!byTopic.length}>
          {byTopic.slice(0, 3).map(([label, minutes]) => <span key={label}><b>{label}</b><small>{`${Math.round(minutes)} ${tr("focus.reviewUnit")}`}</small></span>)}
        </div>
        <div className="focus-quick-settings">
          <div className="focus-quick-presets" id="focusQuickPresets" role="group" aria-label={live ? tr("focus.presetSummary", { focus: 25, break: 5 }) : "Quick timer length"}>
            <button type="button" data-quick-focus-preset="classic" {...quick("classic")}>{"25"}</button>
            {" "}
            <button type="button" data-quick-focus-preset="deep" {...quick("deep")}>{"50"}</button>
          </div>
          {" "}
          <span id="focusPresetSummary">{live ? tr("focus.presetSummary", { focus: current.focusMinutes, break: current.breakMinutes }) : "25 min focus · 5 min break"}</span>
          {" "}
          <button className="focus-settings-button" id="openFocusTimer" type="button" aria-label={live ? tr("focus.settings") : "Focus settings"} onClick={openFocusTimerDialog}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="8" cy="17" r="2" />
            </svg>
            {" "}
            <span id="focusSettingsLabel"><T k="focus.settings">{"Settings"}</T></span>
          </button>
        </div>
      </div>
      <div className="focus-inline-timer" id="focusInlineTimer" ref={inline} style={{ "--focus-inline-progress": String(v ? v.progress : 0) }}>
        <span className="focus-inline-ring" aria-hidden="true">
          <i></i>
        </span>
        {" "}
        <div className="focus-inline-copy">
          <span id="focusInlinePhase">{v ? v.phase : "Ready"}</span>
          {" "}
          <strong id="focusInlineTime">{v ? v.time : "25:00"}</strong>
          {" "}
          <small id="focusInlineLabel">{v ? v.topic : "Open focus"}</small>
        </div>
        <div className="focus-inline-actions">
          <button className="primary-button" id="focusQuickPrimary" type="button" disabled={v?.primaryDisabled} onClick={handleFocusQuickPrimary}>{v ? v.primary : "Start focus"}</button>
          {" "}
          <button className="secondary-button" id="focusQuickFinish" type="button" hidden={!v?.isFocus} onClick={() => timer?.endFocus("finishedEarly")}>{v ? tr("focus.finish") : "Finish"}</button>
          {" "}
          <button className="text-button" id="focusQuickSkip" type="button" hidden={!v?.isBreak} onClick={skipBreak}>{v ? tr("focus.skipBreak") : "Skip break"}</button>
        </div>
      </div>
    </div>
  );
}

export function FocusDialog() {
  const s = useSnapshot();
  useData();
  useViewTick("today");
  useLang();
  const live = dataReady();
  const v = live ? view(s) : null;
  const preset = live ? settings().preset || "classic" : "classic";
  const close = () => document.querySelector("#focusDialog").close();
  const topics = live ? [...new Set([...(readData().focusSessions || [])].reverse().map(session => String(session.label || "").trim())
    .filter(label => label && label !== tr("focus.untitled")))].slice(0, 8) : [];
  const presetButton = id => ({
    className: preset === id ? "active" : undefined, "data-focus-preset": id,
    onClick: () => savePreset(id),
  });
  return (
    <dialog id="focusDialog" className="focus-dialog" onCancel={event => { event.preventDefault(); close(); }}>
      <div className="focus-dialog-content">
        <header>
          <div>
            <span className="kicker" id="focusDialogKicker"><T k="focus.dialogKicker">{"FOCUS TIMER"}</T></span>
            <h2 id="focusDialogTitle"><T k="focus.dialogTitle">{"Make this time count."}</T></h2>
          </div>
          {" "}
          <button className="icon-button close-focus-dialog" type="button" aria-label={live ? tr("focus.close") : "Close focus timer"} onClick={close}>{"×"}</button>
        </header>
        <div className="focus-dialog-body">
          <div className="focus-clock" id="focusClock" style={{ "--focus-progress": String(v ? v.progress : 0) }}>
            <svg viewBox="0 0 260 260" aria-hidden="true">
              <circle className="focus-clock-track" cx="130" cy="130" r="114" />
              <circle className="focus-clock-progress" id="focusProgressCircle" cx="130" cy="130" r="114" />
            </svg>
            <div className="focus-clock-copy">
              <span id="focusPhase">{v ? v.phase : "Focus"}</span>
              <strong id="focusTime">{v ? v.time : "25:00"}</strong>
              <small id="focusCurrentLabel">{v ? s?.label || tr(v.readyBreak ? "focus.breakReady" : "focus.ready") : "Ready when you are"}</small>
            </div>
          </div>
          <section className="focus-setup" id="focusSetup" hidden={Boolean(s)}>
            <label>
              <span id="focusCustomLabelText"><T k="focus.customLabel">{"Focus topic"}</T></span>
              <input id="focusCustomLabel" list="focusTopicSuggestions" maxLength="100" placeholder={live ? tr("focus.customPlaceholder") : "What deserves your attention?"} />
              <datalist id="focusTopicSuggestions">{topics.map(label => <option key={label} value={label}></option>)}</datalist>
            </label>
            {" "}
            <div className="focus-preset-group" id="focusPresetGroup" role="group" aria-label={live ? pick("计时长度", "Timer length", "Timerlänge") : "Timer length"}>
              <button type="button" {...presetButton("classic")}>
                <strong>{"25"}</strong>
                <small>{"+ 5"}</small>
              </button>
              {" "}
              <button type="button" {...presetButton("deep")}>
                <strong>{"50"}</strong>
                <small>{"+ 10"}</small>
              </button>
              {" "}
              <button type="button" {...presetButton("custom")}>
                <strong>{"•••"}</strong>
                <small id="focusCustomPresetLabel"><T k="focus.custom">{"Custom"}</T></small>
              </button>
            </div>
            <div className="focus-custom-fields" id="focusCustomFields" hidden={preset !== "custom"}>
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
            <button className="primary-button" id="focusPrimary" type="button" disabled={v?.primaryDisabled} onClick={primary}>{v ? v.primary : "Start focus"}</button>
            {" "}
            <button className="secondary-button" id="focusFinish" type="button" hidden={!v?.isFocus}
              onClick={() => { timer?.endFocus("finishedEarly"); close(); }}>{v ? tr("focus.finish") : "Finish now"}</button>
            {" "}
            <button className="text-button focus-interrupt" id="focusInterrupt" type="button" hidden={!v?.isFocus}
              onClick={async () => { if (!(await window.appConfirm(tr("focus.confirmEnd")))) return; timer?.endFocus("interrupted"); close(); }}>{v ? tr("focus.interrupt") : "End session"}</button>
            {" "}
            <button className="text-button" id="focusSkipBreak" type="button" hidden={!v?.isBreak} onClick={() => { skipBreak(); close(); }}>{v ? tr("focus.skipBreak") : "Skip break"}</button>
          </div>
          <p className="focus-caveat" id="focusCaveat"><T k="focus.caveat">{"The timer stays accurate when this tab is in the background. Completed sessions become part of your review."}</T></p>
        </div>
      </div>
    </dialog>
  );
}
