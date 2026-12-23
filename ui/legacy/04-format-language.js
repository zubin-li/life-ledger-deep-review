function weekdayName(day) { return i18n[currentLang].weekdayNames[day]; }
function weekdayShortName(day) {
  const name = weekdayName(day);
  return currentLang === "zh" ? name.replace(/^星期/, "周") : name.slice(0, 3);
}
function monthName(monthIndex) { return monthNames[currentLang]?.[monthIndex] || String(monthIndex + 1); }
function formatDateChip(date) {
  return tr("dateChip", { year: date.getFullYear(), month: date.getMonth() + 1, monthName: monthName(date.getMonth()), day: date.getDate(), weekday: weekdayName(date.getDay()) });
}
// Built-in habits are shown in the UI language until the user renames them.
function displayHabitName(habit) {
  const local = i18n[currentLang].defaultHabits[habit.id];
  if (!local) return habit.name;
  const isDefaultName = !habit.name || Object.values(i18n).some(lang => lang.defaultHabits?.[habit.id] === habit.name);
  return isDefaultName ? local : habit.name;
}
function displayUnit(unit) { return i18n[currentLang].units[unit] || unit; }
function moodLabel(mood) { return i18n[currentLang].mood.values[mood] || mood; }
function iconKey(habit) { return iconCatalog[habit.icon] ? habit.icon : (defaultHabitIcons[habit.id] || "target"); }
function renderIcon(value, className = "") {
  const key = iconCatalog[value] ? value : "target";
  return `<svg class="lucide-icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconCatalog[key]}</svg>`;
}
function setText(selector, value) { const el = $(selector); if (el && !el.closest("[data-react-owned]")) el.textContent = value; }
function setPlaceholder(selector, value) { const el = $(selector); if (el && !el.closest("[data-react-owned]")) el.placeholder = value; }
function setAria(selector, value) { const el = $(selector); if (el && !el.closest("[data-react-owned]")) el.setAttribute("aria-label", value); }
function languageText(zh, en, de) { return currentLang === "zh" ? zh : currentLang === "de" ? de : en; }
// "慎终如始，则无败事。——《道德经》" → { text, source }; the source part is optional.
function parseCustomQuotes(raw) {
  return String(raw || "").split(/\n+/).map(line => line.trim()).filter(Boolean).slice(0, 100).map(line => {
    const m = /^(.*?)\s*(?:——|—|--)\s*(.+)$/.exec(line);
    return m && m[1] ? { text: m[1].trim().slice(0, 300), source: m[2].trim().slice(0, 120) } : { text: line.slice(0, 300), source: "" };
  });
}
function customQuotes() {
  const q = state?.quoteSettings;
  return q?.mode === "custom" && Array.isArray(q.items) ? q.items.filter(item => item && String(item.text || "").trim()) : [];
}
function quoteFor(slot = 0) {
  const custom = customQuotes();
  const library = custom.length ? custom : dailyQuoteLibrary[currentLang] || dailyQuoteLibrary.en;
  const now = new Date();
  const dayNumber = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return library[(dayNumber + slot) % library.length];
}
function applyTheme() {
  const resolved = themeChoice === "system" ? (systemTheme.matches ? "dark" : "light") : themeChoice;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#17191d" : "#f5f5f7");
  if ($("#themeSelect")) $("#themeSelect").value = themeChoice;
  setText("#themeCurrentIcon", { system: "◐", light: "☀", dark: "☾" }[themeChoice]);
}
function applyFont() {
  const storedFont = localStorage.getItem("life-ledger-font");
  const font = ["rounded", "serif"].includes(storedFont) ? storedFont : "system";
  if (document.documentElement?.dataset) {
    if (font === "system") delete document.documentElement.dataset.font;
    else document.documentElement.dataset.font = font;
  }
  if ($("#fontSelect")) $("#fontSelect").value = font;
}
function applySidebarState() {
  document.body.classList.toggle("sidebar-collapsed", sidebarCollapsed);
  const button = $("#sidebarToggle");
  if (!button) return;
  const label = sidebarCollapsed
    ? languageText("展开侧边栏", "Expand sidebar", "Seitenleiste öffnen")
    : languageText("收起侧边栏", "Collapse sidebar", "Seitenleiste schließen");
  button.setAttribute("aria-label", label);
  button.setAttribute("title", label);
  button.setAttribute("aria-expanded", String(!sidebarCollapsed));
}
function applyLanguage() {
  // only on change: every write fires a mutation the Mac shell turns into a native menu rebuild
  if (document.documentElement.lang !== i18n[currentLang].locale) document.documentElement.lang = i18n[currentLang].locale;
  document.body.dataset.language = currentLang;
  document.title = tr("title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", tr("metaDescription"));
  setText(".brand strong", tr("brand"));
  setText(".brand small", tr("brandSmall"));
  $(".brand")?.setAttribute("aria-label", tr("brand"));
  setText(".nav-more .nav-label", languageText("更多", "More", "Mehr"));
  $$(".nav-item[data-view]").forEach(button => {
    const icon = $(".nav-icon", button)?.textContent || "";
    const full = tr(`nav.${button.dataset.view}`), short = currentLang === "de" && button.dataset.view === "habits" ? "Gewohnh." : currentLang === "de" && button.dataset.view === "insights" ? "Einbl." : "";
    button.innerHTML = `<span class="nav-icon">${icon}</span><span class="nav-label">${short ? `<span class="nav-label-full">${full}</span><span class="nav-label-short" aria-hidden="true">${short}</span>` : full}</span>`;
    button.setAttribute("title", tr(`nav.${button.dataset.view}`));
    if (button.dataset.view === "insights") button.hidden = !hostedCloudMode;
  });
  setAria(".main-nav", languageText("主导航", "Main navigation", "Hauptnavigation"));
  setText(".sidebar-note p", "");
  const note = $(".sidebar-note p");
  const sidebarQuote = quoteFor(1);
  if (note) note.innerHTML = `${escapeHtml(sidebarQuote.text)}${sidebarQuote.source ? `<small>${escapeHtml(sidebarQuote.source)}</small>` : ""}`;
  setText(".profile strong", getDeviceProfile().name || (demoWorkspaceApi()?.isDemoActive(state) ? languageText("于朦胧", "Alan", "Alan") : tr("profileName")));
  renderDeviceProfile();
  $("#exportButton")?.setAttribute("title", tr("exportTitle"));
  $("#exportButton")?.setAttribute("aria-label", tr("exportTitle"));
  setAria("#cloudAccountButton", tr("cloudbase.account"));
  $("#cloudAccountButton")?.setAttribute("title", tr("cloudbase.account"));
  $$('[data-install-app]').forEach(button => {
    button.setAttribute("title", deferredInstallPrompt ? tr("pwa.ready") : tr("pwa.install"));
    button.setAttribute("aria-label", tr("pwa.install"));
  });
  setText("#settingsInstallLabel", tr("pwa.install"));
  setText("#settingsInstallHelp", languageText("放到桌面或主屏幕，像应用一样打开", "Add it to your desktop or home screen and open it like an app", "Auf Desktop oder Home-Bildschirm legen und wie eine App öffnen"));
  const languageSelect = $("#languageSelect");
  const languageFlag = $("#languageFlag");
  if (languageSelect) languageSelect.value = currentLang;
  if (languageFlag) languageFlag.textContent = currentLang === "zh" ? "🇨🇳" : currentLang === "de" ? "🇩🇪" : "🇬🇧";
  setAria("#languageSelect", currentLang === "zh" ? "选择界面语言" : currentLang === "de" ? "Sprache der Oberfläche wählen" : "Select interface language");
  const activeView = $(".nav-item.active")?.dataset.view || "today";
  document.body.dataset.activeView = activeView;
  setText("#viewTitle", tr(`viewTitles.${activeView}`));
  setText(".date-jump span:first-of-type", tr("yearSuffix"));
  setText(".date-jump span:last-of-type", tr("monthSuffix"));
  setAria("#yearSelect", languageText("选择年份", "Select year", "Jahr wählen"));
  setAria("#monthSelect", languageText("选择月份", "Select month", "Monat wählen"));
  setText("#todayButton", tr("todayButton"));
  setText("#mobileToolbarLabel", tr("toolbar.short"));
  setAria("#mobileToolbarToggle", mobileToolbarOpen ? tr("toolbar.close") : tr("toolbar.open"));
  const heroQuote = quoteFor(0);
  setText(".hero-copy h2", heroQuote.text);
  setText(".quote-source", heroQuote.source);
  setText(".progress-orbit-label", tr("hero.progress"));
  setText(".mood-card .kicker", tr("mood.kicker"));
  setText(".mood-card h3", tr("mood.title"));
  applyMoodReasonLanguage();
  photoMemories?.setLanguage(currentLang);
  $$("#quickMood button, #drawerMood button").forEach(button => {
    button.innerHTML = `<span class="mood-option-icon mood-${button.dataset.mood === "低落" ? "low" : button.dataset.mood === "平静" ? "calm" : "good"}">${moodCalendarIcon(button.dataset.mood)}</span>${moodLabel(button.dataset.mood)}`;
  });
  setText("#timelineKicker", tr("timeline.kicker"));
  setText("#timelineTitle", tr("timeline.title"));
  setText("#timelineDescription", tr("timeline.description"));
  setAria("#timelinePreviousMonth", tr("timeline.previous"));
  setAria("#timelineNextMonth", tr("timeline.next"));
  setText(".habits-heading .kicker", tr("foundations.kicker"));
  setText(".habits-heading h2", tr("foundations.title"));
  setAria("#todayHabitCarousel", tr("foundations.carousel"));
  setAria("#todayHabitViewport", tr("foundations.carousel"));
  setAria("#habitCarouselNav", tr("foundations.carousel"));
  setAria("#previousHabitPage", tr("foundations.previousPage"));
  setAria("#nextHabitPage", tr("foundations.nextPage"));
  applyFocusLanguage();
  setText('[data-plan="selected-day"] .kicker', tr("todayGoals.kicker"));
  setText('[data-plan="selected-day"] .daily-goals-heading h3', tr("todayGoals.title"));
  setText('[data-plan="selected-day"] .daily-goals-heading p', tr("todayGoals.desc"));
  setAria("#previousPlanDay", tr("todayGoals.previous"));
  setAria("#nextPlanDay", tr("todayGoals.next"));
  setText("#openDayPlan span", tr("dayPlan.open"));
  setAria("#openDayPlan", tr("dayPlan.open"));
  setText("#dayPlanDialogKicker", tr("todayGoals.kicker"));
  setText("#dayPlanDialogScheduleTitle", tr("dayPlan.schedule"));
  setText("#drawerScheduleTitle", tr("dayPlan.schedule"));
  setAria(".close-day-plan", tr("dayPlan.close"));
  applyCalendarLanguage();
  setText(".daily-journal-card .kicker", tr("journal.kicker"));
  setText(".daily-journal-card h3", tr("journal.title"));
  setText(".daily-journal-card .daily-goals-heading p", tr("journal.desc"));
  setText("#homeJournalSave", tr("journal.autosaved"));
  setPlaceholder("#homeDayNote", tr("journal.placeholder"));
  setText("#journalToolTab span", tr("journal.tabReflection"));
  setText("#focusToolTab span", tr("journal.tabFocus"));
  setAria("#dailyToolTabs", tr("journal.switchAria"));
  setAria('#dailyToolTabs [data-daily-tool="journal"]', tr("journal.showReflection"));
  setAria('#dailyToolTabs [data-daily-tool="focus"]', tr("journal.showFocus"));
  setAria('[data-daily-tool-page="journal"]', tr("journal.showReflection"));
  setAria('[data-daily-tool-page="focus"]', tr("journal.showFocus"));
  setAria(".daily-tool-pagination", tr("journal.switchAria"));
  setText(".calendar-toolbar .kicker", tr("calendar.kicker"));
  setText(".calendar-toolbar p", tr("calendar.desc"));
  setAria("#prevMonth", tr("calendar.prev"));
  setAria("#nextMonth", tr("calendar.next"));
  setAria("#calendarViewSwitch", tr("calendar.viewMode"));
  setText('[data-calendar-view="mood"] span', tr("calendar.viewMood"));
  setText('[data-calendar-view="heatmap"] span', tr("calendar.viewHeatmap"));
  const weekdayRow = $(".weekdays");
  if (weekdayRow) weekdayRow.innerHTML = i18n[currentLang].calendar.weekdays.map(day => `<span>${day}</span>`).join("");
  renderCalendarLegend();
  setText("#weeklyWorkspaceTitle", tr("week.title"));
  setAria("#previousWorkspaceWeek", tr("week.previous"));
  setAria("#nextWorkspaceWeek", tr("week.next"));
  setText(".weekly-card-heading .kicker", tr("week.checklist"));
  setText(".weekly-card-heading h3", tr("week.goalsTitle"));
  setText('[data-goal-horizon="week"]', tr("longTerm.tabWeek"));
  setText('[data-goal-horizon="long"]', tr("longTerm.tabLong"));
  setAria("#goalHorizonSwitch", languageText("目标周期", "Goal horizon", "Zielhorizont"));
  setText("#longTermKicker", tr("longTerm.kicker"));
  setText("#longTermTitle", tr("longTerm.title"));
  setText("#longTermDescription", tr("longTerm.description"));
  setText("#addLongTermGoal b", tr("longTerm.add"));
  setText("#longTermDialogKicker", tr("longTerm.dialogKicker"));
  setText("#longTermNameLabel", tr("longTerm.name"));
  setText("#longTermNextLabel", tr("longTerm.next"));
  setText("#longTermReviewLabel", tr("longTerm.review"));
  setText("#longTermStatusLabel", tr("longTerm.status"));
  setText('#longTermGoalForm option[value="active"]', tr("longTerm.active"));
  setText('#longTermGoalForm option[value="paused"]', tr("longTerm.paused"));
  setText('#longTermGoalForm option[value="completed"]', tr("longTerm.completed"));
  setText("#deleteLongTermGoal", tr("longTerm.delete"));
  setText("#longTermGoalForm .secondary-button", tr("longTerm.cancel"));
  setText("#saveLongTermGoal", tr("longTerm.save"));
  setText(".weekly-writing-heading .kicker", tr("week.outputKicker"));
  setText(".weekly-writing-heading h3", tr("week.outputTitle"));
  setText(".weekly-writing-heading .autosave", tr("week.autosave"));
  setPlaceholder("#weeklyOutputText", tr("week.outputPlaceholder"));
  const weeklyFooter = $(".weekly-writing-panel footer span:last-child");
  if (weeklyFooter) weeklyFooter.textContent = tr("week.savedToWeek");
  setText(".chart-panel .kicker", languageText("节奏", "RHYTHM", "RHYTHMUS"));
  setText(".chart-panel h3", tr("review.rhythm"));
  setText(".chart-panel .panel-meta", tr("review.byDate"));
  setText(".resistance-panel .kicker", tr("review.analyticsKicker"));
  setText(".resistance-panel h3", tr("review.analyticsTitle"));
  setText("#analyticsMetricLabel", tr("review.selectMetrics"));
  setText("#addPeriodTarget", tr("review.addMetric"));
  setText('[data-analytics-chart="line"]', tr("review.lineView"));
  setText('[data-analytics-chart="bar"]', tr("review.barView"));
  setAria("#analyticsChartMode", tr("review.chartType"));
  setText(".monthly-reflection-panel .kicker", languageText("月度感想", "MONTHLY REFLECTION", "MONATSREFLEXION"));
  setText(".monthly-reflection-panel h3", tr("review.reflection"));
  setText(".monthly-reflection-panel .autosave", tr("week.autosave"));
  
  setText(".settings-intro .kicker", languageText("习惯", "HABITS", "GEWOHNHEITEN"));
  setText("#addHabitButton", tr("habits.add"));
  applyDialogLanguage();
  setText("#saveState", tr("drawer.saveIdle"));
  setText("#completeDay", tr("drawer.complete"));
  setAria("#closeDrawer", tr("drawer.close"));
  setText(".drawer-content section:nth-child(1) .drawer-section-title h3", tr("drawer.goalTitle"));
  setText(".drawer-content section:nth-child(2) .drawer-section-title h3", tr("dayPlan.schedule"));
  setText(".drawer-content section:nth-child(3) .drawer-section-title h3", tr("drawer.moodTitle"));
  setText('label[for="dayNote"] h3', tr("drawer.noteTitle"));
  setText('label[for="dayNote"] span', tr("drawer.markdown"));
  const drawerDate = parseDate(selectedDate);
  setText("#drawerWeekday", weekdayName(drawerDate.getDay()).toUpperCase());
  setText("#drawerDate", formatDateChip(drawerDate));
  setPlaceholder("#dayNote", tr("drawer.notePlaceholder"));
  setText("#toast p", tr("toast.saved"));
  $("#themeControl")?.setAttribute("aria-label", tr("theme.label"));
  setAria("#themeSelect", tr("theme.label"));
  const themeSelect = $("#themeSelect");
  if (themeSelect) {
    themeSelect.options[0].textContent = tr("theme.system");
    themeSelect.options[1].textContent = tr("theme.light");
    themeSelect.options[2].textContent = tr("theme.dark");
    const fontOptions = $("#fontSelect")?.options;
    if (fontOptions) {
      setAria("#fontSelect", languageText("字体", "Font", "Schrift"));
      fontOptions[0].textContent = languageText("苹方 / SF", "SF Pro", "SF Pro");
      fontOptions[1].textContent = languageText("圆体", "SF Rounded", "SF Rounded");
      fontOptions[2].textContent = languageText("宋体 / New York", "New York", "New York");
    }
  }
  setText("#exportDialogTitle", tr("export.title"));
  setText("#backupKicker", tr("backup.kicker"));
  setText("#backupIntroTitle", tr("backup.introTitle"));
  setText("#backupIntroHelp", tr("backup.introHelp"));
  setAria(".backup-tabs", tr("backup.tabsAria"));
  setText("#backupExportTab", tr("backup.tabExport"));
  setText("#backupImportTab", tr("backup.tabImport"));
  setText("#exportSectionTitle", tr("backup.exportTitle"));
  setText("#exportSectionHelp", tr("backup.exportHelp"));
  setText("#restoreSectionTitle", tr("backup.restoreTitle"));
  setText("#restoreSectionHelp", tr("backup.restoreHelp"));
  setText("#chooseImportTitle", tr("backup.chooseTitle"));
  setText("#chooseImportHelp", tr("backup.chooseHelp"));
  setText("#clearImportFile", tr("backup.reselect"));
  setText("#restoreImport", tr("backup.restore"));
  setText("#importSafetyNote", tr("backup.safety"));
  setText("#undoRestore", tr("backup.undo"));
  setText("#conflictRecoveryTitle", tr("backup.conflictTitle"));
  setText("#conflictRecoveryHelp", tr("backup.conflictHelp"));
  setText("#downloadConflictRecovery", tr("backup.conflictDownload"));
  setText("#dismissConflictRecovery", tr("backup.conflictDismiss"));
  setText("#mediaBackupTitle", tr("backup.mediaTitle"));
  setText("#mediaBackupHelp", tr("backup.mediaHelp"));
  setText("#exportAllTitle", tr("export.all"));
  setText("#exportAllHelp", tr("export.allHelp"));
  setText("#exportMonthTitle", tr("export.month"));
  setText("#exportMonthHelp", tr("export.monthHelp"));
  setText("#exportWeekTitle", tr("export.week"));
  setText("#exportWeekHelp", tr("export.weekHelp"));
  setText("#exportDayTitle", tr("export.day"));
  setText("#exportDayHelp", tr("export.dayHelp"));
  setText("#exportCancel", tr("export.cancel"));
  setText("#exportConfirm", tr("export.confirm"));
  setText("#celebrationText", tr("celebration"));
  applyCloudBaseLanguage();
  applyReminderLanguage();
  applyTheme();
  applySidebarState();
  renderIconPicker();
  setSaveMode(cloudMode ? "cloud" : "", cloudMode ? tr("save.cloudSaved") : tr("save.localPreview"));
  if (isDemoWorkspaceActive() && demoLanguageSynced !== currentLang) {
    const api = demoWorkspaceApi();
    if (api) {
      state = api.relocalizeDemoWorkspace(state, currentLang);
      if (window.LifeLedgerLedger?.relocalizeDemoLedger) {
        state.ledger = window.LifeLedgerLedger.relocalizeDemoLedger(state.ledger, currentLang);
      }
      demoLanguageSynced = currentLang;
      saveState({ skipCloud: true });
    }
  }
  applyStaticLanguage();
  syncJournalMonthOptions();
}
// Strings that are created once (static HTML, one-off widgets) and so are missed by the page renderers.
function applyStaticLanguage() {
  const L = languageText, each = (sel, fn) => $$(sel).filter(n => !n.closest("[data-react-owned]")).forEach(fn);
  setAria(".daily-planning-grid", L("今日日程与复盘", "Daily calendar and reflection", "Tagesplan und Reflexion"));
  setAria("#weekCalendar", L("周日历", "Week calendar", "Wochenkalender"));
  setAria("#weekAgenda", L("本周日程", "Week agenda", "Wochenagenda"));
  setAria("#weeklyGoalInput", L("添加本周目标", "Add weekly goal", "Wochenziel hinzufügen"));
  setAria("#habitLibraryOverview", L("习惯概览", "Habit overview", "Gewohnheiten im Überblick"));
  setAria(".habit-settings-table", L("习惯列表", "Habits", "Gewohnheiten"));
  setAria("#habitStreakCalendar", L("连续记录", "Habit streak", "Serie"));
  setAria("#timelineFilter", L("时间轴筛选", "Timeline filter", "Zeitleisten-Filter"));
  setAria("#timelineEntryList", L("时间轴条目", "Timeline entries", "Einträge"));
  setAria("#timelineDetail", L("条目详情", "Entry detail", "Eintrag"));
  setAria("#journalFeedPane", L("时间轴", "Timeline", "Zeitleiste"));
  setAria("#reviewTrendChart", L("本月每天的完成率", "Completion, day by day", "Erfüllung Tag für Tag"));
  setAria("#focusPresetGroup", L("计时长度", "Timer length", "Timerlänge"));
  setAria("#longTermGoalForm header button[aria-label]", L("关闭", "Close", "Schließen"));
  // timeline calendar repeats the Today calendar controls
  setAria("#journalCalendarViewSwitch", tr("calendar.viewMode"));
  each('#journalCalendarViewSwitch [data-calendar-view="mood"] span', n => { n.textContent = tr("calendar.viewMood"); });
  each('#journalCalendarViewSwitch [data-calendar-view="heatmap"] span', n => { n.textContent = tr("calendar.viewHeatmap"); });
  setAria("#journalPrevMonth", tr("calendar.prev")); setAria("#journalNextMonth", tr("calendar.next"));
  each(".weekdays", row => [...row.children].forEach((n, i) => { n.textContent = i18n[currentLang].calendar.weekdays[i]; }));
  // settings dialog
  const settingsLabel = L("设置", "Settings", "Einstellungen");
  setAria("#settingsButton", settingsLabel); $("#settingsButton")?.setAttribute("title", settingsLabel);
  setAria("#settingsDialog .close-settings", L("关闭", "Close", "Schließen"));
  setText("#settingsFontPreview", L("不积跬步，无以至千里。 Aa 123", "Small steady steps. Aa 123", "Kleine, stetige Schritte. Aa 123"));
  // dictation buttons + week module collapse
  each(".field-voice-button:not(.is-listening)", b => { b.querySelector("span").textContent = L("语音输入", "Dictate", "Diktieren"); b.setAttribute("aria-label", L("语音输入", "Dictate", "Diktieren")); });
  each("#weekView .module-card[data-module] .module-collapse-toggle", t => t.setAttribute("aria-label", t.closest(".module-card").classList.contains("is-collapsed") ? L("展开", "Expand", "Ausklappen") : L("收起", "Collapse", "Einklappen")));
  // habit inspector form: its values were filled once in the old language
  if (selectedHabitSettingsId && $("#habitInspectorForm") && !$("#habitInspectorForm").dataset.dirty) populateHabitInspectorForm(selectedHabitSettingsId);
  // focus label falls back to the sample's default topic, which is localized with the sample
  setText("#focusInlineLabel", focusTimer?.snapshot?.()?.label || state.focusSettings?.defaultTopic || tr("focus.untitled"));
}
function applyFocusLanguage() {
  setText("#focusOverviewKicker", tr("focus.kicker"));
  setText("#focusOverviewTitle", tr("focus.overviewTitle"));
  setText("#focusOverviewHint", tr("focus.overviewHint"));
  setText("#focusSettingsLabel", tr("focus.settings"));
  setAria("#openFocusTimer", tr("focus.settings"));
  setAria("#focusQuickPresets", tr("focus.presetSummary", { focus: 25, break: 5 }));
  setText("#focusDialogKicker", tr("focus.dialogKicker"));
  setText("#focusDialogTitle", tr("focus.dialogTitle"));
  setText("#focusCustomLabelText", tr("focus.customLabel"));
  setPlaceholder("#focusCustomLabel", tr("focus.customPlaceholder"));
  setText("#focusCustomPresetLabel", tr("focus.custom"));
  setText("#focusMinutesLabel", tr("focus.focusMinutes"));
  setText("#focusBreakMinutesLabel", tr("focus.breakMinutes"));
  setText("#focusSoundLabel", tr("focus.sound"));
  setText("#focusNotifyLabel", tr("focus.notify"));
  setText("#focusWakeLockLabel", tr("focus.wakeLock"));
  setText("#focusFinish", tr("focus.finish"));
  setText("#focusInterrupt", tr("focus.interrupt"));
  setText("#focusSkipBreak", tr("focus.skipBreak"));
  setText("#focusCaveat", tr("focus.caveat"));
  setAria(".close-focus-dialog", tr("focus.close"));
  setText("#focusReviewKicker", tr("focus.reviewKicker"));
  setText("#focusReviewTitle", tr("focus.reviewTitle"));
  setText("#focusReviewWeekLabel", tr("focus.reviewWeek"));
  setText("#focusReviewMonthLabel", tr("focus.reviewMonth"));
  setAria("#focusReviewScope", tr("focus.reviewScope"));
  $$('[data-focus-review-scope]').forEach(button => { button.textContent = tr(`focus.${button.dataset.focusReviewScope === "week" ? "scopeWeek" : "scopeMonth"}`); });
  setText("#focusReviewUnit", tr("focus.reviewUnit"));
  setAria("#focusReviewBars", tr("focus.reviewChart"));
  renderFocusOverview();
  renderFocusTimer(focusTimer?.snapshot() || null);
}
function applyCloudBaseLanguage() {
  setText("#cloudbaseAuthKicker", tr("cloudbase.kicker"));
  setText("#cloudbaseAuthTitle", tr("cloudbase.title"));
  setText("#cloudbaseAuthIntro", tr("cloudbase.intro"));
  setText("#cloudbaseEmailLabel", tr("cloudbase.email"));
  setText("#cloudbaseCodeLabel", tr("cloudbase.code"));
  setPlaceholder("#cloudbaseCode", tr("cloudbase.codePlaceholder"));
  setText("#cloudbaseSendCode", tr("cloudbase.send"));
  setText("#cloudbaseAuthNote", tr("cloudbase.note"));
  setText("#cloudbaseAuthCancel", tr("cloudbase.later"));
  setText("#cloudbaseAuthConfirm", tr("cloudbase.confirm"));
  setText("#cloudbaseSignOut", tr("cloudbase.signOut"));
  setAria(".close-cloudbase-auth", tr("cloudbase.close"));
}
function applyDialogLanguage() {
  setText("#habitForm header .kicker", tr("dialog.kicker"));
  setAria(".close-habit-dialog", tr("dialog.close"));
  setText("#habitNameLabel", tr("dialog.name"));
  setText("#habitNoteLabel", tr("dialog.note"));
  setPlaceholder('#habitForm textarea[name="note"]', tr("dialog.notePlaceholder"));
  setText("#habitTrackingModeLabel", tr("dialog.trackingMode"));
  setText("#habitTrackingCheckLabel", tr("dialog.trackingCheck"));
  setText("#habitTrackingCheckHelp", tr("dialog.trackingCheckHelp"));
  setText("#habitTrackingMeasuredLabel", tr("dialog.trackingMeasured"));
  setText("#habitTrackingMeasuredHelp", tr("dialog.trackingMeasuredHelp"));
  setText("#habitIconLabel", tr("dialog.icon"));
  setText("#habitColorLabel", tr("dialog.color"));
  setText("#habitTargetLabel", tr("dialog.target"));
  setText("#habitUnitLabel", tr("dialog.unit"));
  setText("#habitFrequencyLabel", tr("dialog.frequency"));
  setText("#habitScheduleLabel", tr("dialog.schedule"));
  setText("#habitPeriodTargetLabel", tr("dialog.periodTarget"));
  setText("#habitEffectiveDateLabel", tr("dialog.effectiveDate"));
  setText("#habitPreviewKicker", tr("dialog.preview"));
  setAria("#iconPickerPopover", tr("dialog.icon"));
  setAria("#colorPickerPopover", tr("dialog.color"));
  setPlaceholder('#habitForm input[name="name"]', tr("dialog.namePlaceholder"));
  $$('select[name="frequency"]').forEach(frequency => {
    frequency.options[0].textContent = tr("habits.daily");
    frequency.options[1].textContent = languageText("每周", "Weekly", "Wöchentlich");
    frequency.options[2].textContent = languageText("每月", "Monthly", "Monatlich");
  });
  setText(".daily-score-choice strong", tr("dialog.dailyScore"));
  setText(".daily-score-choice small", tr("dialog.dailyScoreHelp"));
  setText(".form-hint", tr("dialog.hint"));
  setText("#deleteHabitButton", tr("dialog.delete"));
  setText("#habitForm .secondary-button", tr("dialog.cancel"));
  setText("#saveHabit", tr("dialog.save"));
  const habit = state?.habits?.find(h => h.id === editingHabitId);
  setText("#habitDialogTitle", habit ? tr("dialog.editTitle", { habit: displayHabitName(habit) }) : tr("dialog.addTitle"));
  renderColorPicker();
  updateHabitFormPreview();
}
