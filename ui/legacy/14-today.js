
function spendInsightDailyRows(endIso, dayCount = 30) {
  const L = globalThis.LifeLedgerLedger;
  if (!state.ledger || !L) return [];
  const ledger = L.normalize(state.ledger, { lang: currentLang });
  if (!ledger.transactions?.length) return [];
  const cursor = parseDate(endIso);
  const rows = [];
  for (let i = 0; i < dayCount; i += 1) {
    const date = isoDate(cursor);
    const scored = dailyHabits(date);
    const done = scored.filter(h => getLog(date).completed.includes(h.id)).length;
    const completionPercent = scored.length ? Math.round((done / scored.length) * 100) : null;
    rows.push({
      date,
      mood: getLog(date).mood,
      spendMinor: L.spendingTodayMinor(ledger, date),
      completionPercent,
    });
    cursor.setDate(cursor.getDate() - 1);
  }
  return rows;
}





function renderToday() {
  const date = selectedPlanningDate;
  const selected = parseDate(date);
  const viewingToday = date === isoDate(new Date());
  const future = isFutureDate(date);
  const log = getLog(date);
  const scoredHabits = dailyHabits(date);
  const complete = log.completed.filter(id => scoredHabits.some(h => h.id === id)).length;
  const progress = scoredHabits.length ? Math.round(complete / scoredHabits.length * 100) : 0;
  const heroCard = $(".hero-card");
  if (heroCard) {
    heroCard.dataset.viewingToday = viewingToday ? "true" : "false";
    if (viewingToday) {
      const hour = new Date().getHours();
      const daypart = hour >= 5 && hour < 12 ? "morning"
        : hour >= 12 && hour < 18 ? "afternoon"
          : hour >= 18 && hour < 23 ? "evening"
            : "night";
      heroCard.dataset.daypart = daypart;
    } else {
      delete heroCard.dataset.daypart;
    }
  }
  $("#todayDateChip").textContent = formatDateChip(selected);
  const heroCardEl = $(".hero-card");
  if (heroCardEl && heroCardEl.dataset.planDate && heroCardEl.dataset.planDate !== date) {
    window.LifeLedgerInteraction.restartClass(heroCardEl, "is-day-retarget", 480);
  }
  if (heroCardEl) heroCardEl.dataset.planDate = date;
  // Future day (user 10/22: "什么都点不了"): say why, and point to what can be done — goals and schedule.
  $("#heroProgressText").textContent = future
    ? languageText("这一天还没到 · 可以先安排目标和日程", "This day hasn't come yet · plan goals and schedule now", "Dieser Tag kommt noch · Ziele und Termine jetzt planen")
    : tr("hero.progressText", { done: complete, total: scoredHabits.length });
  $(".mood-card")?.classList.toggle("is-future", future);
  $(".mood-card")?.setAttribute("data-future-hint", future ? languageText("当天再记录心情", "Mood opens on the day", "Stimmung am Tag selbst") : "");
  setText(".progress-orbit-label", tr(viewingToday ? "hero.progress" : "hero.selectedProgress"));
  setText(".mood-card h3", tr(viewingToday ? "mood.title" : "mood.selectedTitle"));
  const moodHit = $("#moodCardHit");
  if (moodHit) moodHit.setAttribute("aria-label", `${tr(viewingToday ? "mood.title" : "mood.selectedTitle")}, ${log.mood ? moodLabel(log.mood) : "—"}, ${tr("drawer.moodTitle")}`);
  setText(".habits-heading h2", tr(viewingToday ? "foundations.title" : "foundations.selectedTitle"));
  const foundationsCount = `${complete}/${scoredHabits.length}`;
  const foundationsCountEl = $("#foundationsCount");
  if (foundationsCountEl) foundationsCountEl.textContent = foundationsCount;
  const foundationsHit = $("#foundationsCardHit");
  if (foundationsHit) foundationsHit.setAttribute("aria-label", `${tr(viewingToday ? "foundations.title" : "foundations.selectedTitle")}, ${foundationsCount}, ${tr("foundations.adjust")}`);
  const progressNumber = $("#progressNumber");
  const progressCount = `${complete} / ${scoredHabits.length}`;
  if (progressNumber && progressNumber.dataset.value !== progressCount) {
    progressNumber.dataset.value = progressCount;
    const prevComplete = progressNumber.dataset.complete || "";
    const nextComplete = String(complete);
    progressNumber.innerHTML = `<b>${complete}</b><small>/ ${scoredHabits.length}</small>`;
    const completeEl = progressNumber.querySelector("b");
    if (completeEl && prevComplete && prevComplete !== nextComplete) {
      LifeLedgerInteraction?.rollText(completeEl, nextComplete, prevComplete);
    }
    progressNumber.dataset.complete = nextComplete;
    window.LifeLedgerInteraction.restartClass(progressNumber, "number-pop");
  }
  $("#progressOrbit").style.setProperty("--progress", progress);
  globalThis.LifeLedgerUI?.notify();
  $$("#quickMood button").forEach(button => {
    button.classList.toggle("selected", button.dataset.mood === log.mood);
    button.disabled = future;
  });
  renderMoodReasonSummary("#quickMoodReason", log);
  renderDailyGoals();
}

function renderDailyGoals() {
  renderDayRoll();
  renderDaySchedule();
  const selected = parseDate(selectedPlanningDate);
  $("#todayPlanDate").textContent = formatDateChip(selected);
  $("#journalPlanDate").textContent = formatDateChip(selected);
  renderHomeJournal();
}

function calendarPreviewEvents(date) {
  if (!dayPlanPrototype) return [];
  const selected = parseDate(date);
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const offset = Math.round((selected - today) / 86400000);
  const routines = [
    { id: "routine-morning", start: "06:30", end: "07:30", routine: true, title: languageText("早起与健身", "Morning routine & gym", "Morgenroutine & Training") },
    { id: "routine-reading", start: "08:00", end: "08:30", routine: true, title: languageText("晨间阅读", "Morning reading", "Morgenlektüre") },
    { id: "routine-plan", start: "09:15", end: "09:35", routine: true, title: languageText("整理今日计划", "Review today's plan", "Tagesplan prüfen") },
    { id: "routine-cat", start: "21:30", end: "21:40", routine: true, title: languageText("给猫零食", "Cat treat", "Katzensnack") },
    { id: "routine-tidy", start: "22:00", end: "22:20", routine: true, title: languageText("每日整理", "Daily tidy", "Tägliches Aufräumen") },
  ];
  const oneOffByOffset = {
    "-1": [{ id: "writing-time", start: "16:00", end: "17:30", title: languageText("个人写作时间", "Personal writing time", "Persönliche Schreibzeit") }],
    0: [
      { id: "weekly-plan", start: "09:00", end: "09:45", title: languageText("整理本周计划", "Review the week plan", "Wochenplan ordnen") },
      { id: "reading-notes", start: "14:30", end: "15:15", title: languageText("整理阅读笔记", "Organise reading notes", "Lesenotizen ordnen") },
      { id: "evening-walk", start: "18:00", end: "19:00", title: languageText("傍晚散步", "Evening walk", "Abendspaziergang") },
    ],
    2: [{ id: "dentist", start: "08:00", end: "10:00", title: languageText("牙医检查", "Dentist appointment", "Zahnarzttermin") }],
    4: [{ id: "book-evening", allDay: true, title: languageText("朋友读书会", "Book evening with friends", "Bücherabend mit Freunden") }],
  };
  return [...(oneOffByOffset[offset] || []), ...routines].map(event => ({ ...event, date }));
}

function eventDuration(event) {
  if (event.allDay || !event.start || !event.end) return "";
  const [startHour, startMinute] = event.start.split(":").map(Number);
  const [endHour, endMinute] = event.end.split(":").map(Number);
  const minutes = Math.max(0, (endHour * 60 + endMinute) - (startHour * 60 + startMinute));
  if (!minutes) return "";
  if (currentLang === "zh") return minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} 小时` : `${minutes} 分钟`;
  if (currentLang === "de") return minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} Std.` : `${minutes} Min.`;
  return minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} hr` : `${minutes} min`;
}

function scheduleEventMarkup(event, compact = false) {
  const time = event.allDay ? tr("dayPlan.allDay") : event.start;
  const duration = eventDuration(event);
  const details = [...new Set([duration, event.calendarName, event.accountLabel].filter(Boolean))];
  return `<article class="day-schedule-event ${event.routine ? "routine" : ""} ${event.allDay ? "all-day" : ""}" style="--event-color:${escapeHtml(event.calendarColor || "#6f95c8")}">
    <time>${escapeHtml(time)}</time>
    <div><strong>${escapeHtml(event.title)}</strong>${details.length ? `<small>${details.map(escapeHtml).join(" · ")}</small>` : ""}</div>
    ${event.routine && !compact ? `<span class="routine-label">${escapeHtml(tr("dayPlan.routine"))}</span>` : ""}
  </article>`;
}

function renderDaySchedule() {
  const events = calendarEventsForDate(selectedPlanningDate);
  const important = events.filter(event => !event.routine);
  const routines = events.filter(event => event.routine);
  $("#dayScheduleList").innerHTML = important.length
    ? important.slice(0, 3).map(event => scheduleEventMarkup(event, true)).join("")
    : `<p class="day-schedule-empty">${tr("dayPlan.noEvents")}</p>`;
  const toggle = $("#toggleRoutineEvents");
  toggle.hidden = !routines.length;
  toggle.setAttribute("aria-expanded", String(dayPlanRoutinesExpanded));
  $("span", toggle).textContent = dayPlanRoutinesExpanded ? tr("dayPlan.routinesShown") : tr("dayPlan.routinesHidden", { count: routines.length });
  $("b", toggle).textContent = dayPlanRoutinesExpanded ? "⌃" : "⌄";
  $("#routineEventList").hidden = !dayPlanRoutinesExpanded;
  $("#routineEventList").innerHTML = routines.map(event => scheduleEventMarkup(event)).join("");
}

function formatDayPlanDialogDate(date) {
  const value = parseDate(date);
  if (currentLang === "zh") return `${value.getMonth() + 1}月${value.getDate()}日 · ${weekdayName(value.getDay())}`;
  const locale = currentLang === "de" ? "de-DE" : "en-GB";
  return `${new Intl.DateTimeFormat(locale, { month: "long", day: "numeric" }).format(value)} · ${weekdayName(value.getDay())}`;
}

function renderDayPlanDialog() {
  const events = calendarEventsForDate(selectedPlanningDate);
  const ordered = [...events].sort((a, b) => Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || String(a.start || "").localeCompare(String(b.start || "")));
  $("#dayPlanDialogDate").textContent = formatDayPlanDialogDate(selectedPlanningDate);
  $("#dayPlanTimeline").innerHTML = ordered.map(event => scheduleEventMarkup(event)).join("");
}

function openDayPlanDialog() {
  renderDayPlanDialog();
  $("#dayPlanDialog").showModal();
}

function renderDayRoll() {
  const selected = parseDate(selectedPlanningDate);
  const today = isoDate(new Date());
  $("#dayRoll").innerHTML = Array.from({ length: 5 }, (_, index) => {
    const date = new Date(selected);
    date.setDate(selected.getDate() + index - 2);
    const key = isoDate(date);
    return `<button type="button" class="day-roll-item ${key === selectedPlanningDate ? "active" : ""} ${key === today ? "today" : ""}" data-date="${key}">
      <span>${weekdayShortName(date.getDay())}</span><strong>${date.getDate()}</strong>
    </button>`;
  }).join("");
  $$("#dayRoll .day-roll-item").forEach(button => button.addEventListener("click", () => selectPlanningDate(button.dataset.date)));
}

function selectPlanningDate(date, options = {}) {
  selectedPlanningDate = date;
  dayPlanRoutinesExpanded = false;
  const selected = parseDate(date);
  cursor = new Date(selected);
  setDailyToolPage("journal", { smooth: false });
  renderAll();
  void loadGoogleCalendarMonth(selected);
  if (options.scroll) $(".daily-planning-grid")?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function shiftPlanningDay(amount) {
  const date = parseDate(selectedPlanningDate);
  date.setDate(date.getDate() + amount);
  selectPlanningDate(isoDate(date));
}

function isFutureDate(date) {
  return date > isoDate(new Date());
}

function updateDailyToolControls(page) {
  if (page === "focus" || page === "journal") dailyToolPage = page;
  const card = $(".daily-tool-card");
  if (card) card.dataset.toolPage = dailyToolPage;
  $$('[data-daily-tool]').forEach(button => {
    const active = button.dataset.dailyTool === dailyToolPage;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $$('[data-daily-tool-page]').forEach(button => {
    const active = button.dataset.dailyToolPage === dailyToolPage;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "true" : "false");
  });
  const journal = $("#journalToolPanel");
  const focus = $("#focusToolPanel");
  journal?.setAttribute("aria-hidden", String(dailyToolPage !== "journal"));
  focus?.setAttribute("aria-hidden", String(dailyToolPage !== "focus"));
  if (journal) journal.inert = dailyToolPage !== "journal";
  if (focus) focus.inert = dailyToolPage !== "focus";
}

function setDailyToolPage(page, options = {}) {
  const nextPage = page === "focus" ? "focus" : "journal";
  updateDailyToolControls(nextPage);
  const viewport = $("#dailyToolViewport");
  if (!viewport) return;
  const left = nextPage === "focus" ? viewport.clientWidth : 0;
  if (typeof viewport.scrollTo === "function") {
    viewport.scrollTo({ left, behavior: options.smooth === false ? "auto" : "smooth" });
  } else {
    viewport.scrollLeft = left;
  }
}

function syncDailyToolPageFromScroll() {
  const viewport = $("#dailyToolViewport");
  if (!viewport?.clientWidth) return;
  updateDailyToolControls(viewport.scrollLeft >= viewport.clientWidth / 2 ? "focus" : "journal");
}

function voiceContextTerms(date) {
  const terms = [];
  const add = value => {
    const term = String(value || "").replace(/\s+/g, " ").trim();
    if (!term || terms.some(existing => existing.toLocaleLowerCase() === term.toLocaleLowerCase())) return;
    if (terms.length < 16) terms.push(term.slice(0, 64));
  };

  activeHabits(date).forEach(habit => add(displayHabitName(habit)));
  add(state.focusSettings?.defaultTopic);
  [...(state.focusSessions || [])].reverse().slice(0, 12).forEach(session => add(session.label));
  (state.weeklyGoals[isoWeekKey(parseDate(date))] || []).forEach(goal => add(goal.text));
  (state.longTermGoals || []).filter(goal => (goal.status || "active") === "active").forEach(goal => add(goal.name));
  return terms;
}

function renderHomeJournal() {
  const future = isFutureDate(selectedPlanningDate);
  const textarea = $("#homeDayNote");
  textarea.value = getLog(selectedPlanningDate).note || "";
  textarea.disabled = future;
  $(".daily-journal-card").classList.toggle("future-locked", future);
  $("#journalAvailability").textContent = future ? tr("journal.futureLocked") : "";
  voiceReflection?.setContext({
    date: selectedPlanningDate,
    isToday: selectedPlanningDate === isoDate(new Date()),
    disabled: future,
    terms: voiceContextTerms(selectedPlanningDate),
  });
}

// Voice into any writing field (user 10/22: weekly review gets voice too). Hosted: the existing voice
// reflection dialog (transcribe + refine) writes into the field; local/offline: the browser's own dictation.
let voiceTarget = null;
function appendToField(field, text) {
  const value = field.value.trimEnd();
  field.value = value ? `${value}\n${text.trim()}` : text.trim();
  field.dispatchEvent(new Event("input", { bubbles: true }));
  autoGrowTextarea?.(field);
}
function attachVoiceInput(field, existingButton) {
  if (!field || field.dataset.voice) return;
  field.dataset.voice = "1";
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const button = existingButton || document.createElement("button");
  button.type = "button";
  button.className = "field-voice-button";
  if (!existingButton) button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg><span></span>';
  const label = () => { button.querySelector("span").textContent = button.classList.contains("is-listening") ? languageText("正在听…点按结束", "Listening… tap to stop", "Hört zu … tippen zum Beenden") : languageText("语音输入", "Dictate", "Diktieren"); button.setAttribute("aria-label", button.querySelector("span").textContent); };
  label();
  let recognition = null;
  button.addEventListener("click", () => {
    if (voiceReflection) { voiceReflection.setContext({ date: isoDate(new Date()), isToday: true, disabled: false }); voiceReflection.open(); voiceTarget = text => appendToField(field, text); return; }
    if (!Speech) { showToast(languageText("这个浏览器不支持语音输入，可用 Safari 或 Chrome", "This browser has no dictation — try Safari or Chrome", "Dieser Browser kann nicht diktieren — Safari oder Chrome versuchen")); return; }
    if (recognition) { recognition.stop(); return; }
    recognition = new Speech();
    recognition.lang = { zh: "zh-CN", de: "de-DE" }[currentLang] || "en-US";
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.onresult = event => { const text = [...event.results].slice(event.resultIndex).filter(r => r.isFinal).map(r => r[0].transcript).join(""); if (text.trim()) appendToField(field, text); };
    recognition.onerror = event => { if (event.error !== "aborted") showToast(languageText("没有听清，请再试一次", "Didn't catch that — try again", "Nicht verstanden — bitte noch einmal")); };
    recognition.onend = () => { recognition = null; button.classList.remove("is-listening"); label(); };
    recognition.start();
    button.classList.add("is-listening"); label();
  });
  if (!existingButton) field.after(button);
}

async function saveVoiceReflection({ date, text }) {
  if (voiceTarget) { const target = voiceTarget; voiceTarget = null; target(text); return; }
  if (isFutureDate(date)) throw new Error("Voice reflection cannot be saved to a future date");
  let pullResult = null;
  if (cloudMode && !coreCloud.authExpired) pullResult = await pullCloudState();
  if (cloudMode && (!coreCloud.runtime.state.syncReady || pullResult?.outcome === "auth" || pullResult?.outcome === "failure")) return;
  const existing = getLog(date).note || "";
  const note = window.LifeLedgerVoiceCheckin.appendReflection(existing, text);
  state.logs[date] = { ...getLog(date), note };
  saveState({ skipCloud: true, bumpUpdatedAt: true });
  renderHomeJournal();
  if (cloudMode) await pushCloudState({ force: true });
}

function initVoiceReflection() {
  const button = $("#voiceReflectionButton");
  const dialog = $("#voiceReflectionDialog");
  if (!button) return;
  button.hidden = !hostedCloudMode;
  button.addEventListener("click", () => { voiceTarget = null; }, true); // Today's own voice button always writes the day note
  if (!hostedCloudMode) return;
  if (!window.LifeLedgerVoiceCheckin || !dialog) {
    button.disabled = true;
    button.querySelector("span").textContent = languageText("语音服务正在载入", "Voice service loading", "Sprachdienst wird geladen");
    console.warn("Voice reflection UI could not initialize");
    return;
  }
  try {
    voiceReflection = window.LifeLedgerVoiceCheckin.create({
      button,
      dialog,
      enabled: true,
      language: currentLang,
      context: {
        date: selectedPlanningDate,
        isToday: selectedPlanningDate === isoDate(new Date()),
        disabled: isFutureDate(selectedPlanningDate),
        terms: voiceContextTerms(selectedPlanningDate),
      },
      onSave: saveVoiceReflection,
      onToast: showToast,
    });
  } catch (error) {
    button.hidden = false;
    button.disabled = true;
    console.warn("Voice reflection UI could not initialize", error);
  }
}

function initPhotoMemories() {
  if (!window.LifeLedgerPhotoMemories) return;
  photoMemories = window.LifeLedgerPhotoMemories.create({
    section: $("#moodPhotoSection"),
    enabled: photosEnabled,
    storage: hostedCloudMode ? "cloud" : "local",
    language: currentLang,
    onToast: showToast,
    onChange: ({ date, photos }) => {
      calendarPhotosByDate.set(date, photos);
      calendarPhotoLoadedMonths.delete(date.slice(0, 7));
      renderCalendar();
      if ($("#dayDrawer")?.classList.contains("open") && selectedDate === date) renderDrawerMemory(date);
      if ($("#timelineView")?.classList.contains("active")) void renderTimeline();
    },
  });
}

async function loadCalendarPhotoMonth(date) {
  if (!photoMemories || !photosEnabled) return;
  const key = monthKey(date);
  if (calendarPhotoLoadedMonths.has(key) || calendarPhotoLoadingMonths.has(key)) return;
  calendarPhotoLoadingMonths.add(key);
  const year = date.getFullYear();
  const month = date.getMonth();
  const from = isoDate(new Date(year, month, 1, 12));
  const to = isoDate(new Date(year, month + 1, 0, 12));
  try {
    const photos = await photoMemories.listRange(from, to);
    [...calendarPhotosByDate.keys()].filter(day => day >= from && day <= to).forEach(day => calendarPhotosByDate.delete(day));
    photos.forEach(photo => calendarPhotosByDate.set(photo.date, [...(calendarPhotosByDate.get(photo.date) || []), photo]));
    calendarPhotoLoadedMonths.add(key);
    if (monthKey(cursor) === key) renderCalendar();
    if ($("#timelineView")?.classList.contains("active") && !["weeks", "months", "timeline"].includes(journalMode)) {
      renderJournalCalendar();
      setJournalCalendarPaintLoading(false);
    }
    if ($("#dayDrawer")?.classList.contains("open") && selectedDate.slice(0, 7) === key) renderDrawerMemory(selectedDate);
  } catch {
    // Calendar memory markers are optional; the photo editor keeps its own actionable status.
  } finally {
    calendarPhotoLoadingMonths.delete(key);
  }
}

function applyHabitCardPulse(card, nowDone) {
  if (!card || card.classList.contains("future-locked")) return;
  card.classList.toggle("completed", nowDone);
  card.setAttribute("aria-pressed", nowDone ? "true" : "false");
  card.classList.remove(nowDone ? "just-unchecked" : "just-checked");
  window.LifeLedgerInteraction.restartClass(card, nowDone ? "just-checked" : "just-unchecked");
}

function pulseProgressOrbit() {
  const orbit = $("#progressOrbit");
  if (!orbit || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  window.LifeLedgerInteraction.restartClass(orbit, "is-progress-bump", 560);
}

function toggleHabit(date, id) {
  if (isFutureDate(date)) return;
  if (document.querySelector(`#todayHabits .habit-card:is(.just-checked, .just-unchecked)[data-id="${CSS.escape(id)}"]`)) return; // pop in flight
  const log = { ...getLog(date), completed: [...getLog(date).completed] };
  const scored = activeHabits(date).filter(habit => countsTowardDaily(habit, date));
  const wasComplete = scored.length > 0 && scored.every(habit => log.completed.includes(habit.id));
  const i = log.completed.indexOf(id);
  if (i >= 0) log.completed.splice(i, 1); else log.completed.push(id);
  const nowDone = log.completed.includes(id);
  // Apply only this habit's change to the latest log at commit time: a second tap, a mood pick or a
  // sync landing during the 420 ms pop must never be overwritten by a stale copy.
  const commit = () => {
    const latest = { ...getLog(date), completed: getLog(date).completed.filter(x => x !== id) };
    if (nowDone) latest.completed.push(id);
    state.logs[date] = latest;
    saveState();
    renderAll();
    if ($("#dayDrawer").classList.contains("open")) renderDrawer();
  };
  const card = document.querySelector(`#todayHabits .habit-card[data-id="${CSS.escape(id)}"]`);
  // Checking: the card pops in place, then moves to the end. Unchecking moves at once (as before
  // S2), so a quick re-click is never swallowed by the "pop in flight" guard.
  if (card && nowDone && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    applyHabitCardPulse(card, true);
    pulseProgressOrbit();
    setTimeout(() => {
      card.classList.remove("just-checked", "just-unchecked");
      commit();
    }, 420);
  } else commit();
  const isComplete = scored.length > 0 && scored.every(habit => log.completed.includes(habit.id));
  if (!wasComplete && isComplete) showCelebration();
  showToast(i >= 0 ? tr("toast.habitOff") : tr("toast.habitOn"));
}
function renderMoodReasonSummary(selector, log) {
  const button = $(selector);
  if (!button) return;
  const reason = String(log?.moodReason || "").replace(/\s+/g, " ").trim();
  button.hidden = !reason;
  button.textContent = reason ? tr("moodReason.summary", { reason }) : "";
  button.title = reason;
}

function applyMoodReasonLanguage() {
  const mood = pendingMood || "平静";
  setText("#moodReasonKicker", tr("moodReason.kicker"));
  setText("#moodReasonTitle", tr("moodReason.title", { mood: moodLabel(mood) }));
  setText("#moodReasonHelp", tr("moodReason.help"));
  setText("#moodReasonLabel", tr("moodReason.label"));
  setPlaceholder("#moodReasonText", tr("moodReason.placeholder"));
  setText("#skipMoodReason", tr("moodReason.skip"));
  setText("#saveMoodReason", tr("moodReason.save"));
  setAria(".close-mood-reason", tr("moodReason.close"));
}

function closeMoodReasonDialog() {
  const dialog = $("#moodReasonDialog");
  if (dialog.open) dialog.close();
  pendingMoodDate = null;
  pendingMood = "";
}

function openMoodReasonDialog(date, mood) {
  if (!mood || isFutureDate(date)) return;
  pendingMoodDate = date;
  pendingMood = mood;
  const log = getLog(date);
  $("#moodReasonIcon").innerHTML = moodCalendarIcon(mood);
  $("#moodReasonIcon").dataset.mood = mood === "低落" ? "low" : mood === "平静" ? "calm" : "good";
  $("#moodReasonMood").textContent = moodLabel(mood);
  $("#moodReasonDate").textContent = formatDateChip(parseDate(date));
  $("#moodReasonText").value = log.mood === mood ? log.moodReason || "" : "";
  applyMoodReasonLanguage();
  void photoMemories?.load(date);
  $("#moodReasonDialog").showModal();
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    window.setTimeout(() => $("#moodReasonText").focus({ preventScroll: true }), 60);
  }
}

function pulseMoodButton(button) {
  if (!button || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  LifeLedgerInteraction?.retarget?.(button);
  window.LifeLedgerInteraction.restartClass(button, "just-picked", 480);
}

function pulseHomeJournalSaved() {
  const badge = $("#homeJournalSave");
  if (!badge) return;
  window.LifeLedgerInteraction.restartClass(badge, "is-saved", 900);
}

function setMood(date, mood, promptReason = true, sourceButton = null) {
  if (isFutureDate(date)) return;
  const current = getLog(date);
  state.logs[date] = { ...current, mood, moodReason: current.mood === mood ? current.moodReason || "" : "" };
  saveState();
  pulseMoodButton(sourceButton);
  renderAll();
  if ($("#dayDrawer").classList.contains("open")) renderDrawer();
  showToast(tr("toast.mood"));
  if (promptReason) openMoodReasonDialog(date, mood);
}

function saveMoodReason(event) {
  event.preventDefault();
  if (!pendingMoodDate || !pendingMood) return;
  const date = pendingMoodDate;
  const mood = pendingMood;
  const reason = $("#moodReasonText").value.trim();
  state.logs[date] = { ...getLog(date), mood, moodReason: reason };
  saveState();
  closeMoodReasonDialog();
  renderAll();
  if ($("#dayDrawer").classList.contains("open")) renderDrawer();
  showToast(tr("toast.moodReason"));
}
