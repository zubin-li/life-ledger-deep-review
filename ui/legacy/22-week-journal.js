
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
let habitLibraryFilter = 'all';
let habitLibrarySearch = '';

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

/** Days in [startIso, endIso] with journal note or mood reason (matches timeline feed). */
function journalEntryDaysInRange(startIso, endIso) {
  if (!startIso || !endIso || startIso > endIso) return 0;
  let count = 0;
  const cursor = parseDate(startIso);
  const end = parseDate(endIso);
  while (cursor <= end) {
    const key = isoDate(cursor);
    const log = getLog(key);
    if (String(log.note || "").trim() || String(log.moodReason || "").trim()) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

function alignedWeekJournalCompare(startDay, rangeEnd) {
  const current = journalEntryDaysInRange(startDay, rangeEnd);
  const prevStart = isoDate(parseDate(startDay));
  const prevEnd = isoDate(parseDate(rangeEnd));
  const ps = parseDate(prevStart);
  ps.setDate(ps.getDate() - 7);
  const pe = parseDate(prevEnd);
  pe.setDate(pe.getDate() - 7);
  const previous = journalEntryDaysInRange(isoDate(ps), isoDate(pe));
  if (current === previous) return { direction: "same", current, previous, deltaDays: 0 };
  return {
    direction: current > previous ? "up" : "down",
    current,
    previous,
    deltaDays: Math.abs(current - previous),
  };
}

function habitCompletionStatsInRange(startIso, endIso) {
  const todayKey = isoDate(new Date());
  let totalScored = 0;
  let totalDone = 0;
  const cursor = parseDate(startIso);
  const end = parseDate(endIso);
  while (cursor <= end) {
    const dayIso = isoDate(cursor);
    if (dayIso <= todayKey) {
      const scored = dailyHabits(dayIso);
      const done = scored.filter(h => getLog(dayIso).completed.includes(h.id)).length;
      totalScored += scored.length;
      totalDone += done;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  const rate = totalScored > 0 ? Math.round((totalDone / totalScored) * 100) : null;
  return { totalScored, totalDone, rate };
}

function alignedWeekCompletionCompare(startDay, rangeEnd) {
  const current = habitCompletionStatsInRange(startDay, rangeEnd);
  if (current.rate == null) return null;
  const ps = parseDate(startDay);
  ps.setDate(ps.getDate() - 7);
  const pe = parseDate(rangeEnd);
  pe.setDate(pe.getDate() - 7);
  const previous = habitCompletionStatsInRange(isoDate(ps), isoDate(pe));
  if (previous.rate == null) return null;
  if (current.rate === previous.rate) {
    return { direction: "same", current: current.rate, previous: previous.rate, deltaPoints: 0 };
  }
  return {
    direction: current.rate > previous.rate ? "up" : "down",
    current: current.rate,
    previous: previous.rate,
    deltaPoints: Math.abs(current.rate - previous.rate),
  };
}

function renderWeekInsights() {
  const grid = $("#weekInsightsGrid");
  if (!grid) return;
  renderWeekTopInsights();
  grid.classList.add("week-insights--loading");

  const key = selectedWorkspaceWeek;
  const { monday } = weekDatesFromKey(key);
  const todayKey = isoDate(new Date());

  let bestDayName = "—";
  let maxDayDone = 0;

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const startDay = isoDate(monday);
  const endDay = isoDate(sunday);
  const rangeEnd = endDay > todayKey ? todayKey : endDay;

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dayIso = isoDate(d);
    const scored = dailyHabits(dayIso);
    const done = scored.filter(h => getLog(dayIso).completed.includes(h.id)).length;

    if (dayIso <= todayKey && done > maxDayDone) {
      maxDayDone = done;
      bestDayName = formatLocalizedDate(d, { weekday: "short" });
    }
  }

  const completion = startDay <= rangeEnd ? habitCompletionStatsInRange(startDay, rangeEnd) : { rate: 0, totalScored: 0 };
  const rate = completion.rate ?? 0;
  setText("#weekCompletionRate", `${rate}%`);
  setText("#weekBestDay", bestDayName);

  let completionHint = "";
  if (startDay <= rangeEnd && completion.totalScored > 0) {
    const ccmp = alignedWeekCompletionCompare(startDay, rangeEnd);
    if (ccmp) {
      if (ccmp.direction === "same") {
        completionHint = tr("week.completionSamePeriod");
      } else if (ccmp.direction === "up") {
        completionHint = tr("week.completionMorePeriod", { n: ccmp.deltaPoints });
      } else {
        completionHint = tr("week.completionLessPeriod", { n: ccmp.deltaPoints });
      }
    }
  }
  const completionHintEl = $("#weekCompletionHint");
  if (completionHintEl) {
    completionHintEl.textContent = completionHint;
    completionHintEl.hidden = !completionHint;
  }

  const streakEnd = new Date(monday);
  streakEnd.setDate(monday.getDate() + 6);
  const streakDate = isoDate(streakEnd) < todayKey ? isoDate(streakEnd) : todayKey;
  const activeHabitList = activeHabits(streakDate);
  const maxStreak = isoDate(monday) > todayKey ? 0 : activeHabitList.length ? Math.max(0, ...activeHabitList.map(h => habitStreak(h.id, streakDate))) : 0;
  setText("#weekStreak", languageText(`${maxStreak} 天`, `${maxStreak} days`, `${maxStreak} Tage`));

  const weekSessions = (state.focusSessions || []).filter(s => s.date >= startDay && s.date <= endDay && (s.outcome === "completed" || s.outcome === "finishedEarly"));
  const weekFocusMinutes = weekSessions.reduce((acc, s) => acc + Math.round(s.actualMinutes || s.durationMinutes || 0), 0);
  setText("#weekFocusMinutes", languageText(`${weekFocusMinutes} 分钟`, `${weekFocusMinutes} min`, `${weekFocusMinutes} Min.`));

  const L = globalThis.LifeLedgerLedger;
  let weekExpenseTotal = 0;
  let weekSpendDisplay = "—";
  let spendHint = "";
  let journalDays = 0;
  let journalHint = "";
  const totalDone = completion.totalDone ?? 0;
  if (startDay <= rangeEnd) {
    journalDays = journalEntryDaysInRange(startDay, rangeEnd);
    if (journalDays > 0) {
      const base = journalDays === 1 ? tr("week.journalDaysOne") : tr("week.journalDaysMany", { n: journalDays });
      const jcmp = alignedWeekJournalCompare(startDay, rangeEnd);
      let delta = "";
      if (jcmp.direction === "same") {
        delta = tr("week.journalSamePeriod");
      } else if (jcmp.direction === "up") {
        delta = tr("week.journalMorePeriod", { n: jcmp.deltaDays });
      } else {
        delta = tr("week.journalLessPeriod", { n: jcmp.deltaDays });
      }
      journalHint = delta ? `${base} · ${delta}` : base;
    }
  }
  const journalHintEl = $("#weekJournalHint");
  if (journalHintEl) {
    journalHintEl.textContent = journalHint;
    journalHintEl.hidden = !journalHint;
  }
  if (state.ledger && L && startDay <= rangeEnd) {
    const ledger = L.normalize(state.ledger, { lang: currentLang });
    if (ledger.transactions.length) {
      const summary = L.rangeSummary(ledger, startDay, rangeEnd);
      weekExpenseTotal = Math.abs(summary.expenseMinor);
      const locale = i18n[currentLang]?.locale || "de-DE";
      const cur = ledger.settings.defaultCurrency;
      weekSpendDisplay = weekExpenseTotal
        ? L.formatMoney(-weekExpenseTotal, cur, locale)
        : L.formatMoney(0, cur, locale);
      const cmp = L.alignedWeekSpendCompare(ledger, startDay, rangeEnd);
      spendHint = temporalSpendCompareHint(cmp, {
        same: "week.spendingSamePeriod",
        less: "week.spendingLessPeriod",
        more: "week.spendingMorePeriod",
        moreAmount: "week.spendingMorePeriodAmount",
        new: "week.spendingNewPeriod",
      });
    }
  }
  setText("#weekSpendingValue", weekSpendDisplay);
  const spendCard = $("#weekSpendingCard");
  if (spendCard) {
    const canOpen = Boolean(state.ledger?.transactions?.length);
    spendCard.disabled = !canOpen;
    spendCard.setAttribute("aria-disabled", canOpen ? "false" : "true");
    setAria("#weekSpendingCard", tr("week.openMoney"));
  }
  const spendHintEl = $("#weekSpendingHint");
  if (spendHintEl) {
    spendHintEl.textContent = spendHint;
    spendHintEl.hidden = !spendHint;
  }

  setText("#weekRateLabel", tr("week.completionRate"));
  setText("#weekBestDayLabel", tr("week.bestDay"));
  setText("#weekStreakLabel", languageText('最长习惯连续', 'Best habit streak', 'Längste Gewohnheitsserie'));
  setText("#weekFocusMinutesLabel", tr("week.focusTime"));
  setText("#weekSpendingLabel", tr("week.spending"));

  const emptyArt = $("#weekInsightsEmptyArt");
  if (emptyArt) {
    const hasData = totalDone > 0 || weekFocusMinutes > 0 || weekExpenseTotal > 0 || journalDays > 0;
    emptyArt.hidden = hasData;
    if (!hasData) {
      emptyArt.classList.add("ll-empty-enter");
      window.LifeLedgerInteraction?.mountHairline(emptyArt, "./assets/hairline/week-insights-empty.svg");
    } else {
      emptyArt.classList.remove("ll-empty-enter");
    }
  }
  rollWeekInsightValues();
  requestAnimationFrame(() => grid.classList.remove("week-insights--loading"));
}

function rollWeekInsightValues() {
  const roll = globalThis.LifeLedgerInteraction?.rollText;
  if (!roll) return;
  ["weekCompletionRate", "weekBestDay", "weekSpendingValue", "weekStreak", "weekFocusMinutes"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const next = el.textContent.trim();
    const prev = el.dataset.rollPrev || "";
    if (prev && prev !== next) roll(el, next, prev);
    el.dataset.rollPrev = next;
  });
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

function wireJournalFeedExpand(host) {
  if (!host) return;
  const measure = () => host.querySelectorAll("[data-feed-body]").forEach(body => {
    const btn = body.parentElement?.querySelector("[data-feed-expand]");
    if (!btn) return;
    body.classList.remove("is-expanded");
    const needsClamp = body.scrollHeight > body.clientHeight + 4;
    btn.hidden = !needsClamp;
    btn.textContent = languageText("展开", "Expand", "Ausklappen");
    btn.onclick = () => {
      const open = body.classList.toggle("is-expanded");
      btn.textContent = open
        ? languageText("收起", "Collapse", "Einklappen")
        : languageText("展开", "Expand", "Ausklappen");
    };
  });
  requestAnimationFrame(measure);
}

function journalFeedEmptyMarkup(mode, month) {
  if (month) {
    const title = languageText("这个月没有记录", "Nothing this month", "Nichts in diesem Monat");
    const help = languageText(
      "试试「全部月份」，或换一个月看看。",
      "Try All months, or pick another month.",
      "„Alle Monate“ wählen oder einen anderen Monat.",
    );
    return `<div class="journal-feed-filter-quiet ll-polished" role="status">${hairlineEmptyMarkup("./assets/hairline/search-empty.svg", title, help)}</div>`;
  }
  const title = languageText("这里，留给以后的回看", "Room for the next chapter", "Platz für das nächste Kapitel");
  const help = languageText(
    "这个范围还没有文字或照片。先在今天写下一段复盘吧。",
    "No writing or photos here yet. Start with today's reflection.",
    "Noch keine Texte oder Fotos. Beginne mit der heutigen Reflexion.",
  );
  const ctaTimeline = languageText("去写今日复盘", "Write today's reflection", "Heutige Reflexion schreiben");
  const ctaWeek = languageText("打开本周视图", "Open this week", "Diese Woche öffnen");
  const ctaMonth = languageText("打开月度复盘", "Open monthly review", "Monatsrückblick öffnen");
  let cta = "";
  if (mode === "timeline") {
    cta = `<button type="button" class="primary-button" id="journalEmptyWriteToday">${escapeHtml(ctaTimeline)}</button>`;
  } else if (mode === "weeks") {
    cta = `<button type="button" class="primary-button" id="journalEmptyOpenWeek">${escapeHtml(ctaWeek)}</button>`;
  } else if (mode === "months") {
    cta = `<button type="button" class="primary-button" id="journalEmptyOpenReview">${escapeHtml(ctaMonth)}</button>`;
  }
  return `<div class="feed-empty ll-polished">${hairlineEmptyMarkup("./assets/hairline/empty-journal.svg", title, help)}${cta}</div>`;
}

function wireJournalFeedSpendInsight() {
  const host = $("#journalFeedDescription");
  if (!host || host.dataset.spendInsightWired === "1") return;
  host.dataset.spendInsightWired = "1";
  host.addEventListener("click", (ev) => {
    if (!ev.target.closest(".journal-feed-spend-link")) return;
    switchToView("review");
    requestAnimationFrame(() => {
      const target = document.getElementById("review-scatter-mood");
      spotlightReviewScatterSection(target);
      const reduced = document.documentElement.classList.contains("motion-reduced");
      target?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
      target?.focus?.({ preventScroll: true });
    });
  });
}

function wireJournalFeedEmptyActions() {
  const goTodayJournal = () => {
    switchToView("today");
    setDailyToolPage("journal", { smooth: false });
    requestAnimationFrame(() => ($("#homeDayNote") || $("#dayNote"))?.focus({ preventScroll: true }));
  };
  ["journalEmptyWriteToday", "timelineEmptyWriteToday", "timelineCalendarEmptyWriteToday"].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn || btn.dataset.emptyCtaWired === "1") return;
    btn.dataset.emptyCtaWired = "1";
    btn.addEventListener("click", goTodayJournal);
  });
  $("#journalEmptyOpenWeek")?.addEventListener("click", () => switchToView("week"));
  $("#journalEmptyOpenReview")?.addEventListener("click", () => {
    switchToView("review");
    requestAnimationFrame(() => $("#reviewText")?.scrollIntoView({ block: "center" }));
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
  bind("#longTermEmptyAddFirst", () => openLongTermGoalDialog());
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

async function renderJournalFeed(version) {
  syncJournalMonthOptions();
  const mode = journalMode, month = $('#journalMonthFilter').value;
  const host = $('#journalFeed');
  const feedNeedsAsync = mode === 'timeline';
  let keepStaleJournalFeed = false;
  if (host) {
    keepStaleJournalFeed = feedNeedsAsync
      && host.classList.contains('ll-paint-host--ready')
      && Boolean(host.querySelector('.journal-feed-entry, .feed-empty, .journal-feed-filter-quiet'))
      && journalFeedFilterEntering;
    host.classList.remove('ll-paint-host--stale');
    host.querySelector('.ll-stale-veil')?.remove();
    if (feedNeedsAsync) {
      if (keepStaleJournalFeed) {
        host.classList.add('ll-paint-host--stale');
        if (!host.querySelector('.ll-stale-veil')) {
          host.insertAdjacentHTML(
            'beforeend',
            '<div class="ll-stale-veil" aria-hidden="true"><span class="ll-skeleton ll-skeleton--feed-stale"></span></div>',
          );
        }
      } else {
        host.querySelector('.ll-stale-veil')?.remove();
        host.classList.remove('ll-paint-host--ready');
        host.innerHTML = window.LifeLedgerInteraction?.skeletonMarkup?.('ll-skeleton ll-skeleton--feed')
          || '<div class="ll-skeleton ll-skeleton--feed" aria-hidden="true"></div>';
      }
    }
  }
  const words = mode === 'weeks' ? languageText('周度','Weekly','Wöchentlich') : mode === 'months' ? languageText('月度','Monthly','Monatlich') : languageText('日度','Daily','Täglich');
  $('#journalFeedKicker').textContent = languageText('留下来的，都是生活','LIFE, IN YOUR OWN WORDS','DAS LEBEN, IN EIGENEN WORTEN');
  $('#journalFeedTitle').textContent = languageText(`${words}时间轴`,`${words} timeline`,`${words}e Zeitleiste`);
  const baseDesc = languageText('沿着时间向下读。文字在前，照片是偶尔的注脚。','Read down through time. Your words lead; photos are little footnotes.','Durch die Zeit nach unten lesen. Worte zuerst, Fotos als kleine Fußnoten.');
  let streakHtml = '';
  let insightHtml = '';
  if (mode === "timeline" || mode === "weeks" || mode === "months") {
    if (mode === "timeline") {
      const streak = window.LifeLedgerAnalytics?.reflectionStreak?.(state.logs, isoDate(new Date())) || 0;
      if (streak >= 2) {
        streakHtml = `<p class="journal-feed-streak" role="status">${escapeHtml(languageText(
          `连续 ${streak} 天有记录`,
          `${streak}-day reflection streak`,
          `${streak} Tage in Folge notiert`,
        ))}</p>`;
      }
    }
  }
  $('#journalFeedDescription').innerHTML = `${escapeHtml(baseDesc)}${streakHtml}${insightHtml}`;
  wireJournalFeedSpendInsight();
  $('#journalMonthFilterLabel').textContent = languageText('定位月份','Go to month','Monat wählen');
  $('#journalAllMonths').textContent = languageText('全部月份','All months','Alle Monate');
  $('#journalAllMonths').disabled = !month;
  let entries = [], photos = [], photoError = false;
  if (mode === 'weeks') {
    entries = Object.keys(state.weeklyOutputs || {})
      .filter(key => /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(key))
      .map(key => {
        const { monday, sunday } = weekDatesFromKey(key);
        const from = isoDate(monday);
        const to = isoDate(sunday);
        return {
          key, from, to,
          text: state.weeklyOutputs?.[key] || "",
          mood: dominantMoodBetween(from, to),
          label: formatWeekRange(key),
        };
      });
  } else if (mode === 'months') {
    entries = Object.entries(state.reviews || {}).filter(([key]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(key))
      .map(([key,text]) => ({key,from:`${key}-01`,to:isoDate(new Date(Number(key.slice(0,4)),Number(key.slice(5,7)),0,12)),text:writtenReview(text),label:formatLocalizedDate(parseDate(`${key}-01`),{year:'numeric',month:'long'})}));
  } else {
    entries = Object.entries(state.logs || {}).filter(([,log]) => String(log.note || log.moodReason || '').trim())
      .map(([date,log]) => ({key:date,from:date,to:date,text:log.note || log.moodReason || '',mood:log.mood,label:formatLocalizedDate(parseDate(date),{weekday:'short',month:'long',day:'numeric',year:'numeric'})}));
  }
  entries = entries.filter(e => String(e.text).trim() || String(e.extra || '').trim())
    .filter(e => !month || (e.from.slice(0,7) <= month && e.to.slice(0,7) >= month)).sort((a,b) => b.from.localeCompare(a.from));
  // Only daily mode fetches the month's photos up front. Weekly photos are optional,
  // loaded on request; monthly reviews never duplicate daily media.
  if (mode === 'timeline') {
    const from = month ? `${month}-01` : '1970-01-01';
    const to = month ? isoDate(new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0,12)) : [isoDate(new Date()),entries[0]?.to || ''].sort().at(-1);
    try { photos = await photoMemories?.listRange(from,to) || []; } catch { photoError = true; }
    photos = mergeDemoTimelinePhotos(photos, from, to);
    if (version !== timelineRenderVersion) return;
    photos.forEach(photo => { if (!entries.some(e => e.key === photo.date)) entries.push({key:photo.date,from:photo.date,to:photo.date,text:'',label:formatLocalizedDate(parseDate(photo.date),{weekday:'short',month:'long',day:'numeric',year:'numeric'})}); });
    entries.sort((a,b) => b.from.localeCompare(a.from));
  }
  const visible = entries.slice(0,journalVisibleCount);
  const appendFrom = journalFeedRevealFrom;
  if (host) {
    if (appendFrom > 0) host.dataset.feedMotion = "append";
    else delete host.dataset.feedMotion;
  }
  host.innerHTML = visible.length ? visible.map((e, index) => {
    const text = journalTextMarkup(e.text), extra = e.extra && e.extra !== e.text ? journalTextMarkup(e.extra) : '';
    const images = photos.filter(p => p.date === e.key);
    const photoDetails = mode === 'weeks' ? `<details class="feed-week-photos" data-from="${e.from}" data-to="${e.to}"><summary>${escapeHtml(languageText('看看这一周的照片','Photos from this week','Fotos dieser Woche'))}</summary><div class="feed-photo-list"></div></details>` : '';
    const appendClass = appendFrom > 0 && index >= appendFrom ? " journal-feed-entry--append" : "";
    const moodDot = feedMoodClass(e.mood);
    return `<article class="journal-feed-entry ll-scroll-reveal${appendClass}" data-key="${escapeHtml(e.key)}"><div class="feed-date"><time datetime="${e.from}">${escapeHtml(e.key)}</time><span class="feed-axis-dot ${moodDot}" ${e.mood ? `data-mood="${escapeHtml(e.mood)}"` : ""} aria-hidden="true"></span></div><section class="feed-paper"><header><h3>${escapeHtml(e.label)}</h3>${e.mood ? `<span class="feed-mood ${moodCalendarClass(e.mood)}" aria-label="${escapeHtml(moodLabel(e.mood))}">${moodCalendarIcon(e.mood)}</span>` : ""}</header><div class="archive-writing feed-body-clamp" data-feed-body>${text}${extra}</div><button type="button" class="text-button feed-body-expand" data-feed-expand hidden>${escapeHtml(languageText("展开", "Expand", "Ausklappen"))}</button>${images.length ? `<div class="feed-photo-list">${images.map(p => `<button type="button" data-feed-day="${p.date}" aria-label="${escapeHtml(e.label)}"><img style="${photoFrameStyle(p)}" src="${escapeHtml(p.url)}" loading="lazy" alt=""></button>`).join("")}</div>` : ""}${photoDetails}<footer><button class="text-button" type="button" data-feed-open="${escapeHtml(e.key)}">${escapeHtml(languageText("打开记录 →", "Open entry →", "Eintrag öffnen →"))}</button></footer></section></article>`;
  }).join('') : journalFeedEmptyMarkup(mode, month);
  if (photoError) host.insertAdjacentHTML('afterbegin',`<p role="status">${escapeHtml(languageText('照片暂时无法读取，文字仍可浏览。','Photos could not be loaded. Your writing is still available.','Fotos konnten nicht geladen werden. Die Texte sind weiterhin verfügbar.'))}</p>`);
  host?.classList.remove('ll-paint-host--stale');
  host?.querySelector('.ll-stale-veil')?.remove();
  host?.classList.add('ll-paint-host--ready');
  $("#journalFeedPane")?.classList.toggle("journal-feed-pane--empty", !visible.length);
  hydrateHairlineMounts(host);
  host?.querySelector(".feed-empty .hairline-empty, .journal-feed-filter-quiet .hairline-empty")?.classList.add("ll-empty");
  wireJournalFeedEmptyActions();
  finishJournalFeedFilterMotion();
  journalFeedRevealFrom = 0;
  $('#journalLoadMore').hidden = entries.length <= visible.length;
  $('#journalLoadMore').textContent = languageText('继续向前翻','Read further back','Weiter zurücklesen');
  host.querySelectorAll('[data-feed-open]').forEach(button => button.addEventListener('click',()=>{
    const key=button.dataset.feedOpen;
    if(mode==='weeks') openWeekFromTimeline(key);
    else if(mode==='months'){const [y,m]=key.split('-').map(Number);cursor=new Date(y,m-1,15,12);renderAll();switchToView('review');requestAnimationFrame(()=>$('#reviewText')?.scrollIntoView({block:'center'}));}
    else openDrawer(key);
  }));
  host.querySelectorAll('[data-feed-day]').forEach(button=>button.addEventListener('click',()=>openDrawer(button.dataset.feedDay)));
  wireJournalFeedExpand(host);
  window.LifeLedgerViewHeaders?.observeScrollReveal?.(host);
  host.querySelectorAll('.feed-week-photos').forEach(details=>details.addEventListener('toggle',async()=>{
    if(!details.open || details.dataset.loaded==='true') return;
    details.dataset.loaded='true';const list=details.querySelector('.feed-photo-list');
    list.textContent=languageText('读取照片…','Loading photos…','Fotos werden geladen…');
    try {
      const items=mergeDemoTimelinePhotos(await photoMemories?.listRange(details.dataset.from,details.dataset.to) || [],details.dataset.from,details.dataset.to);
      if(!details.isConnected)return;
      list.innerHTML=items.length?items.map(p=>`<button type="button" data-date="${escapeHtml(p.date)}" aria-label="${escapeHtml(p.date)}"><img src="${escapeHtml(p.url)}" alt="" loading="lazy"><span>${escapeHtml(formatLocalizedDate(parseDate(p.date),{month:'short',day:'numeric'}))}</span></button>`).join(''):escapeHtml(languageText('这一周没有照片。','No photos this week.','Keine Fotos in dieser Woche.'));
      list.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>openDrawer(button.dataset.date)));
    } catch {details.dataset.loaded='false';list.textContent=languageText('读取失败。收起后重试。','Could not load. Close and reopen to retry.','Laden fehlgeschlagen. Schließen und erneut öffnen.');}
  }));
}

function journalTextMarkup(text) {
  return String(text).split(/\n\s*\n/).map(block => /^#{1,6}\s/.test(block)
    ? `<h3>${escapeHtml(block.replace(/^#{1,6}\s*/, ''))}</h3>`
    : `<p>${escapeHtml(block)}</p>`).join('');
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
