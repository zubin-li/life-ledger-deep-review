
function bindEvents() {
  $$("[data-journal-mode]").forEach(button => button.addEventListener("click", () => setJournalMode(button.dataset.journalMode)));
  $('#journalMonthFilter').addEventListener('change',()=>{journalVisibleCount=24;pulseJournalFeedFilter();void renderTimeline();});
  $('#journalAllMonths').addEventListener('click',()=>{$('#journalMonthFilter').value='';journalVisibleCount=24;pulseJournalFeedFilter();void renderTimeline();});
  $('#journalLoadMore').addEventListener('click',()=>{journalFeedRevealFrom=journalVisibleCount;journalVisibleCount+=24;void renderTimeline();});
  $$('#habitLibraryFilters button').forEach(button=>button.addEventListener('click',()=>{habitLibraryFilter=button.dataset.habitFilter;renderHabitSettings();}));
  $('#habitLibrarySearch').addEventListener('input',event=>{habitLibrarySearch=event.target.value;renderHabitSettings();});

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
  $$("[data-timeline-filter]").forEach(button => button.addEventListener("click", () => {
    timelineFilter = button.dataset.timelineFilter || "all";
    $$("[data-timeline-filter]").forEach(item => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    timelineListEntering = true;
    void renderTimeline();
  }));

  $$("#insightViewSwitch [data-insight-view]").forEach(button => button.addEventListener("click", () => setInsightView(button.dataset.insightView)));
  const reviewScoreDetails = $(".review-score-table");
  if (reviewScoreDetails && !reviewScoreDetails.dataset.toggleBound) {
    reviewScoreDetails.dataset.toggleBound = "1";
    reviewScoreDetails.addEventListener("toggle", () => renderReviewInspectorTable());
  }

  $("#journalComposerSave")?.addEventListener("click", () => {
    const field = $("#journalQuickNote");
    if (!field) return;
    const date = field.dataset.date || selectedTimelineDate || isoDate(new Date());
    runSubmitButton($("#journalComposerSave"), () => {
      state.logs[date] = { ...getLog(date), note: field.value };
      saveState();
      const status = $("#journalQuickSave");
      if (status) {
        delete status.dataset.pending;
        status.textContent = languageText("已保存", "Saved", "Gespeichert");
      }
      selectedTimelineDate = date;
      if ($("#timelineView")?.classList.contains("active")) {
        const monthEntries = timelineEntriesForMonth(timelineCursor);
        renderTimelineEntryList(applyTimelineFilter(monthEntries), monthEntries);
        void renderTimelineDetail();
      }
    });
  });
  $("#journalQuickNote")?.addEventListener("input", event => {
    const field = event.currentTarget;
    const date = field.dataset.date || selectedTimelineDate || isoDate(new Date());
    const status = $("#journalQuickSave");
    if (status) {
      status.dataset.pending = "1";
      status.textContent = languageText("正在保存", "Saving", "Speichert");
    }
    window.clearTimeout(journalSaveTimer);
    journalSaveTimer = window.setTimeout(() => {
      state.logs[date] = { ...getLog(date), note: field.value };
      saveState();
      if (status) {
        delete status.dataset.pending;
        status.textContent = languageText("已保存", "Saved", "Gespeichert");
      }
      selectedTimelineDate = date;
      if ($("#timelineView")?.classList.contains("active")) {
        const monthEntries = timelineEntriesForMonth(timelineCursor);
        renderTimelineEntryList(applyTimelineFilter(monthEntries), monthEntries);
        void renderTimelineDetail();
      }
    }, 280);
  });

  // Week module collapse (from 858ede8 modules.js): body hides, chevron turns, choice is remembered.
  const reviewMetricsDetails = $("#reviewDetailedMetrics");
  if (reviewMetricsDetails && !reviewMetricsDetails.dataset.metricsBound) {
    reviewMetricsDetails.dataset.metricsBound = "1";
    reviewMetricsDetails.addEventListener("toggle", () => {
      if (reviewMetricsDetails.open) {
        localStorage.setItem(REVIEW_METRICS_OPENED_KEY, "1");
        renderReview();
      }
      syncReviewDetailedMetricsHint();
    });
  }
  const weekCollapseKey = "life-ledger-week-collapsed";
  const applyWeekCollapse = (card, collapsed) => {
    card.classList.toggle("is-collapsed", collapsed);
    const toggle = card.querySelector(".module-collapse-toggle"), body = card.querySelector(".module-body");
    toggle?.setAttribute("aria-expanded", String(!collapsed));
    toggle?.setAttribute("aria-label", collapsed ? languageText("展开", "Expand", "Ausklappen") : languageText("收起", "Collapse", "Einklappen"));
    if (body) body.hidden = collapsed;
  };
  let weekCollapsed = [];
  try { weekCollapsed = JSON.parse(localStorage.getItem(weekCollapseKey) || "[]"); } catch {}
  $$("#weekView .module-card[data-module]").forEach(card => applyWeekCollapse(card, weekCollapsed.includes(card.dataset.module)));
  $("#weekView")?.addEventListener("click", event => {
    const toggle = event.target.closest(".module-collapse-toggle"), card = toggle?.closest(".module-card[data-module]");
    if (!card) return;
    event.preventDefault();
    const collapsed = !card.classList.contains("is-collapsed");
    applyWeekCollapse(card, collapsed);
    if (!collapsed) { const body = card.querySelector(".module-body"); window.LifeLedgerInteraction.restartClass(body, "module-open"); }
    weekCollapsed = collapsed ? [...new Set([...weekCollapsed, card.dataset.module])] : weekCollapsed.filter(id => id !== card.dataset.module);
    try { localStorage.setItem(weekCollapseKey, JSON.stringify(weekCollapsed)); } catch {}
  });
  $('#weekCalendarConnect').addEventListener('click',openGoogleCalendarSettings);

  $("#weekSpendingCard")?.addEventListener("click", () => {
    if (!state.ledger?.transactions?.length) return;
    const { monday } = weekDatesFromKey(selectedWorkspaceWeek);
    const ym = isoDate(monday).slice(0, 7);
    window.LifeLedgerLedgerUI?.setViewMonth?.(ym);
    switchToView("ledger");
  });
  $("#habitInspectorForm")?.addEventListener("submit", saveHabitFromInspector);
  $("#habitInspectorForm")?.elements.frequency?.addEventListener("change", updateHabitInspectorRules);
  $$('#habitInspectorForm input[name="trackingMode"]').forEach(input => input.addEventListener("change", updateHabitInspectorRules));
  $("#inspectorIconPickerTrigger")?.addEventListener("click", () => {
    const popover = $("#inspectorIconPickerPopover");
    const trigger = $("#inspectorIconPickerTrigger");
    if (!popover || !trigger) return;
    const opening = popover.hidden;
    popover.hidden = !opening;
    trigger.setAttribute("aria-expanded", String(opening));
  });
  $("#inspectorDeleteHabitButton")?.addEventListener("click", deleteHabitFromInspector);
  $$("#habitContextMenu [data-habit-context]").forEach(button => button.addEventListener("click", () => handleHabitContextAction(button.dataset.habitContext)));
  document.addEventListener("click", event => {
    if (!event.target.closest("#habitContextMenu")) closeHabitContextMenu();
  });
  document.addEventListener("keydown", event => {
    if (!habitContextMenu.open) return;
    const menu = $("#habitContextMenu");
    const items = [...$$("#habitContextMenu [role='menuitem']")];
    const index = items.indexOf(document.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      closeHabitContextMenu();
      return;
    }
    if (event.key === "ArrowDown" && items.length) {
      event.preventDefault();
      items[(index + 1 + items.length) % items.length]?.focus();
    }
    if (event.key === "ArrowUp" && items.length) {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    }
  });

  window.addEventListener("pointermove", moveHabitDrag, { passive: false });
  window.addEventListener("pointerup", finishHabitSettingsDrag);
  window.addEventListener("pointercancel", finishHabitSettingsDrag);
  // Font mode (user 10/22): Apple system fonts by default; rounded and serif as calm alternatives.
  const fontSelect = $("#fontSelect");
  if (fontSelect) {
    fontSelect.value = ["rounded", "serif"].includes(localStorage.getItem("life-ledger-font")) ? localStorage.getItem("life-ledger-font") : "system";
    fontSelect.addEventListener("change", () => {
      const font = fontSelect.value;
      localStorage.setItem("life-ledger-font", font);
      if (font === "system") delete document.documentElement.dataset.font; else document.documentElement.dataset.font = font;
      showToast(languageText("字体已切换", "Font changed", "Schrift geändert"));
    });
  }
  $("#themeSelect").addEventListener("change", event => {
    themeChoice = event.target.value;
    localStorage.setItem(THEME_KEY, themeChoice);
    applyTheme();
  });
  $("#sidebarToggle").addEventListener("click", () => {
    sidebarCollapsed = !sidebarCollapsed;
    localStorage.setItem(SIDEBAR_KEY, String(sidebarCollapsed));
    applySidebarState();
  });
  $("#mobileToolbarToggle").addEventListener("click", () => {
    mobileToolbarOpen = !mobileToolbarOpen;
    syncMobileToolbar();
  });
  systemTheme.addEventListener("change", () => { if (themeChoice === "system") applyTheme(); });
  $("#languageSelect").addEventListener("change", event => {
    currentLang = event.target.value;
    localStorage.setItem(LANGUAGE_KEY, currentLang);
    localStorage.setItem(LANGUAGE_PREFERENCE_KEY, "true");
    const url = new URL(location.href);
    url.searchParams.set("lang", currentLang);
    history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    window.LifeLedgerInteraction.restartClass(document.body, "language-changing", 260);
    voiceReflection?.setLanguage(currentLang);
    renderAll();
    if ($("#dayDrawer").classList.contains("open")) renderDrawer();
  });
  $$(".nav-item[data-view]").forEach(button => button.addEventListener("click", () => switchToView(button.dataset.view)));
  wireNavMore();
  $("#timelinePreviousMonth").addEventListener("click", () => { timelineCursor.setMonth(timelineCursor.getMonth() - 1); void renderTimeline(); });
  $("#timelineNextMonth").addEventListener("click", () => { timelineCursor.setMonth(timelineCursor.getMonth() + 1); void renderTimeline(); });
  initSettingsDialog();
  $("#prevMonth").addEventListener("click", () => { cursor.setMonth(cursor.getMonth() - 1); renderAll(); void loadGoogleCalendarMonth(cursor); });
  $("#nextMonth").addEventListener("click", () => { cursor.setMonth(cursor.getMonth() + 1); renderAll(); void loadGoogleCalendarMonth(cursor); });
  $$('[data-calendar-view]').forEach(button => button.addEventListener("click", () => setCalendarViewMode(button.dataset.calendarView)));
  $("#clearDemoWorkspace")?.addEventListener("click", clearDemoWorkspace);
  $("#demoPreviewReset")?.addEventListener("click", resetPreviewDemoWorkspace);
  $("#todayButton").addEventListener("click", () => {
    cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    selectedPlanningDate = isoDate(cursor);
    setDailyToolPage("journal", { smooth: false });
    renderAll();
    void loadGoogleCalendarMonth(cursor);
  });
  $$('[data-daily-tool]').forEach(button => button.addEventListener("click", () => setDailyToolPage(button.dataset.dailyTool)));
  $$('[data-daily-tool-page]').forEach(button => button.addEventListener("click", () => setDailyToolPage(button.dataset.dailyToolPage)));
  $("#focusMiniStatus").addEventListener("click", () => setDailyToolPage("focus"));
  $("#dailyToolViewport").addEventListener("scroll", () => {
    cancelAnimationFrame(dailyToolScrollFrame);
    dailyToolScrollFrame = requestAnimationFrame(syncDailyToolPageFromScroll);
  }, { passive: true });
  $("#dailyToolViewport").addEventListener("keydown", event => {
    if (event.target !== event.currentTarget || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    setDailyToolPage(event.key === "ArrowRight" ? "focus" : "journal");
  });
  $("#openFocusTimer").addEventListener("click", () => openFocusTimerDialog());
  $$('[data-quick-focus-preset]').forEach(button => button.addEventListener("click", () => selectQuickFocusPreset(button.dataset.quickFocusPreset)));
  $("#focusQuickPrimary").addEventListener("click", handleFocusQuickPrimary);
  $("#focusQuickFinish").addEventListener("click", () => focusTimer?.endFocus("finishedEarly"));
  $("#focusQuickSkip").addEventListener("click", () => {
    focusTimer?.skipBreak();
    releaseFocusWakeLock();
  });
  $$(".close-focus-dialog").forEach(button => button.addEventListener("click", () => $("#focusDialog").close()));
  $("#focusDialog").addEventListener("cancel", event => {
    event.preventDefault();
    $("#focusDialog").close();
  });
  $$('[data-focus-preset]').forEach(button => button.addEventListener("click", () => selectFocusPreset(button.dataset.focusPreset)));
  $("#focusPrimary").addEventListener("click", handleFocusPrimary);
  $("#focusFinish").addEventListener("click", () => {
    focusTimer?.endFocus("finishedEarly");
    $("#focusDialog").close();
  });
  $("#focusInterrupt").addEventListener("click", async () => {
    if (!(await appConfirm(tr("focus.confirmEnd")))) return;
    focusTimer?.endFocus("interrupted");
    $("#focusDialog").close();
  });
  $("#focusSkipBreak").addEventListener("click", () => {
    focusTimer?.skipBreak();
    releaseFocusWakeLock();
    $("#focusDialog").close();
  });
  $$("#quickMood button").forEach(b => b.addEventListener("click", () => setMood(selectedPlanningDate, b.dataset.mood, true, b)));
  $("#moodCardHit")?.addEventListener("click", () => {
    if ($("#todayView")?.classList.contains("tc-editing")) return;
    openDrawer(selectedPlanningDate);
  });
  $("#quickMood")?.addEventListener("click", event => {
    if (event.target.closest("button")) return;
    if ($("#todayView")?.classList.contains("tc-editing")) return;
    $("#moodCardHit")?.click();
  });
  $("#foundationsCardHit")?.addEventListener("click", () => {
    if ($("#todayView")?.classList.contains("tc-editing")) return;
    switchToView("habits");
  });
  $$("#drawerMood button").forEach(b => b.addEventListener("click", () => setMood(selectedDate, b.dataset.mood, true, b)));
  $("#quickMoodReason").addEventListener("click", () => {
    const date = selectedPlanningDate;
    const log = getLog(date);
    if (log.mood) openMoodReasonDialog(date, log.mood);
  });
  $("#drawerMoodReason").addEventListener("click", () => {
    const log = getLog(selectedDate);
    if (log.mood) openMoodReasonDialog(selectedDate, log.mood);
  });
  $("#drawerMemoryEdit").addEventListener("click", () => {
    const mood = getLog(selectedDate).mood;
    if (mood) openMoodReasonDialog(selectedDate, mood);
  });
  $$(".close-mood-reason").forEach(button => button.addEventListener("click", closeMoodReasonDialog));
  $("#moodReasonForm").addEventListener("submit", saveMoodReason);
  $("#moodReasonDialog").addEventListener("cancel", event => {
    event.preventDefault();
    closeMoodReasonDialog();
  });
  $("#previousPlanDay").addEventListener("click", () => shiftPlanningDay(-1));
  $("#nextPlanDay").addEventListener("click", () => shiftPlanningDay(1));
  $("#toggleRoutineEvents").addEventListener("click", () => {
    dayPlanRoutinesExpanded = !dayPlanRoutinesExpanded;
    renderDaySchedule();
  });
  $("#openDayPlan").addEventListener("click", openDayPlanDialog);
  $$(".close-day-plan").forEach(button => button.addEventListener("click", () => $("#dayPlanDialog").close()));
  $("#dayPlanDialog").addEventListener("cancel", event => { event.preventDefault(); $("#dayPlanDialog").close(); });
  $("#calendarConnectionButton").addEventListener("click", openGoogleCalendarSettings);
  $("#calendarConnectButton").addEventListener("click", connectGoogleCalendar);
  $("#calendarAddAccountButton").addEventListener("click", connectGoogleCalendar);
  $("#calendarRefreshButton").addEventListener("click", refreshGoogleCalendar);
  $("#calendarPreferencesSave").addEventListener("click", saveGoogleCalendarPreferences);
  $$(".close-calendar-settings").forEach(button => button.addEventListener("click", () => $("#calendarSettingsDialog").close()));
  $("#calendarSettingsDialog").addEventListener("cancel", event => { event.preventDefault(); $("#calendarSettingsDialog").close(); });
  $("#homeDayNote").addEventListener("input", event => {
    if (isFutureDate(selectedPlanningDate)) return;
    state.logs[selectedPlanningDate] = { ...getLog(selectedPlanningDate), note: event.target.value };
    saveState();
    clearTimeout(pulseHomeJournalSaved.debounce);
    pulseHomeJournalSaved.debounce = setTimeout(pulseHomeJournalSaved, 380);
  });
  $("#closeDrawer").addEventListener("click", closeDrawer); $("#drawerBackdrop").addEventListener("click", closeDrawer);
  $("#dayNote").addEventListener("input", event => {
    if (isFutureDate(selectedDate)) return;
    state.logs[selectedDate] = { ...getLog(selectedDate), note: event.target.value }; saveState();
    $("#saveState").textContent = tr("drawer.saved"); clearTimeout(bindEvents.saveTimer);
    bindEvents.saveTimer = setTimeout(() => $("#saveState").textContent = tr("drawer.saveIdle"), 1300);
  });
  $("#completeDay").addEventListener("click", () => { closeDrawer(); renderAll(); showToast(tr("drawer.completeToast")); });
  $("#addHabitButton").addEventListener("click", () => openHabitDialog());
  $$(".close-habit-dialog").forEach(button => button.addEventListener("click", closeHabitDialog));
  $("#deleteHabitButton").addEventListener("click", deleteHabit);
  $("#habitDialog").addEventListener("cancel", event => {
    event.preventDefault();
    closeHabitDialog();
  });
  $("#habitForm").elements.frequency.addEventListener("change", updateHabitFormRules);
  $$('#habitForm input[name="trackingMode"]').forEach(input => input.addEventListener("change", updateHabitFormRules));
  $("#habitForm").addEventListener("input", updateHabitFormPreview);
  $("#iconPickerTrigger").addEventListener("click", () => {
    toggleHabitPicker("icon");
  });
  $("#colorPickerTrigger").addEventListener("click", () => {
    toggleHabitPicker("color");
  });
  $("#habitForm").addEventListener("submit", saveHabitFromForm);
  $$("[data-analytics-chart]").forEach(button => button.addEventListener("click", () => {
    analyticsChartType = button.dataset.analyticsChart;
    $$("[data-analytics-chart]").forEach(item => item.classList.toggle("active", item === button));
    renderReview();
  }));
  $("#focusReviewWeekSelect").addEventListener("change", event => {
    selectedReviewWeek = event.target.value;
    focusReviewScope = "week";
    renderReview();
  });
  $("#focusReviewMonthSelect").addEventListener("change", event => {
    selectedFocusReviewMonth = event.target.value;
    focusReviewScope = "month";
    renderReview();
  });
  $$('[data-focus-review-scope]').forEach(button => button.addEventListener("click", () => {
    focusReviewScope = button.dataset.focusReviewScope === "month" ? "month" : "week";
    renderReview();
  }));
  $("#addPeriodTarget").addEventListener("click", () => openHabitDialog());
  $$('[data-goal-horizon]').forEach(button => button.addEventListener("click", () => {
    if (button.dataset.goalHorizon === "long") return openLongTermWorkspace();
    goalHorizon = "week";
    applyGoalHorizon();
  }));
  $("#addLongTermGoal").addEventListener("click", () => openLongTermGoalDialog());
  $("#longTermGoalForm").addEventListener("submit", saveLongTermGoal);
  $("#deleteLongTermGoal").addEventListener("click", deleteLongTermGoal);
  $$(".close-long-term-dialog").forEach(button => button.addEventListener("click", closeLongTermGoalDialog));
  $("#longTermGoalDialog").addEventListener("cancel", event => { event.preventDefault(); closeLongTermGoalDialog(); });
  $("#exportButton").addEventListener("click", openBackupDialog);
  $$('[data-backup-tab]').forEach(button => button.addEventListener("click", () => setBackupTab(button.dataset.backupTab)));
  $("#cloudAccountButton").hidden = cloudProvider !== "cloudbase";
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
  $$('#exportForm input[name="exportScope"]').forEach(input => input.addEventListener("change", updateExportFields));
  $("#exportForm").addEventListener("submit", downloadExport);
  $("#chooseImportFile").addEventListener("click", async () => {
    if (androidNativeBackup) {
      await previewAndroidImport();
      return;
    }
    if (!desktopNativeBackup) {
      $("#importFile").click();
      return;
    }
    try {
      const payload = await desktopBridge.openBackupFile();
      const { file } = decodeNativeOpenBackupPayload(payload);
      await previewImportFile(file);
    } catch (error) {
      if (String(error?.message || error || "").includes("backup-cancelled")) return;
      console.warn("Native backup import failed", error);
      clearImportSelection();
      $("#importError").textContent = String(error?.message || "").includes("file-too-large")
        ? tr("backup.tooLarge")
        : tr("backup.invalid");
      $("#importError").hidden = false;
    }
  });
  $("#clearImportFile").addEventListener("click", () => {
    clearImportSelection();
    if (!desktopNativeBackup && !androidNativeBackup) $("#importFile").click();
  });
  $("#importFile").addEventListener("change", event => previewImportFile(event.target.files?.[0]));
  $("#restoreImport").addEventListener("click", restorePendingImport);
  $("#undoRestore").addEventListener("click", undoLastRestore);
  $("#downloadConflictRecovery")?.addEventListener("click", downloadStoredConflictRecovery);
  $("#dismissConflictRecovery")?.addEventListener("click", () => { void dismissStoredConflictRecovery(); });
  $$(".close-export-dialog").forEach(button => button.addEventListener("click", () => {
    clearImportSelection();
    $("#exportDialog").close();
  }));
  $("#saveMode").addEventListener("click", () => {
    if (!coreCloud.authExpired) return;
    if (cloudProvider === "cloudbase") openCloudBaseAuth();
    else reloadAfterSave();
  });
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
    focusTimer?.reconcile();
    if (!document.hidden) {
      pullOnReturn();
      maybeSendDailyReminder();
      if (focusTimer?.snapshot()?.status === "running") acquireFocusWakeLock();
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
    syncExportButtonPlacement();
    syncMobileToolbar();
    autoGrowTextarea($("#weeklyOutputText"));
    setDailyToolPage(dailyToolPage, { smooth: false });
    syncReviewScoreDetailsOpen();
    if ($("#reviewView")?.classList.contains("active")) renderReviewInspectorTable();
  }, { passive: true });
  document.addEventListener("pointerdown", event => {
    if (!$("#habitDialog").open || event.target.closest(".icon-picker-field, .color-picker-field")) return;
    closeHabitPickers();
  });
  document.addEventListener("focusin", event => {
    if (!$("#habitDialog").open || event.target.closest(".icon-picker-field, .color-picker-field")) return;
    closeHabitPickers();
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const pickerOpen = [$("#iconPickerPopover"), $("#colorPickerPopover")].some(panel => panel && !panel.hidden);
    if (pickerOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeHabitPickers("", true);
      return;
    }
    closeDrawer();
  }, true);
  bindGlobalKeyboardShortcuts();
}
