// Window-level page events (theme, resize, Escape, install prompt, sync on return) and the top bar actions.
// Clicks on page elements are handled in their JSX; this is what has no element of its own.
/* global $, $$, tr, cloudMode, cloudProvider, coreCloud, pullCloudState, runCloudReconnectSync, themeChoice, systemTheme,
   applyTheme, initSettingsDialog, deferredInstallPrompt:writable, showToast, autoGrowTextarea, setDailyToolPage,
   LifeLedgerDailyTool, closeDrawer, bindGlobalKeyboardShortcuts, currentLang:writable, LANGUAGE_KEY,
   LANGUAGE_PREFERENCE_KEY, voiceReflection, renderAll, renderDrawer, cursor:writable, selectedPlanningDate:writable,
   isoDate, loadGoogleCalendarMonth, openCloudBaseAuth, reloadAfterSave */

export function bindPageEvents() {
  systemTheme.addEventListener("change", () => { if (themeChoice === "system") applyTheme(); });
  initSettingsDialog();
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
    lastReturnPull = Date.now();
    void pullCloudState();
  };
  window.addEventListener("focus", pullOnReturn);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pullOnReturn(); });
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    $$("[data-install-app]").forEach(button => {
      button.classList.add("ready");
      button.setAttribute("title", tr("pwa.ready"));
    });
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    $$("[data-install-app]").forEach(button => button.classList.remove("ready"));
    showToast(tr("pwa.installed"));
  });
  window.addEventListener("resize", () => {
    autoGrowTextarea($("#weeklyOutputText"));
    setDailyToolPage(LifeLedgerDailyTool.page(), { smooth: false });
  }, { passive: true });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeDrawer(); }, true);
  bindGlobalKeyboardShortcuts();
}

export function changeLanguage(lang) {
  currentLang = lang;
  LifeLedgerCore.devicePrefs.setPref(LANGUAGE_KEY, currentLang);
  LifeLedgerCore.devicePrefs.setPref(LANGUAGE_PREFERENCE_KEY, "true");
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

Object.assign(globalThis, { bindPageEvents, changeLanguage, goToToday, saveModeClicked });
