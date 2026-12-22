
function applyGoalHorizon() {
  const isWeek = goalHorizon === "week";
  $("#weeklyGoalsPane").hidden = !isWeek;
  $("#longTermGoalsPane").hidden = isWeek;
  $$('[data-goal-horizon]').forEach(button => {
    const active = button.dataset.goalHorizon === goalHorizon;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  window.LifeLedgerInteraction?.syncSegments(document);
}

function formatLongTermReviewDate(value) {
  if (!value) return tr("longTerm.noReview");
  const date = parseDate(value);
  const locale = currentLang === "zh" ? "zh-CN" : currentLang === "de" ? "de-DE" : "en-GB";
  return tr("longTerm.reviewOn", { date: new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric" }).format(date) });
}

function renderLongTermGoals() {
  const goals = state.longTermGoals || [];
  const active = goals.filter(goal => goal.status === "active").length;
  $("#longTermGoalCount").textContent = tr("longTerm.activeCount", { count: active });
  $("#longTermGoalList").innerHTML = goals.length ? goals.map(goal => `<button class="long-term-goal ${escapeHtml(goal.status || "active")}" type="button" data-id="${escapeHtml(goal.id)}">
    <span class="long-term-status" aria-hidden="true"></span>
    <span class="long-term-copy"><strong>${escapeHtml(goal.name)}</strong><small>${escapeHtml(goal.nextAction || tr("longTerm.noNext"))}</small></span>
    <span class="long-term-meta"><b>${escapeHtml(tr(`longTerm.${goal.status || "active"}`))}</b><small>${escapeHtml(formatLongTermReviewDate(goal.reviewDate))}</small></span>
    <span class="long-term-chevron" aria-hidden="true">›</span>
  </button>`).join("") : `<div class="long-term-goals-empty ll-polished long-term-empty">${hairlineEmptyMarkup(
    "./assets/hairline/empty-week-goals.svg",
    languageText("还没有长期目标", "No long-term goals yet", "Noch keine Langfristziele"),
    languageText("添加一个方向，慢慢推进。", "Add a direction worth carrying forward.", "Eine Richtung, die du weiterträgst."),
  )}<button type="button" class="primary-button" id="longTermEmptyAddFirst">${escapeHtml(tr("longTerm.add"))}</button></div>`;
  if (!goals.length) {
    hydrateHairlineMounts($("#longTermGoalList"));
    $("#longTermGoalList .hairline-empty")?.classList.add("ll-empty");
  }
  $$("#longTermGoalList .long-term-goal").forEach(button => button.addEventListener("click", () => openLongTermGoalDialog(button.dataset.id)));
}

function openLongTermGoalDialog(id = null) {
  editingLongTermGoalId = id;
  const goal = (state.longTermGoals || []).find(item => item.id === id);
  const form = $("#longTermGoalForm");
  form.reset();
  form.elements.name.value = goal?.name || "";
  form.elements.nextAction.value = goal?.nextAction || "";
  form.elements.reviewDate.value = goal?.reviewDate || "";
  form.elements.status.value = goal?.status || "active";
  $("#longTermDialogTitle").textContent = tr(goal ? "longTerm.editTitle" : "longTerm.addTitle");
  $("#deleteLongTermGoal").hidden = !goal;
  $("#longTermGoalDialog").showModal();
  window.setTimeout(() => form.elements.name.focus(), 0);
}

function closeLongTermGoalDialog() {
  if ($("#longTermGoalDialog").open) $("#longTermGoalDialog").close();
  editingLongTermGoalId = null;
}

function saveLongTermGoal(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = {
    name: form.elements.name.value.trim(),
    nextAction: form.elements.nextAction.value.trim(),
    reviewDate: form.elements.reviewDate.value || "",
    status: form.elements.status.value || "active",
  };
  if (!values.name) return;
  const goals = [...(state.longTermGoals || [])];
  const index = goals.findIndex(goal => goal.id === editingLongTermGoalId);
  if (index >= 0) goals[index] = { ...goals[index], ...values, updatedAt: Date.now() };
  else goals.push({ id: createId(), ...values, createdAt: Date.now(), updatedAt: Date.now() });
  state.longTermGoals = goals;
  saveState();
  closeLongTermGoalDialog();
  renderWeeklyWorkspace();
  showToast(tr(index >= 0 ? "longTerm.updated" : "longTerm.added"));
}

function deleteLongTermGoal() {
  if (!editingLongTermGoalId) return;
  state.longTermGoals = (state.longTermGoals || []).filter(goal => goal.id !== editingLongTermGoalId);
  saveState();
  closeLongTermGoalDialog();
  renderWeeklyWorkspace();
  showToast(tr("longTerm.removed"));
}

function openLongTermWorkspace() { switchToView('longrange'); }

function timelineRange(date) {
  const from = isoDate(new Date(date.getFullYear(), date.getMonth(), 1, 12));
  const to = isoDate(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12));
  return { from, to };
}

function timelineDateLabel(value) {
  const date = parseDate(value);
  return {
    weekday: formatLocalizedDate(date, { weekday: "short" }),
    day: formatLocalizedDate(date, { day: "numeric" }),
    detail: formatLocalizedDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  };
}

function setJournalCalendarPaintLoading(loading) {
  const card = document.querySelector("#timelineView .timeline-calendar-card.ll-paint-host");
  if (!card) return;
  card.classList.toggle("ll-paint-host--ready", !loading);
}

async function renderTimeline() {
  if (['weeks','months','timeline'].includes(journalMode)) {
    const version = ++timelineRenderVersion;
    timelineRendering = false;
    await renderJournalFeed(version);
    return;
  }
  const version = ++timelineRenderVersion;
  timelineRendering = true;
  const photoMonthKey = monthKey(timelineCursor);
  const awaitingPhotos = Boolean(photoMemories && photosEnabled && !calendarPhotoLoadedMonths.has(photoMonthKey));
  if (awaitingPhotos) setJournalCalendarPaintLoading(true);
  // The photo library reads every month, not only the calendar's month (photos before November were hidden, user 11/15).
  const { from, to } = journalMode === "photos" ? { from: "1970-01-01", to: isoDate(new Date()) } : timelineRange(timelineCursor);
  let photos = [];
  try {
    photos = await photoMemories?.listRange(from, to) || [];
  } catch {
    photos = [];
  }
  photos = mergeDemoTimelinePhotos(photos, from, to);
  if (version !== timelineRenderVersion) {
    timelineRendering = false;
    return;
  }
  [...calendarPhotosByDate.keys()].filter(day => day >= from && day <= to).forEach(day => calendarPhotosByDate.delete(day));
  photos.forEach(photo => calendarPhotosByDate.set(photo.date, [...(calendarPhotosByDate.get(photo.date) || []), photo]));
  calendarPhotoLoadedMonths.add(photoMonthKey);
  const photoDates = new Set(photos.map(photo => photo.date));
  const monthEntryBasis = timelineMonthEntryBasis(timelineCursor, photos);
  const entries = [...monthEntryBasis];
  if (selectedTimelineDate && !entries.some(entry => entry.date === selectedTimelineDate)) {
    entries.push({ date: selectedTimelineDate, log: getLog(selectedTimelineDate) });
  }
  entries.sort((a, b) => b.date.localeCompare(a.date));
  const visibleEntries = applyTimelineFilter(entries);
  if (!visibleEntries.some(entry => entry.date === selectedTimelineDate)) {
    const todayKey = isoDate(new Date());
    selectedTimelineDate = visibleEntries[0]?.date || (todayKey >= from && todayKey <= to ? todayKey : to);
  }
  renderJournalCalendar();
  setJournalCalendarPaintLoading(false);
  renderTimelineEntryList(visibleEntries, monthEntryBasis);
  renderJournalPhotoLibrary(photos);
  renderJournalComposer();
  void renderTimelineDetail();
  $$(".calendar-day").forEach(day => day.classList.toggle("selected", day.dataset.date === selectedTimelineDate));
  const calendarEmptyArt = $("#journalCalendarEmptyArt");
  if (calendarEmptyArt) {
    const isCalendarMode = journalMode === "calendar";
    const isEmpty = monthEntryBasis.length === 0;
    const shouldShow = isCalendarMode && isEmpty;
    calendarEmptyArt.hidden = !shouldShow;
    calendarEmptyArt.setAttribute("aria-hidden", String(!shouldShow));
    if (shouldShow) {
      const cta = languageText("去写今日复盘", "Write today's reflection", "Heutige Reflexion schreiben");
      calendarEmptyArt.className = "journal-calendar-empty ll-polished";
      calendarEmptyArt.innerHTML = `${hairlineEmptyMarkup("./assets/hairline/journal-calendar-empty.svg", tr("timeline.emptyTitle"), tr("timeline.emptyHelp"))}<button type="button" class="primary-button" id="timelineCalendarEmptyWriteToday">${escapeHtml(cta)}</button>`;
      hydrateHairlineMounts(calendarEmptyArt);
      calendarEmptyArt.querySelector(".hairline-empty")?.classList.add("ll-empty");
      wireJournalFeedEmptyActions();
    } else {
      calendarEmptyArt.className = "journal-calendar-empty hairline-mount is-empty";
      calendarEmptyArt.innerHTML = "";
    }
  }
  timelineRendering = false;
}
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}
