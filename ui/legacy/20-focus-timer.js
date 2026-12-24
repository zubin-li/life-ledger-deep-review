// Focus minutes per day for Review and the Today widgets; the timer itself is ui/views/Focus.jsx.

function focusSessionMinutes(session) {
  return Math.max(0, Number(session?.actualMinutes) || 0);
}

function focusSessionsBetween(start, end) {
  return (state.focusSessions || []).filter(session => session.date >= start && session.date <= end);
}

function focusTodayStats() {
  const today = isoDate(new Date());
  const sessions = focusSessionsBetween(today, today);
  return {
    minutes: Math.round(sessions.reduce((sum, session) => sum + focusSessionMinutes(session), 0)),
  };
}
