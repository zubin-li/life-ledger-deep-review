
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
  renderReviewCalendar();
  $$("#insightViewSwitch [data-insight-view]").forEach(button => {
    const active = button.dataset.insightView === insightView;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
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

function runWhenIdle(fn, { timeout = 120 } = {}) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(() => fn(), { timeout });
  else requestAnimationFrame(() => requestAnimationFrame(() => fn()));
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

function renderReviewCalendar() {
  if ($("#reviewView")?.dataset.insightView !== "heatmap") return;
  const dates = analyticsDates();
  const heatmap = $("#reviewHeatmap");
  if (heatmap) heatmap.innerHTML = slotTotals(dates).eligible ? renderConsistencyHeatmap(dates) : "";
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

function renderInsights() {
  window.LifeLedgerInsights?.render({
    state: () => state, save: () => saveState(), text: languageText, escape: escapeHtml,
    toast: showToast, changed: () => window.LifeLedgerViews.render("weekInsights"), lang: dateLocale, currentWeek: () => isoWeekKey(new Date()),
    // same rule as the photo wall: cloud edition → R2, everything else → this device
    cloud: () => !window.LifeLedgerStorageSuffix && cloudMode && cloudProvider === "cloudflare", ns: () => window.LifeLedgerStorageSuffix || "",
  });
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
