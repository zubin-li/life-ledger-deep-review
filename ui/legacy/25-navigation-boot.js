
var lastShownView = "";
var pendingReviewScatterFocus = "";
function switchToView(view) {
  if (view === "insights" && !hostedCloudMode) return Promise.resolve();
  const button = $(`.nav-item[data-view="${view}"]`);
  pulseNavItemPress(button);
  pulseShellNav(view);
  if (!button) return Promise.resolve();
  const previous = lastShownView || document.body.dataset.activeView || "";
  const apply = () => {
    // Scroll while the old page is still laid out: after the class toggles below, reading
    // scrollY / scrolling would force a full style+layout pass in the middle of the switch.
    if (view !== previous && window.scrollY !== 0) window.scrollTo({ top: 0, behavior: "instant" });
    $$(".nav-item").forEach(item => {
      const active = item.dataset.view ? item.dataset.view === view : !!$(`.nav-item[data-view="${view}"][data-nav-more]`);
      item.classList.toggle("active", active);
      if (active) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    $$(".view").forEach(section => section.classList.toggle("active", section.id === view + "View"));
    // entrance stagger only right after switching (re-renders inside a page must not replay it)
    const entering = $(`#${view}View`);
    if (entering && !entering.classList.contains("is-entering")) {
      entering.classList.add("is-entering");
      setTimeout(() => entering.classList.remove("is-entering"), 900);
    }
    document.body.dataset.activeView = view;
    lastShownView = view;
    $("#viewTitle").textContent = tr(`viewTitles.${view}`);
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

function applyPortedPageLanguage() {
  $$("[data-analytics-window]").forEach(button => { button.textContent = tr(`review.window${button.dataset.analyticsWindow}`); });
setText("#journalModeWeeks", languageText("周度", "Weekly", "Wöchentlich"));
setText("#journalModeTimeline", languageText("日度", "Daily", "Täglich"));
setText("#journalModeMonths", languageText("月度", "Monthly", "Monatlich"));
setText("#journalModePhotos", languageText("照片", "Photos", "Fotos"));
setText("#journalModeCalendar", languageText("日历", "Calendar", "Kalender"));
setText("#insightViewTrend", tr("review.viewTrend"));
setText("#insightViewHeatmap", tr("review.viewCalendar"));
setText("#insightViewHabits", tr("review.viewHabits"));
setAria("#insightViewSwitch", languageText("报表视图", "Report view", "Berichtansicht"));
setPlaceholder("#journalQuickNote", languageText("这一天想记下什么？", "Any thoughts for this day?", "Was möchtest du zu diesem Tag notieren?"));
setAria("#journalComposerLabel", languageText("日志", "Note", "Notiz"));
setText("#journalComposerSave", languageText("保存", "Save", "Speichern"));
setAria("#journalModeSwitch", languageText("时间轴内容", "Timeline content", "Zeitleisteninhalt"));
setText("#journalScrollTitle", tr("viewTitles.timeline"));
setText("#insightsScrollTitle", tr("viewTitles.review"));
setText("#habitsScrollTitle", tr("viewTitles.habits"));
setText("#ledgerScrollTitle", tr("viewTitles.ledger"));
setText("#insightsPageTitle", tr("viewTitles.insights"));
setAria("#analyticsPeriod", tr("review.windowAria"));
setText("#habitColName", tr("habits.colName"));
setText("#habitColTarget", tr("habits.colTarget"));
setText("#habitColActive", tr("habits.colActive"));


setText("#habitInspectorBasicsLegend", languageText("基础", "Basics", "Grundlagen"));
setText("#habitInspectorTrackingLegend", languageText("追踪", "Tracking", "Tracking"));
setText("#habitInspectorScheduleLegend", languageText("计划", "Schedule", "Rhythmus"));
setText("#habitInspectorActiveLabel", tr("habits.active"));
setText("#habitInspectorCountsLabel", languageText("计入分数", "Counts toward score", "Zählt zur Wertung"));
setText("#habitInspectorEffectiveDateLabel", tr("dialog.effectiveDate"));
setPlaceholder('#habitInspectorForm input[name="name"]', tr("dialog.namePlaceholder"));
setText("#timelineKicker", tr("timeline.kicker"));
setText("#timelineTitle", tr("timeline.title"));
setText("#timelineDescription", tr("timeline.description"));
setAria("#timelinePreviousMonth", tr("timeline.previous"));
setAria("#timelineNextMonth", tr("timeline.next"));
setText("#weeklyWorkspaceTitle", tr("week.title"));
setAria("#previousWorkspaceWeek", tr("week.previous"));
setAria("#nextWorkspaceWeek", tr("week.next"));
setAria("#goalHorizonSwitch", languageText("目标周期", "Goal horizon", "Zielhorizont"));
setText("#longTermKicker", tr("longTerm.kicker"));
setText("#longTermTitle", tr("longTerm.title"));
setText("#longTermDescription", tr("longTerm.description"));
setText("#addLongTermGoal b", tr("longTerm.add"));
setText("#inspectorWeekHeading", languageText("周复盘", "Weekly reflection", "Wochenreflexion"));
setText("#inspectorWeekAutosave", tr("review.autosaved"));
setPlaceholder("#weeklyOutputText", tr("week.outputPlaceholder"));
setText("#analyticsMetricLabel", tr("review.selectMetrics"));
setText("#addPeriodTarget", tr("review.addMetric"));
setAria("#analyticsChartMode", tr("review.chartType"));

setText("#addHabitButton", tr("habits.add"));
setText("#weekCompletedKicker", languageText("本周进展", "THIS WEEK", "DIESE WOCHE"));
setText("#weekCompletedTitle", languageText('周日历', 'Week calendar', 'Wochenkalender'));
setText("#weekInsightsKicker", languageText("数据洞察", "PROGRESS", "FORTSCHRITT"));
setText("#weekInsightsTitle", tr("modules.insights"));
setText("#weekGoalsKicker", languageText("目标与焦点", "FOCUS & TARGETS", "FOKUS & ZIELE"));
setText("#weekReviewKicker", languageText("深度复盘", "DEEP REVIEW", "TIEFER RÜCKBLICK"));
setText("#weekRateLabel", tr("week.completionRate"));
setText("#weekBestDayLabel", tr("week.bestDay"));
setText("#weekStreakLabel", tr("week.streak"));
setText("#weekFocusMinutesLabel", tr("week.focusTime"));
setText("#weekSpendingLabel", tr("week.spending"));
}

function bootApplication() {
  // Desktop workspace layout of the approved pages (same breakpoint as 858ede8).
  const workspaceMedia = window.matchMedia("(min-width: 761px)");
  const syncWorkspace = () => document.documentElement.toggleAttribute("data-workspace", workspaceMedia.matches);
  workspaceMedia.addEventListener("change", syncWorkspace); syncWorkspace();
  maybeApplyDemoWorkspace();
  maybeRealignDemoInsights();
  maybeClipDemoLedgerFuture();
  syncExportButtonPlacement();
  syncMobileToolbar();
  initSelects();
  initFocusTimer();
  bindEvents();
  initVoiceReflection();
  initJournalTools();
  initDeviceProfile();
  initQuoteSettings();
  initNavOrderSettings();
  initPhotoMemories();
  bindPointerMotion();
  renderAll();
  armReminderClock();
  initializeCloudSync();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => bootApplication());
else bootApplication();
if (location.protocol === "file:") {
  $$('[data-install-app]').forEach(button => { button.hidden = true; });
}
async function initializeCloudSync() {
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
const isLocalPreview = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if ("serviceWorker" in navigator && isLocalPreview) {
  navigator.serviceWorker.getRegistrations().then(async regs => {
    if (!regs.length) return;
    await Promise.all(regs.map(r => r.unregister()));
    if (window.caches) await Promise.all((await caches.keys()).map(k => caches.delete(k)));
    if (navigator.serviceWorker.controller) reloadAfterSave();
  });
}
if ("serviceWorker" in navigator && location.protocol !== "file:" && !window.__TAURI__ && !isLocalPreview) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
      .then(registration => registration.update())
      .catch(error => console.warn("Service worker registration failed", error));
  });
}

// Monthly reflection grows with its text instead of scrolling inside a small box (user 10/27).
function fitReviewText() {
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
