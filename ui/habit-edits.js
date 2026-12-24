// Habit list edits: move a habit up/down (keyboard in the list) and delete one (dialog or inspector) with an
// Undo in the toast. The data changes are core/habits.js, written through the data API; this file only asks,
// picks the next selection and moves focus.
/* global appConfirm */
import { pageState } from "./page.js";
import { deletionSnapshot, moveHabit as moveInList, removeHabit, restoreHabit } from "../core/habits.js";
import { readData, updateData } from "./data-store.js";
import { showToast } from "./toast-store.js";
import { tr, languageText } from "./i18n.js";
import { renderAll } from "./page-render.js";
import { displayHabitName } from "./page-language.js";
import { closeHabitDialog, populateHabitInspectorForm } from "./views/HabitEditor.jsx";
import { $, $$ } from "./runtime.js";

// Keyboard focus after the list changed: the habit's own row on the Habits page, otherwise something on Today.
function restoreFocusAfterHabitChange(targetHabitId, source = "") {
  if (source === "inspector" || document.body?.dataset?.activeView === "habits") {
    const row = targetHabitId ? $$(".habit-settings-main").find(button => button.dataset?.id === targetHabitId) : null;
    const fallback = row
      || (!$("#habitInspectorForm")?.hidden && $("#habitInspectorForm input[name=\"name\"]"))
      || $("#openHabitDialog")
      || $(".nav-item.active");
    fallback?.focus?.({ preventScroll: true });
    return;
  }
  const active = document.activeElement;
  if (!active || active === document.body || active.isConnected === false || active.closest?.("dialog:not([open])")) {
    ($(".habit-card button, .habit-card") || $("#openHabitDialog") || $(".nav-item.active"))?.focus?.({ preventScroll: true });
  }
}

function undoHabitDeletion(snapshot, options) {
  const habit = updateData(data => restoreHabit(data, snapshot));
  pageState.selectedHabitSettingsId = habit.id;
  populateHabitInspectorForm(habit.id);
  renderAll();
  restoreFocusAfterHabitChange(habit.id, options.source);
}

export async function confirmAndDeleteHabit(habitId, options = {}) {
  const habit = readData().habits.find(item => item.id === habitId);
  if (!habit) return false;
  if (!await appConfirm(tr("habits.deleteConfirm", { habit: displayHabitName(habit) }))) return false;
  const snapshot = deletionSnapshot(readData(), habit.id);
  if (!snapshot) return false;
  const wasSelected = pageState.selectedHabitSettingsId === habit.id;
  updateData(data => removeHabit(data, habit.id));
  const habits = readData().habits;
  if (pageState.editingHabitId === habit.id && !options.closeDialog) pageState.editingHabitId = null;
  if (wasSelected || !pageState.selectedHabitSettingsId || !habits.some(item => item.id === pageState.selectedHabitSettingsId)) {
    const { index } = snapshot;
    pageState.selectedHabitSettingsId = habits[index]?.id || habits[index - 1]?.id || habits[0]?.id || "";
  }
  populateHabitInspectorForm(pageState.selectedHabitSettingsId);
  if (options.closeDialog) closeHabitDialog();
  renderAll();
  restoreFocusAfterHabitChange(pageState.selectedHabitSettingsId, options.source);
  showToast(tr("habits.deleted", { habit: displayHabitName(habit) }), {
    actionLabel: languageText("撤销", "Undo", "Rückgängig"),
    onAction: () => undoHabitDeletion(snapshot, options),
  });
  return true;
}

export function moveHabit(id, direction) {
  const index = readData().habits.findIndex(habit => habit.id === id);
  if (index < 0 || !readData().habits[index + direction]) return; // at an end: nothing to save
  updateData(data => moveInList(data, id, direction));
  renderAll();
  showToast(tr("habits.moved"));
  $(`.habit-drag-handle[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}

export const deleteHabit = () => confirmAndDeleteHabit(pageState.editingHabitId, { source: "dialog", closeDialog: true });
export const deleteHabitFromInspector = () => confirmAndDeleteHabit(pageState.selectedHabitSettingsId, { source: "inspector", closeDialog: false });

Object.assign(globalThis, { moveHabit, confirmAndDeleteHabit, deleteHabit, deleteHabitFromInspector });
