
// The habit library itself is ui/views/HabitLibrary.jsx; this keeps the inspector form beside it in step.
function renderHabitSettings() {
  $('#habitInspectorForm').hidden = !state.habits.length;
  $("#habitsView")?.classList.toggle("habits-view--empty", !state.habits.length);
  if (!state.habits.some(h=>h.id===selectedHabitSettingsId)) selectedHabitSettingsId=null;
  $('#habitEditorKicker').textContent=languageText('习惯设置','HABIT SETTINGS','GEWOHNHEIT EINSTELLEN');
  $('#habitEditorHelp').textContent=languageText('频率、目标与备注按生效日期保存；名称、图标和启用状态全局更新。','Frequency, targets and notes use the effective date. Name, icon and enabled state change globally.','Häufigkeit, Ziele und Notizen gelten ab dem gewählten Datum. Name, Symbol und Aktivierung ändern sich global.');
  const fields={habitInspectorBasicsLegend:languageText('基础','Basics','Grundlagen'),habitInspectorTrackingLegend:languageText('记录方式','Tracking','Erfassung'),habitInspectorScheduleLegend:languageText('安排','Schedule','Zeitplan'),habitInspectorNameLabel:tr('dialog.name'),habitInspectorNoteLabel:tr('dialog.note'),habitInspectorIconLabel:tr('dialog.icon'),habitInspectorColorLabel:tr('dialog.color'),habitInspectorTrackingModeLabel:tr('dialog.trackingMode'),habitInspectorTrackingCheckLabel:tr('dialog.trackingCheck'),habitInspectorTrackingMeasuredLabel:tr('dialog.trackingMeasured'),habitInspectorTargetLabel:tr('dialog.target'),habitInspectorUnitLabel:tr('dialog.unit'),habitInspectorFrequencyLabel:tr('dialog.frequency'),habitInspectorScheduleLabel:tr('dialog.schedule'),habitInspectorPeriodTargetLabel:tr('dialog.periodTarget'),habitInspectorEffectiveDateLabel:tr('dialog.effectiveDate'),habitInspectorCountsLabel:tr('dialog.dailyScore'),habitInspectorActiveLabel:tr('habits.active'),inspectorDeleteHabitButton:tr('dialog.delete'),inspectorSaveHabitButton:tr('dialog.save')};
  Object.entries(fields).forEach(([id,label])=>setText('#'+id,label));
  $('#habitInspectorForm [name="frequency"]').querySelectorAll('option').forEach(option=>{option.textContent=option.value==='daily'?tr('habits.daily'):option.value==='weekly'?languageText('每周','Weekly','Wöchentlich'):languageText('每月','Monthly','Monatlich');});
  if (!selectedHabitSettingsId && state.habits[0]) {
    selectedHabitSettingsId = state.habits[0].id;
    populateHabitInspectorForm(selectedHabitSettingsId);
  }
  const selected=state.habits.find(h=>h.id===selectedHabitSettingsId);
  $('#habitEditorTitle').textContent=selected?displayHabitName(selected):languageText('选择一个习惯','Choose a habit','Gewohnheit wählen');
  window.LifeLedgerViews?.notify();
}

function moveHabit(id, direction) {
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

function renderIconPicker() {
  const input = $('#habitForm input[name="icon"]');
  const popover = $("#iconPickerPopover");
  if (!input || !popover) return;
  const selected = iconCatalog[input.value] ? input.value : "target";
  $("#iconPickerPreview").innerHTML = renderIcon(selected);
  $("#iconPickerName").textContent = iconLabels[currentLang][selected];
  popover.innerHTML = Object.keys(iconCatalog).map(key => `<button type="button" class="icon-choice ${key === selected ? "selected" : ""}" data-icon="${key}" title="${escapeHtml(iconLabels[currentLang][key])}">${renderIcon(key)}<span>${escapeHtml(iconLabels[currentLang][key])}</span></button>`).join("");
  $$(".icon-choice", popover).forEach(button => button.addEventListener("click", () => {
    input.value = button.dataset.icon;
    popover.hidden = true;
    $("#iconPickerTrigger").setAttribute("aria-expanded", "false");
    renderIconPicker();
  }));
}

function closeHabitPickers(except = "", restoreFocus = false) {
  const pickers = [
    { key: "icon", panel: $("#iconPickerPopover"), trigger: $("#iconPickerTrigger") },
    { key: "color", panel: $("#colorPickerPopover"), trigger: $("#colorPickerTrigger") },
  ];
  pickers.forEach(({ key, panel, trigger }) => {
    if (!panel || !trigger || key === except || panel.hidden) return;
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
  });
}

function toggleHabitPicker(key) {
  const panel = $(`#${key}PickerPopover`);
  const trigger = $(`#${key}PickerTrigger`);
  if (!panel || !trigger) return;
  const opening = panel.hidden;
  closeHabitPickers(opening ? key : "");
  panel.hidden = !opening;
  trigger.setAttribute("aria-expanded", String(opening));
}

function renderColorPicker() {
  const input = $('#habitForm input[name="color"]');
  const popover = $("#colorPickerPopover");
  if (!input || !popover) return;
  const selected = colors[input.value] ? input.value : "sage";
  const selectedColor = colors[selected];
  $("#colorPickerPreview").style.background = selectedColor.solid;
  $("#colorPickerName").textContent = tr(`dialog.colors.${selected}`);
  popover.innerHTML = Object.entries(colors).map(([key, value]) => `
    <button type="button" class="color-choice ${key === selected ? "selected" : ""}" data-color="${key}">
      <i style="--choice-color:${value.solid};--choice-soft:${value.soft}" aria-hidden="true"></i>
      <span>${escapeHtml(tr(`dialog.colors.${key}`))}</span>
      <b aria-hidden="true">${key === selected ? "✓" : ""}</b>
    </button>`).join("");
  $$(".color-choice", popover).forEach(button => button.addEventListener("click", () => {
    input.value = button.dataset.color;
    popover.hidden = true;
    $("#colorPickerTrigger").setAttribute("aria-expanded", "false");
    renderColorPicker();
    updateHabitFormPreview();
  }));
}

function updateHabitFormPreview() {
  const form = $("#habitForm");
  if (!form) return;
  const colorKey = colors[form.elements.color.value] ? form.elements.color.value : "sage";
  const color = colors[colorKey];
  const icon = iconCatalog[form.elements.icon.value] ? form.elements.icon.value : "target";
  const version = {
    trackingMode: form.elements.trackingMode.value,
    note: form.elements.note.value.trim(),
    target: Math.max(1, Number(form.elements.target.value) || 1),
    unit: form.elements.unit.value.trim(),
    frequency: form.elements.frequency.value,
    periodTarget: Number(form.elements.periodTarget.value) || 1,
    scheduleTime: form.elements.scheduleTime.value,
  };
  const preview = $("#habitLivePreview");
  preview.style.setProperty("--habit-color", color.solid);
  preview.style.setProperty("--habit-soft", color.soft);
  $("#habitPreviewIcon").innerHTML = renderIcon(icon);
  $("#habitPreviewName").textContent = form.elements.name.value.trim() || tr("dialog.previewName");
  $("#habitPreviewMeta").textContent = habitMetaLabel(version);
  const previewNote = $("#habitPreviewNote");
  previewNote.textContent = version.note;
  previewNote.hidden = !version.note;
}

function pulseAllCompleteOrbit() {
  const orbit = $("#progressOrbit");
  if (!orbit || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  orbit.classList.remove("is-progress-bump");
  window.LifeLedgerInteraction.restartClass(orbit, "is-all-complete-orbit", 1900);
}

function pulseHabitsAllCompleteCard() {
  const card = document.querySelector('[data-card="habits"]');
  if (!card || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  window.LifeLedgerInteraction.restartClass(card, "is-all-complete", 1900);
}

function showCelebration() {
  const celebration = $("#celebration");
  if (!celebration || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  pulseAllCompleteOrbit();
  pulseHabitsAllCompleteCard();
  window.LifeLedgerInteraction.restartClass(celebration, "show", 1900);
}

function pulseReviewLedgerStatBtn(btn) {
  LifeLedgerInteraction?.pressBump?.(btn, "is-stat-press");
}

function pulseReviewScatterJumpChip(btn) {
  LifeLedgerInteraction?.pressBump?.(btn, "is-jump-press");
}

function isGenericTypingTarget(target) {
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

function shouldIgnoreGlobalKeyboardShortcut() {
  if (document.querySelector("dialog[open], .day-drawer.open")) return true;
  if (document.querySelector(".ledger-edit-popover, .ledger-recurring-popover, .ledger-import-popover")) return true;
  return false;
}

let globalKeyboardShortcutBound = false;
function bindGlobalKeyboardShortcuts() {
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

function openDrawer(date) {
  selectedDate = date; renderDrawer();
  $("#dayDrawer").classList.add("open"); $("#drawerBackdrop").classList.add("open");
  $("#dayDrawer").setAttribute("aria-hidden", "false");
}
function closeDrawer() {
  $("#dayDrawer").classList.remove("open"); $("#drawerBackdrop").classList.remove("open");
  $("#dayDrawer").setAttribute("aria-hidden", "true");
  renderDailyGoals();
  if ($("#timelineView")?.classList.contains("active")) void renderTimelineDetail();
}
function renderDrawerMemory(date) {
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
function renderDrawer() {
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
  const schedule = calendarEventsForDate(selectedDate);
  $("#drawerScheduleCount").textContent = tr("dayPlan.events", { count: schedule.length });
  $("#drawerScheduleList").innerHTML = schedule.map(event => scheduleEventMarkup(event)).join("");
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

function openHabitDialog(id = null) {
  closeHabitPickers();
  editingHabitId = id;
  const form = $("#habitForm"), habit = state.habits.find(h => h.id === id);
  const v = habit ? versionFor(habit, isoDate(new Date())) || habit.versions[habit.versions.length - 1] : null;
  $("#habitDialogTitle").textContent = habit ? tr("dialog.editTitle", { habit: displayHabitName(habit) }) : tr("dialog.addTitle");
  form.elements.name.value = habit?.name || "";
  form.elements.note.value = v?.note || "";
  form.elements.icon.value = habit ? iconKey(habit) : "target";
  form.elements.color.value = habit?.color || "sage";
  form.elements.target.value = v?.target || 30;
  form.elements.unit.value = v?.unit || "分钟";
  form.elements.trackingMode.value = v ? trackingModeFor(v) : "check";
  form.elements.frequency.value = v?.frequency || "daily";
  form.elements.scheduleTime.value = v?.scheduleTime || String(v?.unit || "").match(/^(\d{1,2}:\d{2})/)?.[1] || "";
  form.elements.periodTarget.value = v ? periodTargetFor(v) : 3;
  form.elements.countsTowardDaily.checked = v ? countsTowardDaily(habit, isoDate(new Date())) : true;
  form.elements.effectiveDate.value = isoDate(new Date());
  $("#deleteHabitButton").hidden = !habit;
  applyDialogLanguage();
  renderIconPicker();
  renderColorPicker();
  updateHabitFormRules();
  updateHabitFormPreview();
  $("#habitDialog").showModal();
}
function closeHabitDialog() {
  closeHabitPickers();
  $("#habitDialog").close();
  $("#habitForm").reset();
  editingHabitId = null;
}
function updateHabitFormRules() {
  const form = $("#habitForm");
  const frequency = form.elements.frequency.value;
  const measured = form.elements.trackingMode.value === "measured";
  const periodField = $("#periodTargetField");
  $("#habitTargetField").hidden = !measured;
  $("#habitUnitField").hidden = !measured;
  form.elements.target.required = measured;
  form.elements.unit.required = measured;
  periodField.style.display = frequency === "daily" ? "none" : "";
  form.elements.periodTarget.required = frequency !== "daily";
  form.elements.periodTarget.max = frequency === "weekly" ? 7 : 31;
  updateHabitFormPreview();
}
function saveHabitFromForm(event) {
  event.preventDefault();
  const isEditing = Boolean(editingHabitId);
  const form = new FormData(event.currentTarget);
  const measured = form.get("trackingMode") === "measured";
  const version = {
    trackingMode: measured ? "measured" : "check",
    note: String(form.get("note") || "").trim(),
    target: measured ? +form.get("target") : 1,
    unit: measured ? String(form.get("unit") || "").trim() : "",
    frequency: form.get("frequency"),
    scheduleTime: form.get("scheduleTime") || "",
    periodTarget: form.get("frequency") === "daily" ? null : +form.get("periodTarget"),
    weeklyTarget: form.get("frequency") === "weekly" ? +form.get("periodTarget") : null,
    countsTowardDaily: form.get("countsTowardDaily") === "on",
    effectiveDate: form.get("effectiveDate"),
  };
  if (editingHabitId) {
    const h = state.habits.find(x => x.id === editingHabitId);
    h.name = form.get("name"); h.icon = form.get("icon"); h.color = form.get("color");
    h.versions = h.versions.filter(v => v.effectiveDate !== version.effectiveDate);
    h.versions.push(version);
  } else {
    state.habits.push({ id: createId(), name: form.get("name"), icon: form.get("icon"), color: form.get("color"), active: true, versions: [version] });
  }
  saveState(); closeHabitDialog(); renderAll(); showToast(isEditing ? tr("habits.updated") : tr("habits.added"));
}
async function deleteHabit() {
  return confirmAndDeleteHabit(editingHabitId, { source: "dialog", closeDialog: true });
}
