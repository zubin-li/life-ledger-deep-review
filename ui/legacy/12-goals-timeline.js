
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
    await window.LifeLedgerViews.journalFeed(version);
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
