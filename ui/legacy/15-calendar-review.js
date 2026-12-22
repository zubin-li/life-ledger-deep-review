
// Old builds wrote machine drafts into the monthly review (a facts + habit list, later the week notes copied in).
// The user never wrote those; show a review only when the text is the user's own (user 11/15).
const GENERATED_REVIEW_TAILS = [
  "## My perspective\n- What deserves to continue?\n- What is draining energy?\n- What is the most important next step?",
  "## 我的理解\n这个月哪些做法值得保留？哪些目标需要调整？\n\n## 下个月的一个关键改变",
  "## My Understanding\nWhat should I keep? Which goals need to evolve?\n\n## One key change for next month",
  "## Meine Einordnung\nWas sollte bleiben? Welche Ziele dürfen wachsen?\n\n## Eine zentrale Veränderung für den nächsten Monat",
];
function writtenReview(text) {
  const value = String(text || "");
  const trimmed = value.trim();
  return GENERATED_REVIEW_TAILS.some(tail => trimmed.endsWith(tail)) && /^# .+\n\n## /.test(trimmed) ? "" : value;
}

// A day photo's saved framing (focus point + fit, set in the mood panel), as an inline style.
function photoFrameStyle(photo) { return escapeHtml(window.LifeLedgerPhotoMemories?.frameStyle?.(photo) || ""); }

function moodCalendarIcon(mood) {
  const paths = moodCalendarIcons[mood];
  return paths ? `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>` : "";
}

function moodCalendarClass(mood) {
  return mood === "低落" ? "mood-low" : mood === "平静" ? "mood-calm" : mood === "很好" ? "mood-good" : "mood-none";
}

function calendarHeatLevel(progress) {
  if (!progress) return 0;
  if (progress < 34) return 1;
  if (progress < 67) return 2;
  if (progress < 100) return 3;
  return 4;
}

function renderCalendarLegend() {
  const legend = $(".calendar-legend");
  if (!legend) return;
  legend.dataset.mode = calendarViewMode;
  legend.innerHTML = calendarViewMode === "mood"
    ? `<span><i class="legend-mood mood-good">${moodCalendarIcon("很好")}</i>${tr("calendar.moodGood")}</span><span><i class="legend-mood mood-calm">${moodCalendarIcon("平静")}</i>${tr("calendar.moodCalm")}</span><span><i class="legend-mood mood-low">${moodCalendarIcon("低落")}</i>${tr("calendar.moodLow")}</span>`
    : `<span><i class="legend-heat heat-0"></i>${tr("calendar.heatNone")}</span><span><i class="legend-heat heat-1"></i>${tr("calendar.heatLow")}</span><span><i class="legend-heat heat-2"></i>${tr("calendar.heatMedium")}</span><span><i class="legend-heat heat-4"></i>${tr("calendar.heatHigh")}</span>`;
}

function setCalendarViewMode(mode) {
  calendarViewMode = mode === "heatmap" ? "heatmap" : "mood";
  localStorage.setItem(CALENDAR_VIEW_KEY, calendarViewMode);
  notePrefChange();
  renderCalendar();
}

function renderCalendar() {
  const year = cursor.getFullYear(), month = cursor.getMonth();
  $("#calendarTitle").textContent = tr("calendar.title", { year, month: month + 1, monthName: monthName(month) });
  syncDemoCalendarPhotos(cursor);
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
    cells.push(`<button class="calendar-day ${moodClass} ${heatClass} ${d.getMonth() !== month ? "outside" : ""} ${key === today ? "today" : ""} ${key > today ? "future" : ""} ${isoWeekKey(d) === currentWeek ? "current-week" : ""}" data-date="${key}" aria-label="${escapeHtml(formatDateChip(d))} · ${escapeHtml(accessibleStatus)}">
      <span class="day-number">${d.getDate()}</span>${calendarViewMode === "mood" && log.mood ? `<span class="day-mood mood-${log.mood === "低落" ? "low" : log.mood === "平静" ? "calm" : "good"}">${moodCalendarIcon(log.mood)}</span>` : ""}
      ${reason || dayPhotos.length ? `<span class="day-memory-status">${dayPhotos.length ? `<i class="day-photo-marker" title="${escapeHtml(tr("drawer.photoCount", { count: dayPhotos.length }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="m5 18 5-4 3 2 3-3 3 5"/></svg><b>${dayPhotos.length}</b></i>` : ""}${reason ? `<i class="day-reason-marker" title="${escapeHtml(reason)}">“</i>` : ""}</span>` : ""}
      ${schedule.length ? `<span class="day-calendar-status" title="${escapeHtml(tr("calendarSync.calendarEvents"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 9.5h17"/></svg><b>${schedule.length}</b></span>` : ""}
      ${calendarViewMode === "heatmap" ? `<span class="day-percent">${progress}%</span>` : ""}
    </button>`);
  }
  $("#calendarMonthMark").textContent = String(month + 1).padStart(2, "0");
  $("#monthCompletion").textContent = `${Math.round(monthProgressTotal / new Date(year, month + 1, 0).getDate())}%`;
  $("#monthCompletion").parentElement.lastChild.textContent = ` ${tr("calendar.monthCompletion")}`;
  $("#calendarGrid").dataset.mode = calendarViewMode;
  $("#calendarGrid").innerHTML = cells.join("");
  $$('[data-calendar-view]').forEach(button => {
    const active = button.dataset.calendarView === calendarViewMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderCalendarLegend();
  void loadCalendarPhotoMonth(cursor);
  $$(".calendar-day").forEach(day => day.addEventListener("click", () => {
    if (isFutureDate(day.dataset.date)) selectPlanningDate(day.dataset.date, { scroll: true });
    else openDrawer(day.dataset.date);
  }));
}

function renderReviewHealth() {
  const today = effectiveDemoTodayIso();
  const end = monthKey(cursor) === today.slice(0, 7) ? today : isoDate(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 12));
  globalThis.LifeLedgerHealthReview?.render(state.health, end, analyticsWindow);
}

function renderReview() {
  return window.LifeLedgerLedger.withReadCache(renderReviewBody);
}

function renderReviewBody() {
  const key = monthKey(cursor), year = cursor.getFullYear(), month = cursor.getMonth();
  $("#reviewTitle").textContent = tr("review.title", { year, month: month + 1, monthName: monthName(month) });
  const days = new Date(year, month + 1, 0).getDate();
  const monthDates = Array.from({ length: days }, (_, i) => isoDate(new Date(year, month, i + 1, 12)));
  const todayKey = isoDate(new Date());
  const elapsedDates = monthDates.filter(date => date <= todayKey);
  const habits = activeHabits(monthDates[monthDates.length - 1]);
  setInsightView(insightView);
  if (!reviewUsesInsightPanels()) renderReviewInsights();
  renderReviewLedgerSummary();
  renderReviewHealth();
  if (!reviewUsesInsightPanels()) renderReviewTrendChart();
  renderReviewInspectorTable();
  renderInsightDashboard();
  const scoreHost = $("#scoreGrid");
  const previewRates = [];
  const detailsOpen = $("#reviewDetailedMetrics")?.open;
  const scoreHtml = habits.length ? habits.map((h, idx) => {
    const version = versionFor(h, monthDates[monthDates.length - 1]);
    const count = elapsedDates.filter(date => getLog(date).completed.includes(h.id)).length;
    const stagger = ` style="--score-i:${idx}"`;
    if (version?.frequency === "daily") {
      const denominator = Math.max(1, elapsedDates.length);
      const rate = Math.round(count / denominator * 100);
      previewRates.push(rate);
      if (!detailsOpen) return "";
      return `<article class="score-card score-card--enter"${stagger} data-habit-id="${escapeHtml(h.id)}"><div class="score-card-header"><span class="inline-habit-label">${renderIcon(iconKey(h))} ${escapeHtml(displayHabitName(h))}</span><span class="score-rate">${rate}%</span></div><strong><span class="score-count">${count}</span><small> / ${denominator}</small></strong></article>`;
    }
    const groups = periodDateGroups(elapsedDates, version?.frequency);
    const target = periodTargetFor(version);
    const met = groups.filter(group => group.filter(date => getLog(date).completed.includes(h.id)).length >= target).length;
    const rate = Math.round(met / Math.max(1, groups.length) * 100);
    previewRates.push(rate);
    if (!detailsOpen) return "";
    return `<article class="score-card period-score-card score-card--enter"${stagger} data-habit-id="${escapeHtml(h.id)}"><div class="score-card-header"><span class="inline-habit-label">${renderIcon(iconKey(h))} ${escapeHtml(displayHabitName(h))}</span><span class="score-rate">${rate}%</span></div><strong><span class="score-count">${count}</span></strong><p>${tr("review.periodSummary", { met, periods: groups.length })}</p></article>`;
  }).join("") : !detailsOpen ? "" : `<div class="review-score-empty ll-polished">${hairlineEmptyMarkup(
    "./assets/hairline/empty-habits.svg",
    languageText("还没有习惯分数", "No habit scores yet", "Noch keine Gewohnheitswerte"),
    languageText("在习惯页添加日常习惯后，这里会显示本月完成率。", "Add daily habits on the Habits page to see completion rates here.", "Lege Gewohnheiten an — hier erscheinen die Monatsquoten."),
  )}<button type="button" class="primary-button" id="reviewScoreEmptyAddHabit">${escapeHtml(languageText("去习惯页添加", "Add habits", "Gewohnheiten anlegen"))}</button></div>`;
  if (detailsOpen) {
    scoreHost.innerHTML = scoreHtml;
    rollScoreGridValues(scoreHost);
    hydrateHairlineMounts(scoreHost);
    scoreHost.querySelector(".hairline-empty")?.classList.add("ll-empty", "ll-empty-enter");
  }
  const monthEnd = isoDate(new Date(year, month + 1, 0, 12));
  const focusMinutes = focusSessionsBetween(`${key}-01`, monthEnd).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
  const avgRate = window.LifeLedgerReviewMetricsPreview?.averageRate(previewRates);
  const habitChipModels = habits.map((h, idx) => ({
    rate: previewRates[idx],
    label: displayHabitName(h),
    color: (colors[h.color] || colors.sage).solid,
  }));
  const habitChips = window.LifeLedgerReviewMetricsPreview?.pickTopHabitScores(habitChipModels, 3) || [];
  updateReviewDetailedMetricsSummary(avgRate, focusMinutes, habitChips);
  if (detailsOpen) {
    const barHost = $("#barChart");
    barHost.innerHTML = monthDates.map((d, i) => {
      const p = completionFor(d);
      return `<i class="bar ${p >= 75 ? "high" : ""}" title="${tr("calendar.dayPercent", { day: i + 1, month: month + 1, percent: p })}" style="height:${Math.max(3, p)}%;--bar-i:${i}"></i>`;
    }).join("");
    pulseReviewRhythmBars();
    requestAnimationFrame(() => requestAnimationFrame(() => pulseReviewRhythmBars()));
    renderPeriodicGoals(monthDates);
    renderFocusReview(year, month);
  }
  globalThis.LifeLedgerUI?.notify();
  fitReviewText();
  window.LifeLedgerInteraction?.syncSegments($("#reviewView"));
  wirePolishedEmptyCtas();
  if (pendingReviewScatterFocus) {
    requestAnimationFrame(() => tryFocusPendingReviewScatter());
    requestAnimationFrame(() => requestAnimationFrame(() => tryFocusPendingReviewScatter()));
  }
}

function periodDateGroups(dates, frequency) {
  if (!dates.length) return [];
  if (frequency === "monthly") return [dates];
  const groups = new Map();
  dates.forEach(date => {
    const key = isoWeekKey(parseDate(date));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(date);
  });
  return [...groups.values()];
}
function focusTopics(sessions) {
  return [...sessions.reduce((groups, session) => {
    const label = String(session.label || tr("focus.untitled")).trim() || tr("focus.untitled");
    groups.set(label, (groups.get(label) || 0) + focusSessionMinutes(session));
    return groups;
  }, new Map()).entries()].filter(([, minutes]) => minutes >= .5).sort((a, b) => b[1] - a[1]);
}

function renderFocusReview(year, month) {
  const weeks = new Set();
  for (let day = 1; day <= new Date(year, month + 1, 0).getDate(); day++) weeks.add(isoWeekKey(new Date(year, month, day, 12)));
  const keys = [...weeks];
  if (!keys.includes(selectedReviewWeek)) selectedReviewWeek = keys.includes(isoWeekKey(new Date())) ? isoWeekKey(new Date()) : keys[0];
  $("#focusReviewWeekSelect").innerHTML = keys.map(key => `<option value="${key}" ${key === selectedReviewWeek ? "selected" : ""}>${formatWeekRangeFull(key)}</option>`).join("");
  $("#focusReviewMonthSelect").innerHTML = Array.from({ length: 120 }, (_, index) => {
    const optionYear = 2026 + Math.floor(index / 12);
    const optionMonth = index % 12 + 1;
    const key = `${optionYear}-${String(optionMonth).padStart(2, "0")}`;
    return `<option value="${key}" ${key === selectedFocusReviewMonth ? "selected" : ""}>${escapeHtml(reviewPeriodLabel("month", key))}</option>`;
  }).join("");
  $$('[data-focus-review-scope]').forEach(button => button.classList.toggle("active", button.dataset.focusReviewScope === focusReviewScope));
  $("#focusReviewWeekField").hidden = focusReviewScope !== "week";
  $("#focusReviewMonthField").hidden = focusReviewScope !== "month";
  const chart = $("#focusReviewBars");
  chart.classList.toggle("month-view", focusReviewScope === "month");

  let total = 0;
  let byTopic = [];
  if (focusReviewScope === "month") {
    const [selectedYear, selectedMonth] = selectedFocusReviewMonth.split("-").map(Number);
    const dayCount = new Date(selectedYear, selectedMonth, 0).getDate();
    const daily = Array.from({ length: dayCount }, (_, index) => {
      const date = new Date(selectedYear, selectedMonth - 1, index + 1, 12);
      const minutes = focusSessionsBetween(isoDate(date), isoDate(date)).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
      return { date, minutes };
    });
    const monthStart = `${selectedFocusReviewMonth}-01`;
    const monthEnd = isoDate(new Date(selectedYear, selectedMonth, 0, 12));
    const sessions = focusSessionsBetween(monthStart, monthEnd);
    total = sessions.reduce((sum, session) => sum + focusSessionMinutes(session), 0);
    byTopic = focusTopics(sessions);
    const previousDate = new Date(selectedYear, selectedMonth - 2, 1, 12);
    const previousKey = monthKey(previousDate);
    const previousTotal = focusSessionsBetween(`${previousKey}-01`, isoDate(new Date(previousDate.getFullYear(), previousDate.getMonth() + 1, 0, 12))).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
    const difference = Math.round(total - previousTotal);
    const activeDays = daily.filter(item => item.minutes > 0).length;
    const max = Math.max(1, ...daily.map(item => item.minutes));
    const offset = (daily[0].date.getDay() + 6) % 7;
    chart.innerHTML = `${Array.from({ length: offset }, () => '<span class="focus-heatmap-spacer"></span>').join("")}${daily.map(item => {
      const level = item.minutes ? Math.max(.16, item.minutes / max) : 0;
      return `<span class="focus-heatmap-day" style="--focus-level:${level}" title="${escapeHtml(formatDateChip(item.date))} · ${Math.round(item.minutes)} ${escapeHtml(tr("focus.reviewUnit"))}"><b>${item.date.getDate()}</b><small>${item.minutes ? Math.round(item.minutes) : ""}</small></span>`;
    }).join("")}`;
    window.LifeLedgerInteraction?.retarget(chart);
    setText("#focusReviewRange", reviewPeriodLabel("month", selectedFocusReviewMonth));
    setText("#focusReviewComparison", total === 0 ? tr("focus.noFocus") : difference > 0 ? tr("focus.moreThanPreviousMonth", { minutes: difference }) : difference < 0 ? tr("focus.lessThanPreviousMonth", { minutes: Math.abs(difference) }) : tr("focus.sameAsPreviousMonth"));
    setText("#focusReviewMonthTotal", tr("focus.monthActivity", { days: activeDays, average: activeDays ? Math.round(total / activeDays) : 0 }));
  } else {
    const { monday, sunday } = weekDatesFromKey(selectedReviewWeek);
    const daily = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      const minutes = focusSessionsBetween(isoDate(date), isoDate(date)).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
      return { date, minutes };
    });
    total = daily.reduce((sum, item) => sum + item.minutes, 0);
    const sessions = focusSessionsBetween(isoDate(monday), isoDate(sunday));
    byTopic = focusTopics(sessions);
    const previous = weekDatesFromKey(shiftWeekKey(selectedReviewWeek, -1));
    const previousTotal = focusSessionsBetween(isoDate(previous.monday), isoDate(previous.sunday)).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
    const difference = Math.round(total - previousTotal);
    const monthStart = `${year}-${String(month + 1).padStart(2, "0")}-01`;
    const monthEnd = isoDate(new Date(year, month + 1, 0, 12));
    const monthTotal = focusSessionsBetween(monthStart, monthEnd).reduce((sum, session) => sum + focusSessionMinutes(session), 0);
    const max = Math.max(25, ...daily.map(item => item.minutes));
    chart.innerHTML = daily.map((item, index) => `<span class="focus-review-day" style="--focus-bar-i:${index}" title="${escapeHtml(formatDateChip(item.date))} · ${Math.round(item.minutes)} ${escapeHtml(tr("focus.reviewUnit"))}"><b>${item.minutes ? Math.round(item.minutes) : ""}</b><i style="height:${Math.max(4, item.minutes / max * 100)}%"></i><small>${escapeHtml(weekdayShortName(item.date.getDay()))}</small></span>`).join("");
    window.LifeLedgerInteraction?.retarget(chart);
    setText("#focusReviewRange", formatWeekRange(selectedReviewWeek));
    setText("#focusReviewComparison", total === 0 ? tr("focus.noFocus") : difference > 0 ? tr("focus.moreThanPrevious", { minutes: difference }) : difference < 0 ? tr("focus.lessThanPrevious", { minutes: Math.abs(difference) }) : tr("focus.sameAsPrevious"));
    setText("#focusReviewMonthTotal", tr("focus.monthTotal", { month: currentLang === "zh" ? `${month + 1}月` : monthName(month), minutes: Math.round(monthTotal) }));
  }
  setText("#focusReviewTotal", Math.round(total));
  $("#focusReviewBreakdown").hidden = !byTopic.length;
  $("#focusReviewBreakdown").innerHTML = byTopic.slice(0, 4).map(([label, minutes]) => `<span><b>${escapeHtml(label)}</b><small>${Math.round(minutes)} ${escapeHtml(tr("focus.reviewUnit"))}</small></span>`).join("");
}
function renderPeriodicGoals(dates) {
  const finalDate = dates[dates.length - 1];
  const habits = activeHabits(finalDate);
  if (!habits.length) {
    $("#analyticsMetricPicker").innerHTML = "";
    const metricCta = languageText("去习惯页添加", "Add habits", "Gewohnheiten anlegen");
    $("#weeklyResistance").innerHTML = `<div class="period-dashboard-empty review-metric-empty ll-polished ll-empty ll-empty-enter"><span>${renderIcon("target")}</span><strong>${tr("review.noPeriodic")}</strong><p>${tr("review.noPeriodicHelp")}</p><button type="button" class="primary-button" id="reviewMetricEmptyAddHabit">${escapeHtml(metricCta)}</button></div>`;
    return;
  }
  selectedAnalyticsHabitIds = selectedAnalyticsHabitIds.filter(id => habits.some(habit => habit.id === id));
  if (!selectedAnalyticsHabitIds.length) selectedAnalyticsHabitIds = habits.slice(0, 2).map(habit => habit.id);
  $("#analyticsMetricPicker").innerHTML = habits.map(habit => `<button type="button" class="analytics-metric-chip ${selectedAnalyticsHabitIds.includes(habit.id) ? "active" : ""}" data-habit="${habit.id}" style="--metric-color:${colors[habit.color]?.solid || colors.sage.solid}"><i></i>${escapeHtml(displayHabitName(habit))}</button>`).join("");
  $$("#analyticsMetricPicker .analytics-metric-chip").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.habit;
    if (selectedAnalyticsHabitIds.includes(id)) {
      if (selectedAnalyticsHabitIds.length > 1) selectedAnalyticsHabitIds = selectedAnalyticsHabitIds.filter(item => item !== id);
    } else if (selectedAnalyticsHabitIds.length < 2) {
      selectedAnalyticsHabitIds.push(id);
    } else {
      selectedAnalyticsHabitIds = [selectedAnalyticsHabitIds[1], id];
    }
    renderPeriodicGoals(dates);
  }));
  const selectedHabits = selectedAnalyticsHabitIds.map(id => habits.find(habit => habit.id === id)).filter(Boolean);
  const todayKey = isoDate(new Date());
  const elapsedDates = dates.filter(date => date <= todayKey);
  if (!elapsedDates.length) {
    $("#weeklyResistance").innerHTML = `<div class="period-dashboard-empty ll-empty ll-empty-enter"><span>${renderIcon("chart")}</span><strong>${tr("review.noDataYet")}</strong></div>`;
    return;
  }
  const groups = new Map();
  elapsedDates.forEach(date => {
    const key = isoWeekKey(parseDate(date));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(date);
  });
  const periods = [...groups.values()].map(groupDates => ({ label: formatCompactDateSpan(groupDates[0], groupDates[groupDates.length - 1]), dates: groupDates }));
  const series = selectedHabits.map(habit => {
    const version = versionFor(habit, finalDate);
    const target = periodTargetFor(version);
    let cumulative = 0;
    const values = periods.map(period => {
      const count = period.dates.filter(date => getLog(date).completed.includes(habit.id)).length;
      cumulative += count;
      const rawRate = version.frequency === "daily"
        ? count / Math.max(1, period.dates.length) * 100
        : version.frequency === "monthly"
          ? cumulative / Math.max(1, target) * 100
          : count / Math.max(1, target) * 100;
      return { count, rate: Math.min(100, Math.round(rawRate)) };
    });
    return {
      habit,
      color: colors[habit.color]?.solid || colors.sage.solid,
      values,
      total: elapsedDates.filter(date => getLog(date).completed.includes(habit.id)).length,
      average: Math.round(values.reduce((sum, value) => sum + value.rate, 0) / Math.max(1, values.length)),
    };
  });
  const chartLeft = 28, chartRight = 306, chartTop = 12, chartBottom = 106;
  const xFor = index => periods.length === 1 ? 167 : chartLeft + index * ((chartRight - chartLeft) / (periods.length - 1));
  const yFor = rate => chartBottom - Math.min(100, rate) / 100 * (chartBottom - chartTop);
  const chartMarks = analyticsChartType === "bar"
    ? series.map((item, seriesIndex) => item.values.map((value, index) => {
        const groupWidth = Math.min(34, (chartRight - chartLeft) / Math.max(1, periods.length) * .62);
        const barWidth = groupWidth / Math.max(1, series.length) - 2;
        const x = xFor(index) - groupWidth / 2 + seriesIndex * (barWidth + 2);
        const y = yFor(value.rate);
        return `<rect class="analytics-bar" x="${x}" y="${y}" width="${barWidth}" height="${chartBottom - y}" rx="${Math.min(4, barWidth / 2)}" style="--series-color:${item.color};--series-i:${seriesIndex}"><title>${escapeHtml(displayHabitName(item.habit))} · ${periods[index].label}: ${value.rate}%</title></rect>`;
      }).join("")).join("")
    : series.map((item, seriesIndex) => {
        const points = item.values.map((value, index) => ({ x: xFor(index), y: yFor(value.rate), value: value.rate }));
        const line = smoothDashboardPath(points);
        return `<path class="analytics-line" d="${line}" style="--series-color:${item.color};--series-i:${seriesIndex}"/>${points.map((point, index) => `<circle class="analytics-point" cx="${point.x}" cy="${point.y}" r="3.8" style="--series-color:${item.color};--series-i:${seriesIndex}"><title>${escapeHtml(displayHabitName(item.habit))} · ${periods[index].label}: ${point.value}%</title></circle>`).join("")}`;
      }).join("");
  const firstLabel = periods[0]?.label || "";
  const lastLabel = periods.at(-1)?.label || "";
  $("#weeklyResistance").innerHTML = `
    <div class="analytics-series-summary">
      ${series.map(item => `<div style="--series-color:${item.color}"><span><i></i>${escapeHtml(displayHabitName(item.habit))}</span><strong>${item.average}%</strong><small>${tr("review.monthlyAverage")} · ${item.total} ${tr("review.totalCheckins")}</small></div>`).join("")}
    </div>
    <div class="analytics-chart">
      <svg viewBox="0 0 320 128" role="img" aria-label="${tr("review.analyticsTitle")}">
        <text x="2" y="16">100%</text><text x="8" y="63">50%</text><text x="14" y="109">0</text>
        <line x1="28" y1="12" x2="306" y2="12"/><line x1="28" y1="59" x2="306" y2="59"/><line x1="28" y1="106" x2="306" y2="106"/>
        ${chartMarks}
      </svg>
      <div class="period-chart-axis"><span>${firstLabel}</span><span>${lastLabel !== firstLabel ? lastLabel : ""}</span></div>
    </div>`;
  pulsePeriodicAnalyticsChart();
  requestAnimationFrame(() => pulsePeriodicAnalyticsChart());
}

function smoothDashboardPath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  return points.slice(1).reduce((path, point, index) => {
    const previous = points[index];
    const middle = (previous.x + point.x) / 2;
    return `${path} C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }, `M ${points[0].x} ${points[0].y}`);
}
