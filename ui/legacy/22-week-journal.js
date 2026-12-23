
let weekCalendarReadError = false;
let selectedTimelineDate = isoDate(new Date());
let timelineFilter = "all";
let journalMode = "timeline";
let journalVisibleCount = 24;
let journalFeedRevealFrom = 0;
let journalFeedFilterEntering = false;
let timelineListEntering = false;

function pulseJournalFeedFilter() {
  journalFeedRevealFrom = 0;
  journalFeedFilterEntering = true;
  $("#journalFeedPane")?.classList.add("is-filter-entering");
}

function finishJournalFeedFilterMotion() {
  if (!journalFeedFilterEntering) return;
  const feedPane = $("#journalFeedPane");
  requestAnimationFrame(() => {
    feedPane?.classList.remove("is-filter-entering");
    journalFeedFilterEntering = false;
  });
}
let insightView = "trend";
let analyticsWindow = 30;
let selectedHabitSettingsId = "";
let habitContextMenu = { open: false, habitId: "", anchor: null, date: "" };
let journalSaveTimer = 0;
let selectedArchiveWeek = '';

function renderWeekCalendar() {
  const host = $('#weekCalendar');
  if (!host) return;
  const {monday} = weekDatesFromKey(selectedWorkspaceWeek);
  const range = calendarMonthRange(monday), loading = googleCalendarLoadingMonths.has(range.key);
  const available = cloudProvider === 'cloudflare' && googleCalendar.configured;
  let count = 0;
  host.innerHTML = Array.from({length:7},(_,index)=>{
    const day = new Date(monday);day.setDate(monday.getDate()+index);const key = isoDate(day);
    const demo = !googleCalendar.connected && demoWorkspaceApi()?.isDemoActive(state);
    const events = googleCalendar.connected || demo ? calendarEventsForDate(key) : [];
    count += events.length;
    return `<section class="week-calendar-day ${key === isoDate(new Date()) ? 'is-today' : ''}" role="listitem"><header><span>${escapeHtml(formatLocalizedDate(day,{weekday:'short'}))}</span><strong>${escapeHtml(formatLocalizedDate(day,{month:'short',day:'numeric'}))}</strong></header><div>${events.length ? events.map(event=>`<article class="week-calendar-event"><time>${escapeHtml(event.allDay ? languageText('全天','All day','Ganztägig') : [event.start,event.end].filter(Boolean).join('–'))}</time><strong>${escapeHtml(event.title || languageText('未命名日程','Untitled event','Unbenannter Termin'))}</strong>${event.calendarName ? `<small>${escapeHtml(event.calendarName)}</small>` : ''}</article>`).join('') : `<p class="week-calendar-empty ll-empty-enter">${escapeHtml(googleCalendar.connected ? loading ? languageText('读取中…','Loading…','Wird geladen…') : languageText('留一点空白','Room to breathe','Raum für dich') : '—')}</p>`}</div></section>`;
  }).join('');
  const status = $('#weekCalendarStatus'), connect = $('#weekCalendarConnect');
  const demoCalendar = !googleCalendar.connected && demoWorkspaceApi()?.isDemoActive(state);
  status.textContent = demoCalendar ? languageText('示例日程','Sample schedule','Beispieltermine') : !googleCalendar.connected ? available ? languageText('连接后，这一周的日程会显示在这里。','Connect to see this week’s schedule here.','Verbinde deinen Kalender für die Termine dieser Woche.') : languageText('在线连接版可读取 Google 日历；纯本地模式尚未连接。','Google Calendar is available in the connected edition; local mode is not connected.','Google Kalender ist in der verbundenen Ausgabe verfügbar; lokal nicht verbunden.') : loading ? languageText('正在读取本周日程…','Reading this week’s events…','Wochentermine werden geladen…') : weekCalendarReadError || googleCalendar.stale ? languageText('暂时无法更新，保留已缓存日程。','Cannot refresh. Showing any cached events.','Aktualisierung nicht möglich. Vorhandene Termine bleiben sichtbar.') : languageText(`${count} 项日程 · 只读`,`${count} events · Read only`,`${count} Termine · Nur lesen`);
  connect.hidden = !available;
  connect.textContent = googleCalendar.connected ? languageText('选择日历','Calendars','Kalender wählen') : tr('calendarSync.trigger');
  host.dataset.connected = String(googleCalendar.connected);
}

function formatLocalizedDate(date, options = {}) {
  return new Intl.DateTimeFormat(dateLocale(), options).format(date);
}

function dateLocale() {
  return currentLang === "zh" ? "zh-CN" : currentLang === "de" ? "de-DE" : "en-GB";
}

/** Shared caption for Today / Week / Review temporal spend compare rows. */
function temporalSpendCompareHint(cmp, keys) {
  const L = globalThis.LifeLedgerLedger;
  if (!cmp || !keys) return "";
  if (cmp.direction === "same") return tr(keys.same);
  if (cmp.direction === "down") {
    if (cmp.deltaPercent != null) return tr(keys.less, { pct: cmp.deltaPercent });
    return "";
  }
  if (cmp.direction === "up") {
    if (L?.preferSpendCompareAmountCaption?.(cmp) && state.ledger && keys.moreAmount) {
      const ledger = L.normalize(state.ledger, { lang: currentLang });
      const locale = i18n[currentLang]?.locale || "de-DE";
      const amount = L.formatMoney(Math.abs(cmp.deltaMinor), ledger.settings.defaultCurrency, locale);
      return tr(keys.moreAmount, { amount });
    }
    const pct = L?.displaySpendDeltaPercent?.(cmp.deltaPercent, "up");
    if (pct != null) return tr(keys.more, { pct });
    return tr(keys.new);
  }
  if (cmp.currentExpenseMinor === 0 && cmp.previousExpenseMinor > 0 && keys.zero) return tr(keys.zero);
  return "";
}

function habitStreak(habitId, date) {
  let streak = 0;
  const cursorDate = parseDate(date);
  for (let i = 0; i < 365; i++) {
    const key = isoDate(cursorDate);
    const log = getLog(key);
    if (!log.completed.includes(habitId)) break;
    streak += 1;
    cursorDate.setDate(cursorDate.getDate() - 1);
  }
  return streak;
}

function renderWeekPromotedReview() {
  const key = selectedWorkspaceWeek;
  const output = state.weeklyOutputs[key] || "";
  const art = $("#weekReviewHairline");
  const artSrc = output.trim() ? "./assets/hairline/week-review-done.svg" : "./assets/hairline/week-review-empty.svg";
  if (art && art.dataset.hairlineSrc !== artSrc) {
    art.dataset.hairlineSrc = artSrc;
    art.dataset.hairlineReady = "true";
    window.LifeLedgerInteraction?.mountHairline(art, artSrc);
  }
}

function hairlineEmptyMarkup(asset, title, help, attrs = "") {
  return `<div class="hairline-empty ll-empty-enter"><div class="hairline-mount is-empty" data-hairline-src="${escapeHtml(asset)}" ${attrs} aria-hidden="true"></div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(help)}</p></div>`;
}

function hydrateHairlineMounts(scope = document) {
  scope.querySelectorAll(".hairline-mount[data-hairline-src]:not([data-hairline-ready])").forEach(host => {
    host.dataset.hairlineReady = "true";
    window.LifeLedgerInteraction?.mountHairline(host, host.dataset.hairlineSrc);
  });
}

function weekDaysWithCompletion(key) {
  const { monday } = weekDatesFromKey(key);
  let filled = 0;
  for (let index = 0; index < 7; index += 1) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const day = isoDate(date);
    if (getLog(day).completed.length) filled += 1;
  }
  return Math.min(7, filled);
}

// Month filter: a native menu of the months that have entries (was an empty <input type=month> "---- --").
function syncJournalMonthOptions() {
  const select = $('#journalMonthFilter');
  if (!select || select.tagName !== 'SELECT') return;
  const months = [...new Set(Object.keys(state.logs).filter(key => /^\d{4}-\d{2}-\d{2}$/.test(key) && !isFutureDate(key)).map(key => key.slice(0, 7)))].sort().reverse();
  const current = select.value;
  select.innerHTML = `<option value="">${escapeHtml(languageText('全部月份', 'All months', 'Alle Monate'))}</option>` + months.map(m => `<option value="${m}">${escapeHtml(formatLocalizedDate(new Date(`${m}-01T12:00:00`), { year: 'numeric', month: 'long' }))}</option>`).join('');
  select.value = months.includes(current) ? current : '';
}

function dominantMoodBetween(fromIso, toIso) {
  const counts = { 很好: 0, 平静: 0, 低落: 0 };
  Object.entries(state.logs || {}).forEach(([date, log]) => {
    if (date < fromIso || date > toIso || !log?.mood) return;
    if (counts[log.mood] != null) counts[log.mood] += 1;
  });
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best?.[1] ? best[0] : "";
}

function feedMoodClass(mood) {
  if (mood === "很好") return "mood-good";
  if (mood === "平静") return "mood-calm";
  if (mood === "低落") return "mood-low";
  return "";
}

function goTodayJournal() {
  switchToView("today");
  setDailyToolPage("journal", { smooth: false });
  requestAnimationFrame(() => ($("#homeDayNote") || $("#dayNote"))?.focus({ preventScroll: true }));
}

function wireJournalFeedEmptyActions() {
  ["timelineEmptyWriteToday", "timelineCalendarEmptyWriteToday"].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn || btn.dataset.emptyCtaWired === "1") return;
    btn.dataset.emptyCtaWired = "1";
    btn.addEventListener("click", goTodayJournal);
  });
}

function wirePolishedEmptyCtas() {
  const bind = (selector, handler) => {
    const button = $(selector);
    if (!button || button.dataset.emptyCtaBound) return;
    button.dataset.emptyCtaBound = "1";
    button.addEventListener("click", handler);
  };
  bind("#weekEmptyStartReview", () => {
    const body = $("#module-body-review");
    if (body) body.dataset.writing = "1";
    syncWeekReviewEmptyHint("");
    requestAnimationFrame(() => {
      $("#weeklyOutputText")?.scrollIntoView({ block: "center" });
      $("#weeklyOutputText")?.focus({ preventScroll: true });
    });
  });
  bind("#reviewScoreEmptyAddHabit", () => {
    switchToView("habits");
    requestAnimationFrame(() => openHabitDialog());
  });
  bind("#reviewMetricEmptyAddHabit", () => {
    switchToView("habits");
    requestAnimationFrame(() => openHabitDialog());
  });
  bind("#reviewInspectorEmptyToday", () => switchToView("today"));
}

function syncWeekReviewEmptyHint(output) {
  const body = $("#module-body-review");
  if (!body) return;
  let hint = $("#weekReviewEmptyHint");
  if (!hint) {
    hint = document.createElement("div");
    hint.id = "weekReviewEmptyHint";
    const promoted = body.querySelector(".week-review-promoted-card");
    if (promoted) body.insertBefore(hint, promoted);
    else body.prepend(hint);
  }
  // Empty state XOR editor: the empty card's button opens the editor (it was shown under the empty card too).
  const promoted = body.querySelector(".week-review-promoted-card");
  if (output.trim() || body.dataset.writing || document.activeElement?.id === "weeklyOutputText") {
    if (promoted) promoted.hidden = false;
    hint.hidden = true;
    hint.className = "";
    hint.innerHTML = "";
    return;
  }
  if (promoted) promoted.hidden = true;
  hint.hidden = false;
  hint.className = "week-review-empty-hint ll-polished";
  const cta = languageText("开始写本周复盘", "Start weekly reflection", "Wochenrückblick beginnen");
  hint.innerHTML = `${hairlineEmptyMarkup(
    "./assets/hairline/week-review-empty.svg",
    languageText("本周复盘还是空白", "Weekly reflection is empty", "Wochenrückblick ist leer"),
    languageText("有什么值得记住？什么想继续或改变？", "What is worth remembering? What to keep or change?", "Was bleibt? Was ändern?"),
  )}<button type="button" class="primary-button" id="weekEmptyStartReview">${escapeHtml(cta)}</button>`;
  hydrateHairlineMounts(hint);
  hint.querySelector(".hairline-empty")?.classList.add("ll-empty");
}

function openWeekFromTimeline(key) {
  selectedWorkspaceWeek = key;
  selectedPlanningDate = isoDate(weekDatesFromKey(key).monday);
  switchToView('week');
  $('#weeklyOutputText')?.focus({preventScroll:true});
}

function timelineEntriesForMonth(monthDate) {
  const { from, to } = timelineRange(monthDate);
  const dates = new Set(Object.keys(state.logs || {}).filter(date => date >= from && date <= to));
  return [...dates]
    .map(date => ({ date, log: getLog(date) }))
    .filter(entry => entry.log.mood || entry.log.moodReason || entry.log.note || entry.log.completed.length)
    .sort((a, b) => b.date.localeCompare(a.date));
}

function timelineMonthEntryBasis(monthDate, photosInMonth = []) {
  const basis = timelineEntriesForMonth(monthDate);
  const seen = new Set(basis.map(entry => entry.date));
  photosInMonth.forEach(photo => {
    if (!photo?.date || seen.has(photo.date)) return;
    seen.add(photo.date);
    basis.push({ date: photo.date, log: getLog(photo.date) });
  });
  return basis;
}

function applyTimelineFilter(entries) {
  if (timelineFilter === "photos") return entries.filter(entry => (calendarPhotosByDate.get(entry.date) || []).length);
  if (timelineFilter === "notes") return entries.filter(entry => String(entry.log.note || "").trim());
  return entries;
}

function renderTimelineEntryList(visibleEntries = [], monthEntries = visibleEntries) {
  const container = $("#timelineEntryList");
  if (!container) return;
  const listEntering = timelineListEntering;
  if (listEntering) timelineListEntering = false;
  if (!monthEntries.length) {
    const cta = languageText("去写今日复盘", "Write today's reflection", "Heutige Reflexion schreiben");
    container.innerHTML = `<div class="timeline-list-empty ll-polished">${hairlineEmptyMarkup("./assets/hairline/empty-journal.svg", tr("timeline.emptyTitle"), tr("timeline.emptyHelp"))}<button type="button" class="primary-button" id="timelineEmptyWriteToday">${escapeHtml(cta)}</button></div>`;
    hydrateHairlineMounts(container);
    container.querySelector(".hairline-empty")?.classList.add("ll-empty");
    wireJournalFeedEmptyActions();
    return;
  }
  if (!visibleEntries.length) {
    const title = languageText("没有符合筛选的条目", "Nothing matches this filter", "Keine Einträge für diesen Filter");
    const help = languageText("试试「全部」或换一个月。", "Try All or another month.", "„Alle“ wählen oder einen anderen Monat.");
    container.innerHTML = `<div class="timeline-filter-quiet ll-polished" role="status">${hairlineEmptyMarkup("./assets/hairline/search-empty.svg", title, help)}</div>`;
    hydrateHairlineMounts(container);
    container.querySelector(".hairline-empty")?.classList.add("ll-empty");
    return;
  }
  container.innerHTML = visibleEntries.map(entry => {
    const label = timelineDateLabel(entry.date);
    const noteLines = String(entry.log.note || "").trim().split("\n").filter(Boolean);
    const excerpt = noteLines.slice(0, 2).join(" ");
    const mood = entry.log.mood ? `<span class="timeline-entry-mood" aria-label="${escapeHtml(moodLabel(entry.log.mood))}">${moodCalendarIcon(entry.log.mood)}</span>` : "";
    const photos = calendarPhotosByDate.get(entry.date) || [];
    const collage = photoCollageMarkup(photos);
    const photoIcon = photos.length && !collage ? `<span class="timeline-entry-photos" aria-label="${escapeHtml(tr("drawer.photoCount", { count: photos.length }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="m5 18 5-4 3 2 3-3 3 5"/></svg></span>` : "";
    const trailing = mood || photoIcon || collage ? `<span class="timeline-entry-trailing">${mood}${photoIcon}${collage}</span>` : "";
    return `<button type="button" class="timeline-entry-row ${entry.date === selectedTimelineDate ? "selected" : ""}" data-date="${entry.date}" role="listitem">
      <span class="timeline-entry-date"><strong>${escapeHtml(label.weekday)}</strong><span>${escapeHtml(label.day)}</span></span>
      <span class="timeline-entry-note">${escapeHtml(excerpt)}</span>
      ${trailing}
    </button>`;
  }).join("");
  container.querySelectorAll(".timeline-entry-row").forEach(button => button.addEventListener("click", () => {
    selectedTimelineDate = button.dataset.date;
    const monthEntries = timelineEntriesForMonth(timelineCursor);
    renderTimelineEntryList(applyTimelineFilter(monthEntries), monthEntries);
    renderTimelineDetail();
    $$("#timelineView .calendar-day").forEach(day => day.classList.toggle("selected", day.dataset.date === selectedTimelineDate));
  }));
  if (listEntering) {
    container.classList.add("timeline-entry-list--entering");
    requestAnimationFrame(() => container.classList.remove("timeline-entry-list--entering"));
  }
  window.LifeLedgerInteraction?.glideTo(container, container.querySelector(".timeline-entry-row.selected"));
}

function photoCollageMarkup(photos) {
  const items = (photos || []).filter(photo => photo?.url);
  if (!items.length) return "";
  const cell = (photo, extra = "") => `<span class="journal-collage-cell ${extra}"><img style="${photoFrameStyle(photo)}" src="${escapeHtml(photo.url)}" alt="" /></span>`;
  if (items.length === 1) return `<span class="journal-collage is-single">${cell(items[0])}</span>`;
  if (items.length === 2) return `<span class="journal-collage is-two">${items.map(photo => cell(photo)).join("")}</span>`;
  if (items.length === 3) return `<span class="journal-collage is-mosaic">${cell(items[0], "is-span")}${cell(items[1])}${cell(items[2])}</span>`;
  if (items.length === 4) return `<span class="journal-collage is-grid">${items.map(photo => cell(photo)).join("")}</span>`;
  const visible = items.slice(0, 6);
  const overflow = items.length - visible.length;
  return `<span class="journal-collage is-six">${visible.map((photo, index) => `${cell(photo)}${index === visible.length - 1 && overflow > 0 ? `<b class="journal-collage-more">+${overflow}</b>` : ""}`).join("")}</span>`;
}

async function renderTimelineDetail() {
  const container = $("#timelineDetail");
  if (!container) return;
  const date = selectedTimelineDate;
  if (date && container.dataset.shownDate && container.dataset.shownDate !== date) {
    window.LifeLedgerInteraction?.retarget(container);
  }
  if (date) container.dataset.shownDate = date;
  if (!date) {
    container.innerHTML = `<p class="timeline-detail-empty">${escapeHtml(tr("timeline.selectDay"))}</p>`;
    return;
  }
  const log = getLog(date);
  const label = timelineDateLabel(date);
  const events = calendarEventsForDate(date).filter(event => !event.routine);
  const scored = dailyHabits(date);
  const doneCount = scored.filter(habit => log.completed.includes(habit.id)).length;
  const mood = log.mood
    ? `<span class="timeline-detail-mood-glyph">${moodCalendarIcon(log.mood)}</span><span>${escapeHtml(moodLabel(log.mood))}</span>`
    : escapeHtml(tr("today.noReflection"));
  const photos = calendarPhotosByDate.get(date) || [];
  container.innerHTML = `
    <div class="day-page day-page-composed">
      <header class="day-page-header timeline-detail-header">
        <div class="day-page-title-row">
          <h2 class="timeline-detail-date">${escapeHtml(label.detail)}</h2>
          <span class="day-page-status">${doneCount}/${scored.length} ${escapeHtml(tr("today.open"))}</span>
        </div>
        <div class="mood-options tl-edit-mood" role="group" aria-label="${escapeHtml(tr("drawer.moodTitle"))}">${["很好", "平静", "低落"].map(m => `<button type="button" class="${log.mood === m ? "selected" : ""}" data-tl-mood="${m}" aria-pressed="${log.mood === m}" ${isFutureDate(date) ? "disabled" : ""}><span class="mood-option-icon ${moodCalendarClass(m)}"><svg viewBox="0 0 24 24" aria-hidden="true">${moodCalendarIcons[m]}</svg></span>${escapeHtml(moodLabel(m))}</button>`).join("")}</div>
        <button type="button" class="secondary-button tl-open-day" data-edit-day="${date}">${escapeHtml(languageText("完整编辑这一天", "Edit this day", "Diesen Tag bearbeiten"))}</button>
      </header>
      <section class="day-page-note">
        <h3 class="day-page-label">${escapeHtml(tr("today.reflectionLabel"))}</h3>
        <textarea class="timeline-detail-note tl-note" data-tl-note="${date}" rows="4" ${isFutureDate(date) ? "disabled" : ""} placeholder="${escapeHtml(languageText("这一天发生了什么？点这里直接写。", "What happened this day? Write here.", "Was ist an diesem Tag passiert? Hier schreiben."))}" aria-label="${escapeHtml(tr("today.reflectionLabel"))}">${escapeHtml(log.note || "")}</textarea><small class="tl-note-status" role="status"></small>
      </section>
      <section class="photo-library photo-library-story day-page-photos ${photos.length ? "" : "is-empty"}" id="timelineDetailPhotos" data-photo-editor>
        <div class="mood-photo-heading day-page-meta">
          <strong data-photo-title>${escapeHtml(tr("drawer.photos"))}</strong><span class="photo-count-inline" data-photo-count>${photos.length} of 3</span>
          <small data-photo-help></small>
        </div>
        <div class="photo-drop" data-photo-drop>
          <div class="journal-photo-grid-composed">
            <button class="mood-photo-add" data-photo-add type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="m5 18 5-4 3 2 3-3 3 5"/></svg><span>${escapeHtml(languageText("添加照片", "Add photo", "Foto hinzufügen"))}</span></button>
            <div class="mood-photo-list" data-photo-list></div>
          </div>
          <p class="photo-drop-empty" data-photo-empty hidden></p>
        </div>
        <input data-photo-input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" hidden />
        <input data-photo-replace type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" hidden />
        <p class="mood-photo-status" data-photo-status role="status" hidden></p>
      </section>
      <section class="timeline-detail-habits day-page-habits">
        <h3 class="day-page-meta"><span>${escapeHtml(tr("timeline.habitsHeading"))}</span><b>${doneCount}/${scored.length}</b></h3>
        <ul class="timeline-habit-list" data-layout="compact-grid">${scored.map(habit => `<li class="timeline-habit-row ${log.completed.includes(habit.id) ? "done" : ""}" style="${habitStyle(habit)}"><button type="button" class="tl-habit" data-tl-habit="${escapeHtml(habit.id)}" aria-pressed="${log.completed.includes(habit.id)}" ${isFutureDate(date) ? "disabled" : ""}>${renderIcon(iconKey(habit))}<span>${escapeHtml(displayHabitName(habit))}</span><i class="tl-check" aria-hidden="true">✓</i></button></li>`).join("")}</ul>
      </section>
      ${events.length ? `<section class="timeline-detail-events"><h3>${escapeHtml(tr("dayPlan.schedule"))}</h3><ul>${events.map(event => `<li>${escapeHtml(event.allDay ? tr("dayPlan.allDay") : event.start)} · ${escapeHtml(event.title)}</li>`).join("")}</ul></section>` : ""}
    </div>`;
  // ponytail: current photo library has no mount(); show the day's photos read-only here (editing stays in the mood note).
  const photoHost = $("#timelineDetailPhotos");
  if (photoHost) {
    photoHost.querySelectorAll("[data-photo-add],[data-photo-input],[data-photo-replace]").forEach(node => node.remove());
    const list = photoHost.querySelector("[data-photo-list]"), empty = photoHost.querySelector("[data-photo-empty]");
    if (list) list.innerHTML = photos.length ? `<div class="memory-entry-photos" data-count="${photos.length}">${photos.map(photo => `<figure class="memory-entry-photo"><img style="${photoFrameStyle(photo)}" src="${escapeHtml(photo.url)}" width="${photo.width || 720}" height="${photo.height || 720}" loading="lazy" alt="" /></figure>`).join("")}</div>` : "";
    if (empty) { empty.hidden = photos.length > 0; empty.textContent = languageText("这一天没有照片", "No photos this day", "Keine Fotos an diesem Tag"); }
  }
  hydrateHairlineMounts(container);
  wireTimelineDetail(container, date);
}

// Timeline day detail is editable in place (user 10/21): habits toggle, mood, note autosave, full drawer.
function wireTimelineDetail(container, date) {
  const pop = el => { window.LifeLedgerInteraction.restartClass(el, "tl-pop"); };
  const refreshList = () => {
    const monthEntries = timelineEntriesForMonth(timelineCursor);
    renderTimelineEntryList(applyTimelineFilter(monthEntries), monthEntries);
  };
  container.querySelectorAll("[data-tl-habit]").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.tlHabit, log = getLog(date), on = !log.completed.includes(id);
    state.logs[date] = { ...log, completed: on ? [...log.completed, id] : log.completed.filter(x => x !== id) };
    saveState();
    // update in place (no re-render) so the tap keeps its own feedback
    button.setAttribute("aria-pressed", String(on)); button.closest(".timeline-habit-row").classList.toggle("done", on); pop(button);
    const scored = dailyHabits(date), done = scored.filter(h => state.logs[date].completed.includes(h.id)).length;
    container.querySelectorAll(".day-page-habits h3 b").forEach(el => { el.textContent = `${done}/${scored.length}`; pop(el); });
    renderJournalCalendar(); refreshList();
    if (date === isoDate(new Date())) renderToday();
  }));
  container.querySelectorAll("[data-tl-mood]").forEach(button => button.addEventListener("click", () => {
    const mood = button.dataset.tlMood;
    state.logs[date] = { ...getLog(date), mood, moodReason: getLog(date).mood === mood ? getLog(date).moodReason || "" : "" };
    saveState();
    container.querySelectorAll("[data-tl-mood]").forEach(b => { const on = b === button; b.classList.toggle("selected", on); b.setAttribute("aria-pressed", String(on)); });
    pop(button); showToast(tr("toast.mood"));
    renderJournalCalendar(); refreshList();
    if (date === isoDate(new Date())) renderToday();
  }));
  const note = container.querySelector("[data-tl-note]"), status = container.querySelector(".tl-note-status");
  let timer = 0;
  note?.addEventListener("input", () => {
    status.textContent = languageText("正在保存…", "Saving…", "Speichert …");
    clearTimeout(timer);
    timer = setTimeout(() => { state.logs[date] = { ...getLog(date), note: note.value }; saveState(); status.textContent = languageText("已保存", "Saved", "Gespeichert"); refreshList(); renderJournalComposer(); }, 400);
  });
  container.querySelector("[data-edit-day]")?.addEventListener("click", () => openDrawer(date));
}

function renderJournalPhotoLibrary(photos) {
  const host = $("#journalPhotoLibrary");
  if (!host) return;
  host.classList.remove("journal-library--ready");
  if (!photos.length) {
    host.innerHTML = hairlineEmptyMarkup(
      "./assets/hairline/empty-photos.svg",
      languageText("照片", "Photos", "Fotos"),
      languageText("还没有照片。在一天的详情里添加，它们会按月份出现在这里。", "No photos yet. Add one from a day and it will appear here by month.", "Noch keine Fotos. Füge eines bei einem Tag hinzu, dann erscheint es hier nach Monat."),
    );
    hydrateHairlineMounts(host);
    requestAnimationFrame(() => host.classList.add("journal-library--ready"));
    return;
  }
  const groups = new Map();
  photos.forEach(photo => {
    const key = String(photo.date || "").slice(0, 7);
    if (!key) return;
    groups.set(key, [...(groups.get(key) || []), photo]);
  });
  host.innerHTML = [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, items]) => {
    const label = formatLocalizedDate(parseDate(`${key}-01`), { month: "long", year: "numeric" });
    return `<section class="journal-library-month"><h3>${escapeHtml(label)}</h3><div class="journal-library-grid">${items.map(photo => `<button type="button" class="journal-library-card" data-date="${escapeHtml(photo.date)}"><img style="${photoFrameStyle(photo)}" src="${escapeHtml(photo.url)}" alt="" /><span>${escapeHtml(formatLocalizedDate(parseDate(photo.date), { day: "numeric", month: "short" }))}</span></button>`).join("")}</div></section>`;
  }).join("");
  host.querySelectorAll(".journal-library-card").forEach(button => button.addEventListener("click", () => {
    selectedTimelineDate = button.dataset.date;
    openDrawer(selectedTimelineDate);
  }));
  requestAnimationFrame(() => host.classList.add("journal-library--ready"));
}

function renderJournalComposer() {
  const field = $("#journalQuickNote");
  const status = $("#journalQuickSave");
  if (!field || document.activeElement === field) return;
  const date = selectedTimelineDate || isoDate(new Date());
  field.dataset.date = date;
  field.value = getLog(date).note || "";
  if (status && !status.dataset.pending) status.textContent = languageText("已保存", "Saved", "Gespeichert");
}
