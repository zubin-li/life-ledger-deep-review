// Moved from ui/legacy/13-foundation-bridge.js, ui/legacy/14-today.js (the old public/app.js).
import { readData } from "../data-store.js";
const emptyWeekGoals = [];
// The React pages read through these bridges; Today-page actions moved to ui/today-actions.js.

export function init() {
  globalThis.LifeLedgerFoundation = {
    review: {
      read() {
        const key = monthKey(cursor);
        // Same title the dashboard used to stamp over the language default once analytics are loaded.
        const title = analyticsApi()?.dailySummary ? languageText("这个月的复盘", "This month in words", "Der Monat in Worten") : tr("review.narrativeTitle");
        return { key, text: writtenReview(readData().reviews[key]), lang: currentLang, title };
      },
      write(key, text) { LifeLedgerData.update(data => { data.reviews[key] = text; }); },
      tr, languageText, fit: () => fitReviewText(), hydrate: hydrateHairlineMounts,
    },
    read() {
      const date = selectedPlanningDate;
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
        const key = selectedWorkspaceWeek, goals = readData().weeklyGoals[key] || emptyWeekGoals;
        return { key, goals, output: readData().weeklyOutputs[key] || "", lang: currentLang, revision: weekRevision };
      },
      tr, languageText, range: formatWeekRange,
      relative(key) {
        const n = weekDistance(isoWeekKey(new Date()), key);
        return n === 0 ? tr("week.relativeCurrent") : n === 1 ? tr("week.relativeNext") : n === -1 ? tr("week.relativePrevious") : n > 0 ? tr("week.relativeFuture", { n }) : tr("week.relativePast", { n: Math.abs(n) });
      },
      add(key, text) {
        text = text.trim();
        if (!text) return;
        LifeLedgerData.update(data => { data.weeklyGoals[key] = [...(data.weeklyGoals[key] || []), { id: createId(), text, done: false }]; });
        showToast(tr("week.added"));
      },
      act(key, id, action) {
        const goals = readData().weeklyGoals[key] || [];
        if (!goals.some(goal => goal.id === id)) return;
        LifeLedgerData.update(data => {
          data.weeklyGoals[key] = action === "delete" ? goals.filter(goal => goal.id !== id) :
            goals.map(goal => goal.id === id ? { ...goal, done: !goal.done } : goal);
        });
      },
      write(key, text) {
        LifeLedgerData.update(data => { data.weeklyOutputs[key] = text; });
      },
      navigate(delta) {
        const next = delta === 0 ? isoWeekKey(new Date()) : shiftWeekKey(selectedWorkspaceWeek, delta);
        if (next === selectedWorkspaceWeek) return;
        selectedWorkspaceWeek = next; weekNavPulse = true; renderWeeklyWorkspace();
      },
      archive() { selectedArchiveWeek=selectedWorkspaceWeek; syncJournalMonthOptions(); $("#journalMonthFilter").value=isoDate(weekDatesFromKey(selectedWorkspaceWeek).monday).slice(0,7); setJournalMode("weeks"); switchToView("timeline"); },
      afterCommit() {
        if (document.body.dataset.activeView !== "week") return;
        renderWeekCalendar();
        if (googleCalendar.connected) void loadGoogleCalendarMonth(weekDatesFromKey(selectedWorkspaceWeek).monday);
        window.LifeLedgerViews.render("weekInsights"); renderWeekPromotedReview();
        if (weekNavPulse) { weekNavPulse = false; pulseWeekWorkspaceMotion(); }
        wirePolishedEmptyCtas();
      },
      syncEmpty(output, reset = false) {
        const body = $("#module-body-review");
        if (reset && body) delete body.dataset.writing;
        syncWeekReviewEmptyHint(output);
        wirePolishedEmptyCtas();
      },
      syncOutput() {
        const field = $("#weeklyOutputText");
        if (!field || !field.getClientRects().length) return;
        field.style.height = "auto";
        window.LifeLedgerInteraction.afterRender(() => {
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
      mountDone(host) { window.LifeLedgerHairline?.mount(host, "week-all-done"); host.style.setProperty("--accent", "#d97861"); },
    },
    pageLabel: (page, total) => tr("foundations.page", { page, total }),
    toggle: (date, id) => toggleHabit(date, id),
    openSettings() {
      if (!$("#todayView")?.classList.contains("tc-editing")) $("#foundationsCardHit")?.click();
    },
    decorate: () => decorateMotionSurfaces(),
  };
}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { emptyWeekGoals };
export const variables = {
  
};
