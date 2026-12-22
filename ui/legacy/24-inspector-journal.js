
function renderLedger() {
  window.LifeLedgerLedgerUI?.render({
    state: () => state,
    save: () => saveState(),
    text: languageText,
    escape: escapeHtml,
    iso: isoDate,
    lang: () => currentLang,
    locale: () => i18n[currentLang]?.locale || "de-DE",
    monthName: date => new Intl.DateTimeFormat(i18n[currentLang].locale, { month: "long", year: "numeric" }).format(date),
    toast: (message, options) => showToast(message, options),
    monthDailyRows: buildLedgerMonthDailyRows,
    openReviewScatter: openReviewScatterForMonth,
    bindScatterDotTips: bindReviewScatterDotTips,
    switchView: switchToView,
    hairlineEmpty: hairlineEmptyMarkup,
    hydrateHairline: scope => hydrateHairlineMounts(scope || document),
    changed: () => {
      window.LifeLedgerTodayWidgets?.render?.();
    },
  });
}

function setJournalMode(mode) {
  const previousMode = journalMode;
  const previousRects = journalMode === "photos" || mode === "photos"
    ? captureSiblingRects(".journal-photo-library img, .timeline-entry-list img", node => node.src)
    : null;
  journalMode = ['weeks','months','photos','calendar'].includes(mode) ? mode : 'timeline';
  journalVisibleCount = 24;
  const layout = $(".timeline-layout");
  if (layout) layout.dataset.journalLayout = journalMode;
  const journal = $("#timelineView");
  if (journal) journal.dataset.journalLayout = journalMode;

  $$("[data-journal-mode]").forEach(button => {
    const active = button.dataset.journalMode === journalMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  if (journalMode === "photos") timelineFilter = "photos";
  else if (timelineFilter === "photos") timelineFilter = "all";
  $$("[data-timeline-filter]").forEach(button => button.classList.toggle("active", button.dataset.timelineFilter === timelineFilter));
  const feedModes = ["weeks", "months", "timeline"];
  const feedModeChanged = feedModes.includes(previousMode) && feedModes.includes(journalMode) && previousMode !== journalMode;
  const feedPane = $("#journalFeedPane");
  if (feedModeChanged && feedPane) feedPane.classList.add("is-mode-entering");
  const timelineView = $("#timelineView");
  const calendarEntering = journalMode === "calendar" && previousMode !== "calendar";
  if (calendarEntering && timelineView) timelineView.classList.add("is-calendar-entering");
  if ($("#timelineView")?.classList.contains("active")) {
    void renderTimeline().then(() => {
      if (feedModeChanged && feedPane) {
        requestAnimationFrame(() => feedPane.classList.remove("is-mode-entering"));
      }
      if (calendarEntering && timelineView) {
        requestAnimationFrame(() => timelineView.classList.remove("is-calendar-entering"));
      }
    });
    requestAnimationFrame(() => {
      if (previousRects?.size) playFlipFromMap(previousRects, ".journal-photo-library img, .timeline-entry-list img", node => node.src);
    });
  } else if (feedModeChanged && feedPane) {
    feedPane.classList.remove("is-mode-entering");
  }
  if (!($("#timelineView")?.classList.contains("active")) && calendarEntering && timelineView) {
    timelineView.classList.remove("is-calendar-entering");
  }
}

function captureSiblingRects(selector, key = node => node.dataset.id || node.dataset.date) {
  const map = new Map();
  $$(selector).forEach(node => {
    const id = key(node);
    if (!id) return;
    const rect = node.getBoundingClientRect();
    map.set(id, { x: rect.left, y: rect.top, width: rect.width, height: rect.height });
  });
  return map;
}

function playFlipFromMap(previous, selector, key = node => node.dataset.id || node.dataset.date) {
  if (!previous?.size || window.LifeLedgerInteraction?.motionTravelDisabled()) return;
  // ponytail: first 24 nodes travel, the rest snap; enough for any on-screen list.
  window.LifeLedgerInteraction.afterRender(() => {
    const moves = $$(selector).slice(0, 24).map(node => {
      const before = previous.get(key(node));
      if (!before) return;
      const rect = node.getBoundingClientRect();
      const dx = before.x - rect.left;
      const dy = before.y - rect.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      return { node, dx, dy };
    }).filter(Boolean);
    return () => moves.forEach(({ node, dx, dy }) => {
      node.classList.add("is-moving");
      node.style.transition = "none";
      node.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      requestAnimationFrame(() => {
        node.style.transition = "transform 220ms var(--ease-spring)";
        node.style.transform = "translate3d(0, 0, 0)";
      });
      const clear = () => {
        node.style.transition = "";
        node.style.transform = "";
        node.classList.remove("is-moving");
        node.removeEventListener("transitionend", clear);
        node.removeEventListener("transitioncancel", clear);
      };
      node.addEventListener("transitionend", clear);
      node.addEventListener("transitioncancel", clear);
    });
  });
}

function populateHabitInspectorForm(id) {
  const form = $("#habitInspectorForm");
  if (!form) return;
  delete form.dataset.dirty;
  if (!form.dataset.dirtyWatch) { form.dataset.dirtyWatch = "1"; form.addEventListener("input", () => { form.dataset.dirty = "1"; }); form.addEventListener("submit", () => { delete form.dataset.dirty; }); }
  const habit = state.habits.find(item => item.id === id);
  if (!habit) return;
  const v = versionFor(habit, isoDate(new Date())) || habit.versions[habit.versions.length - 1];
  form.elements.name.value = displayHabitName(habit);
  form.elements.note.value = v?.note || "";
  form.elements.icon.value = iconKey(habit);
  form.elements.color.value = habit.color || "sage";
  form.elements.target.value = v?.target || 30;
  form.elements.unit.value = v?.unit || "min";
  form.elements.trackingMode.value = trackingModeFor(v);
  form.elements.frequency.value = v?.frequency || "daily";
  form.elements.scheduleTime.value = v?.scheduleTime || "";
  form.elements.periodTarget.value = periodTargetFor(v);
  form.elements.countsTowardDaily.checked = countsTowardDaily(habit, isoDate(new Date()));
  if (form.elements.active) form.elements.active.checked = habit.active;
  form.elements.effectiveDate.value = isoDate(new Date());
  updateHabitInspectorRules();
  renderInspectorColorSwatches();
  renderInspectorIconPicker();
  renderHabitStreakCalendar(id);
}

function updateHabitInspectorRules() {
  const form = $("#habitInspectorForm");
  if (!form) return;
  const measured = form.elements.trackingMode.value === "measured";
  const frequency = form.elements.frequency.value;
  $("#habitInspectorTargetField").hidden = !measured;
  $("#habitInspectorPeriodTargetField").style.display = frequency === "daily" ? "none" : "";
  syncHabitPeriodStepper();
}

function syncHabitPeriodStepper() {
  const form = $("#habitInspectorForm");
  const host = $("#habitInspectorPeriodStepper");
  const input = form?.elements.periodTarget;
  if (!form || !host || !input || form.elements.frequency.value === "daily") {
    if (host) host.innerHTML = "";
    return;
  }
  mountNumericStepper(host, {
    min: 1,
    max: 7,
    step: 1,
    ariaLabel: tr("dialog.periodTarget"),
    getValue: () => Number(input.value) || 1,
    onChange: value => {
      input.value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    },
  });
}

function mountNumericStepper(host, { min, max, step, getValue, onChange, suffix = "", ariaLabel = "" }) {
  if (!host || !window.LifeLedgerInteraction) return;
  const paint = () => {
    const value = getValue();
    host.innerHTML = `<div class="stepper-chip" role="group" aria-label="${escapeHtml(ariaLabel)}">
      <button type="button" class="stepper-minus" aria-label="-"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
      <span class="stepper-value" data-stepper-value>${value}</span>
      <button type="button" class="stepper-plus" aria-label="+"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
      ${suffix ? `<span class="stepper-suffix">${escapeHtml(suffix)}</span>` : ""}
    </div>`;
    const valueEl = host.querySelector("[data-stepper-value]");
    host.querySelector(".stepper-minus")?.addEventListener("click", () => {
      const previous = valueEl.textContent;
      onChange(LifeLedgerInteraction.clampStepper(getValue() - step, min, max, step));
      if (valueEl.isConnected) LifeLedgerInteraction.rollText(valueEl, String(getValue()), previous);
    });
    host.querySelector(".stepper-plus")?.addEventListener("click", () => {
      const previous = valueEl.textContent;
      onChange(LifeLedgerInteraction.clampStepper(getValue() + step, min, max, step));
      if (valueEl.isConnected) LifeLedgerInteraction.rollText(valueEl, String(getValue()), previous);
    });
  };
  paint();
}

function renderInspectorColorSwatches() {
  const row = $("#inspectorColorSwatches");
  const input = $('#habitInspectorForm input[name="color"]');
  if (!row || !input) return;
  const selected = colors[input.value] ? input.value : "sage";
  row.innerHTML = Object.keys(colors).map(key => {
    const background = inspectorSolidColor(colors[key].solid);
    return `<button type="button" class="color-swatch ${key === selected ? "selected" : ""}" data-color="${key}" style="background-color:${background} !important" aria-label="${escapeHtml(tr(`dialog.colors.${key}`))}"></button>`;
  }).join("");
  $$(".color-swatch", row).forEach(button => button.addEventListener("click", () => {
    input.value = button.dataset.color;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    renderInspectorColorSwatches();
  }));
}

function renderInspectorIconPicker() {
  const input = $('#habitInspectorForm input[name="icon"]');
  const popover = $("#inspectorIconPickerPopover");
  const trigger = $("#inspectorIconPickerTrigger");
  if (!input || !popover || !trigger) return;
  const selected = iconCatalog[input.value] ? input.value : "target";
  $("#inspectorIconPickerPreview").innerHTML = renderIcon(selected);
  $("#inspectorIconPickerName").textContent = iconLabels[currentLang][selected];
  popover.innerHTML = Object.keys(iconCatalog).map(key => `<button type="button" class="icon-choice ${key === selected ? "selected" : ""}" data-icon="${key}" title="${escapeHtml(iconLabels[currentLang][key])}">${renderIcon(key)}</button>`).join("");
  $$(".icon-choice", popover).forEach(button => button.addEventListener("click", () => {
    input.value = button.dataset.icon;
    popover.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    renderInspectorIconPicker();
  }));
}

function renderHabitStreakCalendar(habitId) {
  const host = $("#habitStreakCalendar");
  if (!host) return;
  if (!habitId) {
    host.innerHTML = "";
    return;
  }
  const today = isoDate(new Date());
  const start = parseDate(today);
  start.setDate(start.getDate() - 27);
  const cells = Array.from({ length: 28 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = isoDate(date);
    const done = getLog(key).completed.includes(habitId);
    return `<i class="${done ? "done" : ""}" style="--cell-i:${index}" title="${key}"></i>`;
  }).join("");
  const streak = habitStreak(habitId, today);
  host.innerHTML = `<p>${escapeHtml(languageText(`${streak} 天连续`, `${streak}-day streak`, `${streak} Tage in Folge`))}</p><div class="habit-streak-grid" aria-hidden="true">${cells}</div>`;
}

function openHabitContextMenu(event, habitId, date = selectedPlanningDate) {
  event.preventDefault();
  const menu = $("#habitContextMenu");
  if (!menu) return;
  habitContextMenu = { open: true, habitId, anchor: { x: event.clientX, y: event.clientY }, date };
  const habit = state.habits.find(item => item.id === habitId);
  const done = getLog(date).completed.includes(habitId);
  setText("#habitContextToggle", done ? tr("drawer.undoComplete") : tr("drawer.markComplete"));
  setText("#habitContextEdit", tr("habits.editLabel", { habit: displayHabitName(habit || { name: "" }) }));
  setText("#habitContextDisable", habit?.active ? tr("habits.inactive") : tr("habits.active"));
  setText("#habitContextDelete", tr("dialog.delete"));
  menu.hidden = false;
  menu.style.left = `${event.clientX}px`;
  menu.style.top = `${event.clientY}px`;
  menu.querySelector("[data-habit-context]")?.focus();
}

function saveHabitFromInspector(event) {
  event.preventDefault();
  if (!selectedHabitSettingsId) return openHabitDialog();
  const form = event.currentTarget;
  runSubmitButton($("#inspectorSaveHabitButton"), () => {
  editingHabitId = selectedHabitSettingsId;
  const measured = form.elements.trackingMode.value === "measured";
  const version = {
    trackingMode: measured ? "measured" : "check",
    note: String(form.elements.note.value || "").trim(),
    target: measured ? +form.elements.target.value : 1,
    unit: measured ? String(form.elements.unit.value || "").trim() : "",
    frequency: form.elements.frequency.value,
    scheduleTime: form.elements.scheduleTime.value || "",
    periodTarget: form.elements.frequency.value === "daily" ? null : +form.elements.periodTarget.value,
    weeklyTarget: form.elements.frequency.value === "weekly" ? +form.elements.periodTarget.value : null,
    countsTowardDaily: form.elements.countsTowardDaily.checked,
    effectiveDate: form.elements.effectiveDate.value,
  };
  const habit = state.habits.find(item => item.id === selectedHabitSettingsId);
  if (!habit) return;
  habit.name = form.elements.name.value.trim();
  habit.icon = form.elements.icon.value;
  habit.color = form.elements.color.value;
  habit.active = form.elements.active?.checked ?? habit.active;
  habit.versions = habit.versions.filter(item => item.effectiveDate !== version.effectiveDate);
  habit.versions.push(version);
  saveState();
  renderAll();
  showToast(tr("habits.updated"));
  });
}

function runSubmitButton(button, task, labels = {}) {
  const api = window.LifeLedgerInteraction;
  if (!button || !api) return Promise.resolve(task?.());
  let state = "idle";
  const idleLabel = labels.idle ?? button.dataset.submitIdle ?? button.textContent;
  const busyLabel = labels.busy ?? tr("submit.saving");
  const doneLabel = labels.done ?? tr("submit.saved");
  const errorLabel = labels.error ?? tr("submit.error");
  button.dataset.submitIdle = idleLabel;
  button.style.setProperty("--submit-min-width", `${Math.max(button.offsetWidth, button.scrollWidth)}px`);
  button.classList.add("submit-state-button");
  const setState = next => {
    state = api.submitStateStep(state, next);
    button.dataset.submitState = state;
    button.disabled = state === "busy";
    if (state === "busy") button.textContent = busyLabel;
    if (state === "done") {
      button.textContent = doneLabel;
      announceSubmit(doneLabel);
    }
    if (state === "idle") button.textContent = idleLabel;
    if (state === "error") button.textContent = idleLabel;
  };
  setState("start");
  return Promise.resolve()
    .then(() => task?.())
    .then(() => {
      setState("success");
      window.clearTimeout(button._submitResetTimer);
      button._submitResetTimer = window.setTimeout(() => setState("reset"), 1200);
    })
    .catch(() => {
      setState("fail");
      const error = button.parentElement?.querySelector(".submit-state-error") || (() => {
        const note = document.createElement("p");
        note.className = "submit-state-error";
        button.insertAdjacentElement("afterend", note);
        return note;
      })();
      error.textContent = errorLabel;
      announceSubmit(errorLabel);
    });
}

function announceSubmit(message) {
  const region = $("#submitLiveRegion");
  if (!region) return;
  region.textContent = "";
  requestAnimationFrame(() => {
    region.textContent = message;
  });
}

async function deleteHabitFromInspector() {
  return confirmAndDeleteHabit(selectedHabitSettingsId, { source: "inspector", closeDialog: false });
}

function handleHabitContextAction(action) {
  const { habitId, date } = habitContextMenu;
  const habit = state.habits.find(item => item.id === habitId);
  closeHabitContextMenu();
  if (!habit) return;
  if (action === "toggle") {
    toggleHabit(date, habitId);
    return;
  }
  if (action === "edit") {
    if (document.body.dataset.activeView === "habits") {
      selectedHabitSettingsId = habitId;
      populateHabitInspectorForm(habitId);
      renderHabitSettings();
    } else openHabitDialog(habitId);
    return;
  }
  if (action === "disable") {
    habit.active = !habit.active;
    saveState();
    renderAll();
    return;
  }
  if (action === "delete") {
    selectedHabitSettingsId = habitId;
    deleteHabitFromInspector();
  }
}

function closeHabitContextMenu() {
  const menu = $("#habitContextMenu");
  if (!menu) return;
  menu.hidden = true;
  habitContextMenu = { open: false, habitId: "", anchor: null, date: "" };
}

function renderJournalCalendar() {
  const grid = $("#journalCalendarGrid");
  if (!grid) return;
  const onTimeline = true;
  const viewDate = onTimeline ? timelineCursor : cursor;
  const year = viewDate.getFullYear(), month = viewDate.getMonth();
  $("#journalCalendarTitle").textContent = tr("calendar.title", { year, month: month + 1, monthName: monthName(month) });
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset, 12);
  const today = isoDate(new Date());
  const cells = [];
  const currentWeek = isoWeekKey(new Date());
  let monthProgressTotal = 0;
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = isoDate(d), log = getLog(key), scoredHabits = dailyHabits(key);
    const completed = scoredHabits.filter(h => log.completed.includes(h.id)).length;
    const progress = scoredHabits.length ? Math.round(completed / scoredHabits.length * 100) : 0;
    if (d.getMonth() === month) monthProgressTotal += progress;
    const schedule = calendarEventsForDate(key);
    const dayPhotos = calendarPhotosByDate.get(key) || [];
    const reason = String(log.moodReason || "").trim();
    const moodClass = calendarViewMode === "mood" ? moodCalendarClass(log.mood) : "";
    const heatClass = calendarViewMode === "heatmap" ? `heat-${calendarHeatLevel(progress)}` : "";
    const moodText = log.mood ? moodLabel(log.mood) : tr("calendar.empty");
    const memoryStatus = [reason ? tr("moodReason.summary", { reason }) : "", dayPhotos.length ? tr("drawer.photoCount", { count: dayPhotos.length }) : ""].filter(Boolean).join(" · ");
    const accessibleStatus = [calendarViewMode === "mood" ? moodText : `${progress}%`, memoryStatus].filter(Boolean).join(" · ");
    cells.push(`<button class="calendar-day ${moodClass} ${heatClass} ${d.getMonth() !== month ? "outside" : ""} ${key === today ? "today" : ""} ${key > today ? "future" : ""} ${isoWeekKey(d) === currentWeek ? "current-week" : ""} ${onTimeline && key === selectedTimelineDate ? "selected" : ""}" data-date="${key}" aria-label="${escapeHtml(formatDateChip(d))} · ${escapeHtml(accessibleStatus)}">
      <span class="day-number">${d.getDate()}</span>${calendarViewMode === "mood" && log.mood ? `<span class="day-mood mood-${log.mood === "低落" ? "low" : log.mood === "平静" ? "calm" : "good"}">${moodCalendarIcon(log.mood)}</span>` : ""}
      ${reason || dayPhotos.length ? `<span class="day-memory-status">${dayPhotos.length ? `<i class="day-photo-marker" title="${escapeHtml(tr("drawer.photoCount", { count: dayPhotos.length }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="m5 18 5-4 3 2 3-3 3 5"/></svg><b>${dayPhotos.length}</b></i>` : ""}${reason ? `<i class="day-reason-marker" title="${escapeHtml(reason)}">“</i>` : ""}</span>` : ""}
      ${schedule.length ? `<span class="day-calendar-status" title="${escapeHtml(tr("calendarSync.calendarEvents"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 9.5h17"/></svg><b>${schedule.length}</b></span>` : ""}
      ${calendarViewMode === "heatmap" ? `<span class="day-percent">${progress}%</span>` : ""}
    </button>`);
  }
  const monthMark = $("#journalCalendarMonthMark");
  if (monthMark) monthMark.textContent = String(month + 1).padStart(2, "0");
  const journalMonthCompletion = $("#journalMonthCompletion");
  if (journalMonthCompletion) journalMonthCompletion.textContent = `${Math.round(monthProgressTotal / new Date(year, month + 1, 0).getDate())}%`;
  grid.dataset.mode = calendarViewMode;
  grid.innerHTML = cells.join("");
  $$('#timelineView [data-calendar-view]').forEach(button => {
    const active = button.dataset.calendarView === calendarViewMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderJournalCalendarLegend();
  void loadCalendarPhotoMonth(viewDate);
  $$("#timelineView .calendar-day").forEach(day => day.addEventListener("click", () => {
    if (onTimeline) {
      selectedTimelineDate = day.dataset.date;
      void renderTimeline().then(() => {
        // phones: the detail sits under the calendar — bring it into view so the tap visibly does something
        if (!document.documentElement.hasAttribute("data-workspace")) $("#timelineDetail")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      });
      return;
    }
    if (isFutureDate(day.dataset.date)) selectPlanningDate(day.dataset.date, { scroll: true });
    else openDrawer(day.dataset.date);
  }));
}

function renderJournalCalendarLegend() {
  const legend = $("#timelineView .calendar-legend");
  if (!legend) return;
  legend.dataset.mode = calendarViewMode;
  legend.innerHTML = calendarViewMode === "mood"
    ? `<span><i class="legend-mood mood-good">${moodCalendarIcon("很好")}</i>${tr("calendar.moodGood")}</span><span><i class="legend-mood mood-calm">${moodCalendarIcon("平静")}</i>${tr("calendar.moodCalm")}</span><span><i class="legend-mood mood-low">${moodCalendarIcon("低落")}</i>${tr("calendar.moodLow")}</span>`
    : `<span><i class="legend-heat heat-0"></i>${tr("calendar.heatNone")}</span><span><i class="legend-heat heat-1"></i>${tr("calendar.heatLow")}</span><span><i class="legend-heat heat-2"></i>${tr("calendar.heatMedium")}</span><span><i class="legend-heat heat-4"></i>${tr("calendar.heatHigh")}</span>`;
}
