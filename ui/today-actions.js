// Today-page actions: tick a habit, pick a mood, move the planning day, voice into a writing field, and the
// voice-reflection / photo-memory services the Today cards use. Data writes go through updateData().
import { pageState } from "./page.js";
import { shell } from "./shell-store.js";
import { readData, renderView, updateData } from "./data-store.js";
import { tr, languageText } from "./i18n.js";
import { countsTowardDaily, monthKey, isoDate, parseDate, isoWeekKey } from "../core/model.js";
import { dictationWriter, endWeekDictation, cardWeek } from "./week-follow.js";
import { syncWeekReviewEmptyHint } from "./week-journal.js";
import { openMoodReasonDialog, setDailyToolPage } from "./views/DailyToolCard.jsx";
import { showToast } from "./toast-store.js";
import { renderDrawer, drawerIsOpen } from "./views/DayDrawer.jsx";
import { renderAll, setJournalCalendarPaintLoading, renderTimeline, autoGrowTextarea } from "./page-render.js";
import { getLog, activeHabits } from "./habit-model.js";
import { renderCalendar } from "./calendar-review.js";
import { displayHabitName } from "./page-language.js";
import { calendarPhotoLoadingMonths, calendarPhotoLoadedMonths, calendarPhotosByDate, $ } from "./runtime.js";
import { renderJournalCalendar } from "./journal.js";
import { loadGoogleCalendarMonth } from "./google-calendar.js";
import { pullCloudState, pushCloudState } from "./data-bridge.js";
import { restartClass, retarget } from "./motion.js";
import { create as createPhotoMemories } from "./photo-memories.js";
import { appendReflection, create as createVoiceReflection } from "./voice-checkin.js";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const drawerOpen = () => drawerIsOpen();

export function renderToday() {
  renderView("today");
  globalThis.LifeLedgerUI?.notify();
  renderDailyGoals();
  // The extra Today cards redraw with every Today render (date change, check-in, language).
  renderView("todayWidgets");
}
export function renderDailyGoals() {
  renderView("dayPlan");
  renderHomeJournal();
}
export function renderDaySchedule() { renderView("dayPlan"); }
export function renderDayPlanDialog() { renderView("dayPlanDialog"); }
export function openDayPlanDialog() {
  renderDayPlanDialog();
  document.querySelector("#dayPlanDialog").showModal();
}

// Sample calendar for the day-plan prototype (no calendar connected).
export function calendarPreviewEvents(date) {
  if (!pageState.dayPlanPrototype) return [];
  const selected = parseDate(date);
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const offset = Math.round((selected - today) / 86400000);
  const routines = [
    { id: "routine-morning", start: "06:30", end: "07:30", routine: true, title: languageText("早起与健身", "Morning routine & gym", "Morgenroutine & Training") },
    { id: "routine-reading", start: "08:00", end: "08:30", routine: true, title: languageText("晨间阅读", "Morning reading", "Morgenlektüre") },
    { id: "routine-plan", start: "09:15", end: "09:35", routine: true, title: languageText("整理今日计划", "Review today's plan", "Tagesplan prüfen") },
    { id: "routine-cat", start: "21:30", end: "21:40", routine: true, title: languageText("给猫零食", "Cat treat", "Katzensnack") },
    { id: "routine-tidy", start: "22:00", end: "22:20", routine: true, title: languageText("每日整理", "Daily tidy", "Tägliches Aufräumen") },
  ];
  const oneOffByOffset = {
    "-1": [{ id: "writing-time", start: "16:00", end: "17:30", title: languageText("个人写作时间", "Personal writing time", "Persönliche Schreibzeit") }],
    0: [
      { id: "weekly-plan", start: "09:00", end: "09:45", title: languageText("整理本周计划", "Review the week plan", "Wochenplan ordnen") },
      { id: "reading-notes", start: "14:30", end: "15:15", title: languageText("整理阅读笔记", "Organise reading notes", "Lesenotizen ordnen") },
      { id: "evening-walk", start: "18:00", end: "19:00", title: languageText("傍晚散步", "Evening walk", "Abendspaziergang") },
    ],
    2: [{ id: "dentist", start: "08:00", end: "10:00", title: languageText("牙医检查", "Dentist appointment", "Zahnarzttermin") }],
    4: [{ id: "book-evening", allDay: true, title: languageText("朋友读书会", "Book evening with friends", "Bücherabend mit Freunden") }],
  };
  return [...(oneOffByOffset[offset] || []), ...routines].map(event => ({ ...event, date }));
}

export function selectPlanningDate(date, options = {}) {
  pageState.selectedPlanningDate = date;
  pageState.dayPlanRoutinesExpanded = false;
  const selected = parseDate(date);
  pageState.cursor = new Date(selected);
  setDailyToolPage("journal", { smooth: false });
  renderAll();
  void loadGoogleCalendarMonth(selected);
  if (options.scroll) document.querySelector(".daily-planning-grid")?.scrollIntoView({ behavior: "smooth", block: "center" });
}
export function shiftPlanningDay(amount) {
  const date = parseDate(pageState.selectedPlanningDate);
  date.setDate(date.getDate() + amount);
  selectPlanningDate(isoDate(date));
}
export function isFutureDate(date) {
  return date > isoDate(new Date());
}

// Words the speech-to-text service should expect: habit names, focus topics, this week's and long-term goals.
export function voiceContextTerms(date) {
  const data = readData();
  const terms = [];
  const add = value => {
    const term = String(value || "").replace(/\s+/g, " ").trim();
    if (!term || terms.some(existing => existing.toLocaleLowerCase() === term.toLocaleLowerCase())) return;
    if (terms.length < 16) terms.push(term.slice(0, 64));
  };
  activeHabits(date).forEach(habit => add(displayHabitName(habit)));
  add(data.focusSettings?.defaultTopic);
  [...(data.focusSessions || [])].reverse().slice(0, 12).forEach(session => add(session.label));
  (data.weeklyGoals[isoWeekKey(parseDate(date))] || []).forEach(goal => add(goal.text));
  (data.longTermGoals || []).filter(goal => (goal.status || "active") === "active").forEach(goal => add(goal.name));
  return terms;
}

const voiceContext = () => ({
  date: pageState.selectedPlanningDate,
  isToday: pageState.selectedPlanningDate === isoDate(new Date()),
  disabled: isFutureDate(pageState.selectedPlanningDate),
  terms: voiceContextTerms(pageState.selectedPlanningDate),
});

// The Reflection / Focus card is ui/views/DailyToolCard.jsx; the voice dialog gets the selected day here.
export function renderHomeJournal() {
  renderView("homeJournal");
  // An open dialog keeps what it was opened with: another field's request must not get the day's habits and goals,
  // and a recording of the day itself stays with that day when midnight passes.
  if ($("#voiceReflectionDialog")?.open) return;
  pageState.voiceReflection?.setContext(voiceContext());
}

// Voice into any writing field (user 10/22: weekly review gets voice too). Hosted: the existing voice
// reflection dialog (transcribe + refine) writes into the field; local/offline: the browser's own dictation.
let voiceTarget = null;
function appendToField(field, text) {
  const value = field.value.trimEnd();
  field.value = value ? `${value}\n${text.trim()}` : text.trim();
  field.dispatchEvent(new Event("input", { bubbles: true }));
  autoGrowTextarea?.(field);
}
// Would a press on the button reach it? The browser answers that for anything that hides or covers it: another page or
// tab, a collapsed or removed card, a dialog, sheet or drawer on top. Two things do not count, as the button is still
// there: scrolling it out of the window, and the small bars that float over every page.
function canPress(button) {
  const box = button.getClientRects()[0];
  if (document.hidden || !box || button.closest("[inert]")) return false;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const nearX = Math.min(Math.max(x, 0), innerWidth - 1), nearY = Math.min(Math.max(y, 0), innerHeight - 1);
  const hit = document.elementFromPoint(nearX, nearY);
  if (!hit || hit.closest(".toast, .main-nav, .topbar, .focus-mini-player, .tc-edit-toggle")) return true;
  if (nearX === x && nearY === y) return button.contains(hit);
  // Scrolled away: whatever is open on top of the page is fixed to the window, the page itself is not.
  for (let el = hit; el; el = el.parentElement) if (getComputedStyle(el).position === "fixed") return false;
  return true;
}
// The microphone is on only while its stop button can be pressed. Returns the end of the watch.
function stopWhenHidden(button, recognition) {
  const watch = setInterval(() => {
    if (canPress(button)) return;
    clearInterval(watch);
    recognition.stop();
  }, 500);
  return () => clearInterval(watch);
}
// Daily review (user 10/27): dictation in every edition, and a larger pop-out to read and write the whole entry.
export function dictateInto(field, button) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!field || field.disabled) return;
  if (pageState.voiceReflection) { pageState.voiceReflection.setContext({ date: isoDate(new Date()), isToday: true, disabled: false, terms: [] }); pageState.voiceReflection.open(); voiceTarget = text => appendToField(field, text); return; }
  if (!Speech) { showToast(languageText("这个浏览器不支持语音输入，可用 Safari 或 Chrome", "This browser has no dictation — try Safari or Chrome", "Dieser Browser kann nicht diktieren — Safari oder Chrome versuchen")); return; }
  if (button.recognition) { button.recognition.stop(); return; }
  const recognition = new Speech();
  recognition.lang = { zh: "zh-CN", de: "de-DE" }[pageState.currentLang] || "en-US";
  recognition.interimResults = false;
  recognition.continuous = true;
  // The day note field is reused when the day changes: text spoken for one day is saved to that day (M5-26).
  const targetDay = field.id === "homeDayNote" ? pageState.selectedPlanningDate : "";
  recognition.onresult = event => {
    const text = [...event.results].slice(event.resultIndex).filter(r => r.isFinal).map(r => r[0].transcript).join("");
    if (!text.trim()) return;
    if (!targetDay || targetDay === pageState.selectedPlanningDate) { appendToField(field, text); return; }
    updateData(data => { const note = (getLog(targetDay).note || "").trimEnd(); data.logs[targetDay] = { ...getLog(targetDay), note: note ? `${note}\n${text.trim()}` : text.trim() }; });
  };
  recognition.onerror = event => { if (event.error !== "aborted") showToast(languageText("没有听清，请再试一次", "Didn't catch that — try again", "Nicht verstanden — bitte noch einmal")); };
  const unwatch = stopWhenHidden(button, recognition);
  recognition.onend = () => { unwatch(); button.recognition = null; button.classList.remove("is-listening"); };
  button.recognition = recognition;
  recognition.start();
  button.classList.add("is-listening");
}
// Month pickers jump the calendar cursor straight to a month.
export function jumpToMonth(year, month) {
  // Day 15, not the current day: from the 31st, "June" must not roll over into July (M5-x month jump).
  pageState.cursor.setFullYear(year, month, 15);
  renderAll();
  void loadGoogleCalendarMonth(pageState.cursor);
}

// The weekly reflection's Dictate button.
export function attachVoiceInput(field, existingButton) {
  if (!field || field.dataset.voice) return;
  field.dataset.voice = "1";
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const button = existingButton || document.createElement("button");
  button.type = "button";
  button.className = "field-voice-button";
  if (!existingButton) button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg><span></span>';
  const label = () => { button.querySelector("span").textContent = button.classList.contains("is-listening") ? languageText("正在听…点按结束", "Listening… tap to stop", "Hört zu … tippen zum Beenden") : languageText("语音输入", "Dictate", "Diktieren"); button.setAttribute("aria-label", button.querySelector("span").textContent); };
  label();
  shell.subscribe(label); // language change (the button lives as long as the page)
  let recognition = null;
  button.addEventListener("click", () => {
    if (pageState.voiceReflection) {
      const write = dictationWriter(field, text => appendToField(field, text));
      // After the page may have moved to a new week, which gives the dialog the day's context again.
      pageState.voiceReflection.setContext({ date: isoDate(new Date()), isToday: true, disabled: false, terms: [] });
      pageState.voiceReflection.open();
      voiceTarget = write;
      return;
    }
    if (!Speech) { showToast(languageText("这个浏览器不支持语音输入，可用 Safari 或 Chrome", "This browser has no dictation — try Safari or Chrome", "Dieser Browser kann nicht diktieren — Safari oder Chrome versuchen")); return; }
    if (recognition) { recognition.stop(); return; }
    recognition = new Speech();
    const write = dictationWriter(field, text => appendToField(field, text), true);
    const unwatch = stopWhenHidden(button, recognition);
    recognition.lang = { zh: "zh-CN", de: "de-DE" }[pageState.currentLang] || "en-US";
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.onresult = event => { const text = [...event.results].slice(event.resultIndex).filter(r => r.isFinal).map(r => r[0].transcript).join(""); if (text.trim()) write(text); };
    recognition.onerror = event => { if (event.error !== "aborted") showToast(languageText("没有听清，请再试一次", "Didn't catch that — try again", "Nicht verstanden — bitte noch einmal")); };
    recognition.onend = () => {
      unwatch();
      recognition = null; button.classList.remove("is-listening"); label();
      endWeekDictation();
      syncWeekReviewEmptyHint(readData().weeklyOutputs[cardWeek("reflection")] || "");
    };
    recognition.start();
    button.classList.add("is-listening"); label();
  });
  if (!existingButton) field.after(button);
}

let pendingVoiceSave = null;
async function saveVoiceReflection({ date, text }) {
  if (voiceTarget) { voiceTarget(text); voiceTarget = null; return; }
  if (isFutureDate(date)) throw new Error("Voice reflection cannot be saved to a future date");
  let pullResult = null;
  if (pageState.cloudMode && !pageState.coreCloud.authExpired) pullResult = await pullCloudState();
  if (pageState.cloudMode && (!pageState.coreCloud.syncReady() || pullResult?.outcome === "auth" || pullResult?.outcome === "failure")) throw new Error("Voice reflection sync unavailable");
  if (!(pendingVoiceSave?.date === date && pendingVoiceSave.text === text && String(getLog(date).note || "").includes(pendingVoiceSave.note))) {
    const note = appendReflection(getLog(date).note || "", text);
    updateData(data => { data.logs[date] = { ...getLog(date), note }; }, { skipCloud: true, bumpUpdatedAt: true });
    pendingVoiceSave = { date, text, note };
  }
  renderHomeJournal();
  const persistenceError = await pageState.stateStorage.flush?.();
  if (persistenceError) throw persistenceError;
  if (pageState.cloudMode && !await pushCloudState({ force: true })) throw new Error("Voice reflection upload failed");
  pendingVoiceSave = null;
}

export function initVoiceReflection() {
  if (!pageState.hostedCloudMode) return;
  pageState.voiceReflection = createVoiceReflection({
    enabled: true, language: pageState.currentLang,
    context: voiceContext(),
    onSave: saveVoiceReflection,
    onToast: showToast,
  });
}
// Today's own Quick record button always writes the day note.
export function openVoiceReflection() {
  voiceTarget = null;
  // Back to the selected day: an earlier dictation into another field had switched it to today (M6-3).
  pageState.voiceReflection?.setContext(voiceContext());
  pageState.voiceReflection?.open();
}

export function initPhotoMemories() {
  pageState.photoMemories = createPhotoMemories({
    enabled: pageState.photosEnabled,
    storage: pageState.hostedCloudMode ? "cloud" : "local",
    language: pageState.currentLang,
    onToast: showToast,
    onChange: ({ date, photos }) => {
      if (photos) calendarPhotosByDate.set(date, photos); else calendarPhotosByDate.delete(date);
      calendarPhotoLoadedMonths.delete(date.slice(0, 7));
      renderCalendar();
      if (drawerOpen() && pageState.selectedDate === date) renderDrawer(date);
      if (document.querySelector("#timelineView")?.classList.contains("active")) void renderTimeline();
    },
  });
}

// Photo markers for one calendar month, loaded once per month.
export async function loadCalendarPhotoMonth(date) {
  if (!pageState.photoMemories || !pageState.photosEnabled) return;
  const key = monthKey(date);
  if (calendarPhotoLoadedMonths.has(key) || calendarPhotoLoadingMonths.has(key)) return;
  calendarPhotoLoadingMonths.add(key);
  const year = date.getFullYear();
  const month = date.getMonth();
  const from = isoDate(new Date(year, month, 1, 12));
  const to = isoDate(new Date(year, month + 1, 0, 12));
  try {
    const photos = await pageState.photoMemories.listRange(from, to);
    [...calendarPhotosByDate.keys()].filter(day => day >= from && day <= to).forEach(day => calendarPhotosByDate.delete(day));
    photos.forEach(photo => calendarPhotosByDate.set(photo.date, [...(calendarPhotosByDate.get(photo.date) || []), photo]));
    calendarPhotoLoadedMonths.add(key);
    if (monthKey(pageState.cursor) === key) renderCalendar();
    if (document.querySelector("#timelineView")?.classList.contains("active") && !["weeks", "months", "timeline"].includes(pageState.journalMode)) {
      renderJournalCalendar();
      setJournalCalendarPaintLoading(false);
    }
    if (drawerOpen() && pageState.selectedDate.slice(0, 7) === key) renderDrawer(pageState.selectedDate);
  } catch {
    // Calendar memory markers are optional; the photo editor keeps its own actionable status.
  } finally {
    calendarPhotoLoadingMonths.delete(key);
  }
}

export function applyHabitCardPulse(card, nowDone) {
  if (!card || card.classList.contains("future-locked")) return;
  card.classList.toggle("completed", nowDone);
  card.setAttribute("aria-pressed", nowDone ? "true" : "false");
  card.classList.remove(nowDone ? "just-unchecked" : "just-checked");
  restartClass(card, nowDone ? "just-checked" : "just-unchecked");
}
export function pulseProgressOrbit() {
  const orbit = document.querySelector("#progressOrbit");
  if (!orbit || reducedMotion()) return;
  restartClass(orbit, "is-progress-bump", 560);
}

// All habits of the day done: the orbit, the habits card and the confetti layer each play once.
function pulseAllCompleteOrbit() {
  const orbit = $("#progressOrbit");
  if (!orbit || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  orbit.classList.remove("is-progress-bump");
  restartClass(orbit, "is-all-complete-orbit", 1900);
}

function pulseHabitsAllCompleteCard() {
  const card = document.querySelector('[data-card="habits"]');
  if (!card || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  restartClass(card, "is-all-complete", 1900);
}

function showCelebration() {
  const celebration = $("#celebration");
  if (!celebration || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  pulseAllCompleteOrbit();
  pulseHabitsAllCompleteCard();
  restartClass(celebration, "show", 1900);
}

// Check-ins still waiting for their 420 ms pop are saved at once if the page is hidden or closed (M5-16).
const pendingHabitCommits = new Set();
const flushHabitCommits = () => [...pendingHabitCommits].forEach(run => run());
globalThis.addEventListener?.("pagehide", flushHabitCommits);
globalThis.document?.addEventListener("visibilitychange", () => { if (document.hidden) flushHabitCommits(); });

export function toggleHabit(date, id) {
  if (isFutureDate(date)) return;
  if (document.querySelector(`#todayHabits .habit-card:is(.just-checked, .just-unchecked)[data-id="${CSS.escape(id)}"]`)) return; // pop in flight
  const log = { ...getLog(date), completed: [...getLog(date).completed] };
  const scored = activeHabits(date).filter(habit => countsTowardDaily(habit, date));
  const wasComplete = scored.length > 0 && scored.every(habit => log.completed.includes(habit.id));
  const i = log.completed.indexOf(id);
  if (i >= 0) log.completed.splice(i, 1); else log.completed.push(id);
  const nowDone = log.completed.includes(id);
  // Apply only this habit's change to the latest log at commit time: a second tap, a mood pick or a
  // sync landing during the 420 ms pop must never be overwritten by a stale copy.
  const commit = () => {
    const latest = { ...getLog(date), completed: getLog(date).completed.filter(x => x !== id) };
    if (nowDone) latest.completed.push(id);
    updateData(data => { data.logs[date] = latest; });
    renderAll();
    if (drawerOpen()) renderDrawer();
  };
  const card = document.querySelector(`#todayHabits .habit-card[data-id="${CSS.escape(id)}"]`);
  // Checking: the card pops in place, then moves to the end. Unchecking moves at once (as before
  // S2), so a quick re-click is never swallowed by the "pop in flight" guard.
  if (card && nowDone && !reducedMotion()) {
    applyHabitCardPulse(card, true);
    pulseProgressOrbit();
    const run = () => {
      if (!pendingHabitCommits.delete(run)) return;
      card.classList.remove("just-checked", "just-unchecked");
      commit();
    };
    pendingHabitCommits.add(run);
    setTimeout(run, 420);
  } else commit();
  const isComplete = scored.length > 0 && scored.every(habit => log.completed.includes(habit.id));
  if (!wasComplete && isComplete) showCelebration();
  showToast(i >= 0 ? tr("toast.habitOff") : tr("toast.habitOn"));
}

export function pulseMoodButton(button) {
  if (!button || reducedMotion()) return;
  retarget(button);
  restartClass(button, "just-picked", 480);
}
export function setMood(date, mood, promptReason = true, sourceButton = null) {
  if (isFutureDate(date)) return;
  const current = getLog(date);
  // The written reason survives a mood change; the reason dialog opens with it so it can be edited (M5-27).
  updateData(data => { data.logs[date] = { ...current, mood, moodReason: current.moodReason || "" }; });
  pulseMoodButton(sourceButton);
  renderAll();
  if (drawerOpen()) renderDrawer();
  showToast(tr("toast.mood"));
  if (promptReason) openMoodReasonDialog(date, mood);
}

