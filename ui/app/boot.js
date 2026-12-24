// Moved from ui/legacy/25-navigation-boot.js (the old public/app.js).
let isLocalPreview;
let lastShownView = "";

let pendingReviewScatterFocus = "";

export function switchToView(view) {
  if (view === "insights" && !hostedCloudMode) return Promise.resolve();
  if (!NAV_PAGES.includes(view) && view !== "habits") return Promise.resolve();
  const previous = lastShownView || document.body.dataset.activeView || "";
  const apply = () => {
    // Scroll while the old page is still laid out: after the class toggles below, reading
    // scrollY / scrolling would force a full style+layout pass in the middle of the switch.
    if (view !== previous && window.scrollY !== 0) window.scrollTo({ top: 0, behavior: "instant" });
    window.LifeLedgerShell.setView(view);
    $$(".view").forEach(section => section.classList.toggle("active", section.id === view + "View"));
    // entrance stagger only right after switching (re-renders inside a page must not replay it)
    const entering = $(`#${view}View`);
    if (entering && !entering.classList.contains("is-entering")) {
      entering.classList.add("is-entering");
      setTimeout(() => entering.classList.remove("is-entering"), 900);
    }
    document.body.dataset.activeView = view;
    lastShownView = view;
    if (view === "week") renderWeeklyWorkspace();
    if (view === "longrange") renderLongRange();
    if (view === "insights") renderInsights();
    if (view === "timeline") void renderTimeline();
    if (view === "review") renderReview();
    if (view === "habits") renderHabitSettings();
    if (view === "ledger") renderLedger();
  };
  // Instant cut like native Mac sidebar apps: the whole-page view transition snapshotted the
  // outgoing page, costing ~0.9 s leaving Insights on a 5K display (measured in system WKWebView).
  apply();
  return Promise.resolve();
}

export function applyPortedPageLanguage() {
  $$("[data-analytics-window]").forEach(button => { button.textContent = tr(`review.window${button.dataset.analyticsWindow}`); });
setAria("#insightViewSwitch", languageText("报表视图", "Report view", "Berichtansicht"));
setAria("#analyticsPeriod", tr("review.windowAria"));


setPlaceholder('#habitInspectorForm input[name="name"]', tr("dialog.namePlaceholder"));
setText("#timelineKicker", tr("timeline.kicker"));
setText("#timelineTitle", tr("timeline.title"));
setText("#timelineDescription", tr("timeline.description"));
setAria("#timelinePreviousMonth", tr("timeline.previous"));
setAria("#timelineNextMonth", tr("timeline.next"));
setAria("#previousWorkspaceWeek", tr("week.previous"));
setAria("#nextWorkspaceWeek", tr("week.next"));
setAria("#goalHorizonSwitch", languageText("目标周期", "Goal horizon", "Zielhorizont"));
setText("#inspectorWeekHeading", languageText("周复盘", "Weekly reflection", "Wochenreflexion"));
setPlaceholder("#weeklyOutputText", tr("week.outputPlaceholder"));

setText("#weekCompletedTitle", languageText('周日历', 'Week calendar', 'Wochenkalender'));
}

export function bootApplication() {
  // Desktop workspace layout of the approved pages (same breakpoint as 858ede8).
  const workspaceMedia = window.matchMedia("(min-width: 761px)");
  const syncWorkspace = () => document.documentElement.toggleAttribute("data-workspace", workspaceMedia.matches);
  workspaceMedia.addEventListener("change", syncWorkspace); syncWorkspace();
  maybeApplyDemoWorkspace();
  maybeRealignDemoInsights();
  maybeClipDemoLedgerFuture();
  initFocusTimer();
  bindEvents();
  initVoiceReflection();
  initDeviceProfile();
  initPhotoMemories();
  bindPointerMotion();
  renderAll();
  armReminderClock();
  initializeCloudSync();
}
export async function initializeCloudSync() {
  if (!cloudMode) {
    setSaveMode("", tr("save.localPreview"));
    return;
  }
  if (cloudProvider === "cloudbase") {
    try {
      await cloudBaseAdapter.initialize();
      const login = await refreshCloudBaseAccount();
      if (!login?.user) {
        markAuthExpired();
        return;
      }
    } catch (error) {
      console.warn("CloudBase initialization failed", error);
      setSaveMode("", tr("save.networkRetry"));
      return;
    }
  }
  await pullCloudState();
  await initializeGoogleCalendar();
  const calendarResult = new URLSearchParams(location.search).get("calendar");
  if (calendarResult) {
    const url = new URL(location.href);
    url.searchParams.delete("calendar");
    history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    if (calendarResult === "connected" && googleCalendar.connected) {
      showToast(tr("calendarSync.connected"));
      void openGoogleCalendarSettings();
    } else if (calendarResult === "denied") {
      showToast(tr("calendarSync.error"));
    }
  }
}
// Local preview (localhost): no service worker, so every open shows the files on disk.
// An old worker left from an earlier preview is removed and the page reloads once by itself.
// Same as Vite/vite-plugin-pwa: the worker only runs on the deployed site.


// Monthly reflection grows with its text instead of scrolling inside a small box (user 10/27).
export function fitReviewText() {
  const field = $("#reviewText");
  // Class check, not offsetParent: called mid-switch, a layout read here forced a full pass.
  if (!field || !field.closest(".view.active")) return;
  const previousHeight = field.style.height;
  field.style.height = "auto";
  window.LifeLedgerInteraction.afterRender(() => {
    if (!field.isConnected) return;
    if (!field.offsetParent) return () => { field.style.height = previousHeight; };
    const height = field.scrollHeight + 2;
    return () => { field.style.height = `${height}px`; };
  }, "fitReviewText");
}

export function init() {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => bootApplication());
  else bootApplication();
  if (location.protocol === "file:") {
    $$('[data-install-app]').forEach(button => { button.hidden = true; });
  }
  isLocalPreview = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if ("serviceWorker" in navigator && isLocalPreview) {
    navigator.serviceWorker.getRegistrations().then(async regs => {
      if (!regs.length) return;
      await Promise.all(regs.map(r => r.unregister()));
      if (window.caches) await Promise.all((await caches.keys()).map(k => caches.delete(k)));
      if (navigator.serviceWorker.controller) reloadAfterSave();
    });
  }
  if (!__LL_OFFLINE__ && "serviceWorker" in navigator && location.protocol !== "file:" && !window.__TAURI__ && !isLocalPreview) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
        .then(registration => registration.update())
        .catch(error => console.warn("Service worker registration failed", error));
    });
  }
}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { switchToView, applyPortedPageLanguage, bootApplication, initializeCloudSync, fitReviewText };
export const variables = {
  isLocalPreview: [() => isLocalPreview, value => { isLocalPreview = value; }],
  lastShownView: [() => lastShownView, value => { lastShownView = value; }],
  pendingReviewScatterFocus: [() => pendingReviewScatterFocus, value => { pendingReviewScatterFocus = value; }]
};
