// The page render loop (renderAll: the page on screen only), pointer motion on cards, small motion helpers
// and the Journal calendar render. Registered with the page runtime (ui/app/index.js).
/* global applyTimelineFilter, formatLocalizedDate, mergeDemoTimelinePhotos, renderDemoNotice, renderJournalCalendar,
   renderJournalComposer, renderJournalPhotoLibrary, renderLedger, renderLongRange, renderTimelineDetail,
   renderTimelineEntryList, timelineMonthEntryBasis */
import { pageState } from "./page.js";
import { isoDate, monthKey, parseDate } from "../core/model.js";
import { getLog } from "./habit-model.js";
import { switchToView } from "./boot.js";
import { renderHabitSettings } from "./views/HabitEditor.jsx";
import { renderReview, renderCalendar } from "./calendar-review.js";
import { renderToday } from "./today-actions.js";
import { applyLanguage } from "./page-language.js";
import { calendarPhotoLoadedMonths, calendarPhotosByDate, $, $$ } from "./runtime.js";
export function renderAll() {
  applyLanguage();
  renderDemoNotice();
  renderToday();
  renderCalendar();
  // Only the page on screen is redrawn; switchToView() redraws a page when it is opened
  // (a mood click used to rebuild Week + Review too: 62 ms, 340 ms at 4x CPU throttle, 2026-12-22).
  const view = document.body.dataset.activeView || "today";
  if (view === "week") renderWeeklyWorkspace();
  if (view === "review") renderReview();
  if (view === "habits") renderHabitSettings();
  if (document.body.dataset.activeView === "longrange") renderLongRange();
  if (document.body.dataset.activeView === "ledger") renderLedger();
  if ($("#timelineView")?.classList.contains("active")) void renderTimeline();
  decorateMotionSurfaces();
  globalThis.LifeLedgerUI?.notify();
  window.dispatchEvent(new Event("life-ledger-rendered"));
}

// Today's card motion (pointer glow, hover lift / tilt) on every page (user 10/21).
const motionSurfaceSelector = ".hero-card, .mood-card, .habit-card, .daily-goals-card, .calendar-card, .panel, .weekly-goals-panel, .weekly-writing-panel, .score-card, .setting-row, " +
  "#weekView .module-card, .week-calendar-day, .week-insight-card, .horizon-phase-card, .horizon-goal, .horizon-monthly, .horizon-note, .feed-paper, " +
  "#reviewView .insight-metrics > article, #reviewView .insight-observations > article, .review-trend-chart, .insight-habit-panel, .insight-weekday-panel, .insight-period-habits, .review-narrative, .habit-management-editor";

const tiltSurfaceSelector = ".mood-card, .habit-card, .daily-goals-card, .score-card, .setting-row, .week-insight-card, .horizon-goal, #reviewView .insight-metrics > article";

export function motionAllowed() {
  return matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}
// Pages render their cards later (long-range, timeline feed, habit settings): decorate whatever appears.
let motionObserver = null;

export function decorateMotionSurfaces() {
  if (!motionAllowed()) return;
  if (!motionObserver && document.querySelector(".main-content")) {
    let queued = 0;
    motionObserver = new MutationObserver(mutations => { if (mutations.every(m => m.target.closest?.("[data-react-owned]"))) return; if (!queued) queued = requestAnimationFrame(() => { queued = 0; decorateMotionSurfaces(); }); });
    motionObserver.observe(document.querySelector(".main-content"), { childList: true, subtree: true });
  }
  $$(motionSurfaceSelector).forEach(surface => {
    if (surface.closest("[data-react-owned]")) return;
    surface.classList.add("apple-interactive");
    if (surface.matches(tiltSurfaceSelector)) surface.classList.add("apple-tilt");
    if (!surface.querySelector(":scope > .pointer-aura")) {
      const aura = document.createElement("span");
      aura.className = "pointer-aura";
      aura.setAttribute("aria-hidden", "true");
      surface.prepend(aura);
    }
  });
}
export function bindPointerMotion() {
  if (!motionAllowed()) return;
  let pendingFrame = 0;
  let pointerEvent = null;
  document.addEventListener("pointermove", event => {
    const surface = event.target.closest?.(motionSurfaceSelector);
    if (!surface) return;
    pointerEvent = { surface, clientX: event.clientX, clientY: event.clientY };
    if (pendingFrame) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      if (!pointerEvent) return;
      const { surface: activeSurface, clientX, clientY } = pointerEvent;
      const rect = activeSurface.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
      // Only the aura reads the pointer position; setting it on the surface made WebKit
      // restyle the whole card subtree (tables included) on every mouse move.
      const aura = activeSurface.querySelector(":scope > .pointer-aura");
      if (aura) {
        aura.style.setProperty("--pointer-x", `${x}px`);
        aura.style.setProperty("--pointer-y", `${y}px`);
      }
      if (activeSurface.matches(tiltSurfaceSelector)) {
        activeSurface.style.setProperty("--tilt-x", `${((rect.height / 2 - y) / rect.height * 2.2).toFixed(2)}deg`);
        activeSurface.style.setProperty("--tilt-y", `${((x - rect.width / 2) / rect.width * 2.2).toFixed(2)}deg`);
      }
    });
  }, { passive: true });
  document.addEventListener("pointerout", event => {
    const surface = event.target.closest?.(motionSurfaceSelector);
    if (!surface || surface.contains(event.relatedTarget)) return;
    surface.style.setProperty("--tilt-x", "0deg");
    surface.style.setProperty("--tilt-y", "0deg");
  }, { passive: true });
}

export function autoGrowTextarea(textarea) {
  if (!textarea) return;
  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;
}

let weekRevision = 0;

export function renderWeeklyWorkspace() {
  weekRevision++;
  globalThis.LifeLedgerUI?.notify();
}

export function pulseWeekWorkspaceMotion() {
  const retarget = window.LifeLedgerInteraction?.retarget;
  const header = $("#weekView .week-page-header");
  retarget?.(header);
  $("#weekView")?.querySelectorAll(".module-card").forEach((card, index) => {
    card.style.setProperty("--module-i", String(index));
    retarget?.(card);
  });
}

export function pulseModalDialog(dialog) {
  if (!dialog || document.documentElement.classList.contains("motion-reduced")) return;
  window.LifeLedgerInteraction.restartClass(dialog, "is-modal-enter", 520);
}

export function pulseBackupTabSwitch(selected) {
  const panel = $(`[data-backup-panel="${selected}"]`);
  window.LifeLedgerInteraction?.retarget?.(panel);
  const tabs = $(".backup-tabs");
  if (!tabs || document.documentElement.classList.contains("motion-reduced")) return;
  window.LifeLedgerInteraction.restartClass(tabs, "is-tab-switch", 440);
}


export function spotlightReviewScatterSection(section) {
  if (!section) return;
  const reduced = document.documentElement.classList.contains("motion-reduced");
  section.classList.remove(reduced ? "is-scatter-spotlight" : "is-scatter-spotlight-static");
  window.LifeLedgerInteraction.restartClass(section, reduced ? "is-scatter-spotlight-static" : "is-scatter-spotlight", reduced ? 1400 : 720);
}

export function openLongTermWorkspace() { switchToView('longrange'); }

export function timelineRange(date) {
  const from = isoDate(new Date(date.getFullYear(), date.getMonth(), 1, 12));
  const to = isoDate(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12));
  return { from, to };
}

export function timelineDateLabel(value) {
  const date = parseDate(value);
  return {
    weekday: formatLocalizedDate(date, { weekday: "short" }),
    day: formatLocalizedDate(date, { day: "numeric" }),
    detail: formatLocalizedDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  };
}

export function setJournalCalendarPaintLoading(loading) {
  const card = document.querySelector("#timelineView .timeline-calendar-card.ll-paint-host");
  if (!card) return;
  card.classList.toggle("ll-paint-host--ready", !loading);
}

export async function renderTimeline() {
  if (['weeks','months','timeline'].includes(pageState.journalMode)) {
    const version = ++pageState.timelineRenderVersion;
    await window.LifeLedgerViews.journalFeed(version);
    return;
  }
  const version = ++pageState.timelineRenderVersion;
  const photoMonthKey = monthKey(pageState.timelineCursor);
  const awaitingPhotos = Boolean(pageState.photoMemories && pageState.photosEnabled && !calendarPhotoLoadedMonths.has(photoMonthKey));
  if (awaitingPhotos) setJournalCalendarPaintLoading(true);
  // The photo library reads every month, not only the calendar's month (photos before November were hidden, user 11/15).
  const { from, to } = pageState.journalMode === "photos" ? { from: "1970-01-01", to: isoDate(new Date()) } : timelineRange(pageState.timelineCursor);
  let photos = [];
  try {
    photos = await pageState.photoMemories?.listRange(from, to) || [];
  } catch {
    photos = [];
  }
  photos = mergeDemoTimelinePhotos(photos, from, to);
  if (version !== pageState.timelineRenderVersion) {
    return;
  }
  [...calendarPhotosByDate.keys()].filter(day => day >= from && day <= to).forEach(day => calendarPhotosByDate.delete(day));
  photos.forEach(photo => calendarPhotosByDate.set(photo.date, [...(calendarPhotosByDate.get(photo.date) || []), photo]));
  calendarPhotoLoadedMonths.add(photoMonthKey);
  const monthEntryBasis = timelineMonthEntryBasis(pageState.timelineCursor, photos);
  const entries = [...monthEntryBasis];
  if (pageState.selectedTimelineDate && !entries.some(entry => entry.date === pageState.selectedTimelineDate)) {
    entries.push({ date: pageState.selectedTimelineDate, log: getLog(pageState.selectedTimelineDate) });
  }
  entries.sort((a, b) => b.date.localeCompare(a.date));
  const visibleEntries = applyTimelineFilter(entries);
  if (!visibleEntries.some(entry => entry.date === pageState.selectedTimelineDate)) {
    const todayKey = isoDate(new Date());
    pageState.selectedTimelineDate = visibleEntries[0]?.date || (todayKey >= from && todayKey <= to ? todayKey : to);
  }
  pageState.timelineCalendarEmpty = pageState.journalMode === "calendar" && monthEntryBasis.length === 0;
  renderJournalCalendar();
  setJournalCalendarPaintLoading(false);
  renderTimelineEntryList(visibleEntries, monthEntryBasis);
  renderJournalPhotoLibrary(photos);
  renderJournalComposer();
  void renderTimelineDetail();
}
export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

export function init() {}
// Bare-name access from the page code (registered by ui/app/index.js).
export const functions = { renderAll, motionAllowed, decorateMotionSurfaces, bindPointerMotion, autoGrowTextarea, renderWeeklyWorkspace, pulseWeekWorkspaceMotion, pulseModalDialog, pulseBackupTabSwitch, spotlightReviewScatterSection, openLongTermWorkspace, timelineRange, timelineDateLabel, setJournalCalendarPaintLoading, renderTimeline, escapeHtml, motionSurfaceSelector, tiltSurfaceSelector };
export const variables = {
  motionObserver: [() => motionObserver, value => { motionObserver = value; }],
  weekRevision: [() => weekRevision, value => { weekRevision = value; }]
};
