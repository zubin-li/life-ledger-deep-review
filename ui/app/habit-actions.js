// Moved from ui/legacy/17-habit-settings.js (the old public/app.js).
// The habit list is ui/views/HabitLibrary.jsx and its editors ui/views/HabitEditor.jsx.
export function moveHabit(id, direction) {
  const index = state.habits.findIndex(habit => habit.id === id);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= state.habits.length) return;
  const [habit] = state.habits.splice(index, 1);
  state.habits.splice(nextIndex, 0, habit);
  saveState();
  renderAll();
  showToast(tr("habits.moved"));
  const nextButton = $(`.habit-drag-handle[data-id="${CSS.escape(id)}"]`);
  nextButton?.focus({ preventScroll: true });
}

export function pulseAllCompleteOrbit() {
  const orbit = $("#progressOrbit");
  if (!orbit || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  orbit.classList.remove("is-progress-bump");
  window.LifeLedgerInteraction.restartClass(orbit, "is-all-complete-orbit", 1900);
}

export function pulseHabitsAllCompleteCard() {
  const card = document.querySelector('[data-card="habits"]');
  if (!card || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  window.LifeLedgerInteraction.restartClass(card, "is-all-complete", 1900);
}

export function showCelebration() {
  const celebration = $("#celebration");
  if (!celebration || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  pulseAllCompleteOrbit();
  pulseHabitsAllCompleteCard();
  window.LifeLedgerInteraction.restartClass(celebration, "show", 1900);
}

export function pulseReviewLedgerStatBtn(btn) {
  LifeLedgerInteraction?.pressBump?.(btn, "is-stat-press");
}

export function pulseReviewScatterJumpChip(btn) {
  LifeLedgerInteraction?.pressBump?.(btn, "is-jump-press");
}

export function isGenericTypingTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target.getAttribute("type") || "text").toLowerCase();
    return type !== "button" && type !== "submit" && type !== "reset" && type !== "checkbox" && type !== "radio";
  }
  return false;
}

export function shouldIgnoreGlobalKeyboardShortcut() {
  if (document.querySelector("dialog[open], .day-drawer.open")) return true;
  if (document.querySelector(".ledger-edit-popover, .ledger-recurring-popover, .ledger-import-popover")) return true;
  return false;
}

let globalKeyboardShortcutBound = false;

export function bindGlobalKeyboardShortcuts() {
  if (globalKeyboardShortcutBound) return;
  globalKeyboardShortcutBound = true;
  document.addEventListener("keydown", event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (shouldIgnoreGlobalKeyboardShortcut()) return;
    if ((event.key === "m" || event.key === "M") && !isGenericTypingTarget(event.target)) {
      event.preventDefault();
      switchToView("ledger");
      requestAnimationFrame(() => requestAnimationFrame(() => window.LifeLedgerLedgerUI?.focusQuickEntry?.()));
    }
  });
}

export function openDrawer(date) {
  selectedDate = date; renderDrawer();
  $("#dayDrawer").classList.add("open"); $("#drawerBackdrop").classList.add("open");
  $("#dayDrawer").setAttribute("aria-hidden", "false");
}
export function closeDrawer() {
  $("#dayDrawer").classList.remove("open"); $("#drawerBackdrop").classList.remove("open");
  $("#dayDrawer").setAttribute("aria-hidden", "true");
  renderDailyGoals();
  if ($("#timelineView")?.classList.contains("active")) void renderTimelineDetail();
}
export function renderDrawerMemory(date) {
  const log = getLog(date);
  const memoryPhotos = calendarPhotosByDate.get(date) || [];
  const memoryContainer = $("#drawerMemoryPhotos");
  memoryContainer.innerHTML = memoryPhotos.map(photo => `<img src="${photo.url}" width="${photo.width || 720}" height="${photo.height || 720}" loading="lazy" alt="" />`).join("");
  memoryContainer.hidden = !memoryPhotos.length;
  const memoryEdit = $("#drawerMemoryEdit");
  memoryEdit.textContent = tr("drawer.memoryEdit");
  memoryEdit.hidden = isFutureDate(date) || !log.mood;
  memoryEdit.title = memoryPhotos.length ? tr("drawer.photoCount", { count: memoryPhotos.length }) : tr("drawer.memoryEdit");
}
export function renderDrawer() {
  const d = parseDate(selectedDate), log = getLog(selectedDate), habits = activeHabits(selectedDate), scoredHabits = dailyHabits(selectedDate), future = isFutureDate(selectedDate);
  $("#drawerWeekday").textContent = weekdayName(d.getDay()).toUpperCase();
  $("#drawerDate").textContent = tr("calendar.dayTitle", { month: d.getMonth() + 1, monthName: monthName(d.getMonth()), day: d.getDate() });
  $("#drawerProgress").textContent = `${log.completed.filter(id => scoredHabits.some(h => h.id === id)).length} / ${scoredHabits.length}`;
  const drawerTitles = $$("#dayDrawer .drawer-section-title h3");
  if (drawerTitles[0]) drawerTitles[0].textContent = tr("drawer.goalTitle");
  if (drawerTitles[1]) drawerTitles[1].textContent = tr("dayPlan.schedule");
  if (drawerTitles[2]) drawerTitles[2].textContent = tr("drawer.moodTitle");
  if (drawerTitles[3]) drawerTitles[3].textContent = tr("drawer.noteTitle");
  setText("label.drawer-section-title span", tr("drawer.markdown"));
  const futureNotice = $("#drawerFutureNotice");
  futureNotice.hidden = !future;
  futureNotice.textContent = future ? tr("drawer.futureLocked") : "";
  $("#drawerHabits").innerHTML = habits.map(h => {
    const done = log.completed.includes(h.id), v = versionFor(h, selectedDate);
    const periodNote = countsTowardDaily(h, selectedDate) ? "" : `<small class="period-note">${v.frequency === "monthly" ? tr("drawer.periodMonthly") : tr("drawer.periodWeekly")}</small>`;
    const habitNote = String(v?.note || "").trim();
    const target = habitMetaLabel(v);
    return `<details class="drawer-habit ${done ? "done" : ""}" data-id="${h.id}" style="${habitStyle(h)}">
      <summary><span><span class="habit-icon">${renderIcon(iconKey(h))}</span><strong>${escapeHtml(displayHabitName(h))}</strong></span><span class="habit-check">${done ? "✓" : "⌄"}</span></summary>
      <div class="drawer-habit-details"><p>${escapeHtml(target)}</p>${habitNote ? `<p class="drawer-habit-note">${escapeHtml(habitNote)}</p>` : ""}${periodNote}<button class="drawer-habit-toggle" type="button" ${future ? "disabled" : ""}>${done ? tr("drawer.undoComplete") : tr("drawer.markComplete")}</button></div>
    </details>`;
  }).join("");
  $$(".drawer-habit-toggle").forEach(button => button.addEventListener("click", () => toggleHabit(selectedDate, button.closest(".drawer-habit").dataset.id)));
  window.LifeLedgerViews.render("drawerSchedule");
  $$("#drawerMood button").forEach(button => {
    button.classList.toggle("selected", button.dataset.mood === log.mood);
    button.disabled = future;
  });
  renderMoodReasonSummary("#drawerMoodReason", log);
  renderDrawerMemory(selectedDate);
  void loadCalendarPhotoMonth(d);
  $("#dayNote").value = log.note || "";
  $("#dayNote").disabled = future;
  $("#completeDay").disabled = future;
}

export function init() {}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { moveHabit, pulseAllCompleteOrbit, pulseHabitsAllCompleteCard, showCelebration, pulseReviewLedgerStatBtn, pulseReviewScatterJumpChip, isGenericTypingTarget, shouldIgnoreGlobalKeyboardShortcut, bindGlobalKeyboardShortcuts, openDrawer, closeDrawer, renderDrawerMemory, renderDrawer };
export const variables = {
  globalKeyboardShortcutBound: [() => globalKeyboardShortcutBound, value => { globalKeyboardShortcutBound = value; }]
};
