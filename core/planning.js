// Long-range planning data (state.planning + phase-bound longTermGoals): validation and carrying unfinished
// plans into a new phase. Pure functions (was the top of public/long-range.js).

const copy = value => JSON.parse(JSON.stringify(value));
export const emptyPlanning = () => ({ phases: [], currentPhaseId: "", note: "", updatedAt: 0 });

const isDay = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))
  && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;

export function validPlanning(data) {
  if (!data || typeof data !== "object" || Array.isArray(data) || !Array.isArray(data.phases)) return false;
  if (typeof data.note !== "string" || data.note.length > 30000 || typeof data.currentPhaseId !== "string") return false;
  const ids = new Set();
  return data.phases.every(p => {
    if (!p || typeof p.id !== "string" || !p.id || ids.has(p.id) || typeof p.name !== "string" || !p.name.trim() || p.name.length > 160) return false;
    ids.add(p.id);
    return isDay(p.startDate) && isDay(p.endDate) && p.endDate >= p.startDate && ["active", "closed"].includes(p.status)
      && typeof p.focus === "string" && p.focus.length <= 10000 && Array.isArray(p.events)
      && p.events.every(event => event && typeof event === "object" && typeof event.type === "string" && typeof event.date === "string" && (event.detail === undefined || typeof event.detail === "string"));
  }) && (!data.currentPhaseId || data.phases.some(p => p.id === data.currentPhaseId && p.status !== "closed"));
}

// Unfinished plans of phase fromId, copied into toPhase with only their open steps.
export function carryGoals(goals, fromId, toPhase, id, now) {
  return goals.filter(g => g.phaseId === fromId && (g.status || "active") !== "completed").map(g => ({
    ...copy(g), id: id(), phaseId: toPhase.id, carriedFrom: g.id, status: "active", startDate: toPhase.startDate, reviewDate: toPhase.endDate,
    steps: (g.steps || []).filter(s => !s.done).map(s => ({ id: id(), text: s.text, done: false })),
    events: [{ type: "carried", date: now, detail: fromId }], createdAt: now, updatedAt: now,
  }));
}

export const snapshot = copy;
