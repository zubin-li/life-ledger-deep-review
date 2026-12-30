// Window-level page events (theme, resize, Escape, install prompt, sync on return) and the top bar actions.
// Clicks on page elements are handled in their JSX; this is what has no element of its own.

import { pageState } from "./page.js";
import { isoDate, isoWeekKey } from "../core/model.js";
import { tr } from "./i18n.js";
import { openCloudBaseAuth } from "./shell/CloudbaseAuth.jsx";
import { renderAll, autoGrowTextarea } from "./page-render.js";
import { setDailyToolPage } from "./views/DailyToolCard.jsx";
import { renderDrawer, closeDrawer } from "./views/DayDrawer.jsx";
import { bindGlobalKeyboardShortcuts } from "./keyboard-shortcuts.js";
import { showToast } from "./toast-store.js";
import { bindAndroidBack } from "./android-back.js";
import { applyTheme } from "./page-language.js";
import { reloadAfterSave, $, $$ } from "./runtime.js";
import { loadGoogleCalendarMonth } from "./google-calendar.js";
import { initSettingsDialog } from "./profile-settings.js";
import { pullCloudState, runCloudReconnectSync } from "./data-bridge.js";
import { restartClass } from "./motion.js";
export function bindPageEvents() {
  pageState.systemTheme.addEventListener("change", () => { if (pageState.themeChoice === "system") applyTheme(); });
  initSettingsDialog();
  // A sign-in problem is checked again on every return and reconnect, so sync resumes by itself once it
  // clears instead of waiting for an app restart (CloudBase keeps its own sign-in dialog).
  const syncRecheckAllowed = () => pageState.cloudMode && !(pageState.coreCloud.authExpired && pageState.cloudProvider === "cloudbase");
  window.addEventListener("online", () => {
    if (!syncRecheckAllowed()) return;
    if (pageState.coreCloud.authExpired) void pullCloudState();
    else void runCloudReconnectSync();
  });
  // Cloud edition: coming back to the window (tab switch or app switch on the Mac) picks up other devices' changes.
  let lastReturnPull = 0;
  const pullOnReturn = () => {
    if (!syncRecheckAllowed() || Date.now() - lastReturnPull < 10000) return;
    lastReturnPull = Date.now();
    void pullCloudState();
  };
  // A window left open overnight moves to the new day (M5-2): if Today was showing yesterday's date, it now shows
  // today, so a morning check-in or mood is not filed under yesterday. A deliberately chosen other date stays.
  // The Week page does the same on a new week (#113), but only after five minutes without typing there, so a
  // reflection being written at midnight does not change weeks halfway. A week picked since then stays.
  let shownToday = isoDate(new Date()), shownWeek = isoWeekKey(new Date()), weekTypedAt = 0;
  document.addEventListener("input", event => { if (event.target.closest?.("#weekView")) weekTypedAt = Date.now(); });
  const followNewDay = () => {
    const now = isoDate(new Date()), week = isoWeekKey(new Date());
    const newWeek = week !== shownWeek && Date.now() - weekTypedAt > 300000;
    if (now === shownToday && !newWeek) return;
    const wasOnToday = now !== shownToday && pageState.selectedPlanningDate === shownToday;
    shownToday = now;
    if (newWeek) {
      if (pageState.selectedWorkspaceWeek === shownWeek && pageState.weekChosenIn !== week) pageState.selectedWorkspaceWeek = week;
      shownWeek = week;
    }
    if (wasOnToday) {
      pageState.cursor = new Date();
      pageState.cursor.setHours(12, 0, 0, 0);
      pageState.selectedPlanningDate = now;
    }
    renderAll();
  };
  setInterval(followNewDay, 60000);
  // Before an edit on the Week page takes effect: text started between midnight and the next check is Monday's.
  for (const type of ["pointerdown", "keydown", "beforeinput"]) {
    document.addEventListener(type, event => { if (event.target.closest?.("#weekView")) followNewDay(); }, true);
  }
  window.addEventListener("focus", () => { followNewDay(); pullOnReturn(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { followNewDay(); pullOnReturn(); } });
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    pageState.deferredInstallPrompt = event;
    $$("[data-install-app]").forEach(button => {
      button.classList.add("ready");
      button.setAttribute("title", tr("pwa.ready"));
    });
  });
  window.addEventListener("appinstalled", () => {
    pageState.deferredInstallPrompt = null;
    $$("[data-install-app]").forEach(button => button.classList.remove("ready"));
    showToast(tr("pwa.installed"));
  });
  window.addEventListener("resize", () => {
    autoGrowTextarea($("#weeklyOutputText"));
    setDailyToolPage(window.LifeLedgerDailyTool.page(), { smooth: false });
  }, { passive: true });
  // Esc closes only the top layer: a dialog or sheet above the drawer handles it itself (M5-38).
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (document.querySelector("dialog[open], .money-open, .today-ledger-sheet.is-open")) return;
    closeDrawer();
  }, true);
  bindGlobalKeyboardShortcuts();
  bindAndroidBack();
}

export function changeLanguage(lang) {
  pageState.currentLang = lang;
  window.LifeLedgerCore.devicePrefs.setPref(pageState.LANGUAGE_KEY, pageState.currentLang);
  window.LifeLedgerCore.devicePrefs.setPref(pageState.LANGUAGE_PREFERENCE_KEY, "true");
  const url = new URL(location.href);
  url.searchParams.set("lang", pageState.currentLang);
  history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  restartClass(document.body, "language-changing", 260);
  pageState.voiceReflection?.setLanguage(pageState.currentLang);
  renderAll();
  if ($("#dayDrawer").classList.contains("open")) renderDrawer();
}

export function goToToday() {
  pageState.cursor = new Date();
  pageState.cursor.setHours(12, 0, 0, 0);
  pageState.selectedPlanningDate = isoDate(pageState.cursor);
  setDailyToolPage("journal", { smooth: false });
  renderAll();
  void loadGoogleCalendarMonth(pageState.cursor);
}

export function saveModeClicked() {
  if (!pageState.coreCloud.authExpired) return;
  if (pageState.cloudProvider === "cloudbase") openCloudBaseAuth();
  else reloadAfterSave();
}

