
function syncReviewScoreDetailsOpen() {
  const table = $(".review-score-table");
  if (!table) return;
  if (window.matchMedia("(min-width: 960px)").matches) {
    table.open = true;
    return;
  }
  if (document.documentElement.hasAttribute("data-workspace") && insightView === "table") {
    table.open = true;
    return;
  }
  table.open = false;
}

function setInsightView(view) {
  if (view) insightView = view;
  const review = $("#reviewView");
  const deskUnified = !document.documentElement.dataset.workspace;
  const layoutView = deskUnified ? "trend" : insightView;
  if (review) review.dataset.insightView = layoutView;
  syncReviewScoreDetailsOpen();
  if (reviewUsesInsightPanels()) renderReviewCalendar();
  $$("#insightViewSwitch [data-insight-view]").forEach(button => {
    const active = button.dataset.insightView === insightView;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
}

function renderReviewInsights() {
  const container = $("#reviewInsights");
  if (!container || !analyticsApi()) return;
  const dates = analyticsDates();
  const current = slotTotals(dates);
  const previous = slotTotals(analyticsApi().previousWindow(dates));
  const summary = reportSummaryMarkup(dates, current);
  const recordedDays = Object.keys(state.logs || {}).filter(k => (state.logs[k].completed?.length || state.logs[k].note || state.logs[k].mood)).length;
  if (!current.eligible || recordedDays < 7) {
    const artSrc = recordedDays < 7 ? "./assets/hairline/insights-first-week.svg" : "./assets/hairline/empty-insights.svg";
    container.innerHTML = `${summary}${hairlineEmptyMarkup(
      artSrc,
      languageText("洞察", "Insights", "Einblicke"),
      tr("review.insufficient"),
    )}`;
    hydrateHairlineMounts(container);
    return;
  }
  const habits = activeHabits(dates[dates.length - 1]).filter(habit => countsTowardDaily(habit, dates[dates.length - 1]));
  const ranked = habits.map(habit => ({ habit, stats: habitWindowStats(habit, dates) }))
    .sort((a, b) => b.stats.streaks.current - a.stats.streaks.current || b.stats.streaks.best - a.stats.streaks.best);
  const lead = ranked[0];
  const delta = analyticsDeltaLabel(current, previous);
  const deltaClass = current.percent != null && previous.percent != null && current.percent > previous.percent ? "up" : current.percent < previous.percent ? "down" : "";
  const previousRate = container.dataset.rateValue || "";
  const nextRate = formatRate(current);
  const nextStreak = String(lead ? lead.stats.streaks.current : 0);
  const nextBest = String(lead ? lead.stats.streaks.best : 0);
  container.innerHTML = `${summary}
    <div class="review-insight-block"><strong class="review-insight-value">${escapeHtml(nextRate)}</strong><span class="review-insight-label">${escapeHtml(tr("review.rateLabel"))}</span><span class="review-insight-delta">${escapeHtml(`${current.completed}/${current.eligible}`)}</span>${delta ? `<span class="review-insight-delta ${deltaClass}">${escapeHtml(delta)}</span>` : ""}</div>
    <div class="review-insight-block"><strong class="review-insight-value">${escapeHtml(nextStreak)}</strong><span class="review-insight-label">${escapeHtml(tr("review.streakLabel"))}</span><span class="review-insight-delta">${escapeHtml(lead ? displayHabitName(lead.habit) : "—")}</span></div>
    <div class="review-insight-block"><strong class="review-insight-value">${escapeHtml(nextBest)}</strong><span class="review-insight-label">${escapeHtml(tr("review.bestStreakLabel"))}</span><span class="review-insight-delta">${escapeHtml(lead ? countLabel(lead.stats.streaks.best) : "")}</span></div>`;
  const roll = LifeLedgerInteraction?.rollText;
  const values = container.querySelectorAll(".review-insight-value");
  if (roll && values[0]) roll(values[0], nextRate, previousRate);
  if (roll && values[1]) roll(values[1], nextStreak, container.dataset.streakCurrent || "");
  if (roll && values[2]) roll(values[2], nextBest, container.dataset.streakBest || "");
  container.dataset.rateValue = nextRate;
  container.dataset.streakCurrent = nextStreak;
  container.dataset.streakBest = nextBest;
}

function rollInsightMetricValues(container, selector, storageKey) {
  const roll = globalThis.LifeLedgerInteraction?.rollText;
  if (!roll || !container) return;
  container.querySelectorAll(selector).forEach((el, index) => {
    const next = el.textContent?.trim() || "";
    const key = `${storageKey}-${index}`;
    const prev = container.dataset[key] || "";
    if (prev && prev !== next) roll(el, next, prev);
    container.dataset[key] = next;
  });
}

function rollHabitLibraryOverview() {
  const roll = globalThis.LifeLedgerInteraction?.rollText;
  const host = $("#habitLibraryOverview");
  if (!roll || !host) return;
  host.querySelectorAll(".habit-overview-stat").forEach((el, index) => {
    const next = el.textContent.trim();
    const key = `stat-${index}`;
    const prev = host.dataset[key] || "";
    if (prev && prev !== next) roll(el, next, prev);
    host.dataset[key] = next;
  });
}

const REVIEW_METRICS_OPENED_KEY = "life-ledger-review-metrics-opened";

function reviewDetailedHabitChipsMarkup(chips) {
  if (!chips?.length) return "";
  const inner = chips.map(chip => {
    const rate = Math.round(Number(chip.rate));
    return `<span class="review-detailed-habit-chip" style="--chip-color:${escapeHtml(chip.color || "")}"><span class="review-detailed-habit-chip-rate">${escapeHtml(String(rate))}%</span><span class="review-detailed-habit-chip-name">${escapeHtml(chip.label || "")}</span></span>`;
  }).join("");
  return `<span class="review-detailed-summary-chips" aria-hidden="true">${inner}</span>`;
}

function updateReviewDetailedMetricsSummary(avgRate, focusMinutes, habitChips = []) {
  const details = $("#reviewDetailedMetrics");
  const summary = $("#reviewDetailedSummary");
  if (!details || !summary) return;
  const previewApi = window.LifeLedgerReviewMetricsPreview;
  const preview = previewApi?.formatPreview({ avgRate, focusMinutes, lang: currentLang }) || "";
  summary.innerHTML = `<span class="review-detailed-summary-title">${escapeHtml(tr("review.detailedSummary"))}</span><span class="review-detailed-summary-preview">${escapeHtml(preview)}</span>${reviewDetailedHabitChipsMarkup(habitChips)}`;
  const opened = localStorage.getItem(REVIEW_METRICS_OPENED_KEY) === "1";
  details.classList.toggle("is-metrics-hint", !opened && !details.open);
}

function syncReviewDetailedMetricsHint() {
  const details = $("#reviewDetailedMetrics");
  if (!details) return;
  const opened = localStorage.getItem(REVIEW_METRICS_OPENED_KEY) === "1";
  details.classList.toggle("is-metrics-hint", !opened && !details.open);
}

function rollScoreGridValues(grid) {
  const roll = globalThis.LifeLedgerInteraction?.rollText;
  if (!roll || !grid) return;
  grid.querySelectorAll(".score-card[data-habit-id]").forEach(card => {
    const rateEl = card.querySelector(".score-rate");
    const countEl = card.querySelector(".score-count");
    if (rateEl) {
      const next = rateEl.textContent.trim();
      const prev = card.dataset.prevRate || "";
      if (prev && prev !== next) roll(rateEl, next, prev);
      card.dataset.prevRate = next;
    }
    if (countEl) {
      const next = countEl.textContent.trim();
      const prev = card.dataset.prevCount || "";
      if (prev && prev !== next) roll(countEl, next, prev);
      card.dataset.prevCount = next;
    }
  });
}

function pulseReviewRhythmBars() {
  const bars = window.LifeLedgerReviewBars;
  const retarget = window.LifeLedgerInteraction?.retarget;
  const roll = window.LifeLedgerInteraction?.rollText;
  const barHost = $("#barChart");
  if (barHost) {
    barHost.querySelectorAll(".bar").forEach((el, index) => el.style.setProperty("--bar-i", String(index)));
    retarget?.(barHost);
  }
}

function pulseReviewHabitCompareMotion() {
  const bars = window.LifeLedgerReviewBars;
  const retarget = window.LifeLedgerInteraction?.retarget;
  const roll = window.LifeLedgerInteraction?.rollText;
  const compare = $("#reviewHabitCompare");
  if (!compare || !bars) return;
  compare.querySelectorAll("tbody tr").forEach((row, index) => row.style.setProperty("--spark-row-i", String(index)));
  bars.animateBarWidthFills(compare);
  retarget?.(compare);
  const weekdayPanel = compare.querySelector(".insight-weekday-panel .rv-weekdays")
    || compare.querySelector(".analytics-bars:last-of-type");
  retarget?.(weekdayPanel);
  bars.rollPanelTextValues(weekdayPanel || compare, "strong, .analytics-bar-row span", "rvWd", roll);
  bars.rollPanelTextValues(compare, ".rv-bar + b, .analytics-bar-row span", "rvPct", roll);
}

function pulseReviewInsightMotion() {
  const retarget = window.LifeLedgerInteraction?.retarget;
  const metrics = $("#reviewInsights")?.querySelector(".rv-metrics");
  retarget?.(metrics);
  const title = $("#reviewTitle");
  if (title?.dataset.rvMonthPulse === "1") {
    delete title.dataset.rvMonthPulse;
    retarget?.(title);
  }
  requestAnimationFrame(() => pulseReviewHabitCompareMotion());
}

function pulsePeriodicAnalyticsChart() {
  const host = $("#weeklyResistance");
  const chart = host?.querySelector(".analytics-chart");
  if (!chart) return;
  chart.querySelectorAll(".analytics-bar").forEach((node, index) => node.style.setProperty("--bar-i", String(index)));
  chart.querySelectorAll(".analytics-line").forEach((node, index) => node.style.setProperty("--series-i", String(index)));
  chart.querySelectorAll(".analytics-point").forEach((node, index) => node.style.setProperty("--dot-i", String(index)));
  window.LifeLedgerInteraction?.retarget(chart);
}

function disconnectReviewScatterJumpSpy(host) {
  host?._reviewJumpSpy?.disconnect?.();
  if (host?._reviewJumpSpyScroll) window.removeEventListener("scroll", host._reviewJumpSpyScroll);
  if (host) {
    host._reviewJumpSpy = null;
    host._reviewJumpSpyScroll = null;
  }
}

function hideReviewScatterTip(host) {
  if (host) host._scatterTipVersion = (host._scatterTipVersion || 0) + 1;
  const tip = host?.querySelector(".review-scatter-tip");
  if (tip) {
    tip.hidden = true;
    tip.setAttribute("aria-hidden", "true");
  }
  host?.querySelectorAll(".review-scatter-dot-hit.is-active").forEach(el => el.classList.remove("is-active"));
}

function bindReviewScatterDotTips(host) {
  const grid = host?.querySelector(".review-scatter-grid, .ledger-wellness-grid");
  if (!grid) return;
  let tip = grid.querySelector(".review-scatter-tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "review-scatter-tip";
    tip.hidden = true;
    tip.setAttribute("aria-hidden", "true");
    tip.innerHTML = "<strong></strong><span></span>";
    grid.appendChild(tip);
  }
  if (host._scatterTipOver) {
    grid.removeEventListener("pointerover", host._scatterTipOver);
    grid.removeEventListener("pointermove", host._scatterTipMove);
    grid.removeEventListener("pointerleave", host._scatterTipLeave);
  }
  if (host._scatterTipFocus) {
    grid.removeEventListener("focusin", host._scatterTipFocus);
    grid.removeEventListener("focusout", host._scatterTipFocusOut);
    grid.removeEventListener("keydown", host._scatterTipKey);
  }
  const placeTip = (dot, clientX, clientY) => {
    const version = host._scatterTipVersion = (host._scatterTipVersion || 0) + 1;
    window.LifeLedgerInteraction.afterRender(() => {
      if (host._scatterTipVersion !== version || !dot.isConnected) return;
      const gridRect = grid.getBoundingClientRect();
      const dotRect = clientX == null ? dot.getBoundingClientRect() : null;
      const x = Math.min(Math.max((clientX ?? dotRect.left + dotRect.width / 2) - gridRect.left, 12), gridRect.width - 12);
      const y = Math.max((clientY ?? dotRect.top + dotRect.height / 2) - gridRect.top - 8, 12);
      return () => {
        const strong = tip.querySelector("strong");
        const span = tip.querySelector("span");
        if (strong) strong.textContent = dot.dataset.tipLine1 || "";
        if (span) span.textContent = dot.dataset.tipLine2 || "";
        tip.hidden = false;
        tip.removeAttribute("aria-hidden");
        tip.style.left = `${x}px`;
        tip.style.top = `${y}px`;
        grid.querySelectorAll(".review-scatter-dot-hit.is-active").forEach(el => el.classList.remove("is-active"));
        dot.classList.add("is-active");
        const live = host.querySelector(".review-scatter-live, .ledger-scatter-live");
        if (live) live.textContent = `${dot.dataset.tipLine1 || ""} — ${dot.dataset.tipLine2 || ""}`.trim();
      };
    }, tip);
  };
  host._scatterTipOver = event => {
    const dot = event.target.closest?.(".review-scatter-dot-hit");
    if (!dot || !grid.contains(dot)) {
      hideReviewScatterTip(host);
      return;
    }
    placeTip(dot, event.clientX, event.clientY);
  };
  host._scatterTipMove = event => {
    const dot = event.target.closest?.(".review-scatter-dot-hit");
    if (!dot || !grid.contains(dot)) return;
    placeTip(dot, event.clientX, event.clientY);
  };
  host._scatterTipLeave = () => hideReviewScatterTip(host);
  const placeTipFromDot = dot => placeTip(dot);
  const dotsInChart = dot => [...(dot.closest("svg")?.querySelectorAll(".review-scatter-dot-hit") || [])];
  const focusScatterDot = dot => {
    if (!dot) return;
    dotsInChart(dot).forEach(d => d.setAttribute("tabindex", d === dot ? "0" : "-1"));
    dot.focus({ preventScroll: true });
    placeTipFromDot(dot);
  };
  host._scatterTipFocus = event => {
    const dot = event.target.closest?.(".review-scatter-dot-hit");
    if (!dot || !grid.contains(dot)) return;
    dotsInChart(dot).forEach(d => d.setAttribute("tabindex", d === dot ? "0" : "-1"));
    placeTipFromDot(dot);
  };
  host._scatterTipFocusOut = event => {
    const next = event.relatedTarget;
    if (next && grid.contains(next)) return;
    hideReviewScatterTip(host);
  };
  host._scatterTipKey = event => {
    const dot = event.target.closest?.(".review-scatter-dot-hit");
    if (!dot || !grid.contains(dot)) return;
    const dots = dotsInChart(dot);
    const idx = dots.indexOf(dot);
    if (idx < 0) return;
    let nextIdx = idx;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIdx = Math.min(idx + 1, dots.length - 1);
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIdx = Math.max(idx - 1, 0);
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = dots.length - 1;
    else return;
    if (nextIdx === idx) return;
    event.preventDefault();
    focusScatterDot(dots[nextIdx]);
  };
  grid.addEventListener("pointerover", host._scatterTipOver);
  grid.addEventListener("pointermove", host._scatterTipMove);
  grid.addEventListener("pointerleave", host._scatterTipLeave);
  grid.addEventListener("focusin", host._scatterTipFocus);
  grid.addEventListener("focusout", host._scatterTipFocusOut);
  grid.addEventListener("keydown", host._scatterTipKey);
}

function bindReviewScatterJumpSpy(panel) {
  const nav = panel?.querySelector(".review-scatter-jump");
  if (!nav) return;
  disconnectReviewScatterJumpSpy(panel);
  const chips = [...nav.querySelectorAll("[data-review-scatter-jump]")];
  const sections = chips
    .map(btn => document.getElementById(btn.getAttribute("data-review-scatter-jump")))
    .filter(Boolean);
  if (sections.length < 2) return;
  const setActive = id => {
    chips.forEach(btn => {
      const on = btn.getAttribute("data-review-scatter-jump") === id;
      btn.classList.toggle("is-active", on);
      if (on) btn.setAttribute("aria-current", "location");
      else btn.removeAttribute("aria-current");
    });
  };
  const pickSectionByViewport = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const anchor = vh * 0.36;
    let lineHit = "";
    const rects = sections.map(sec => ({ sec, rect: sec.getBoundingClientRect() }));
    rects.forEach(({ sec, rect }) => {
      if (rect.top <= anchor && rect.bottom >= anchor) lineHit = sec.id;
    });
    if (lineHit) return lineHit;
    let bestId = sections[0].id;
    let bestScore = Infinity;
    rects.forEach(({ sec, rect }) => {
      const centerDist = Math.abs((rect.top + rect.bottom) / 2 - anchor);
      if (centerDist < bestScore) {
        bestScore = centerDist;
        bestId = sec.id;
      }
    });
    return bestId;
  };
  const syncActiveFromScroll = () => {
    const holdUntil = panel._reviewJumpHoldUntil || 0;
    if (panel._reviewJumpHoldId && performance.now() < holdUntil) {
      setActive(panel._reviewJumpHoldId);
      return;
    }
    panel._reviewJumpHoldId = "";
    window.LifeLedgerInteraction.afterRender(() => {
      if (!panel.isConnected) return;
      const id = pickSectionByViewport();
      return () => { if (panel.isConnected) setActive(id); };
    }, panel);
  };
  const observer = new IntersectionObserver(
    () => syncActiveFromScroll(),
    { root: null, rootMargin: "-12% 0px -48% 0px", threshold: [0, 0.05, 0.15, 0.35, 0.55, 0.8] },
  );
  sections.forEach(sec => observer.observe(sec));
  panel._reviewJumpSpy = observer;
  panel._reviewJumpSpyScroll = () => syncActiveFromScroll();
  window.addEventListener("scroll", panel._reviewJumpSpyScroll, { passive: true });
  syncActiveFromScroll();
}

function scrollToLedgerRecurringDue() {
  (window.LifeLedgerLedgerUI?.ready?.() || Promise.resolve()).then(() => requestAnimationFrame(() => {
    const reduced = document.documentElement.classList.contains("motion-reduced");
    document.querySelector(".ledger-recurring-due")?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "nearest",
    });
  }));
}

/** ISO dates in `YYYY-MM` for ledger/review wellness rows (past months whole; current month through today). */
function ledgerViewMonthDates(ym) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || ""))) return [];
  const [y, m] = ym.split("-").map(Number);
  const today = effectiveDemoTodayIso();
  const todayYm = today.slice(0, 7);
  if (ym > todayYm) return [];
  const days = new Date(y, m, 0).getDate();
  const all = Array.from({ length: days }, (_, i) => isoDate(new Date(y, m - 1, i + 1, 12)));
  if (ym === todayYm) return all.filter(d => d <= today);
  return all;
}

function buildLedgerMonthDailyRows(ym) {
  const L = globalThis.LifeLedgerLedger;
  if (!L || !state.ledger?.transactions?.length) return null;
  const ledger = L.readNormalized(state.ledger, { lang: currentLang });
  const dates = ledgerViewMonthDates(ym);
  if (!dates.length) return null;
  const spending = L.dailySpendHeatmap(ledger, ym);
  const focusByDate = new Map();
  for (const session of focusSessionsBetween(dates[0], dates.at(-1))) {
    const date = session.date;
    focusByDate.set(date, (focusByDate.get(date) || 0) + focusSessionMinutes(session));
  }
  return dates.map(date => {
    const scored = dailyHabits(date);
    const done = scored.filter(h => getLog(date).completed.includes(h.id)).length;
    const completionPercent = scored.length ? Math.round((done / scored.length) * 100) : null;
    return {
      date,
      mood: getLog(date).mood,
      spendMinor: spending.get(date) || 0,
      focusMinutes: focusByDate.get(date) || 0,
      completionPercent,
    };
  });
}

function openReviewScatterForMonth(ym, scatterId) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || "")) || !scatterId) return;
  const [y, m] = ym.split("-").map(Number);
  cursor = new Date(y, m - 1, 15, 12);
  pendingReviewScatterFocus = scatterId;
  void switchToView("review");
}

window.addEventListener("money-open-analysis", event => {
  const ym = event.detail?.month;
  if (!/^\d{4}-\d{2}$/.test(ym || "")) return;
  const [year, month] = ym.split("-").map(Number);
  cursor = new Date(year, month - 1, 15, 12);
  switchToView("review");
});

function openLedgerForReviewMonth(ym) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || ""))) return;
  window.LifeLedgerLedgerUI?.openToMonth?.(ym, { scrollToList: false, pulseMonth: true });
  switchToView("ledger");
}

function tryFocusPendingReviewScatter() {
  if (!pendingReviewScatterFocus) return;
  const scatterId = pendingReviewScatterFocus;
  const target = document.getElementById(scatterId);
  if (!target) return;
  pendingReviewScatterFocus = "";
  const reduced = document.documentElement.classList.contains("motion-reduced");
  spotlightReviewScatterSection(target);
  target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  target?.focus?.({ preventScroll: true });
}

function cancelReviewScatterHydrate(host) {
  if (host) host._reviewScatterHydrateGen = null;
}

function reviewScatterChartBlockJobs({ moodScatter, habitScatter, focusScatter, scatterRenderOpts, L }) {
  const jobs = [];
  if (moodScatter) {
    jobs.push(() => {
      const scatterSvg = L.renderMoodSpendScatterSvg(moodScatter, scatterRenderOpts);
      const legend = moodScatter.moodOrder.map(mood => {
        const label = mood === "很好"
          ? languageText("很好", "Good", "Gut")
          : mood === "平静"
            ? languageText("平静", "Calm", "Ruhig")
            : languageText("低落", "Low", "Schwer");
        return `<span class="review-mood-scatter-legend-item" data-mood="${escapeHtml(mood)}">${escapeHtml(label)}</span>`;
      }).join("");
      return `<div class="review-mood-scatter-wrap" id="review-scatter-mood" tabindex="-1">
      <p class="review-mood-scatter-caption">${escapeHtml(languageText("心情与当日支出", "Mood vs daily spending", "Stimmung und Tagesausgaben"))}</p>
      ${scatterSvg}
      <div class="review-mood-scatter-legend" aria-hidden="true">${legend}</div>
    </div>`;
    });
  }
  if (habitScatter) {
    jobs.push(() => {
      const habitSvg = L.renderHabitCompletionSpendScatterSvg(habitScatter, scatterRenderOpts);
      const habitLegend = [
        { band: "high", label: languageText("习惯完成高", "High habit completion", "Hohe Gewohnheitsquote") },
        { band: "low", label: languageText("习惯完成低", "Low habit completion", "Niedrige Gewohnheitsquote") },
      ].map(({ band, label }) => `<span class="review-habit-scatter-legend-item" data-band="${band}">${escapeHtml(label)}</span>`).join("");
      return `<div class="review-habit-scatter-wrap" id="review-scatter-habit" tabindex="-1">
      <p class="review-habit-scatter-caption">${escapeHtml(languageText("习惯完成度与当日支出", "Habit completion vs daily spending", "Gewohnheitsquote und Tagesausgaben"))}</p>
      ${habitSvg}
      <div class="review-habit-scatter-legend" aria-hidden="true">${habitLegend}</div>
    </div>`;
    });
  }
  if (focusScatter) {
    jobs.push(() => {
      const focusSvg = L.renderFocusSpendScatterSvg(focusScatter, scatterRenderOpts);
      const focusLegend = [
        { band: "high", label: languageText("专注较多", "More focus time", "Mehr Fokuszeit") },
        { band: "low", label: languageText("专注较少", "Less focus time", "Weniger Fokuszeit") },
      ].map(({ band, label }) => `<span class="review-focus-scatter-legend-item" data-band="${band}">${escapeHtml(label)}</span>`).join("");
      return `<div class="review-focus-scatter-wrap" id="review-scatter-focus" tabindex="-1">
      <p class="review-focus-scatter-caption">${escapeHtml(languageText("专注时长与当日支出", "Focus time vs daily spending", "Fokuszeit und Tagesausgaben"))}</p>
      ${focusSvg}
      <div class="review-focus-scatter-legend" aria-hidden="true">${focusLegend}</div>
    </div>`;
    });
  }
  return jobs;
}

function scheduleReviewScatterHydrate(host, gen, buildPayload) {
  cancelReviewScatterHydrate(host);
  host._reviewScatterHydrateGen = gen;
  const scatterTipMarkup = '<div class="review-scatter-tip" hidden aria-hidden="true"><strong></strong><span></span></div>';
  const finishScatterHydrate = grid => {
    bindReviewScatterDotTips(host);
    bindReviewScatterJumpSpy(host);
    requestAnimationFrame(() => {
      globalThis.LifeLedgerInteraction?.retarget?.(grid);
      tryFocusPendingReviewScatter();
    });
  };
  const step = (jobIndex = 0, gridRef = null, jobsRef = null) => {
    if (host._reviewScatterHydrateGen !== gen) return;
    if (host.dataset.reviewScatterGen !== String(gen)) return;
    let grid = gridRef;
    if (!grid) {
      grid = host.querySelector(".review-scatter-grid.is-scatter-pending");
      if (!grid) return;
    }
    const jobs = jobsRef || reviewScatterChartBlockJobs(buildPayload());
    if (jobIndex === 0) {
      grid.innerHTML = scatterTipMarkup;
      // Dots arrive one chart per frame; bind tips now so a dot focused mid-hydrate still shows its readout.
      bindReviewScatterDotTips(host);
    }
    if (jobIndex >= jobs.length) {
      grid.classList.remove("is-scatter-pending");
      grid.removeAttribute("aria-busy");
      host._reviewScatterHydrateGen = null;
      finishScatterHydrate(grid);
      return;
    }
    grid.insertAdjacentHTML("beforeend", jobs[jobIndex]());
    requestAnimationFrame(() => step(jobIndex + 1, grid, jobs));
  };
  requestAnimationFrame(() => requestAnimationFrame(() => step(0)));
}

function buildReviewScatterChartBlocks(payload) {
  const scatterParts = reviewScatterChartBlockJobs(payload).map(job => job());
  return { scatterParts };
}

function runWhenIdle(fn, { timeout = 120 } = {}) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(() => fn(), { timeout });
  else requestAnimationFrame(() => requestAnimationFrame(() => fn()));
}

function buildReviewLedgerInsightLines({
  moodCompare,
  focusCompare,
  habitCompare,
  overs,
  ledger,
  ym,
  dailyRows,
  L,
  locale,
  cur,
}) {
  let moodLine = "";
  if (moodCompare) {
    const { greatAvg, lowAvg } = moodCompare;
    const moodBody = languageText(
      `心情较好日平均支出 ${L.formatMoney(greatAvg, cur, locale)}，较低落日 ${L.formatMoney(lowAvg, cur, locale)}。`,
      `On great-mood days you spent ${L.formatMoney(greatAvg, cur, locale)} on average vs ${L.formatMoney(lowAvg, cur, locale)} on low-mood days.`,
      `An sehr guten Tagen im Schnitt ${L.formatMoney(greatAvg, cur, locale)} Ausgaben, an schwachen ${L.formatMoney(lowAvg, cur, locale)}.`,
    );
    const moodDeltaPct = L.spendInsightDeltaPercent(Math.max(greatAvg, lowAvg), Math.min(greatAvg, lowAvg));
    const moodDelta = moodDeltaPct
      ? (lowAvg > greatAvg
        ? languageText(`较低落日约高出 ${moodDeltaPct}%。`, `Low-mood days ran about ${moodDeltaPct}% higher.`, `An schwachen Tagen etwa ${moodDeltaPct} % mehr.`)
        : languageText(`心情较好日约高出 ${moodDeltaPct}%。`, `Great-mood days ran about ${moodDeltaPct}% higher.`, `An sehr guten Tagen etwa ${moodDeltaPct} % mehr.`))
      : "";
    const moodDeltaHtml = moodDelta ? `<span class="review-ledger-insight-delta"> ${escapeHtml(moodDelta)}</span>` : "";
    moodLine = `<p class="review-ledger-mood" style="--insight-i:0"><span class="review-ledger-insight-kicker">${escapeHtml(languageText("心情", "Mood", "Stimmung"))}</span><span class="review-ledger-insight-body">${escapeHtml(moodBody)}${moodDeltaHtml}</span></p>`;
  }
  let focusLine = "";
  if (focusCompare) {
    const { highFocusAvg, lowFocusAvg } = focusCompare;
    const focusBody = languageText(
      `专注较多日平均支出 ${L.formatMoney(highFocusAvg, cur, locale)}，专注较少日 ${L.formatMoney(lowFocusAvg, cur, locale)}。`,
      `On your most focused days you spent ${L.formatMoney(highFocusAvg, cur, locale)} on average vs ${L.formatMoney(lowFocusAvg, cur, locale)} when focus was lighter.`,
      `An fokussierten Tagen im Schnitt ${L.formatMoney(highFocusAvg, cur, locale)} Ausgaben, an ruhigeren ${L.formatMoney(lowFocusAvg, cur, locale)}.`,
    );
    const focusDeltaPct = L.spendInsightDeltaPercent(Math.max(highFocusAvg, lowFocusAvg), Math.min(highFocusAvg, lowFocusAvg));
    const focusDelta = focusDeltaPct
      ? (lowFocusAvg > highFocusAvg
        ? languageText(`专注较少日约高出 ${focusDeltaPct}%。`, `Lighter-focus days ran about ${focusDeltaPct}% higher.`, `An ruhigeren Tagen etwa ${focusDeltaPct} % mehr.`)
        : languageText(`专注较多日约高出 ${focusDeltaPct}%。`, `Focused days ran about ${focusDeltaPct}% higher.`, `An fokussierten Tagen etwa ${focusDeltaPct} % mehr.`))
      : "";
    const focusDeltaHtml = focusDelta ? `<span class="review-ledger-insight-delta"> ${escapeHtml(focusDelta)}</span>` : "";
    focusLine = `<p class="review-ledger-focus" style="--insight-i:1"><span class="review-ledger-insight-kicker">${escapeHtml(languageText("专注", "Focus", "Fokus"))}</span><span class="review-ledger-insight-body">${escapeHtml(focusBody)}${focusDeltaHtml}</span></p>`;
  }
  let habitLine = "";
  if (habitCompare) {
    const { highCompletionAvg, lowCompletionAvg } = habitCompare;
    const habitBody = languageText(
      `习惯完成度较高日平均支出 ${L.formatMoney(highCompletionAvg, cur, locale)}，完成度较低日 ${L.formatMoney(lowCompletionAvg, cur, locale)}。`,
      `On days you completed more habits you spent ${L.formatMoney(highCompletionAvg, cur, locale)} on average vs ${L.formatMoney(lowCompletionAvg, cur, locale)} when completion was lower.`,
      `An Tagen mit hoher Gewohnheitsquote im Schnitt ${L.formatMoney(highCompletionAvg, cur, locale)} Ausgaben, an schwachen ${L.formatMoney(lowCompletionAvg, cur, locale)}.`,
    );
    const habitDeltaPct = L.spendInsightDeltaPercent(Math.max(highCompletionAvg, lowCompletionAvg), Math.min(highCompletionAvg, lowCompletionAvg));
    const habitDelta = habitDeltaPct
      ? (lowCompletionAvg > highCompletionAvg
        ? languageText(`完成度较低日约高出 ${habitDeltaPct}%。`, `Lower-completion days ran about ${habitDeltaPct}% higher.`, `An schwachen Gewohnheitstagen etwa ${habitDeltaPct} % mehr.`)
        : languageText(`完成度较高日约高出 ${habitDeltaPct}%。`, `Higher-completion days ran about ${habitDeltaPct}% higher.`, `An starken Gewohnheitstagen etwa ${habitDeltaPct} % mehr.`))
      : "";
    const habitDeltaHtml = habitDelta ? `<span class="review-ledger-insight-delta"> ${escapeHtml(habitDelta)}</span>` : "";
    habitLine = `<p class="review-ledger-habits" style="--insight-i:2"><span class="review-ledger-insight-kicker">${escapeHtml(languageText("习惯", "Habits", "Gewohnheiten"))}</span><span class="review-ledger-insight-body">${escapeHtml(habitBody)}${habitDeltaHtml}</span></p>`;
  }
  let budgetLine = "";
  if (overs.length) {
    const totalOver = overs.reduce((sum, row) => sum + row.overMinor, 0);
    const worst = overs[0];
    const worstCat = ledger.categories.find(c => c.id === worst.categoryId);
    const worstName = L.localizedCategoryName(worstCat, currentLang);
    const overText = L.formatMoney(totalOver, cur, locale);
    const budgetBody = languageText(
      `${overs.length} 个分类超预算，共超出 ${overText}；最多的是 ${worstName}。`,
      `${overs.length} ${overs.length === 1 ? "category" : "categories"} over budget (${overText} total); ${worstName} led.`,
      `${overs.length} ${overs.length === 1 ? "Kategorie" : "Kategorien"} über Budget (${overText} gesamt); ${worstName} führt.`,
    );
    const moodBudget = L.moodOverspendCategoryInsight(ledger, ym, dailyRows);
    let moodBudgetHtml = "";
    if (moodBudget) {
      const hotPct = Math.round(moodBudget.hotRate * 100);
      const otherPct = Math.round(moodBudget.otherRate * 100);
      const posHotPct = Math.round((moodBudget.positiveHotRate || 0) * 100);
      const posOtherPct = Math.round((moodBudget.positiveOtherRate || 0) * 100);
      let moodExtra = "";
      if (moodBudget.hotRate > moodBudget.otherRate + 0.08) {
        const extra = L.spendInsightDeltaPercent(hotPct, Math.max(1, otherPct));
        moodExtra = extra
          ? languageText(
            `在这些分类有支出的日子里，记录「低落」的比例约高出 ${extra}%。`,
            `On days you spent in those categories, low mood was logged about ${extra}% more often.`,
            `An Tagen mit Ausgaben dort war „schwer“ etwa ${extra} % häufiger.`,
          )
          : languageText(
            `在这些分类有支出的日子里，「低落」占比 ${hotPct}%，其它支出日 ${otherPct}%。`,
            `Low mood on those spend days ${hotPct}% vs ${otherPct}% on other spending days.`,
            `„Schwer“ an diesen Tagen ${hotPct} % vs ${otherPct} % an anderen Ausgabetagen.`,
          );
      } else if (moodBudget.otherRate > moodBudget.hotRate + 0.08) {
        const extra = L.spendInsightDeltaPercent(otherPct, Math.max(1, hotPct));
        moodExtra = extra
          ? languageText(
            `在这些分类有支出的日子里，「低落」记录约少 ${extra}%。`,
            `On those category spend days, low mood was logged about ${extra}% less often.`,
            `An diesen Kategorie-Tagen wurde „schwer“ etwa ${extra} % seltener notiert.`,
          )
          : languageText(
            `在这些分类有支出的日子里，「低落」占比 ${hotPct}%，其它支出日 ${otherPct}%。`,
            `Low mood on those spend days ${hotPct}% vs ${otherPct}% on other spending days.`,
            `„Schwer“ an diesen Tagen ${hotPct} % vs ${otherPct} % an anderen Ausgabetagen.`,
          );
      } else if (moodBudget.positiveHotRate > moodBudget.positiveOtherRate + 0.08) {
        const extra = L.spendInsightDeltaPercent(posHotPct, Math.max(1, posOtherPct));
        moodExtra = extra
          ? languageText(
            `在这些分类有支出的日子里，「很好 / 平静」约多出 ${extra}%。`,
            `On those category spend days, calm or good mood was logged about ${extra}% more often.`,
            `An diesen Kategorie-Tagen waren „gut / ruhig“ etwa ${extra} % häufiger.`,
          )
          : languageText(
            `在这些分类有支出的日子里，「很好 / 平静」占比 ${posHotPct}%，其它支出日 ${posOtherPct}%。`,
            `Calm or good mood on those days ${posHotPct}% vs ${posOtherPct}% on other spending days.`,
            `„Gut / ruhig“ an diesen Tagen ${posHotPct} % vs ${posOtherPct} % an anderen Ausgabetagen.`,
          );
      } else if (moodBudget.positiveOtherRate > moodBudget.positiveHotRate + 0.08) {
        const extra = L.spendInsightDeltaPercent(posOtherPct, Math.max(1, posHotPct));
        moodExtra = extra
          ? languageText(
            `在其它支出日，「很好 / 平静」约多出 ${extra}%。`,
            `On other spending days, calm or good mood was logged about ${extra}% more often.`,
            `An anderen Ausgabetagen waren „gut / ruhig“ etwa ${extra} % häufiger.`,
          )
          : languageText(
            `在这些分类有支出的日子里，「很好 / 平静」占比 ${posHotPct}%，其它支出日 ${posOtherPct}%。`,
            `Calm or good mood on those days ${posHotPct}% vs ${posOtherPct}% on other spending days.`,
            `„Gut / ruhig“ an diesen Tagen ${posHotPct} % vs ${posOtherPct} % an anderen Ausgabetagen.`,
          );
      }
      if (moodExtra) moodBudgetHtml = `<span class="review-ledger-insight-delta"> ${escapeHtml(moodExtra)}</span>`;
    }
    budgetLine = `<p class="review-ledger-budget" style="--insight-i:3"><span class="review-ledger-insight-kicker">${escapeHtml(languageText("预算", "Budget", "Budget"))}</span><span class="review-ledger-insight-body">${escapeHtml(budgetBody)}${moodBudgetHtml}</span></p>`;
  }
  return [moodLine, habitLine, focusLine, budgetLine].filter(Boolean);
}

function applyReviewLedgerInsights(host, gen, buildLines) {
  if (host.dataset.reviewScatterGen !== String(gen)) return;
  const el = host.querySelector("#review-ledger-insights.is-insights-pending");
  if (!el) return;
  const insightParts = buildLines();
  el.classList.remove("is-insights-pending");
  el.removeAttribute("aria-busy");
  el.innerHTML = insightParts.join("");
  requestAnimationFrame(() => {
    globalThis.LifeLedgerInteraction?.retarget?.(el);
  });
}

function renderReviewLedgerSummary() {
  const host = $("#reviewLedgerSummary");
  const L = globalThis.LifeLedgerLedger;
  if (!host || !L) return;
  globalThis.LifeLedgerMoneyUI?.disposeReviewAnalysis(host.querySelector("[data-review-money-analysis]"));
  const ym = monthKey(cursor);
  const ledger = state.ledger ? L.readNormalized(state.ledger, { lang: currentLang }) : null;
  if (!ledger?.transactions?.length) {
    cancelReviewScatterHydrate(host);
    disconnectReviewScatterJumpSpy(host);
    host.hidden = true;
    host.innerHTML = "";
    return;
  }
  cancelReviewScatterHydrate(host);
  const reviewScatterGen = (Number(host.dataset.reviewScatterGen) || 0) + 1;
  host.dataset.reviewScatterGen = String(reviewScatterGen);
  host.hidden = false;
  const summary = L.monthSummary(ledger, ym);
  const locale = i18n[currentLang]?.locale || "de-DE";
  const cur = ledger.settings.defaultCurrency;
  const todayIso = effectiveDemoTodayIso();
  const coverage = L.moneyCoverage(ledger);
  const monthEnd = `${ym}-${String(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate()).padStart(2, "0")}`;
  const analysisEnd = todayIso.startsWith(ym) ? todayIso : monthEnd;
  const analysisCovered = coverage.months.includes(ym) && coverage.start <= `${ym}-01` && coverage.end >= analysisEnd;
  const dailyRows = analysisCovered ? (buildLedgerMonthDailyRows(ym) || []) : [];
  const moodCompare = L.moodSpendComparison(dailyRows);
  const moodScatter = L.moodSpendScatter(dailyRows);
  const habitScatter = L.habitCompletionSpendScatter(dailyRows);
  const focusScatter = L.focusSpendScatter(dailyRows);
  const focusCompare = L.focusSpendInsight(dailyRows);
  const habitCompare = L.habitCompletionSpendInsight(dailyRows);
  const scatterRenderOpts = { lang: currentLang, locale, currency: cur };
  const scatterChartPayload = () => ({ moodScatter, habitScatter, focusScatter, scatterRenderOpts, L });
  const scatterHasCharts = !!(moodScatter || habitScatter || focusScatter);
  const overs = L.budgetOverspendList(ledger, ym);
  const hasInsightContent = !!(moodCompare || focusCompare || habitCompare || overs.length);
  const scatterSection = scatterHasCharts
    ? `<div class="review-scatter-grid is-retargeting is-scatter-pending" aria-busy="true"><div class="review-scatter-pending-skeleton ll-skeleton" aria-hidden="true"></div></div>`
    : "";
  let scatterEmptyBlock = "";
  if (analysisCovered && !scatterHasCharts && summary.expenseMinor < 0) {
    const scatterEmptyCta = languageText("去 Today 记录", "Log on Today", "Auf Heute erfassen");
    const scatterStepLabels = [
      languageText("记录心情", "Log mood", "Stimmung notieren"),
      languageText("完成习惯", "Complete habits", "Gewohnheiten abhaken"),
      languageText("记一笔支出", "Log spending", "Ausgabe erfassen"),
    ];
    const scatterStepTargets = ["today", "habits", "ledger"];
    const scatterSteps = scatterStepLabels
      .map(
        (label, i) =>
          `<li><button type="button" class="review-scatter-empty-step" data-scatter-empty-target="${scatterStepTargets[i]}" style="--step-i:${i}">${escapeHtml(label)}</button></li>`,
      )
      .join("");
    scatterEmptyBlock = `<div class="review-scatter-empty ll-polished" id="reviewScatterEmptyHint">${hairlineEmptyMarkup(
      "./assets/hairline/empty-insights.svg",
      languageText("散点图还需要一点数据", "Scatter charts need a few more days", "Streudiagramme brauchen noch Tage"),
      languageText("连续记录心情、习惯完成与支出后，心情 / 习惯 / 专注与支出的对照图会自动出现。", "Log mood, habit completion, and spending on more days and mood, habit, and focus vs spend charts will appear.", "Erfasse an mehr Tagen Stimmung, Gewohnheiten und Ausgaben — dann erscheinen die Vergleichsdiagramme."),
    )}<ul class="review-scatter-empty-steps" aria-label="${escapeHtml(languageText("还需要的数据", "Still needed", "Noch nötig"))}">${scatterSteps}</ul><button type="button" class="primary-button review-scatter-empty-cta" id="reviewScatterEmptyToday">${escapeHtml(scatterEmptyCta)}</button></div>`;
  }
  const insightSection = hasInsightContent
    ? `<div class="review-ledger-insights is-retargeting is-insights-pending" id="review-ledger-insights" tabindex="-1" aria-busy="true"><div class="review-insights-pending-skeleton ll-skeleton" aria-hidden="true"></div></div>`
    : "";
  const spendText = L.formatMoney(-summary.expenseMinor, cur, locale);
  const incomeText = L.formatMoney(summary.incomeMinor, cur, locale);
  const netText = L.formatMoney(summary.netMinor, cur, locale);
  let spendHint = "";
  const spendCmp = L.alignedMonthSpendCompare(ledger, ym, todayIso);
  spendHint = temporalSpendCompareHint(spendCmp, {
    same: "review.spendingSameMonth",
    less: "review.spendingLessMonth",
    more: "review.spendingMoreMonth",
    moreAmount: "review.spendingMoreMonthAmount",
    new: "review.spendingNewMonth",
  });
  const reviewIsCurrentMonth = ym === monthKey(parseDate(todayIso));
  let recurringDueBlock = "";
  if (reviewIsCurrentMonth) {
    const pending = L.recurringPendingForMonth(ledger, ym, { lang: currentLang });
    if (pending.length) {
      const n = L.recurringPendingOccurrenceCount(ledger, ym, { lang: currentLang });
      const pendingCopy = n === 1
        ? languageText("还有 1 笔固定收支尚未记入本月。", "1 fixed entry is not posted for this month yet.", "1 Buchung ist diesen Monat noch nicht erfasst.")
        : languageText(
          `还有 ${n} 笔固定收支尚未记入本月。`,
          `${n} fixed entries are not posted for this month yet.`,
          `${n} Buchungen sind diesen Monat noch nicht erfasst.`,
        );
      recurringDueBlock = `<div class="review-ledger-recurring-due ll-insight-enter" role="status">
        <p class="review-ledger-recurring-due-copy">${escapeHtml(pendingCopy)}</p>
        <button type="button" class="secondary-button review-ledger-recurring-open" data-open-ledger-recurring>${escapeHtml(languageText("去记账", "Open Money", "Finanzen öffnen"))}</button>
      </div>`;
    }
  }
  const topBreakdown = L.categoryBreakdown(ledger, ym, "expense");
  let topCategoryLine = "";
  if (topBreakdown[0]?.amountMinor) {
    const topCat = ledger.categories.find(c => c.id === topBreakdown[0].categoryId);
    const topName = L.localizedCategoryName(topCat, currentLang);
    const topAmt = L.formatMoney(topBreakdown[0].amountMinor, cur, locale);
    topCategoryLine = `<p class="review-ledger-topcat">${escapeHtml(languageText(
      `本月最大支出：${topName} · ${topAmt}`,
      `Top category: ${topName} · ${topAmt}`,
      `Größte Ausgabe: ${topName} · ${topAmt}`,
    ))}</p>`;
  }
  const jumpLabel = (id, label) => `<button type="button" class="review-scatter-jump-chip" data-review-scatter-jump="${id}">${escapeHtml(label)}</button>`;
  const jumpChips = [];
  if (moodScatter) jumpChips.push(jumpLabel("review-scatter-mood", languageText("心情", "Mood", "Stimmung")));
  if (habitScatter) jumpChips.push(jumpLabel("review-scatter-habit", languageText("习惯", "Habits", "Gewohnheiten")));
  if (focusScatter) jumpChips.push(jumpLabel("review-scatter-focus", languageText("专注", "Focus", "Fokus")));
  if (hasInsightContent) jumpChips.push(jumpLabel("review-ledger-insights", languageText("洞察", "Insights", "Einblicke")));
  const jumpNav = jumpChips.length >= 2
    ? `<nav class="review-scatter-jump" aria-label="${escapeHtml(languageText("本月相关图表", "Monthly chart sections", "Monatsdiagramme"))}">${jumpChips.join("")}</nav>`
    : "";
  const statBtn = (text, label) => `<button type="button" class="review-ledger-stat-btn roll-host" data-open-ledger-month aria-label="${escapeHtml(label)}">${escapeHtml(text)}</button>`;
  const openMonthLabel = languageText("打开本月记账", "Open Money for this month", "Finanzen für diesen Monat öffnen");
  host.innerHTML = `<article class="panel review-ledger-panel">
    <div class="panel-heading"><div><span class="kicker">${escapeHtml(languageText("记账", "Money", "Geld"))}</span><h3>${escapeHtml(languageText("本月支出摘要", "Monthly spending", "Monatsausgaben"))}</h3></div>
    <button type="button" class="text-button" data-open-ledger>${escapeHtml(languageText("打开记账", "Open Money", "Finanzen öffnen"))}</button></div>
    <div class="review-ledger-stats is-retargeting">
      <span style="--stat-i:0"><small>${escapeHtml(languageText("支出", "Spending", "Ausgaben"))}</small>${statBtn(spendText, openMonthLabel)}<small class="review-ledger-spend-hint" id="reviewLedgerSpendHint"${spendHint ? "" : " hidden"}>${escapeHtml(spendHint)}</small></span>
      <span style="--stat-i:1"><small>${escapeHtml(languageText("收入", "Income", "Einnahmen"))}</small>${statBtn(incomeText, openMonthLabel)}</span>
      <span style="--stat-i:2"><small>${escapeHtml(languageText("结余", "Net", "Saldo"))}</small>${statBtn(netText, openMonthLabel)}</span>
    </div>${!analysisCovered && !reviewIsCurrentMonth ? `<p class="money-coverage">${escapeHtml(languageText("所选月的账户记录不完整；这里只显示已记录金额，暂不做支出与心情、习惯或专注的对比。", "Account records are incomplete for this month. Amounts reflect recorded entries; spending comparisons with mood, habits and focus are paused.", "Die Kontoeinträge für diesen Monat sind unvollständig. Beträge zeigen erfasste Einträge; Ausgabenvergleiche mit Stimmung, Gewohnheiten und Fokus pausieren."))}</p>` : ""}${recurringDueBlock}${topCategoryLine}<div data-review-money-analysis></div>${jumpNav}<p class="sr-only review-scatter-live" aria-live="polite" aria-atomic="true"></p>${scatterSection}${scatterEmptyBlock}${insightSection}</article>`;
  globalThis.LifeLedgerMoneyUI?.renderReviewAnalysis(host.querySelector("[data-review-money-analysis]"), ledger, ym, {
    text: languageText, escape: escapeHtml, lang: currentLang, locale, today: todayIso,
    onMonth: month => {
      const [year, value] = month.split("-").map(Number);
      cursor = new Date(year, value - 1, 15, 12);
      renderAll();
      requestAnimationFrame(() => $("#reviewLedgerSummary")?.querySelector(`[data-review-money-month="${month}"]`)?.focus({ preventScroll: true }));
    },
    onDay: day => {
      window.LifeLedgerLedgerUI?.openToDay?.(day);
      switchToView("ledger");
    },
  });
  host.querySelector("[data-open-ledger]")?.addEventListener("click", event => {
    pulseReviewLedgerStatBtn(event.currentTarget);
    openLedgerForReviewMonth(ym);
  });
  host.querySelectorAll("[data-open-ledger-month]").forEach(btn => {
    btn.addEventListener("click", () => {
      pulseReviewLedgerStatBtn(btn);
      openLedgerForReviewMonth(ym);
    });
  });
  host.querySelector("[data-open-ledger-recurring]")?.addEventListener("click", event => {
    pulseReviewLedgerStatBtn(event.currentTarget);
    window.LifeLedgerLedgerUI?.openToMonth?.(ym, { scrollToList: false, pulseMonth: true });
    switchToView("ledger");
    requestAnimationFrame(() => requestAnimationFrame(scrollToLedgerRecurringDue));
  });
  const roll = globalThis.LifeLedgerInteraction?.rollText;
  const statKeys = ["reviewStatSpend", "reviewStatIncome", "reviewStatNet"];
  const statTexts = [spendText, incomeText, netText];
  host.querySelectorAll(".review-ledger-stat-btn").forEach((el, i) => {
    const prev = host.dataset[statKeys[i]] || "";
    if (roll && prev && prev !== statTexts[i]) roll(el, statTexts[i], prev);
    host.dataset[statKeys[i]] = statTexts[i];
  });
  const motionReduced = document.documentElement.classList.contains("motion-reduced");
  host.querySelectorAll("[data-review-scatter-jump]").forEach(btn => {
    btn.addEventListener("click", () => {
      pulseReviewScatterJumpChip(btn);
      const id = btn.getAttribute("data-review-scatter-jump");
      host._reviewJumpHoldId = id;
      host._reviewJumpHoldUntil = performance.now() + 650;
      host.querySelectorAll(".review-scatter-jump-chip").forEach(chip => {
        const on = chip === btn;
        chip.classList.toggle("is-active", on);
        if (on) chip.setAttribute("aria-current", "location");
        else chip.removeAttribute("aria-current");
      });
      let target = document.getElementById(id);
      if (!target && host.querySelector(".review-scatter-grid.is-scatter-pending")) {
        pendingReviewScatterFocus = id;
        return;
      }
      spotlightReviewScatterSection(target);
      if (motionReduced) {
        const live = host.querySelector(".review-scatter-live");
        if (live) live.textContent = btn.textContent.trim();
      }
      target?.scrollIntoView({ behavior: motionReduced ? "auto" : "smooth", block: "nearest" });
      target?.focus?.({ preventScroll: true });
    });
  });
  if (scatterHasCharts) {
    runWhenIdle(() => {
      if (host.dataset.reviewScatterGen !== String(reviewScatterGen)) return;
      scheduleReviewScatterHydrate(host, reviewScatterGen, scatterChartPayload);
    }, { timeout: 100 });
  } else {
    bindReviewScatterDotTips(host);
    bindReviewScatterJumpSpy(host);
  }
  if (hasInsightContent) {
    const insightCtx = {
      moodCompare,
      focusCompare,
      habitCompare,
      overs,
      ledger,
      ym,
      dailyRows,
      L,
      locale,
      cur,
    };
    runWhenIdle(() => {
      applyReviewLedgerInsights(host, reviewScatterGen, () => buildReviewLedgerInsightLines(insightCtx));
    }, { timeout: 120 });
  }
  const scatterEmptyHint = host.querySelector("#reviewScatterEmptyHint");
  if (scatterEmptyHint) {
    hydrateHairlineMounts(scatterEmptyHint);
    scatterEmptyHint.querySelector(".hairline-empty")?.classList.add("ll-empty");
    host.querySelector("#reviewScatterEmptyToday")?.addEventListener("click", () => switchToView("today"));
    scatterEmptyHint.querySelectorAll("[data-scatter-empty-target]").forEach(btn => {
      btn.addEventListener("click", () => {
        const view = btn.getAttribute("data-scatter-empty-target");
        if (view) switchToView(view);
      });
    });
  }
  requestAnimationFrame(() => {
    const retarget = globalThis.LifeLedgerInteraction?.retarget;
    retarget?.(host.querySelector(".review-ledger-stats.is-retargeting"));
    const grid = host.querySelector(".review-scatter-grid.is-retargeting:not(.is-scatter-pending)");
    retarget?.(grid);
    retarget?.(host.querySelector(".review-ledger-insights.is-retargeting:not(.is-insights-pending)"));
  });
}

function analyticsApi() {
  return globalThis.LifeLedgerAnalytics;
}

function analyticsDates() {
  return reviewMonthDates(cursor);
}
// The elapsed days of a calendar month (whole month when it is over, nothing when it has not started).
function reviewMonthDates(date) {
  const year = date.getFullYear(), month = date.getMonth(), today = effectiveDemoTodayIso();
  return Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => isoDate(new Date(year, month, i + 1, 12))).filter(d => d <= today);
}

function analyticsEndIso() {
  const today = effectiveDemoTodayIso();
  const cursorIso = isoDate(cursor);
  return cursorIso > today ? today : cursorIso;
}

function slotTotals(dates) {
  let completed = 0;
  let eligible = 0;
  dates.forEach(date => {
    const habits = dailyHabits(date);
    const done = new Set(getLog(date).completed);
    eligible += habits.length;
    completed += habits.filter(habit => done.has(habit.id)).length;
  });
  return analyticsApi().rate(completed, eligible);
}

function reportSummaryMarkup(dates, current) {
  const raw = dates.length ? (current?.completed || 0) / dates.length : 0;
  const average = new Intl.NumberFormat(dateLocale(), { maximumFractionDigits: 1 }).format(raw);
  return `<p class="review-range-line">${escapeHtml(reportRangeSentence(dates))}</p><p class="review-period-line"><strong>${escapeHtml(tr("review.forPeriod"))}</strong><span>${escapeHtml(tr("review.perDay", { count: average }))}</span></p>`;
}

function reportRangeSentence(dates) {
  if (!dates.length) return "";
  const label = value => formatLocalizedDate(parseDate(value), { day: "numeric", month: "short" });
  const start = label(dates[0]);
  const end = label(dates[dates.length - 1]);
  return start === end ? start : `${start} ${tr("review.rangeTo")} ${end}`;
}

function habitWindowStats(habit, dates) {
  let completed = 0;
  const flags = [];
  dates.forEach(date => {
    if (!countsTowardDaily(habit, date)) return;
    const done = getLog(date).completed.includes(habit.id);
    flags.push(done);
    if (done) completed += 1;
  });
  const rated = analyticsApi().rate(completed, flags.length);
  const today = isoDate(new Date());
  const ignoreTrailingMiss = dates[dates.length - 1] === today;
  return { ...rated, flags, streaks: analyticsApi().streaks(flags, { ignoreTrailingMiss }) };
}

function analyticsDeltaLabel(current, previous) {
  if (current.percent == null || previous.percent == null) return "";
  const delta = current.percent - previous.percent;
  if (delta > 0) return tr("review.vsPreviousUp", { delta });
  if (delta < 0) return tr("review.vsPreviousDown", { delta });
  return tr("review.samePrevious");
}

function formatRate(stats) {
  if (!stats || stats.percent == null) return "—";
  return `${stats.percent}%`;
}

function countLabel(count) {
  const value = Number(count) || 0;
  const api = analyticsApi();
  if (currentLang === "en" && api?.pluralEn) return api.pluralEn(value, tr("review.timeSingular"), tr("review.timePlural"));
  if (currentLang === "de") return `${value} Mal`;
  return `${value} 次`;
}

function reviewUsesInsightPanels() {
  return Boolean(analyticsApi()?.dailySummary);
}

function paintReviewAnalyticsPanels(dates, points) {
  const paint = window.LifeLedgerInteraction?.paintWithSkeleton;
  const heatmap = $("#reviewHeatmap");
  const compare = $("#reviewHabitCompare");
  if (heatmap) {
    const body = () => { heatmap.innerHTML = renderConsistencyHeatmap(dates); };
    if (paint) paint(heatmap, body, { skeletonClass: "ll-skeleton ll-skeleton--heatmap" });
    else body();
  }
  if (compare && !reviewUsesInsightPanels()) {
    const html = `${renderHabitBars(dates)}${renderWeekdayBars(points)}`;
    const body = () => { compare.innerHTML = html; };
    if (paint) paint(compare, body, { skeletonClass: "ll-skeleton ll-skeleton--habit-bars" });
    else body();
  }
}

function renderReviewCalendar() {
  if ($("#reviewView")?.dataset.insightView !== "heatmap") return;
  const dates = analyticsDates();
  const heatmap = $("#reviewHeatmap");
  if (heatmap) heatmap.innerHTML = slotTotals(dates).eligible ? renderConsistencyHeatmap(dates) : "";
}

function renderReviewTrendChart() {
  const chart = $("#reviewTrendChart");
  if (!chart || !analyticsApi()) return;
  const dates = analyticsDates();
  const current = slotTotals(dates);
  if (!current.eligible) {
    chart.innerHTML = "";
    const heatmap = $("#reviewHeatmap");
    const compare = $("#reviewHabitCompare");
    if (heatmap) heatmap.innerHTML = "";
    if (compare && !reviewUsesInsightPanels()) compare.innerHTML = "";
    return;
  }
  if (reviewUsesInsightPanels()) {
    const points = dates.map(date => ({ date, value: completionFor(date) }));
    paintReviewAnalyticsPanels(dates, points);
    return;
  }
  if (!current.completed) {
    const points = dates.map(date => ({ date, value: completionFor(date) }));
    const range = tr("review.trendSummary", {
      start: formatLocalizedDate(parseDate(dates[0]), { day: "numeric", month: "short" }),
      end: formatLocalizedDate(parseDate(dates[dates.length - 1]), { day: "numeric", month: "short" }),
      completed: current.completed,
      eligible: current.eligible,
    });
    chart.innerHTML = `<h3 class="review-trend-title">${escapeHtml(tr("review.trendTitle"))} <span class="review-trend-range">${escapeHtml(range)}</span></h3><div class="review-trend-plot review-trend-with-note">${renderTrendSvg(points, range)}<aside class="review-trend-note">${hairlineEmptyMarkup("./assets/hairline/empty-insights.svg", tr("review.trendTitle"), tr("review.insufficient"))}</aside></div>`;
    hydrateHairlineMounts(chart);
    paintReviewAnalyticsPanels(dates, points);
    return;
  }
  const points = dates.map(date => ({ date, value: completionFor(date) }));
  const summary = tr("review.trendSummary", {
    start: formatLocalizedDate(parseDate(dates[0]), { day: "numeric", month: "short" }),
    end: formatLocalizedDate(parseDate(dates[dates.length - 1]), { day: "numeric", month: "short" }),
    completed: current.completed,
    eligible: current.eligible,
  });
  const mode = analyticsApi().chartMode(points.length);
  const trend = mode === "line" ? renderTrendSvg(points, summary) : renderCompactValues(points);
  const minutes = Math.round(focusSessionsBetween(dates[0], dates[dates.length - 1]).reduce((sum, session) => sum + focusSessionMinutes(session), 0));
  const focus = minutes > 0 ? `<p class="analytics-focus">${escapeHtml(tr("review.focusWindow", { minutes }))}</p>` : "";
  const plot = chart.querySelector(".review-trend-plot");
  if (!chart.querySelector(".review-trend-title") || !plot) {
    chart.innerHTML = `<h3 class="review-trend-title"></h3><div class="review-trend-plot"></div>`;
  }
  chart.querySelector(".review-trend-title").textContent = tr("review.trendTitle");
  const host = chart.querySelector(".review-trend-plot");
  if (host.dataset.signature && host.dataset.signature !== String(dates.length)) {
    window.LifeLedgerInteraction?.retarget(host);
  }
  host.dataset.signature = String(dates.length);
  host.innerHTML = `${trend}${focus}`;
  paintReviewAnalyticsPanels(dates, points);
}

function renderTrendSvg(points, summary) {
  const width = 640;
  const height = 200;
  const left = 48;
  const right = 36;
  const top = 16;
  const bottom = 32;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const coords = points.map((point, index) => {
    const x = left + (points.length === 1 ? plotW / 2 : (index / (points.length - 1)) * plotW);
    const y = top + (1 - Math.max(0, Math.min(100, point.value)) / 100) * plotH;
    return { ...point, x, y };
  });
  const path = coords.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const last = coords[coords.length - 1];
  const grid = [0, 50, 100].map(pct => {
    const y = top + (1 - pct / 100) * plotH;
    return `<line x1="${left}" y1="${y.toFixed(1)}" x2="${width - right}" y2="${y.toFixed(1)}" class="review-trend-gridline"/><text x="4" y="${(y + 4).toFixed(1)}" class="review-trend-axis">${pct}%</text>`;
  }).join("");
  const labelIndexes = points.length <= 3 ? points.map((_, index) => index) : [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const labels = labelIndexes.map(index => {
    const point = coords[index];
    const label = formatLocalizedDate(parseDate(point.date), { day: "numeric", month: "short" });
    const anchor = index === 0 ? "start" : index === points.length - 1 ? "end" : "middle";
    const x = index === 0 ? left : index === points.length - 1 ? width - 8 : point.x;
    return `<text x="${x.toFixed(1)}" y="${height - 8}" text-anchor="${anchor}" class="review-trend-axis">${escapeHtml(label)}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHtml(summary)}"><title>${escapeHtml(summary)}</title>${grid}<path d="${path}" pathLength="1" class="review-trend-line"/><circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="4" class="review-trend-dot"/>${labels}</svg>`;
}

function renderConsistencyHeatmap(dates) {
  const first = parseDate(dates[0]);
  const lead = (first.getDay() + 6) % 7;
  const points = insightDailyModel(dates).points;
  const cells = [...Array.from({ length: lead }, () => null), ...points.map(p => ({date:p.date,value:p.recorded?p.percent:null}))];
  const valueLabel = value => value == null ? languageText('未记录或无日常计划','Not recorded or no daily plan','Nicht erfasst oder kein Tagesplan') : `${value}%`;
  const weeks = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  const level = value => {
    if (value == null) return "empty";
    if (value <= 0) return "0";
    if (value <= 25) return "1";
    if (value <= 50) return "2";
    if (value <= 75) return "3";
    return "4";
  };
  const grid = weeks.map(week => `<div class="analytics-heat-week">${week.map(cell => {
    if (!cell) return `<span class="analytics-heat-cell is-pad" aria-hidden="true"></span>`;
    const label = formatLocalizedDate(parseDate(cell.date), { day: "numeric", month: "short" });
    return `<span class="analytics-heat-cell level-${level(cell.value)}" title="${escapeHtml(`${label}: ${valueLabel(cell.value)}`)}" aria-label="${escapeHtml(`${label}: ${valueLabel(cell.value)}`)}"></span>`;
  }).join("")}</div>`).join("");
  const table = points.map(point => {
    const {date}=point,value=point.recorded?point.percent:null;
    const label = formatLocalizedDate(parseDate(date), { weekday: "short", day: "numeric", month: "short" });
    return `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(valueLabel(value))}</td></tr>`;
  }).join("");
  return `<section class="analytics-heatmap" aria-label="${escapeHtml(tr("review.heatmapTitle"))}"><h3>${escapeHtml(tr("review.heatmapTitle"))}</h3><div class="analytics-heat-grid">${grid}</div><ul class="analytics-heat-legend"><li><i class="level-0"></i><span>0%</span></li><li><i class="level-2"></i><span>50%</span></li><li><i class="level-4"></i><span>100%</span></li></ul><details class="analytics-heat-fallback"><summary>${escapeHtml(tr("review.valuesSummary"))}</summary><table><tbody>${table}</tbody></table></details></section>`;
}

function insightDailyModel(dates) {
  return analyticsApi().dailySummary(dates,state.habits,state.logs,(habit,date)=>Boolean(versionFor(habit,date)) && countsTowardDaily(habit,date));
}

function renderHabitBars(dates) {
  const habits = activeHabits(dates[dates.length - 1]);
  const rows = habits.map(habit => ({ habit, stats: habitWindowStats(habit, dates) })).filter(row => row.stats.eligible > 0);
  if (!rows.length) return "";
  return `<section class="analytics-bars" aria-label="${escapeHtml(tr("review.habitCompare"))}"><h3>${escapeHtml(tr("review.habitCompare"))}</h3>${rows.map(({ habit, stats }) => `
    <div class="analytics-bar-row">
      <strong title="${escapeHtml(displayHabitName(habit))}">${escapeHtml(displayHabitName(habit))}</strong>
      <span>${formatRate(stats)} · ${stats.completed}/${stats.eligible} · ${escapeHtml(tr("review.streakLabel"))} ${stats.streaks.current}</span>
      <div class="analytics-bar-track" aria-hidden="true"><i style="width:${stats.percent || 0}%"></i></div>
    </div>`).join("")}</section>`;
}

function renderWeekdayBars(points) {
  const averages = analyticsApi().weekdayAverages(points);
  const names = i18n[currentLang].calendar.weekdays;
  return `<section class="analytics-bars" aria-label="${escapeHtml(tr("review.weekdayTitle"))}"><h3>${escapeHtml(tr("review.weekdayTitle"))}</h3>${averages.map((value, index) => `
    <div class="analytics-bar-row">
      <strong>${escapeHtml(names[index] || "")}</strong>
      <span>${value == null ? "—" : `${value}%`}</span>
      <div class="analytics-bar-track" aria-hidden="true"><i style="width:${value == null ? 0 : value}%"></i></div>
    </div>`).join("")}</section>`;
}

function renderCompactValues(points) {
  return `<ul class="analytics-compact">${points.map(point => {
    const label = formatLocalizedDate(parseDate(point.date), { day: "numeric", month: "short" });
    return `<li><span>${escapeHtml(label)}</span><strong>${point.value}%</strong></li>`;
  }).join("")}</ul>`;
}

function renderReviewInspectorTable() {
  const table = $("#inspectorReviewTable");
  if (!table || !analyticsApi()) return;
  window.LifeLedgerInteraction.afterRender(() => {
    const tableVisible = table.offsetParent !== null;
    const focusVisible = $("#inspectorReviewFocus")?.offsetParent != null;
    return () => {
    const dates = analyticsDates();
    const current = slotTotals(dates);
    if (!tableVisible) {
      const focusPanelHidden = $("#inspectorReviewFocus");
      if (focusPanelHidden && focusVisible) {
        const sessions = focusSessionsBetween(dates[0], dates[dates.length - 1]);
        const byTopic = focusTopics(sessions);
        const rows = byTopic.slice(0, 4).map(([label, minutes]) => `<span>${escapeHtml(label)} · ${Math.round(minutes)} ${escapeHtml(tr("focus.reviewUnit"))}</span>`).join("");
        focusPanelHidden.innerHTML = rows ? `<h4 class="inspector-review-focus-title">${escapeHtml(tr("review.focusByTopic"))}</h4>${rows}` : "";
      }
      return;
    }
    if (!current.eligible) {
      const todayCta = languageText("去 Today 打卡", "Check in on Today", "Heute einchecken");
      table.innerHTML = `<div class="review-inspector-empty ll-polished">${hairlineEmptyMarkup(
        "./assets/hairline/empty-insights.svg",
        tr("review.insufficient"),
        languageText(
          "这个月还没有足够的打卡或习惯计划。坚持记录几天后再来看明细。",
          "Not enough check-ins or planned habits this month yet. Keep logging for a few days.",
          "Noch zu wenig Check-ins oder geplante Gewohnheiten in diesem Monat. Halte ein paar Tage durch.",
        ),
      )}<button type="button" class="primary-button" id="reviewInspectorEmptyToday">${escapeHtml(todayCta)}</button></div>`;
      hydrateHairlineMounts(table);
      table.querySelector(".hairline-empty")?.classList.add("ll-empty");
      const focusPanel = $("#inspectorReviewFocus");
      if (focusPanel) focusPanel.innerHTML = "";
      return;
    }
    const habits = activeHabits(dates[dates.length - 1]);
    table.innerHTML = `<div class="inspector-stat-list inspector-stat-list--live">${habits.map(habit => {
      const stats = habitWindowStats(habit, dates);
      if (!stats.eligible) return "";
      return `<article><strong>${escapeHtml(displayHabitName(habit))}</strong><span>${stats.completed}/${stats.eligible} · ${formatRate(stats)}</span><span>${escapeHtml(tr("review.streakLabel"))} ${stats.streaks.current} · ${escapeHtml(tr("review.bestStreakLabel"))} ${stats.streaks.best}</span></article>`;
    }).join("")}</div>`;
    requestAnimationFrame(() => {
      table.querySelector(".inspector-stat-list--live")?.classList.add("inspector-stat-list--enter");
    });
    const focusPanel = $("#inspectorReviewFocus");
    if (focusPanel) {
      const sessions = focusSessionsBetween(dates[0], dates[dates.length - 1]);
      const byTopic = focusTopics(sessions);
      const rows = byTopic.slice(0, 4).map(([label, minutes]) => `<span>${escapeHtml(label)} · ${Math.round(minutes)} ${escapeHtml(tr("focus.reviewUnit"))}</span>`).join("");
      focusPanel.innerHTML = rows ? `<h4 class="inspector-review-focus-title">${escapeHtml(tr("review.focusByTopic"))}</h4>${rows}` : "";
    }
    };
  });
}

function habitMonthSparkSvg(habit, dates, options = {}) {
  if (!dates?.length) return "";
  const animate = options.animate !== false;
  const w = 84;
  const h = 14;
  const n = dates.length;
  const gap = 1;
  const bw = Math.max(1, (w - gap * (n - 1)) / n);
  let x = 0;
  let i = 0;
  const doneLabel = languageText("已完成", "Done", "Erledigt");
  const missLabel = languageText("未完成", "Missed", "Offen");
  const gapLabel = languageText("未计划", "Not planned", "Nicht geplant");
  const sparkTitle = (date, planned, done) => {
    const dateLabel = formatLocalizedDate(parseDate(date), { month: "short", day: "numeric" });
    const status = !planned ? gapLabel : done ? doneLabel : missLabel;
    return `${dateLabel} · ${status}`;
  };
  const xmlTitle = value => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const rects = dates.map(date => {
    const planned = versionFor(habit, date) && countsTowardDaily(habit, date);
    const rx = x;
    x += bw + gap;
    const idx = i++;
    const delay = animate ? ` style="--spark-i:${idx}"` : "";
    const title = `<title>${xmlTitle(sparkTitle(date, planned, planned && getLog(date).completed.includes(habit.id)))}</title>`;
    if (!planned) return `<rect x="${rx.toFixed(1)}" y="${h - 3}" width="${bw.toFixed(1)}" height="3" class="rv-spark-gap"${delay}>${title}</rect>`;
    const done = getLog(date).completed.includes(habit.id);
    const barH = done ? h - 3 : 4;
    const y = done ? 1 : h - barH - 1;
    return `<rect x="${rx.toFixed(1)}" y="${y}" width="${bw.toFixed(1)}" height="${barH}" class="${done ? "rv-spark-on" : "rv-spark-miss"}"${delay}>${title}</rect>`;
  }).join("");
  const sparkClass = animate ? " rv-habit-spark--enter" : "";
  return `<svg class="rv-habit-spark${sparkClass}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escapeHtml(displayHabitName(habit))}"><g>${rects}</g></svg>`;
}

function renderInsightDashboard() {
  if (!analyticsApi()?.dailySummary) return;
  const T = languageText, monthLabel = d => formatLocalizedDate(d, { year: 'numeric', month: 'long' });
  const prevMonth = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 15, 12);
  const dates = analyticsDates(), prevDates = reviewMonthDates(prevMonth);
  $('#reviewTitle').innerHTML = `<button type="button" class="rv-month-step" data-rv-month="-1" aria-label="${escapeHtml(T('上个月','Previous month','Vormonat'))}">‹</button><span>${escapeHtml(monthLabel(cursor))} · ${escapeHtml(T('月度复盘','Monthly review','Monatsrückblick'))}</span><button type="button" class="rv-month-step" data-rv-month="1" aria-label="${escapeHtml(T('下个月','Next month','Nächster Monat'))}" ${monthKey(cursor) >= monthKey(new Date()) ? 'disabled' : ''}>›</button>`;
  $$('#reviewTitle [data-rv-month]').forEach(b => b.addEventListener('click', () => {
    const title = $("#reviewTitle");
    if (title) title.dataset.rvMonthPulse = "1";
    cursor.setDate(15);
    cursor.setMonth(cursor.getMonth() + Number(b.dataset.rvMonth));
    renderAll();
  }));
  $('#reviewObservations').innerHTML = ''; $('#reviewObservations').hidden = true;
  if (!dates.length) {
    $('#reviewInsights').innerHTML = `<p class="rv-empty">${escapeHtml(T('这个月还没开始。','This month has not started yet.','Dieser Monat hat noch nicht begonnen.'))}</p>`;
    ['#reviewTrendChart', '#reviewHabitCompare', '#reviewPeriodHabits'].forEach(q => { $(q).innerHTML = ''; });
    return;
  }
  const model = insightDailyModel(dates), previous = insightDailyModel(prevDates);
  const hasPrev = previous.eligible > 0;
  const diff = (a, b) => (hasPrev && b != null && a != null) ? a - b : null;
  const delta = v => v == null ? '<small class="rv-delta">—</small>' : `<small class="rv-delta ${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${v > 0 ? '+' : ''}${v}</small>`;
  const minutesIn = ds => ds.length ? Math.round(focusSessionsBetween(ds[0], ds.at(-1)).reduce((n, x) => n + focusSessionMinutes(x), 0)) : 0;
  const minutes = minutesIn(dates), prevMinutes = minutesIn(prevDates);
  const sessionCount = focusSessionsBetween(dates[0], dates.at(-1)).length;
  const moods = { '很好': 0, '平静': 0, '低落': 0 };
  dates.forEach(d => { const m = getLog(d).mood; if (m in moods) moods[m] += 1; });
  const range = reportRangeSentence(dates), over = dates.length === new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const insightsHost = $('#reviewInsights');
  insightsHost.innerHTML = `<p class="rv-range">${escapeHtml(range)} · ${escapeHtml(over ? T(`整月 ${dates.length} 天`, `whole month, ${dates.length} days`, `ganzer Monat, ${dates.length} Tage`) : T(`本月进行中，截至今天 ${dates.length} 天`, `month in progress, ${dates.length} days so far`, `Monat läuft, ${dates.length} Tage bisher`))} · ${escapeHtml(T(`与 ${monthLabel(prevMonth)} 比较`, `compared with ${monthLabel(prevMonth)}`, `im Vergleich zu ${monthLabel(prevMonth)}`))}</p>
  <div class="insight-metrics rv-metrics">
    <article><span>${escapeHtml(T('习惯完成率','Habit completion','Gewohnheiten erfüllt'))}</span><strong><span class="insight-metric-roll">${model.percent ?? 0}</span><em>%</em>${delta(diff(model.percent, previous.percent))}</strong><small>${escapeHtml(T(`完成 ${model.completed} 次 · 应做 ${model.eligible} 次`, `${model.completed} done of ${model.eligible} planned`, `${model.completed} von ${model.eligible} geplant`))}</small></article>
    <article><span>${escapeHtml(T('专注时长','Focus time','Fokuszeit'))}</span><strong><span class="insight-metric-roll">${(minutes / 60).toFixed(1)}</span><em> ${escapeHtml(T('小时','h','Std.'))}</em>${delta(hasPrev ? Math.round((minutes - prevMinutes) / 6) / 10 : null)}</strong><small>${escapeHtml(T(`${sessionCount} 次专注`, `${sessionCount} sessions`, `${sessionCount} Einheiten`))}</small></article>
    <article><span>${escapeHtml(T('有记录的天数','Days with an entry','Tage mit Eintrag'))}</span><strong><span class="insight-metric-roll">${model.recordedDays}</span><em> / ${dates.length}</em></strong><small>${escapeHtml(T('打卡、日记或心情','Check-in, journal or mood','Check-in, Tagebuch oder Stimmung'))}</small></article>
    <article class="rv-mood"><span>${escapeHtml(T('心情','Mood','Stimmung'))}</span><div>${Object.entries(moods).map(([m, n]) => `<b class="${{ '很好': 'mood-good', '平静': 'mood-calm', '低落': 'mood-low' }[m]}"><i>${moodCalendarIcon(m)}</i>${n}<small>${escapeHtml(moodLabel(m))}</small></b>`).join('')}</div></article>
  </div>`;
  rollInsightMetricValues(insightsHost, ".insight-metric-roll", "rvMetric");
  const rows = [...model.rows].sort((a, b) => b.percent - a.percent).map(row => {
    const habit = state.habits.find(h => h.id === row.id), old = previous.rows.find(p => p.id === row.id);
    return `<tr style="${habitStyle(habit)}"><th scope="row"><span class="insight-habit-icon">${renderIcon(iconKey(habit))}</span>${escapeHtml(displayHabitName(habit))}</th><td class="rv-spark-cell">${habitMonthSparkSvg(habit, dates)}</td><td>${row.completed} / ${row.eligible}</td><td><span class="rv-bar"><i style="width:${row.percent}%"></i></span><b>${row.percent}%</b></td><td>${delta(old ? diff(row.percent, old.percent) : null)}</td></tr>`;
  }).join('');
  const weekday = model.weekdays.map((r, i) => `<div class="rv-weekday"><span>${escapeHtml(i18n[currentLang].calendar.weekdays[i])}</span><div class="insight-weekday-track" aria-hidden="true"><i style="height:${r.percent || 0}%"></i></div><strong>${r.eligible ? `${r.percent}%` : '—'}</strong></div>`).join('');
  $('#reviewHabitCompare').innerHTML = `<section class="insight-habit-panel rv-panel"><header><h3>${escapeHtml(T('每个习惯','Habit by habit','Gewohnheit für Gewohnheit'))}</h3><p>${escapeHtml(T('完成率 = 完成次数 ÷ 这个月按计划应做的次数；右列是和上个月相比的百分点。','Completion = times done ÷ times planned this month; the last column is the change vs last month in percentage points.','Quote = erledigt ÷ in diesem Monat geplant; rechts die Änderung zum Vormonat in Prozentpunkten.'))}</p></header>${rows ? `<table class="rv-table rv-table--sparks"><thead><tr><th>${escapeHtml(T('习惯','Habit','Gewohnheit'))}</th><th>${escapeHtml(T('每日','Daily','Täglich'))}</th><th>${escapeHtml(T('完成 / 应做','Done / planned','Erledigt / geplant'))}</th><th>${escapeHtml(T('完成率','Rate','Quote'))}</th><th>${escapeHtml(T('比上月（百分点）','vs last month (pp)','zum Vormonat (Pp.)'))}</th></tr></thead><tbody>${rows}</tbody></table>` : hairlineEmptyMarkup("./assets/hairline/empty-insights.svg", tr("review.insufficient"), languageText("这个月还没有足够的习惯数据。先坚持打卡几天再来看对比。", "Not enough habit data this month yet. Check in for a few days to see comparisons.", "Noch zu wenig Gewohnheitsdaten in diesem Monat. Halte ein paar Tage durch, dann siehst du Vergleiche."))}</section><section class="insight-weekday-panel rv-panel"><header><h3>${escapeHtml(T('一周里哪天最稳','Your steadiest weekday','Dein stärkster Wochentag'))}</h3><p>${escapeHtml(T('这个月每个星期几的平均完成率。','Average completion per weekday this month.','Durchschnitt je Wochentag in diesem Monat.'))}</p></header><div class="rv-weekdays rv-weekdays--enter">${weekday}</div></section>`;
  hydrateHairlineMounts($("#reviewHabitCompare"));
  $("#reviewHabitCompare")?.querySelector(".insight-habit-panel .hairline-empty")?.classList.add("ll-empty");
  const end = dates.at(-1);
  const periodic = activeHabits(end).filter(h => !countsTowardDaily(h, end) && ['weekly', 'monthly'].includes(versionFor(h, end)?.frequency)).map(h => {
    const v = versionFor(h, end), start = v.frequency === 'monthly' ? dates[0] : isoDate(weekDatesFromKey(isoWeekKey(parseDate(end))).monday);
    const count = dates.filter(d => d >= start && versionFor(h, d)?.frequency === v.frequency && getLog(d).completed.includes(h.id)).length;
    const total = v.frequency === 'monthly' ? count : dates.filter(d => versionFor(h, d)?.frequency === 'weekly' && getLog(d).completed.includes(h.id)).length;
    return `<article style="${habitStyle(h)}"><span class="insight-habit-icon">${renderIcon(iconKey(h))}</span><div><strong>${escapeHtml(displayHabitName(h))}</strong><small>${escapeHtml(frequencyLabel(v))}</small></div><b>${escapeHtml(v.frequency === 'monthly' ? `${count} / ${periodTargetFor(v)}` : T(`本月 ${total} 次`, `${total} this month`, `${total} im Monat`))}</b></article>`;
  }).join('');
  $('#reviewPeriodHabits').innerHTML = periodic ? `<h3>${escapeHtml(T('按周、按月计的习惯','Weekly & monthly habits','Wöchentliche & monatliche Gewohnheiten'))}</h3><div class="review-period-habits-list review-period-habits-list--live">${periodic}</div>` : '';
  requestAnimationFrame(() => {
    $("#reviewPeriodHabits")?.querySelector(".review-period-habits-list--live")?.classList.add("review-period-habits-list--enter");
  });
  renderInsightTrend(model);
  pulseReviewInsightMotion();
}

function renderInsightTrend(model) {
  const chart = $("#reviewTrendChart");
  const points = model.points;
  const trendTitle = languageText("每天的完成率", "Completion, day by day", "Erfüllung Tag für Tag");
  const trendHelp = languageText(
    "移动鼠标查看某一天；空白是没有记录的日子。",
    "Hover to read a day; gaps are days without an entry.",
    "Mit der Maus einen Tag ansehen; Lücken sind Tage ohne Eintrag.",
  );
  const trendEmptyHelp = languageText(
    "这个月还没有带完成率的日子。先打卡几天，折线会在这里连起来。",
    "No days with completion data yet this month. Check in for a few days and the line will appear here.",
    "Noch keine Tage mit Erfüllungsdaten in diesem Monat. Halte ein paar Tage durch, dann erscheint die Linie.",
  );
  const w = 640;
  const h = 200;
  const left = 42;
  const right = 20;
  const top = 20;
  const bottom = 32;
  const x = i => left + i / Math.max(1, points.length - 1) * (w - left - right);
  const y = p => top + (1 - p / 100) * (h - top - bottom);
  let drawing = false;
  const path = points.map((p, i) => {
    if (!p.recorded || p.percent == null) { drawing = false; return ""; }
    const command = drawing ? "L" : "M";
    drawing = true;
    return `${command}${x(i)},${y(p.percent)}`;
  }).join(" ");
  if (!path.trim()) {
    chart.innerHTML = `<header class="insight-chart-heading"><div><h3>${escapeHtml(trendTitle)}</h3><p>${escapeHtml(trendHelp)}</p></div></header>${hairlineEmptyMarkup("./assets/hairline/empty-insights.svg", tr("review.trendTitle"), trendEmptyHelp)}`;
    hydrateHairlineMounts(chart);
    return;
  }
  const circles = points.map((p, i) => (p.recorded && p.percent != null ? `<circle cx="${x(i)}" cy="${y(p.percent)}" r="3"/>` : "")).join("");
  const grid = [0, 50, 100].map(p => `<line x1="${left}" y1="${y(p)}" x2="${w - right}" y2="${y(p)}"/><text x="0" y="${y(p) + 4}">${p}%</text>`).join("");
  const labels = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])].map(i => `<text x="${x(i)}" y="${h - 4}" text-anchor="${i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}">${escapeHtml(formatLocalizedDate(parseDate(points[i].date), { month: "short", day: "numeric" }))}</text>`).join("");
  chart.innerHTML = `<header class="insight-chart-heading"><div><h3>${escapeHtml(trendTitle)}</h3><p>${escapeHtml(trendHelp)}</p></div><output id="insightPointReadout" aria-live="polite"></output></header><svg id="insightTrendSvg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHtml(tr("review.trendTitle"))}"><g class="insight-plot-grid">${grid}${labels}</g><path class="insight-plot-line" pathLength="1" d="${path}"/><g class="insight-plot-dots">${circles}</g><line id="insightCursorLine" y1="${top}" y2="${h - bottom}"/></svg><label class="insight-chart-explore"><span>${escapeHtml(languageText("左右探索日期", "Explore dates", "Datum erkunden"))}</span><input id="insightDateScrubber" type="range" min="0" max="${points.length - 1}" value="${points.length - 1}" step="1"></label>`;
  const plotLine = chart.querySelector(".insight-plot-line");
  const dotGroup = chart.querySelector(".insight-plot-dots");
  const motionOff = document.documentElement.classList.contains("motion-reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (plotLine && path && !motionOff) {
    plotLine.style.strokeDasharray = "1";
    plotLine.style.strokeDashoffset = "1";
    plotLine.classList.add("insight-plot-line--draw");
    dotGroup?.classList.add("insight-plot-dots--draw");
    dotGroup?.querySelectorAll("circle").forEach((node, i) => { node.style.setProperty("--dot-i", String(i)); });
    requestAnimationFrame(() => requestAnimationFrame(() => { if (plotLine.isConnected) plotLine.style.strokeDashoffset = "0"; }));
  }
  const input=$('#insightDateScrubber'),readout=$('#insightPointReadout'),line=$('#insightCursorLine');
  const update=i=>{const point=points[i];input.value=i;const label=formatLocalizedDate(parseDate(point.date),{month:'short',day:'numeric'});const value=point.eligible===0?languageText('无日常计划','No daily plan','Kein Tagesplan'):!point.recorded?languageText('未记录','Not recorded','Nicht erfasst'):`${point.percent}% · ${point.completed}/${point.eligible}`;readout.textContent=`${label} · ${value}`;input.setAttribute('aria-valuetext',readout.textContent);line.setAttribute('x1',x(i));line.setAttribute('x2',x(i));};
  input.addEventListener('input',()=>update(Number(input.value)));
  const explore=event=>{const rect=event.currentTarget.getBoundingClientRect(),px=(event.clientX-rect.left)/rect.width*w;update(Math.max(0,Math.min(points.length-1,Math.round((px-left)/(w-left-right)*(points.length-1)))));};
  $('#insightTrendSvg').addEventListener('pointermove',event=>{if(event.pointerType!=='touch')explore(event);});
  $('#insightTrendSvg').addEventListener('click',explore);update(points.length-1);
}

function renderInsights() {
  window.LifeLedgerInsights?.render({
    state: () => state, save: () => saveState(), text: languageText, escape: escapeHtml,
    toast: showToast, changed: () => renderWeekTopInsights(), lang: dateLocale, currentWeek: () => isoWeekKey(new Date()),
    // same rule as the photo wall: cloud edition → R2, everything else → this device
    cloud: () => !window.LifeLedgerStorageSuffix && cloudMode && cloudProvider === "cloudflare", ns: () => window.LifeLedgerStorageSuffix || "",
  });
}
function renderWeekTopInsights() {
  const list = $("#weekTopInsights");
  if (!list) return;
  if (!hostedCloudMode) { list.hidden = true; list.innerHTML = ""; return; }
  const items = window.LifeLedgerInsights?.top(state, selectedWorkspaceWeek) || [];
  list.hidden = !items.length;
  list.innerHTML = items.map(item => `<li><button type="button" class="week-top-insight" data-insight-open>${escapeHtml(item.title)}</button></li>`).join("");
  list.onclick = event => { if (event.target.closest("[data-insight-open]")) switchToView("insights"); };
}

function renderLongRange() {
  window.LifeLedgerLongRange?.render({
    state:()=>state,save:()=>saveState(),text:languageText,escape:escapeHtml,iso:isoDate,
    date:value=>formatLocalizedDate(parseDate(value),{year:'numeric',month:'short',day:'numeric'}),
    icon:renderIcon,status:value=>tr(`longTerm.${value}`),changed:()=>renderWeeklyWorkspace(),
    openMonth:key=>{syncJournalMonthOptions();$('#journalMonthFilter').value=key;setJournalMode('months');switchToView('timeline');},
    hairlineEmpty: hairlineEmptyMarkup,
    hydrateHairline: scope => hydrateHairlineMounts(scope || document),
  });
}
