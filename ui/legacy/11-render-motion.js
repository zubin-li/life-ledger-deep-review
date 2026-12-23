
function renderAll() {
  applyLanguage();
  applyPortedPageLanguage();
  renderDemoNotice();
  $("#yearSelect").value = cursor.getFullYear();
  $("#monthSelect").value = cursor.getMonth();
  renderToday();
  updateDailyToolControls(dailyToolPage);
  renderFocusOverview();
  renderCalendar();
  // Only the page on screen is redrawn; switchToView() redraws a page when it is opened
  // (a mood click used to rebuild Week + Review too: 62 ms, 340 ms at 4x CPU throttle, 2026-12-22).
  const view = document.body.dataset.activeView || "today";
  if (view === "week") renderWeeklyWorkspace();
  if (view === "review") renderReview();
  if (view === "habits") renderHabitSettings();
  if (document.body.dataset.activeView === "longrange") renderLongRange();
  if (document.body.dataset.activeView === "ledger") renderLedger();
  if ($("#timelineView")?.classList.contains("active")) void renderTimeline();
  decorateMotionSurfaces();
  globalThis.LifeLedgerUI?.notify({ changed: true });
  window.dispatchEvent(new Event("life-ledger-rendered"));
}

// Today's card motion (pointer glow, hover lift / tilt) on every page (user 10/21).
const motionSurfaceSelector = ".hero-card, .mood-card, .habit-card, .daily-goals-card, .calendar-card, .panel, .weekly-goals-panel, .weekly-writing-panel, .score-card, .setting-row, " +
  "#weekView .module-card, .week-calendar-day, .week-insight-card, .horizon-phase-card, .horizon-goal, .horizon-monthly, .horizon-note, .feed-paper, " +
  "#reviewView .insight-metrics > article, #reviewView .insight-observations > article, .review-trend-chart, .insight-habit-panel, .insight-weekday-panel, .insight-period-habits, .review-narrative, .habit-management-editor";
const tiltSurfaceSelector = ".mood-card, .habit-card, .daily-goals-card, .score-card, .setting-row, .week-insight-card, .horizon-goal, #reviewView .insight-metrics > article";
function motionAllowed() {
  return matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}
// Pages render their cards later (long-range, timeline feed, habit settings): decorate whatever appears.
let motionObserver = null;
function decorateMotionSurfaces() {
  if (!motionAllowed()) return;
  if (!motionObserver && document.querySelector(".main-content")) {
    let queued = 0;
    motionObserver = new MutationObserver(mutations => { if (mutations.every(m => m.target.closest?.("[data-react-owned]"))) return; if (!queued) queued = requestAnimationFrame(() => { queued = 0; decorateMotionSurfaces(); }); });
    motionObserver.observe(document.querySelector(".main-content"), { childList: true, subtree: true });
  }
  $$(motionSurfaceSelector).forEach(surface => {
    if (surface.closest("[data-react-owned]")) return;
    surface.classList.add("apple-interactive");
    if (surface.matches(tiltSurfaceSelector)) surface.classList.add("apple-tilt");
    if (!surface.querySelector(":scope > .pointer-aura")) {
      const aura = document.createElement("span");
      aura.className = "pointer-aura";
      aura.setAttribute("aria-hidden", "true");
      surface.prepend(aura);
    }
  });
}
function bindPointerMotion() {
  if (!motionAllowed()) return;
  let pendingFrame = 0;
  let pointerEvent = null;
  document.addEventListener("pointermove", event => {
    const surface = event.target.closest?.(motionSurfaceSelector);
    if (!surface) return;
    pointerEvent = { surface, clientX: event.clientX, clientY: event.clientY };
    if (pendingFrame) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      if (!pointerEvent) return;
      const { surface: activeSurface, clientX, clientY } = pointerEvent;
      const rect = activeSurface.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
      // Only the aura reads the pointer position; setting it on the surface made WebKit
      // restyle the whole card subtree (tables included) on every mouse move.
      const aura = activeSurface.querySelector(":scope > .pointer-aura");
      if (aura) {
        aura.style.setProperty("--pointer-x", `${x}px`);
        aura.style.setProperty("--pointer-y", `${y}px`);
      }
      if (activeSurface.matches(tiltSurfaceSelector)) {
        activeSurface.style.setProperty("--tilt-x", `${((rect.height / 2 - y) / rect.height * 2.2).toFixed(2)}deg`);
        activeSurface.style.setProperty("--tilt-y", `${((x - rect.width / 2) / rect.width * 2.2).toFixed(2)}deg`);
      }
    });
  }, { passive: true });
  document.addEventListener("pointerout", event => {
    const surface = event.target.closest?.(motionSurfaceSelector);
    if (!surface || surface.contains(event.relatedTarget)) return;
    surface.style.setProperty("--tilt-x", "0deg");
    surface.style.setProperty("--tilt-y", "0deg");
  }, { passive: true });
}

function autoGrowTextarea(textarea) {
  if (!textarea) return;
  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;
}

let weekRevision = 0;
function renderWeeklyWorkspace() {
  weekRevision++;
  globalThis.LifeLedgerUI?.notify();
}

function pulseWeekWorkspaceMotion() {
  const retarget = window.LifeLedgerInteraction?.retarget;
  const header = $("#weekView .week-page-header");
  retarget?.(header);
  $("#weekView")?.querySelectorAll(".module-card").forEach((card, index) => {
    card.style.setProperty("--module-i", String(index));
    retarget?.(card);
  });
}

function pulseModalDialog(dialog) {
  if (!dialog || document.documentElement.classList.contains("motion-reduced")) return;
  window.LifeLedgerInteraction.restartClass(dialog, "is-modal-enter", 520);
}

let lastBackupTab = "";

function pulseBackupTabSwitch(selected) {
  const panel = $(`[data-backup-panel="${selected}"]`);
  window.LifeLedgerInteraction?.retarget?.(panel);
  const tabs = $(".backup-tabs");
  if (!tabs || document.documentElement.classList.contains("motion-reduced")) return;
  window.LifeLedgerInteraction.restartClass(tabs, "is-tab-switch", 440);
}

function pulseNavItemPress(button) {
  LifeLedgerInteraction?.pressBump?.(button, "is-nav-press");
}

function pulseShellNav(view) {
  if (!lastShownView || view === lastShownView) return;
  const title = $("#viewTitle");
  if (title) {
    window.LifeLedgerInteraction.restartClass(title, "is-view-switch", 520);
  }
  const nav = $(`.nav-item[data-view="${view}"]`);
  if (nav) {
    window.LifeLedgerInteraction.restartClass(nav, "is-landing", 480);
  }
}

function spotlightReviewScatterSection(section) {
  if (!section) return;
  const reduced = document.documentElement.classList.contains("motion-reduced");
  section.classList.remove(reduced ? "is-scatter-spotlight" : "is-scatter-spotlight-static");
  window.LifeLedgerInteraction.restartClass(section, reduced ? "is-scatter-spotlight-static" : "is-scatter-spotlight", reduced ? 1400 : 720);
}
