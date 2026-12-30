// Habit versions: the record a habit form's draft becomes, and storing it on the habit (one version per effective
// date). Run writeVersion inside store.update so the result is saved (and synced) once.

export function versionFromDraft(d) {
  const measured = d.trackingMode === "measured";
  return {
    trackingMode: measured ? "measured" : "check",
    note: String(d.note || "").trim(),
    target: measured ? +d.target : 1,
    unit: measured ? String(d.unit || "").trim() : "",
    frequency: d.frequency,
    scheduleTime: d.scheduleTime || "",
    periodTarget: d.frequency === "daily" ? null : +d.periodTarget,
    weeklyTarget: d.frequency === "weekly" ? +d.periodTarget : null,
    countsTowardDaily: Boolean(d.countsTowardDaily),
    effectiveDate: d.effectiveDate,
  };
}

export function writeVersion(habit, version) {
  habit.versions = habit.versions.filter(item => item.effectiveDate !== version.effectiveDate);
  habit.versions.push(version);
}
