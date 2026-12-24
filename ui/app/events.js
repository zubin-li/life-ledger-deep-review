// Moved from ui/legacy/21-events.js (the old public/app.js).
const WEEK_COLLAPSE_KEY = "life-ledger-week-collapsed";

export function readWeekCollapsed() {
  try { const ids = JSON.parse(localStorage.getItem(WEEK_COLLAPSE_KEY) || "[]"); return Array.isArray(ids) ? ids : []; } catch { return []; }
}
export function applyWeekCollapse(card, collapsed) {
  card.classList.toggle("is-collapsed", collapsed);
  const toggle = card.querySelector(".module-collapse-toggle"), body = card.querySelector(".module-body");
  toggle?.setAttribute("aria-expanded", String(!collapsed));
  toggle?.setAttribute("aria-label", collapsed ? languageText("展开", "Expand", "Ausklappen") : languageText("收起", "Collapse", "Einklappen"));
  if (body) body.hidden = collapsed;
}
// Applies the remembered collapsed Week modules (start-up, and after a restore brought other preferences).
export function syncWeekCollapseState() {
  const ids = readWeekCollapsed();
  $$("#weekView .module-card[data-module]").forEach(card => applyWeekCollapse(card, ids.includes(card.dataset.module)));
}

export function bindEvents() {
  $('#journalMonthFilter').addEventListener('change',()=>{journalVisibleCount=24;pulseJournalFeedFilter();void renderTimeline();});
  $('#journalAllMonths').addEventListener('click',()=>{$('#journalMonthFilter').value='';journalVisibleCount=24;pulseJournalFeedFilter();void renderTimeline();});
  $('#journalLoadMore').addEventListener('click',()=>{journalFeedRevealFrom=journalVisibleCount;journalVisibleCount+=24;void renderTimeline();});

    $$("[data-analytics-window]").forEach(button => button.addEventListener("click", () => {
    const next = Number(button.dataset.analyticsWindow);
    if (![7, 30, 90].includes(next) || next === analyticsWindow) return;
    analyticsWindow = next;
    $$("[data-analytics-window]").forEach(item => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderReview();
  }));
  // Week module collapse (from 858ede8 modules.js): body hides, chevron turns, choice is remembered.
  syncWeekCollapseState();
  $("#weekView")?.addEventListener("click", event => {
    const toggle = event.target.closest(".module-collapse-toggle"), card = toggle?.closest(".module-card[data-module]");
    if (!card) return;
    event.preventDefault();
    const collapsed = !card.classList.contains("is-collapsed");
    applyWeekCollapse(card, collapsed);
    if (!collapsed) { const body = card.querySelector(".module-body"); window.LifeLedgerInteraction.restartClass(body, "module-open"); }
    const ids = readWeekCollapsed();
    try { localStorage.setItem(WEEK_COLLAPSE_KEY, JSON.stringify(collapsed ? [...new Set([...ids, card.dataset.module])] : ids.filter(id => id !== card.dataset.module))); } catch {}
  });
  $('#weekCalendarConnect').addEventListener('click',openGoogleCalendarSettings);

  systemTheme.addEventListener("change", () => { if (themeChoice === "system") applyTheme(); });
  $("#timelinePreviousMonth").addEventListener("click", () => { timelineCursor.setMonth(timelineCursor.getMonth() - 1); void renderTimeline(); });
  $("#timelineNextMonth").addEventListener("click", () => { timelineCursor.setMonth(timelineCursor.getMonth() + 1); void renderTimeline(); });
  initSettingsDialog();
  $$("#drawerMood button").forEach(b => b.addEventListener("click", () => setMood(selectedDate, b.dataset.mood, true, b)));
  $("#drawerMoodReason").addEventListener("click", () => {
    const log = getLog(selectedDate);
    if (log.mood) openMoodReasonDialog(selectedDate, log.mood);
  });
  $("#drawerMemoryEdit").addEventListener("click", () => {
    const mood = getLog(selectedDate).mood;
    if (mood) openMoodReasonDialog(selectedDate, mood);
  });
  $$(".close-day-plan").forEach(button => button.addEventListener("click", () => $("#dayPlanDialog").close()));
  $("#dayPlanDialog").addEventListener("cancel", event => { event.preventDefault(); $("#dayPlanDialog").close(); });
  $("#calendarConnectionButton").addEventListener("click", openGoogleCalendarSettings);
  $("#calendarConnectButton").addEventListener("click", connectGoogleCalendar);
  $("#calendarAddAccountButton").addEventListener("click", connectGoogleCalendar);
  $("#calendarRefreshButton").addEventListener("click", refreshGoogleCalendar);
  $("#calendarPreferencesSave").addEventListener("click", saveGoogleCalendarPreferences);
  $$(".close-calendar-settings").forEach(button => button.addEventListener("click", () => $("#calendarSettingsDialog").close()));
  $("#calendarSettingsDialog").addEventListener("cancel", event => { event.preventDefault(); $("#calendarSettingsDialog").close(); });
  $("#closeDrawer").addEventListener("click", closeDrawer); $("#drawerBackdrop").addEventListener("click", closeDrawer);
  $("#dayNote").addEventListener("input", event => {
    if (isFutureDate(selectedDate)) return;
    state.logs[selectedDate] = { ...getLog(selectedDate), note: event.target.value }; saveState();
    $("#saveState").textContent = tr("drawer.saved"); clearTimeout(bindEvents.saveTimer);
    bindEvents.saveTimer = setTimeout(() => $("#saveState").textContent = tr("drawer.saveIdle"), 1300);
  });
  $("#completeDay").addEventListener("click", () => { closeDrawer(); renderAll(); showToast(tr("drawer.completeToast")); });
  // "Longer term" opens the long-range page; "This week" is the pane already shown.
  $('[data-goal-horizon="long"]').addEventListener("click", openLongTermWorkspace);
  $("#cloudAccountButton").addEventListener("click", openCloudBaseAuth);
  $$(".close-cloudbase-auth").forEach(button => button.addEventListener("click", () => $("#cloudbaseAuthDialog").close()));
  $("#cloudbaseSendCode").addEventListener("click", async () => {
    const email = $("#cloudbaseEmail").value.trim();
    if (!email || !$("#cloudbaseEmail").checkValidity()) {
      $("#cloudbaseEmail").reportValidity();
      return;
    }
    const button = $("#cloudbaseSendCode");
    button.disabled = true;
    button.textContent = tr("cloudbase.sending");
    setCloudBaseAuthStatus();
    try {
      await cloudBaseAdapter.sendEmailCode(email);
      setCloudBaseAuthStatus(tr("cloudbase.sent"));
      $("#cloudbaseCode").focus();
    } catch (error) {
      console.warn("CloudBase verification request failed", error);
      setCloudBaseAuthStatus(error?.message || tr("cloudbase.error"), true);
    } finally {
      button.disabled = false;
      button.textContent = tr("cloudbase.send");
    }
  });
  $("#cloudbaseAuthForm").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("#cloudbaseAuthConfirm");
    button.disabled = true;
    button.textContent = tr("cloudbase.signingIn");
    setCloudBaseAuthStatus();
    try {
      await cloudBaseAdapter.signInWithEmailCode($("#cloudbaseEmail").value, $("#cloudbaseCode").value);
      coreCloud.setAuthExpired(false);
      await refreshCloudBaseAccount();
      setCloudBaseAuthStatus(tr("cloudbase.connected"));
      const pullResult = await pullCloudState();
      if (pullResult?.outcome === "auth") markAuthExpired();
      setTimeout(() => $("#cloudbaseAuthDialog").close(), 450);
    } catch (error) {
      console.warn("CloudBase sign-in failed", error);
      setCloudBaseAuthStatus(error?.message || tr("cloudbase.error"), true);
    } finally {
      button.disabled = false;
      button.textContent = tr("cloudbase.confirm");
    }
  });
  $("#cloudbaseSignOut").addEventListener("click", async () => {
    await cloudBaseAdapter.signOut();
    cloudBaseLoginState = null;
    markAuthExpired();
    $("#cloudbaseSignOut").hidden = true;
    setCloudBaseAuthStatus(tr("cloudbase.signedOut"));
  });
  $("#habitReminderCard").addEventListener("click", openReminderDialog);
  $$(".close-reminder-dialog").forEach(button => button.addEventListener("click", () => $("#reminderDialog").close()));
  $("#testReminderButton").addEventListener("click", async () => {
    const permission = await requestNotificationPermission();
    updateReminderStatus();
    if (permission === "granted") await sendReminderNotification(true);
  });
  $("#saveReminderButton").addEventListener("click", async () => {
    const enabled = $("#reminderEnabled").checked;
    const time = $("#reminderTime").value || "21:00";
    const permission = enabled ? await requestNotificationPermission() : reminderPermission();
    reminderSettings = { ...reminderSettings, enabled: enabled && permission === "granted", time };
    localStorage.setItem(REMINDER_KEY, JSON.stringify(reminderSettings));
    updateReminderStatus();
    armReminderClock();
    showToast(tr("reminder.saved"));
    if (!enabled || permission === "granted") $("#reminderDialog").close();
  });
  $$('[data-install-app]').forEach(button => button.addEventListener("click", installApp));
  // A sign-in problem is checked again on every return and reconnect, so sync resumes by itself once it
  // clears instead of waiting for an app restart (CloudBase keeps its own sign-in dialog).
  const syncRecheckAllowed = () => cloudMode && !(coreCloud.authExpired && cloudProvider === "cloudbase");
  window.addEventListener("online", () => {
    if (!syncRecheckAllowed()) return;
    if (coreCloud.authExpired) void pullCloudState();
    else void runCloudReconnectSync();
  });
  // Cloud edition: coming back to the window (tab switch or app switch on the Mac) picks up other devices' changes.
  let lastReturnPull = 0;
  const pullOnReturn = () => {
    if (!syncRecheckAllowed() || Date.now() - lastReturnPull < 10000) return;
    lastReturnPull = Date.now(); void pullCloudState();
  };
  window.addEventListener("focus", pullOnReturn);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      pullOnReturn();
      maybeSendDailyReminder();
    }
  });
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    $$('[data-install-app]').forEach(button => {
      button.classList.add("ready");
      button.setAttribute("title", tr("pwa.ready"));
    });
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    $$('[data-install-app]').forEach(button => button.classList.remove("ready"));
    showToast(tr("pwa.installed"));
  });
  window.addEventListener("resize", () => {
    autoGrowTextarea($("#weeklyOutputText"));
    setDailyToolPage(LifeLedgerDailyTool.page(), { smooth: false });
  }, { passive: true });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    closeDrawer();
  }, true);
  bindGlobalKeyboardShortcuts();
}

// Top bar actions (ui/shell/Topbar.jsx calls these by name).
export function changeLanguage(lang) {
  currentLang = lang;
  localStorage.setItem(LANGUAGE_KEY, currentLang);
  localStorage.setItem(LANGUAGE_PREFERENCE_KEY, "true");
  const url = new URL(location.href);
  url.searchParams.set("lang", currentLang);
  history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  window.LifeLedgerInteraction.restartClass(document.body, "language-changing", 260);
  voiceReflection?.setLanguage(currentLang);
  renderAll();
  if ($("#dayDrawer").classList.contains("open")) renderDrawer();
}
export function goToToday() {
  cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  selectedPlanningDate = isoDate(cursor);
  setDailyToolPage("journal", { smooth: false });
  renderAll();
  void loadGoogleCalendarMonth(cursor);
}
export function saveModeClicked() {
  if (!coreCloud.authExpired) return;
  if (cloudProvider === "cloudbase") openCloudBaseAuth();
  else reloadAfterSave();
}

export function init() {}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { readWeekCollapsed, applyWeekCollapse, syncWeekCollapseState, bindEvents, changeLanguage, goToToday, saveModeClicked, WEEK_COLLAPSE_KEY };
export const variables = {
  
};
