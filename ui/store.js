// app.js owns mutations and persistence; this bridge publishes only its current UI projection.
export function createStore(read) {
  const listeners = new Set();
  let snapshot;
  let serialized;
  const notify = () => {
    const next = read();
    const text = JSON.stringify(next);
    if (text === serialized) return;
    serialized = text;
    snapshot = next;
    listeners.forEach(listener => listener());
  };
  notify();
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    notify,
  };
}

export function orderedTodayHabits(habits, completedIds) {
  const byId = new Map(habits.map(habit => [habit.id, habit]));
  const completed = new Set(completedIds);
  return [...habits.filter(habit => !completed.has(habit.id)),
    ...completedIds.map(id => byId.get(id)).filter(Boolean)];
}
