// The one notice at the bottom of the window ("Saved", "Habit deleted · Undo"). showToast() is called from
// everywhere (also the old page scripts, as a global); <Toast> in ui/shell/Overlays.jsx draws it.
import { createStore } from "./store.js";

let current = { message: "", show: false, actionLabel: "", serial: 0 };
let timer = null;
let action = null; // the pending action of the toast on screen; runs at most once

export const toast = createStore(() => current);

function set(patch) {
  current = { ...current, ...patch };
  toast.notify();
}

export function dismissToast() {
  clearTimeout(timer);
  timer = null;
  action = null;
  set({ show: false, actionLabel: "" });
}

// options: { actionLabel, onAction, duration }. A new toast replaces the one on screen (its action is dropped).
export function showToast(message, options = {}) {
  clearTimeout(timer);
  const actionLabel = typeof options?.actionLabel === "string" ? options.actionLabel.trim() : "";
  const onAction = typeof options?.onAction === "function" ? options.onAction : null;
  action = actionLabel && onAction ? onAction : null;
  set({ message: String(message ?? ""), show: true, actionLabel: action ? actionLabel : "", serial: current.serial + 1 });
  const duration = Number.isFinite(options?.duration) ? options.duration : (action ? 4500 : 1600);
  timer = setTimeout(dismissToast, duration);
}

// The toast's button (click, Enter, Space). Returns whether an action ran.
export function runToastAction() {
  const run = action;
  if (!run) return false;
  dismissToast();
  run();
  return true;
}

// Old page scripts call these by bare name.
Object.assign(globalThis, { showToast, dismissToast });
