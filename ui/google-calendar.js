// Moved from ui/legacy/08-google-calendar.js (the old public/app.js).
import { tr } from "./i18n.js";
import { showToast } from "./toast-store.js";
import { renderCalendar } from "./calendar-review.js";
import { renderDailyGoals, renderDaySchedule, renderDayPlanDialog, calendarPreviewEvents } from "./today-actions.js";
import { $, $$, googleCalendarLoadingMonths, googleCalendarLoadedMonths, googleCalendarEvents } from "./runtime.js";
import { pageState } from "./page.js";
import { renderDrawer } from "./views/DayDrawer.jsx";
import { isoDate, parseDate } from "../core/model.js";

import { demoWorkspaceApi } from "./demo.js";
import { readData } from "./data-store.js";
// The settings dialog and Today's trigger button (Overlays.jsx, TodayTop.jsx) draw from calendarView();
// renderCalendarConnection() repaints them. busy = the button waiting on the server ("connect", "save", "refresh").
// synced counts renderCalendarConnection() calls: the checkboxes are re-seeded from the server then (and on a
// language change), as the old full redraw did; busy/status repaints keep the user's unsaved clicks.
let calendarUi = { status: "", error: false, busy: "" }, synced = 0;
const paintCalendar = () => globalThis.LifeLedgerViews.render("calendarSettings");
const setCalendarUi = patch => { calendarUi = { ...calendarUi, ...patch }; paintCalendar(); };
export function calendarView() {
  const g = pageState.googleCalendar;
  return {
    available: pageState.cloudProvider === "cloudflare" && g.configured, connected: g.connected, accounts: g.accounts,
    hideRecurring: g.hideRecurring, synced, lastSync: formatCalendarSyncTime(g.lastSyncedAt), ...calendarUi,
  };
}

export function formatCalendarSyncTime(timestamp) {
  if (!timestamp) return tr("calendarSync.neverSynced");
  const locale = pageState.currentLang === "zh" ? "zh-CN" : pageState.currentLang === "de" ? "de-DE" : "en-GB";
  return tr("calendarSync.lastSync", {
    time: new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(timestamp)),
  });
}

export function setCalendarSettingsStatus(message = "", isError = false) {
  setCalendarUi({ status: message, error: isError });
}

export function renderCalendarConnection() {
  synced += 1;
  paintCalendar();
}

export async function calendarApi(path, options = {}) {
  if (__LL_OFFLINE__) {
    const error = new Error("offline");
    error.code = "CALENDAR_OFFLINE";
    throw error;
  } else {
    const response = await fetch(`/api/calendar/${path}`, {
      ...options,
      headers: { accept: "application/json", ...(options.body ? { "content-type": "application/json" } : {}), ...(options.headers || {}) },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || `HTTP ${response.status}`);
      error.code = payload.code || "CALENDAR_FAILED";
      error.status = response.status;
      throw error;
    }
    return payload;
  }
}

export function calendarMonthRange(date) {
  const value = typeof date === "string" ? parseDate(date) : new Date(date);
  const year = value.getFullYear();
  const month = value.getMonth();
  const first = new Date(year, month, 1, 0, 0, 0, 0);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset, 0, 0, 0, 0);
  const end = new Date(start); end.setDate(start.getDate() + 42);
  return { key: `${year}-${String(month + 1).padStart(2, "0")}`, start, end };
}

// Bumped on every reset: a month that was still loading when the calendar was disconnected or refreshed is
// dropped when it answers, instead of bringing the old events back (M2-27).
let calendarGeneration = 0;
export function resetCalendarEventCache() {
  calendarGeneration += 1;
  googleCalendarEvents.clear();
  googleCalendarLoadedMonths.clear();
  googleCalendarLoadingMonths.clear();
}

export function calendarEventTime(value, allDay) {
  if (allDay || !value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(11, 16);
  return new Intl.DateTimeFormat(pageState.currentLang === "zh" ? "zh-CN" : pageState.currentLang === "de" ? "de-DE" : "en-GB", {
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(date);
}

// The day an event belongs to is read in this device's zone (a New York 20:00 is the next morning in Berlin), and
// an event over several days shows on each of them (M1-25, M1-26).
function localDayOf(value) {
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? String(value || "").slice(0, 10) : isoDate(at);
}
function eventCoversDate(event, date) {
  let first, last;
  if (event.allDay) {
    first = String(event.start || event.date || "").slice(0, 10);
    const end = parseDate(String(event.end || first).slice(0, 10));
    end.setDate(end.getDate() - 1); // an all-day end date is the day after
    last = isoDate(end);
  } else {
    first = localDayOf(event.start);
    const end = new Date(new Date(event.end || event.start).getTime() - 1);
    last = Number.isNaN(end.getTime()) ? first : isoDate(end);
  }
  if (!first) first = event.date;
  if (!last || last < first) last = first;
  return date >= first && date <= last;
}

export function calendarEventsForDate(date) {
  if (pageState.dayPlanPrototype) return calendarPreviewEvents(date);
  // sample workspace: the persona's own calendar, until a real calendar is connected
  if (!pageState.googleCalendar.connected && demoWorkspaceApi()?.isDemoActive(readData())) return demoWorkspaceApi().demoScheduleFor(pageState.currentLang, date, new Date());
  return [...googleCalendarEvents.values()]
    .filter(event => eventCoversDate(event, date))
    .map(event => ({
      ...event,
      routine: Boolean(event.recurring),
      start: calendarEventTime(event.start, event.allDay),
      end: calendarEventTime(event.end, event.allDay),
    }))
    .sort((a, b) => Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || String(a.start || "").localeCompare(String(b.start || "")));
}

export async function loadGoogleCalendarMonth(date, options = {}) {
  if (!pageState.googleCalendar.connected) return;
  const range = calendarMonthRange(date);
  if (!options.force && (googleCalendarLoadedMonths.has(range.key) || googleCalendarLoadingMonths.has(range.key))) return;
  googleCalendarLoadingMonths.add(range.key);
  const generation = calendarGeneration;
  renderDaySchedule();
  globalThis.LifeLedgerViews.render("weekCalendar");
  try {
    const query = new URLSearchParams({
      timeMin: range.start.toISOString(), timeMax: range.end.toISOString(),
      startDate: isoDate(range.start), endDate: isoDate(range.end),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    });
    const payload = await calendarApi(`events?${query}`);
    if (generation !== calendarGeneration) return;
    const startKey = isoDate(range.start), endKey = isoDate(range.end);
    for (const [id, event] of googleCalendarEvents) {
      if (event.date >= startKey && event.date < endKey) googleCalendarEvents.delete(id);
    }
    for (const event of payload.events || []) googleCalendarEvents.set(event.id, event);
    pageState.googleCalendar.lastSyncedAt = Number(payload.syncedAt || Date.now());
    pageState.googleCalendar.stale = Boolean(payload.stale);
    pageState.googleCalendar.hideRecurring = payload.hideRecurring !== false;
    if (Array.isArray(payload.accountErrors) && payload.accountErrors.length) {
      setCalendarSettingsStatus(tr("calendarSync.accountNeedsReconnect"), true);
    }
    googleCalendarLoadedMonths.add(range.key);
    renderDailyGoals();
    renderCalendar();
    if ($("#dayDrawer").classList.contains("open")) renderDrawer();
    if ($("#dayPlanDialog").open) renderDayPlanDialog();
    renderCalendarConnection();
    if (pageState.googleCalendar.stale) setCalendarSettingsStatus(tr("calendarSync.stale"));
  } catch (error) {
    if (generation !== calendarGeneration) return; // an answer for a connection that was changed meanwhile
    console.warn("Calendar event load failed", { code: error.code, status: error.status });
    if (error.code === "CALENDAR_NOT_CONNECTED") {
      pageState.googleCalendar.connected = false;
      renderCalendarConnection();
      setCalendarSettingsStatus(tr("calendarSync.authExpired"), true);
    } else {
      setCalendarSettingsStatus(tr("calendarSync.error"), true);
    }
  } finally {
    if (generation === calendarGeneration) {
      googleCalendarLoadingMonths.delete(range.key);
      renderDaySchedule();
      globalThis.LifeLedgerViews.render("weekCalendar");
    }
  }
}

export async function loadGoogleCalendarChoices() {
  if (!pageState.googleCalendar.connected) return;
  try {
    const payload = await calendarApi("calendars");
    pageState.googleCalendar.accounts = payload.accounts || [];
    pageState.googleCalendar.connected = pageState.googleCalendar.accounts.length > 0;
    pageState.googleCalendar.hideRecurring = payload.hideRecurring !== false;
    renderCalendarConnection();
  } catch (error) {
    console.warn("Calendar list failed", { code: error.code, status: error.status });
    setCalendarSettingsStatus(error.code === "CALENDAR_RECONNECT_REQUIRED" ? tr("calendarSync.authExpired") : tr("calendarSync.error"), true);
  }
}

export async function initializeGoogleCalendar() {
  if (pageState.cloudProvider !== "cloudflare") return;
  try {
    const status = await calendarApi("status");
    pageState.googleCalendar = { ...pageState.googleCalendar, ...status, accounts: status.accounts || [], configured: Boolean(status.configured), connected: Boolean(status.connected) };
    renderCalendarConnection();
    if (!pageState.googleCalendar.configured || !pageState.googleCalendar.connected) return;
    await Promise.all([loadGoogleCalendarChoices(), loadGoogleCalendarMonth(pageState.cursor), loadGoogleCalendarMonth(pageState.selectedPlanningDate)]);
  } catch (error) {
    console.warn("Calendar status failed", { code: error.code, status: error.status });
  }
}

export async function openGoogleCalendarSettings() {
  renderCalendarConnection();
  setCalendarSettingsStatus();
  $("#calendarSettingsDialog").showModal();
  if (pageState.googleCalendar.connected) await loadGoogleCalendarChoices();
}

export async function connectGoogleCalendar() {
  // At the limit an account whose access expired can still be re-authorised in place (M1-20).
  if (pageState.googleCalendar.accounts.length >= 2 && !pageState.googleCalendar.accounts.some(account => account.errorCode)) {
    setCalendarSettingsStatus(tr("calendarSync.accountLimit"), true);
    return;
  }
  setCalendarUi({ busy: "connect" });
  try {
    const payload = await calendarApi("connect", {
      method: "POST",
      headers: pageState.desktopMode === "tauri-cloud" ? { "X-Life-Ledger-Desktop": "tauri-cloud" } : {},
    });
    location.assign(payload.authorizationUrl);
  } catch (error) {
    setCalendarUi({ busy: "", status: tr("calendarSync.error"), error: true });
  }
}

export async function saveGoogleCalendarPreferences() {
  // An account that could not be read shows no calendars; leaving it out keeps its saved choice (M1-4).
  const unreadable = new Set(pageState.googleCalendar.accounts.filter(account => account.errorCode).map(account => account.connectionId));
  const accounts = $$(".calendar-account-card", $("#calendarAccountsList"))
    .filter(card => !unreadable.has(card.dataset.connectionId))
    .map(card => ({
      connectionId: card.dataset.connectionId,
      selectedCalendarIds: $$('input:checked', card).map(input => input.value),
    }));
  if (!accounts.some(account => account.selectedCalendarIds.length)) {
    setCalendarSettingsStatus(tr("calendarSync.noCalendars"), true);
    return;
  }
  setCalendarUi({ busy: "save" });
  try {
    const payload = await calendarApi("preferences", {
      method: "PUT",
      body: JSON.stringify({ accounts, hideRecurring: $("#calendarHideRecurring").checked }),
    });
    pageState.googleCalendar.accounts = pageState.googleCalendar.accounts.map(account => ({
      ...account,
      selectedCalendarIds: payload.accounts.find(item => item.connectionId === account.connectionId)?.selectedCalendarIds || account.selectedCalendarIds,
    }));
    pageState.googleCalendar.hideRecurring = payload.hideRecurring;
    pageState.dayPlanRoutinesExpanded = !pageState.googleCalendar.hideRecurring;
    resetCalendarEventCache();
    await Promise.all([loadGoogleCalendarMonth(pageState.cursor, { force: true }), loadGoogleCalendarMonth(pageState.selectedPlanningDate, { force: true })]);
    setCalendarSettingsStatus(tr("calendarSync.saved"));
  } catch (error) {
    setCalendarSettingsStatus(tr("calendarSync.error"), true);
  } finally {
    setCalendarUi({ busy: "" });
  }
}

export async function refreshGoogleCalendar() {
  setCalendarUi({ busy: "refresh" });
  resetCalendarEventCache();
  await Promise.all([loadGoogleCalendarMonth(pageState.cursor, { force: true }), loadGoogleCalendarMonth(pageState.selectedPlanningDate, { force: true })]);
  setCalendarUi({ busy: "" });
}

export async function disconnectGoogleCalendar(connectionId) {
  if (!(await window.appConfirm(tr("calendarSync.disconnectConfirm")))) return;
  try {
    const payload = await calendarApi(`disconnect?connectionId=${encodeURIComponent(connectionId)}`, { method: "DELETE" });
    resetCalendarEventCache();
    pageState.googleCalendar = { ...pageState.googleCalendar, connected: Boolean(payload.connected), accounts: payload.accounts || [], lastSyncedAt: 0, stale: false };
    if (!pageState.googleCalendar.connected) $("#calendarSettingsDialog").close();
    else await loadGoogleCalendarChoices();
    renderCalendarConnection();
    renderDailyGoals();
    renderCalendar();
    showToast(tr(payload.revokeFailed ? "calendarSync.revokeFailed" : "calendarSync.disconnected"));
  } catch (error) {
    setCalendarSettingsStatus(tr("calendarSync.error"), true);
  }
}

