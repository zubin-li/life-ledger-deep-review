// Life Ledger data core: reordering a habit, removing one and undoing that. Pure changes on the state object; run them inside
// store.update so the result is saved (and synced) once.

// Everything needed to put the habit back exactly: the habit, its position, and every day it was ticked
// (the whole completed list of that day, so the original order comes back too).
export function deletionSnapshot(state, habitId) {
  const index = state.habits.findIndex(item => item.id === habitId);
  if (index < 0) return null;
  const habit = structuredClone(state.habits[index]);
  const logs = Object.entries(state.logs || {})
    .filter(([, log]) => Array.isArray(log?.completed) && log.completed.includes(habitId))
    .map(([date, log]) => ({ date, completed: [...log.completed] }));
  return { habit, index, logs };
}

export function removeHabit(state, habitId) {
  state.habits = state.habits.filter(item => item.id !== habitId);
  for (const log of Object.values(state.logs || {})) {
    if (Array.isArray(log?.completed)) log.completed = log.completed.filter(id => id !== habitId);
  }
}

export function restoreHabit(state, snapshot) {
  const habit = structuredClone(snapshot.habit);
  const existing = state.habits.findIndex(item => item.id === habit.id);
  if (existing >= 0) state.habits.splice(existing, 1);
  state.habits.splice(Math.max(0, Math.min(snapshot.index, state.habits.length)), 0, habit);
  if (!state.logs || typeof state.logs !== "object") state.logs = {};
  for (const { date, completed } of snapshot.logs || []) {
    const log = state.logs[date];
    // Only this habit's check-ins come back; other habits ticked since the delete stay as they are (M5-7).
    if (!completed.includes(habit.id)) continue;
    if (log && typeof log === "object") log.completed = [...new Set([...(Array.isArray(log.completed) ? log.completed : []), habit.id])];
    else state.logs[date] = { completed: [habit.id], mood: null, note: "" };
  }
  return habit;
}

// One step up (-1) or down (+1) in the list; false at either end.
export function moveHabit(state, habitId, direction) {
  const index = state.habits.findIndex(habit => habit.id === habitId);
  const next = index + direction;
  if (index < 0 || next < 0 || next >= state.habits.length) return false;
  const [habit] = state.habits.splice(index, 1);
  state.habits.splice(next, 0, habit);
  return true;
}
