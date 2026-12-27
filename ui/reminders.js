// Daily review reminder: the settings (device choice, core/device-prefs), the 30-second clock that sends one
// notification a day after the chosen time, and the store the dialog and the Habits card render from.

import { useSyncExternalStore } from "react";
import { i18nReady, tr } from "./i18n.js";
import { isoDate } from "../core/model.js";
import { showToast } from "./toast-store.js";

export const REMINDER_KEY = "life-ledger-reminder";
const DEFAULTS = { enabled: false, time: "21:00", lastSent: "" };
const listeners = new Set();
let settings = { ...DEFAULTS };
let timer = null;

export function loadReminderSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(globalThis.localStorage.getItem(REMINDER_KEY) || "{}") };
  } catch {
    return { ...DEFAULTS };
  }
}
export function reminderPermission() {
  return "Notification" in window ? Notification.permission : "unsupported";
}
const emit = () => listeners.forEach(listener => listener());
const write = next => {
  settings = next;
  globalThis.LifeLedgerCore.devicePrefs.setPref(REMINDER_KEY, JSON.stringify(next));
  emit();
};
export const reminderSettings = () => settings;
export function useReminder() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener); }, () => settings, () => settings);
}

// Status line for the dialog and the Habits card: [kind, title, help, card text].
export function reminderStatus(current = settings, permission = typeof window === "undefined" ? "default" : reminderPermission()) {
  if (!i18nReady()) return { kind: "", title: "Notifications are not enabled", help: "Permission will only be requested after you save.", card: "Off" };
  const ready = current.enabled && permission === "granted";
  const kind = permission === "denied" || permission === "unsupported" ? "blocked" : ready ? "ready" : "";
  const [title, help] = permission === "unsupported" ? ["reminder.unsupported", "reminder.unsupportedHelp"]
    : permission === "denied" ? ["reminder.denied", "reminder.deniedHelp"]
      : ready ? ["reminder.ready", "reminder.readyHelp"] : ["reminder.off", "reminder.offHelp"];
  return {
    kind,
    title: tr(title),
    help: tr(help, { time: current.time }),
    card: ready ? tr("reminder.cardOn", { time: current.time }) : tr("reminder.cardOff"),
  };
}

export async function requestNotificationPermission() {
  if (!("Notification" in window)) return "unsupported";
  if (Notification.permission === "granted" || Notification.permission === "denied") return Notification.permission;
  return Notification.requestPermission();
}

export async function sendReminderNotification(isTest = false) {
  if (reminderPermission() !== "granted") return false;
  const options = {
    body: tr(isTest ? "reminder.testBody" : "reminder.body"),
    icon: "./assets/app-icon-192.png",
    badge: "./assets/app-icon-192.png",
    tag: isTest ? "life-ledger-reminder-test" : `life-ledger-reminder-${isoDate(new Date())}`,
    renotify: false,
  };
  // No active service worker (blocked, still installing): don't wait forever, fall back after 3 s (M5-20).
  const registration = "serviceWorker" in navigator
    ? await Promise.race([navigator.serviceWorker.ready, new Promise(resolve => setTimeout(resolve, 3000, null))])
    : null;
  if (registration) {
    await registration.showNotification(tr("title"), options);
  } else {
    new Notification(tr("title"), options);
  }
  return true;
}

export async function maybeSendDailyReminder() {
  // Settings changed in another tab count: re-read before deciding, and only add lastSent afterwards (M5-21).
  const latest = loadReminderSettings();
  if (JSON.stringify(latest) !== JSON.stringify(settings)) { settings = latest; emit(); }
  if (!settings.enabled || reminderPermission() !== "granted") return;
  const now = new Date();
  const today = isoDate(now);
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  if (currentTime < settings.time || settings.lastSent === today) return;
  if (await sendReminderNotification()) write({ ...loadReminderSettings(), lastSent: today });
}

function armReminderClock() {
  clearInterval(timer);
  timer = window.setInterval(maybeSendDailyReminder, 30000);
  maybeSendDailyReminder();
}

// Startup and after a backup restore: read the stored choice; a reminder without notification permission is
// switched off (and saved so), then the clock restarts.
export function reloadReminders() {
  settings = loadReminderSettings();
  if (settings.enabled && reminderPermission() !== "granted") write({ enabled: false, time: settings.time });
  else emit();
  armReminderClock();
}

export async function testReminder() {
  const permission = await requestNotificationPermission();
  emit();
  if (permission === "granted") await sendReminderNotification(true);
}

// Save from the dialog; returns whether the dialog can close (not while permission is pending/refused).
export async function saveReminder({ enabled, time }) {
  const permission = enabled ? await requestNotificationPermission() : reminderPermission();
  write({ ...settings, enabled: enabled && permission === "granted", time: time || "21:00" });
  armReminderClock();
  showToast(tr("reminder.saved"));
  return !enabled || permission === "granted";
}

export function openReminderDialog() {
  emit();
  document.querySelector("#reminderDialog")?.showModal();
}

if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (!document.hidden) maybeSendDailyReminder(); });
