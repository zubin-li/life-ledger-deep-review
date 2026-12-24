// Moved from ui/legacy/10-toast-undo.js (the old public/app.js).
/* life-ledger-habit-delete-undo-start */
export function ensureToastActionButton(toast) {
  if (!toast) return null;
  let button = $(".toast-action", toast) || toast.querySelector?.(".toast-action");
  if (!button && typeof document !== "undefined" && typeof document.createElement === "function") {
    button = document.createElement("button");
    button.type = "button";
    button.className = "toast-action";
    button.id = "toastAction";
    button.hidden = true;
    button.disabled = true;
    toast.appendChild?.(button);
  }
  return button;
}

export function clearToastActionState(toast = $("#toast")) {
  showToast.activeAction = null;
  if (!toast) return;
  toast.classList?.remove("has-action");
  const button = $(".toast-action", toast) || toast.querySelector?.(".toast-action");
  if (button) {
    button.hidden = true;
    button.disabled = true;
    button.textContent = "";
    button.onclick = null;
    button.onkeydown = null;
  }
}

export function dismissToast(toast = $("#toast")) {
  clearTimeout(showToast.timer);
  showToast.timer = null;
  clearToastActionState(toast);
  toast?.classList?.remove("show");
}

export function showToast(message, options = {}) {
  const toast = $("#toast");
  clearTimeout(showToast.timer);
  showToast.timer = null;
  clearToastActionState(toast);
  if (!toast) return;
  const textNode = $("p", toast) || toast.querySelector?.("p");
  if (textNode) textNode.textContent = message;
  const actionLabel = typeof options?.actionLabel === "string" ? options.actionLabel.trim() : "";
  const onAction = typeof options?.onAction === "function" ? options.onAction : null;
  const hasAction = Boolean(actionLabel && onAction);
  if (hasAction) {
    const button = ensureToastActionButton(toast);
    let consumed = false;
    const runOnce = () => {
      if (consumed || showToast.activeAction !== runOnce) return false;
      consumed = true;
      dismissToast(toast);
      onAction();
      return true;
    };
    showToast.activeAction = runOnce;
    toast.classList?.add("has-action");
    if (button) {
      button.type = "button";
      button.textContent = actionLabel;
      button.hidden = false;
      button.disabled = false;
      button.onclick = event => {
        event?.preventDefault?.();
        runOnce();
      };
      button.onkeydown = event => {
        if (event?.key === "Enter" || event?.key === " " || event?.key === "Spacebar") {
          event.preventDefault?.();
          runOnce();
        } else if (event?.key === "Escape") {
          event.preventDefault?.();
          dismissToast(toast);
        }
      };
    }
  }
  toast.classList?.add("show");
  const duration = Number.isFinite(options?.duration) ? options.duration : (hasAction ? 4500 : 1600);
  showToast.timer = setTimeout(() => {
    dismissToast(toast);
  }, duration);
}

export function createHabitDeletionSnapshot(habitId) {
  const index = state.habits.findIndex(item => item.id === habitId);
  if (index < 0) return null;
  const habit = cloneData(state.habits[index]);
  const logs = [];
  for (const [date, log] of Object.entries(state.logs || {})) {
    if (Array.isArray(log?.completed) && log.completed.includes(habit.id)) {
      logs.push({ date, completed: [...log.completed] });
    }
  }
  return { habit, index, logs };
}

export function restoreFocusAfterHabitChange(targetHabitId, source = "") {
  const inHabitsView = source === "inspector" || document?.body?.dataset?.activeView === "habits";
  if (inHabitsView) {
    const rowButton = targetHabitId
      ? $$(".habit-settings-main").find(button => button.dataset?.id === targetHabitId)
      : null;
    const fallback = rowButton
      || (!($("#habitInspectorForm")?.hidden) && $("#habitInspectorForm input[name=\"name\"]"))
      || $("#openHabitDialog")
      || $(".nav-item.active");
    fallback?.focus?.({ preventScroll: true });
    return;
  }
  const active = document?.activeElement;
  if (!active || active === document?.body || active.isConnected === false || active.closest?.("dialog:not([open])")) {
    const fallback = $(".habit-card button, .habit-card") || $("#openHabitDialog") || $(".nav-item.active");
    fallback?.focus?.({ preventScroll: true });
  }
}

export function restoreHabitDeletion(snapshot, options = {}) {
  if (!snapshot?.habit) return false;
  const restoredHabit = cloneData(snapshot.habit);
  const existingIndex = state.habits.findIndex(item => item.id === restoredHabit.id);
  if (existingIndex >= 0) state.habits.splice(existingIndex, 1);
  const targetIndex = Math.max(0, Math.min(snapshot.index, state.habits.length));
  state.habits.splice(targetIndex, 0, restoredHabit);
  if (!state.logs || typeof state.logs !== "object") state.logs = {};
  for (const entry of snapshot.logs || []) {
    const existingLog = state.logs[entry.date];
    if (existingLog && typeof existingLog === "object") {
      existingLog.completed = [...entry.completed];
    } else {
      state.logs[entry.date] = { completed: [...entry.completed], mood: null, note: "" };
    }
  }
  selectedHabitSettingsId = restoredHabit.id;
  populateHabitInspectorForm(restoredHabit.id);
  saveState();
  renderAll();
  restoreFocusAfterHabitChange(restoredHabit.id, options.source);
  return true;
}

export async function confirmAndDeleteHabit(habitId, options = {}) {
  const initialHabit = state.habits.find(item => item.id === habitId);
  if (!initialHabit) return false;
  const confirmed = await appConfirm(tr("habits.deleteConfirm", { habit: displayHabitName(initialHabit) }));
  if (!confirmed) return false;
  const snapshot = createHabitDeletionSnapshot(initialHabit.id);
  if (!snapshot) return false;
  const { habit: removedHabit, index } = snapshot;
  const wasSelected = selectedHabitSettingsId === removedHabit.id;
  state.habits = state.habits.filter(item => item.id !== removedHabit.id);
  Object.values(state.logs || {}).forEach(log => {
    if (Array.isArray(log?.completed)) {
      log.completed = log.completed.filter(id => id !== removedHabit.id);
    }
  });
  if (editingHabitId === removedHabit.id && !options.closeDialog) editingHabitId = null;
  if (wasSelected || !selectedHabitSettingsId || !state.habits.some(item => item.id === selectedHabitSettingsId)) {
    selectedHabitSettingsId = state.habits[index]?.id || state.habits[index - 1]?.id || state.habits[0]?.id || "";
  }
  populateHabitInspectorForm(selectedHabitSettingsId);
  saveState();
  if (options.closeDialog) closeHabitDialog();
  renderAll();
  restoreFocusAfterHabitChange(selectedHabitSettingsId, options.source);
  showToast(tr("habits.deleted", { habit: displayHabitName(removedHabit) }), {
    actionLabel: languageText("撤销", "Undo", "Rückgängig"),
    onAction: () => {
      restoreHabitDeletion(snapshot, options);
    },
  });
  return true;
}
/* life-ledger-habit-delete-undo-end */
export async function deleteHabit() {
  return confirmAndDeleteHabit(editingHabitId, { source: "dialog", closeDialog: true });
}
export async function deleteHabitFromInspector() {
  return confirmAndDeleteHabit(selectedHabitSettingsId, { source: "inspector", closeDialog: false });
}

export function jumpToMonth(year, month) {
  cursor.setFullYear(year, month);
  renderAll();
  void loadGoogleCalendarMonth(cursor);
}

export function init() {}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { ensureToastActionButton, clearToastActionState, dismissToast, showToast, createHabitDeletionSnapshot, restoreFocusAfterHabitChange, restoreHabitDeletion, confirmAndDeleteHabit, deleteHabit, deleteHabitFromInspector, jumpToMonth };
export const variables = {
  
};
