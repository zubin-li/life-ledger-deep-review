// The page's one explicit API for the classic page scripts (public/*.js) and the browser tests, replacing the
// hundreds of bare global names the old public/app.js published. New code imports the modules instead.
import { pageState } from "./page.js";
import { chooseWeek } from "./week-follow.js";
import { tr } from "./i18n.js";
import { isoDate, parseDate, monthKey, versionFor, periodTargetFor, isoWeekKey } from "../core/model.js";
import { getLog, activeHabits, dailyHabits, focusTodayStats } from "./habit-model.js";
import { escapeHtml, renderAll, renderWeeklyWorkspace } from "./page-render.js";
import { weekdayShortName, renderIcon, displayHabitName } from "./page-language.js";
import { colors } from "./runtime.js";
import { switchToView } from "./boot.js";
import { mergeDemoTimelinePhotos } from "./demo.js";
import { openDrawer } from "./views/DayDrawer.jsx";
import { isFutureDate, selectPlanningDate, renderToday, shiftPlanningDay } from "./today-actions.js";
import { handleFocusQuickPrimary } from "./views/Focus.jsx";
import { setDailyToolPage } from "./views/DailyToolCard.jsx";
import { renderReview, setCalendarViewMode } from "./calendar-review.js";
import { changeLanguage, goToToday } from "./page-events.js";
import { showToast } from "./toast-store.js";
import { triggerFileDownload, openBackupDialog } from "./backup.js";
import { twText } from "./views/today-widget-text.js";
import { text as healthText, partial as healthPartial, sleepNote } from "./health-charts.js";
import { observeScrollReveal } from "./motion.js";
import { openToDay as openLedgerDay } from "./ledger-ui.jsx";

export function publishPageApi() {
  globalThis.LifeLedgerPage = {
    page: pageState, colors, tr, isoDate, parseDate, monthKey, versionFor, periodTargetFor, getLog, activeHabits,
    dailyHabits, focusTodayStats, escapeHtml, renderAll, renderWeeklyWorkspace, weekdayShortName, renderIcon,
    displayHabitName, switchToView, mergeDemoTimelinePhotos, openDrawer, isFutureDate,
    selectPlanningDate, renderToday, handleFocusQuickPrimary, setDailyToolPage, renderReview, setCalendarViewMode,
    changeLanguage, showToast, triggerFileDownload, healthText, healthPartial, sleepNote, twText, observeScrollReveal,
    openLedgerDay, openBackupDialog, shiftPlanningDay, goToTodayIn,
  };
}

// Mac menu "Today": each page goes back to its own today, not only the Today page's day (M7-25).
function goToTodayIn(view) {
  const now = new Date();
  if (view === "week") { chooseWeek(isoWeekKey(now)); renderWeeklyWorkspace(); return; }
  if (view === "timeline") { pageState.timelineCursor = new Date(now.getFullYear(), now.getMonth(), 1, 12); renderAll(); return; }
  if (view === "ledger") { openLedgerDay(isoDate(now)); return; }
  goToToday();
}
