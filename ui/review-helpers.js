// Review-page helpers: month dates and daily rows for the wellness charts, the scatter-plot tooltips and
// keyboard walk, the "jump to chart" chips that follow scrolling, number roll motion, and the review⇄ledger
// month links. Used by ui/views/Review*.jsx, HabitLibrary.jsx and the ledger page bridge.
import { pageState } from "./page.js";
import { readData } from "./data-store.js";
import { countsTowardDaily, versionFor, parseDate, isoDate, monthKey, focusSessionMinutes } from "../core/model.js";
import { tr } from "./i18n.js";
import { spotlightReviewScatterSection } from "./page-render.js";
import { switchToView } from "./boot.js";
import { getLog, dailyHabits, focusSessionsBetween } from "./habit-model.js";
import { formatLocalizedDate } from "./week-journal.js";
import { effectiveDemoTodayIso } from "./demo.js";
import { animateBarWidthFills, rollPanelTextValues } from "./review-bars.js";
import { afterRender, retarget, rollText } from "./motion.js";
import { ledgerReady, openToMonth } from "./ledger-ui.jsx";

export function rollInsightMetricValues(container, selector, storageKey) {
  if (!container) return;
  container.querySelectorAll(selector).forEach((el, index) => {
    const next = el.textContent?.trim() || "";
    const key = `${storageKey}-${index}`;
    const prev = container.dataset[key] || "";
    if (prev && prev !== next) rollText(el, next, prev);
    container.dataset[key] = next;
  });
}

export function rollHabitLibraryOverview() {
  const host = document.querySelector("#habitLibraryOverview");
  if (!host) return;
  host.querySelectorAll(".habit-overview-stat").forEach((el, index) => {
    const next = el.textContent.trim();
    const key = `stat-${index}`;
    const prev = host.dataset[key] || "";
    if (prev && prev !== next) rollText(el, next, prev);
    host.dataset[key] = next;
  });
}

export function pulseReviewHabitCompareMotion() {
  const compare = document.querySelector("#reviewHabitCompare");
  if (!compare) return;
  compare.querySelectorAll("tbody tr").forEach((row, index) => row.style.setProperty("--spark-row-i", String(index)));
  animateBarWidthFills(compare);
  retarget(compare);
  const weekdayPanel = compare.querySelector(".insight-weekday-panel .rv-weekdays")
    || compare.querySelector(".analytics-bars:last-of-type");
  retarget(weekdayPanel);
  rollPanelTextValues(weekdayPanel || compare, "strong, .analytics-bar-row span", "rvWd", rollText);
  rollPanelTextValues(compare, ".rv-bar + b, .analytics-bar-row span", "rvPct", rollText);
}

export function pulseReviewInsightMotion() {
  const metrics = document.querySelector("#reviewInsights")?.querySelector(".rv-metrics");
  retarget(metrics);
  const title = document.querySelector("#reviewTitle");
  if (title?.dataset.rvMonthPulse === "1") {
    delete title.dataset.rvMonthPulse;
    retarget(title);
  }
  requestAnimationFrame(() => pulseReviewHabitCompareMotion());
}

export function disconnectReviewScatterJumpSpy(host) {
  host?._reviewJumpSpy?.disconnect?.();
  if (host?._reviewJumpSpyScroll) window.removeEventListener("scroll", host._reviewJumpSpyScroll);
  if (host) {
    host._reviewJumpSpy = null;
    host._reviewJumpSpyScroll = null;
  }
}

export function hideReviewScatterTip(host) {
  if (host) host._scatterTipVersion = (host._scatterTipVersion || 0) + 1;
  const tip = host?.querySelector(".review-scatter-tip");
  if (tip) {
    tip.hidden = true;
    tip.setAttribute("aria-hidden", "true");
  }
  host?.querySelectorAll(".review-scatter-dot-hit.is-active").forEach(el => el.classList.remove("is-active"));
}

export function bindReviewScatterDotTips(host) {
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
    afterRender(() => {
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

// The chip that was tapped stays lit until the user scrolls, or its section was on screen and has left it (dragging
// the scroll bar and screen readers send no event of their own).
let jump = null; // { id, ym, seen }
export const chartsPending = () => !!document.querySelector(".review-scatter-grid.is-scatter-pending");
const onScreen = section => {
  const rect = section.getBoundingClientRect();
  return rect.bottom > 0 && rect.top < window.innerHeight;
};
export function holdReviewJump(id) {
  const section = document.getElementById(id);
  jump = { id, ym: monthKey(pageState.cursor), seen: !!section && !chartsPending() && onScreen(section) };
}
// Also forgets a jump that still waits for the charts: nobody is pulled back after scrolling on.
export function releaseReviewJump() {
  jump = null;
  pageState.pendingReviewScatterFocus = "";
}
// A tap on a chip releases, too; its click then holds again.
for (const type of ["wheel", "keydown", "pointerdown"]) globalThis.addEventListener?.(type, releaseReviewJump, { capture: true, passive: true });

function heldSection(sections) {
  const section = jump && jump.ym === monthKey(pageState.cursor) && sections.find(sec => sec.id === jump.id);
  if (!section) return jump = null;
  if (chartsPending()) return jump.id;
  if (onScreen(section)) jump.seen = true;
  else if (jump.seen) jump = null;
  return jump?.id;
}

export function bindReviewScatterJumpSpy(panel) {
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
    afterRender(() => {
      if (!panel.isConnected) return;
      const id = heldSection(sections) || pickSectionByViewport();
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

export function scrollToLedgerRecurringDue() {
  ledgerReady().then(() => requestAnimationFrame(() => {
    const reduced = document.documentElement.classList.contains("motion-reduced");
    document.querySelector(".ledger-recurring-due")?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "nearest",
    });
  }));
}

/** ISO dates in `YYYY-MM` for ledger/review wellness rows (past months whole; current month through today). */
export function ledgerViewMonthDates(ym) {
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

export function buildLedgerMonthDailyRows(ym) {
  const L = globalThis.LifeLedgerLedger;
  const data = readData();
  if (!L || !data.ledger?.transactions?.length) return null;
  const ledger = L.readNormalized(data.ledger, { lang: pageState.currentLang });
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

export function openReviewScatterForMonth(ym, scatterId) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || "")) || !scatterId) return;
  const [y, m] = ym.split("-").map(Number);
  pageState.cursor = new Date(y, m - 1, 15, 12);
  pageState.pendingReviewScatterFocus = scatterId;
  void switchToView("review");
}

// (globalThis: this module also runs in node when tests pre-render the page)
globalThis.addEventListener?.("money-open-analysis", event => {
  const ym = event.detail?.month;
  if (!/^\d{4}-\d{2}$/.test(ym || "")) return;
  const [year, month] = ym.split("-").map(Number);
  pageState.cursor = new Date(year, month - 1, 15, 12);
  switchToView("review");
});

export function openLedgerForReviewMonth(ym) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || ""))) return;
  openToMonth(ym, { scrollToList: false, pulseMonth: true });
  switchToView("ledger");
}

export function tryFocusPendingReviewScatter() {
  if (!pageState.pendingReviewScatterFocus || chartsPending()) return;
  const scatterId = pageState.pendingReviewScatterFocus;
  const target = document.getElementById(scatterId);
  if (!target) return;
  pageState.pendingReviewScatterFocus = "";
  holdReviewJump(scatterId);
  const reduced = document.documentElement.classList.contains("motion-reduced");
  spotlightReviewScatterSection(target);
  target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  target?.focus?.({ preventScroll: true });
}

export function runWhenIdle(fn, { timeout = 120 } = {}) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(() => fn(), { timeout });
  else requestAnimationFrame(() => requestAnimationFrame(() => fn()));
}

// The elapsed days of a calendar month (whole month when it is over, nothing when it has not started).
export function reviewMonthDates(date) {
  const year = date.getFullYear(), month = date.getMonth(), today = effectiveDemoTodayIso();
  return Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => isoDate(new Date(year, month, i + 1, 12))).filter(d => d <= today);
}

export function reportRangeSentence(dates) {
  if (!dates.length) return "";
  const label = value => formatLocalizedDate(parseDate(value), { day: "numeric", month: "short" });
  const start = label(dates[0]);
  const end = label(dates[dates.length - 1]);
  return start === end ? start : `${start} ${tr("review.rangeTo")} ${end}`;
}

export function insightDailyModel(dates) {
  const data = readData();
  return globalThis.LifeLedgerAnalytics.dailySummary(dates,data.habits,data.logs,(habit,date)=>Boolean(versionFor(habit,date)) && countsTowardDaily(habit,date));
}

