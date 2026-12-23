// app.js owns mutations and persistence; this bridge publishes only its current UI projection.
export function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.is(a[key], b[key]));
}

// Compare only the small projection fields; never serialize icons or unrelated application data.
export function sameToday(a, b) {
  return a.date === b.date && a.locked === b.locked && a.perPage === b.perPage && a.motion === b.motion &&
    shallowEqual(a.completed, b.completed) && shallowEqual(a.labels, b.labels) &&
    a.habits.length === b.habits.length && a.habits.every((h, i) => {
      const other = b.habits[i];
      return h.id === other.id && h.name === other.name && h.icon === other.icon && h.target === other.target &&
        h.period === other.period && shallowEqual(h.style, other.style);
    });
}

export function createStore(read, equal = shallowEqual) {
  const listeners = new Set();
  let snapshot = read();
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    notify() {
      const next = read();
      if (equal(snapshot, next)) return;
      snapshot = next;
      listeners.forEach(listener => listener());
    },
  };
}

export function orderedTodayHabits(habits, completedIds) {
  const byId = new Map(habits.map(habit => [habit.id, habit]));
  const completed = new Set(completedIds);
  return [...habits.filter(habit => !completed.has(habit.id)),
    ...completedIds.map(id => byId.get(id)).filter(Boolean)];
}
