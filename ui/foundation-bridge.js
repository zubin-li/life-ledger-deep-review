// Moved from ui/legacy/13-foundation-bridge.js, ui/legacy/14-today.js (the old public/app.js).
import { readData, updateData } from "./data-store.js";
import { decorateMotionSurfaces, pulseWeekWorkspaceMotion, renderWeeklyWorkspace, motionAllowed, currentWeekRevision } from "./page-render.js";
import { $, colors } from "./runtime.js";
import { toggleHabit, attachVoiceInput, isFutureDate } from "./today-actions.js";
import { tr, languageText } from "./i18n.js";
import { weekDaysWithCompletion, hydrateHairlineMounts, syncWeekReviewEmptyHint, renderWeekPromotedReview } from "./week-journal.js";
import { pageState } from "./page.js";
import { chooseWeek, cardWeek } from "./week-follow.js";
import { weekDatesFromKey, isoDate, shiftWeekKey, isoWeekKey, weekDistance, countsTowardDaily, versionFor, monthKey } from "../core/model.js";
import { loadGoogleCalendarMonth } from "./google-calendar.js";
import { switchToView, fitReviewText } from "./boot.js";
import { setJournalMode, analyticsApi } from "./journal.js";
import { showToast } from "./toast-store.js";
import { formatWeekRange, habitMetaLabel, activeHabits, getLog } from "./habit-model.js";
import { iconKey, renderIcon, displayHabitName } from "./page-language.js";
import { writtenReview } from "../core/reviews.js";
import { afterRender, mountArt } from "./motion.js";
const emptyWeekGoals = [];
// The React pages read through these bridges; Today-page actions moved to ui/today-actions.js.

export function init() {
  globalThis.LifeLedgerFoundation = {
    review: {
      read() {
        const key = monthKey(pageState.cursor);
        // Same title the dashboard used to stamp over the language default once analytics are loaded.
        const title = analyticsApi()?.dailySummary ? languageText("这个月的复盘", "This month in words", "Der Monat in Worten") : tr("review.narrativeTitle");
        return { key, text: writtenReview(readData().reviews[key]), lang: pageState.currentLang, title };
      },
      write(key, text) { updateData(data => { data.reviews[key] = text; }); },
      tr, languageText, fit: () => fitReviewText(), hydrate: hydrateHairlineMounts,
    },
    read() {
      const date = pageState.selectedPlanningDate;
      return {
        motion: motionAllowed(), date, locked: isFutureDate(date), completed: [...getLog(date).completed],
        perPage: Number(document.querySelector('[data-card="habits"]')?.dataset.per) || 4,
        labels: { carousel: tr("foundations.carousel"), previous: tr("foundations.previousPage"), next: tr("foundations.nextPage") },
        habits: activeHabits(date).map(habit => {
          const color = colors[habit.color] || colors.sage;
          return {
            id: habit.id, name: displayHabitName(habit), icon: renderIcon(iconKey(habit)),
            target: habitMetaLabel(versionFor(habit, date)),
            period: countsTowardDaily(habit, date) ? "" : tr("foundations.periodNote"),
            style: { "--habit-color": color.solid, "--habit-soft": color.soft },
          };
        }),
      };
    },
    week: {
      read() {
        // Each card has its own week while something is being typed in it (ui/week-follow.js).
        const goalWeek = cardWeek("goal"), reflectionWeek = cardWeek("reflection"), goals = readData().weeklyGoals[goalWeek] || emptyWeekGoals;
        return { key: pageState.selectedWorkspaceWeek, goalWeek, reflectionWeek, goals, output: readData().weeklyOutputs[reflectionWeek] || "", lang: pageState.currentLang, revision: currentWeekRevision() };
      },
      tr, languageText, range: formatWeekRange,
      relative(key) {
        const n = weekDistance(isoWeekKey(new Date()), key);
        return n === 0 ? tr("week.relativeCurrent") : n === 1 ? tr("week.relativeNext") : n === -1 ? tr("week.relativePrevious") : n > 0 ? tr("week.relativeFuture", { n }) : tr("week.relativePast", { n: Math.abs(n) });
      },
      add(key, text) {
        text = text.trim();
        if (!text) return;
        updateData(data => { data.weeklyGoals[key] = [...(data.weeklyGoals[key] || []), { id: pageState.createId(), text, done: false }]; });
        showToast(tr("week.added"));
      },
      act(key, id, action) {
        const goals = readData().weeklyGoals[key] || [];
        if (!goals.some(goal => goal.id === id)) return;
        const index = goals.findIndex(goal => goal.id === id), removed = goals[index];
        updateData(data => {
          data.weeklyGoals[key] = action === "delete" ? goals.filter(goal => goal.id !== id) :
            goals.map(goal => goal.id === id ? { ...goal, done: !goal.done } : goal);
        });
        // One tap deletes a goal: offer Undo, which puts back only that goal into the current list (M5-11).
        if (action === "delete") showToast(tr("habits.deleted", { habit: removed.text }), {
          actionLabel: languageText("撤销", "Undo", "Rückgängig"),
          onAction: () => updateData(data => {
            const now = data.weeklyGoals[key] || [];
            if (now.some(goal => goal.id === id)) return;
            data.weeklyGoals[key] = [...now.slice(0, index), removed, ...now.slice(index)];
          }),
        });
      },
      output: key => readData().weeklyOutputs[key] || "",
      write(key, text) {
        updateData(data => { data.weeklyOutputs[key] = text; });
      },
      navigate(delta) {
        const next = delta === 0 ? isoWeekKey(new Date()) : shiftWeekKey(pageState.selectedWorkspaceWeek, delta);
        const same = next === pageState.selectedWorkspaceWeek;
        chooseWeek(next);
        if (same) return;
        pageState.weekNavPulse = true; renderWeeklyWorkspace();
      },
      archive() { pageState.selectedArchiveWeek=cardWeek("reflection"); $("#journalMonthFilter").value=isoDate(weekDatesFromKey(pageState.selectedArchiveWeek).monday).slice(0,7); setJournalMode("weeks"); switchToView("timeline"); },
      afterCommit() {
        if (document.body.dataset.activeView !== "week") return;
        window.LifeLedgerViews.render("weekCalendar");
        if (pageState.googleCalendar.connected) void loadGoogleCalendarMonth(weekDatesFromKey(pageState.selectedWorkspaceWeek).monday);
        window.LifeLedgerViews.render("weekInsights"); renderWeekPromotedReview();
        if (pageState.weekNavPulse) { pageState.weekNavPulse = false; pulseWeekWorkspaceMotion(); }
      },
      syncEmpty: (output, reset = false) => syncWeekReviewEmptyHint(output, reset),
      syncOutput() {
        const field = $("#weeklyOutputText");
        if (!field || !field.getClientRects().length) return;
        field.style.height = "auto";
        afterRender(() => {
          if (!field.isConnected || !field.getClientRects().length) return;
          const height = field.scrollHeight;
          return () => { if (field.isConnected && field.getClientRects().length) field.style.height = `${height}px`; };
        }, field);
      },
      attachVoice: attachVoiceInput,
      hydrateGoals(host, key) {
        hydrateHairlineMounts(host);
        const mount = host.querySelector(".hairline-mount");
        if (mount) mount.dataset.filled = String(weekDaysWithCompletion(key));
        host.querySelector(".hairline-empty")?.classList.add("ll-empty", "ll-empty-enter");
      },
      mountDone(host) { mountArt(host, "week-all-done"); host.style.setProperty("--accent", "#d97861"); },
    },
    pageLabel: (page, total) => tr("foundations.page", { page, total }),
    toggle: (date, id) => toggleHabit(date, id),
    openSettings() {
      if (!$("#todayView")?.classList.contains("tc-editing")) $("#foundationsCardHit")?.click();
    },
    decorate: () => decorateMotionSurfaces(),
  };
}
