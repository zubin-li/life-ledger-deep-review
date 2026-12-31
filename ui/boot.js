// Page start-up: page switching, the boot sequence, the first cloud pull and the service worker. Its init()
// runs from runtime() (ui/start.js) at the same point of the start-up as before.
/* global __LL_OFFLINE__ */
import { tr } from "./i18n.js";
import { showToast } from "./toast-store.js";
import { setSaveMode, markAuthExpired, pullCloudState } from "./data-bridge.js";
import { refreshCloudBaseAccount } from "./shell/CloudbaseAuth.jsx";
import { reloadReminders } from "./reminders.js";
import { renderAll, bindPointerMotion, renderTimeline, renderWeeklyWorkspace } from "./page-render.js";
import { initPhotoMemories, initVoiceReflection } from "./today-actions.js";
import { bindPageEvents } from "./page-events.js";
import { initFocusTimer } from "./views/Focus.jsx";
import { renderHabitSettings } from "./views/HabitEditor.jsx";
import { renderReview } from "./calendar-review.js";
import { releaseReviewJump } from "./review-helpers.js";
import { reloadAfterSave, $, $$ } from "./runtime.js";
import { pageState } from "./page.js";
import { openGoogleCalendarSettings, initializeGoogleCalendar } from "./google-calendar.js";
import { renderLedger, renderInsights, renderLongRange } from "./journal.js";
import { checkSampleUnchanged, maybeClipDemoLedgerFuture, maybeRealignDemoInsights, maybeApplyDemoWorkspace } from "./demo.js";
import { initDeviceProfile } from "./profile-settings.js";
import { afterRender } from "./motion.js";
import { followNewDay, leaveWeekPage } from "./week-follow.js";
import { showNoticeAfterReload } from "./replace-records.js";
let isLocalPreview;
let lastShownView = "";

export function switchToView(view) {
  if (view === "insights" && !pageState.hostedCloudMode) return Promise.resolve();
  if (!pageState.NAV_PAGES.includes(view) && view !== "habits") return Promise.resolve();
  const previous = lastShownView || document.body.dataset.activeView || "";
  if (previous === "review" && view !== previous) releaseReviewJump();
  const apply = () => {
    // Scroll while the old page is still laid out: after the class toggles below, reading
    // scrollY / scrolling would force a full style+layout pass in the middle of the switch.
    if (view !== previous && window.scrollY !== 0) window.scrollTo({ top: 0, behavior: "instant" });
    if (previous === "week" && view !== "week") leaveWeekPage();
    if (view === "week") followNewDay(); // midnight may have passed since the last check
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

export function bootApplication() {
  // Desktop workspace layout of the approved pages (same breakpoint as 858ede8).
  const workspaceMedia = window.matchMedia("(min-width: 761px)");
  const syncWorkspace = () => document.documentElement.toggleAttribute("data-workspace", workspaceMedia.matches);
  workspaceMedia.addEventListener("change", syncWorkspace); syncWorkspace();
  maybeApplyDemoWorkspace();
  maybeRealignDemoInsights();
  maybeClipDemoLedgerFuture();
  initFocusTimer();
  bindPageEvents();
  initVoiceReflection();
  initDeviceProfile();
  initPhotoMemories();
  bindPointerMotion();
  renderAll();
  void checkSampleUnchanged();
  reloadReminders();
  showNoticeAfterReload();
  initializeCloudSync();
}
export async function initializeCloudSync() {
  if (!pageState.cloudMode) {
    setSaveMode("", tr("save.localPreview"));
    return;
  }
  if (pageState.cloudProvider === "cloudbase") {
    try {
      await pageState.cloudBaseAdapter.initialize();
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
    if (calendarResult === "connected" && pageState.googleCalendar.connected) {
      showToast(tr("calendarSync.connected", { count: pageState.googleCalendar.accounts.length })); // the text needs {count} (M5-28)
      void openGoogleCalendarSettings();
    } else if (calendarResult === "limit") {
      showToast(tr("calendarSync.accountLimit"));
    } else if (calendarResult === "scope") {
      showToast(tr("calendarSync.scopeMissing"));
    } else if (calendarResult === "denied" || calendarResult === "error") {
      showToast(tr("calendarSync.error"));
    }
  }
}
// Monthly reflection grows with its text instead of scrolling inside a small box (user 10/27).
export function fitReviewText() {
  const field = $("#reviewText");
  // Class check, not offsetParent: called mid-switch, a layout read here forced a full pass.
  if (!field || !field.closest(".view.active")) return;
  const previousHeight = field.style.height;
  field.style.height = "auto";
  afterRender(() => {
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
  // Local preview (localhost): no service worker, so every open shows the files on disk. An old worker left
  // from an earlier preview is removed and the page reloads once by itself (as vite-plugin-pwa: the worker only
  // runs on the deployed site).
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
