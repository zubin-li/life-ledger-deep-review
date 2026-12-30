// Page state shared by the pages: the runtime values read from the data core at start, the interface language,
// which day, week and month are selected, which habit is being edited, the Journal mode and filter, the backup
// dialog's pending import. Not user data (that is the data core) and not per-device preferences
// (core/device-prefs.js). React views and ui/ modules read and write `pageState.x`; the remaining page runtime still uses the bare names, which the runtime maps onto this object.
export const pageState = {
  // Runtime: read from the data core once at start (ui/runtime.js initRuntime), then fixed
  STORAGE_KEY: undefined, LANGUAGE_KEY: undefined, LANGUAGE_PREFERENCE_KEY: undefined, THEME_KEY: undefined,
  SIDEBAR_KEY: undefined, CALENDAR_VIEW_KEY: undefined, REMINDER_KEY: undefined, RESTORE_SAFETY_KEY: undefined,
  LOCAL_EDITION_KEY: undefined, LOCAL_EDITION: undefined, LOCAL_BACKUP_KEY: undefined, KEEP_ON_CLEAR: undefined,
  FOCUS_ACTIVE_KEY: undefined, MAX_IMPORT_BYTES: undefined, NAV_PAGES: undefined, cloneData: undefined,
  createId: undefined, seed: undefined, STARTER_PACK_VERSION: undefined, coreStore: undefined, coreCloud: undefined,
  stateStorage: undefined, i18n: undefined, dailyQuoteLibrary: undefined, monthNames: undefined,
  supportedLanguages: undefined, requestedLanguage: undefined, previewName: undefined, dayPlanPrototype: undefined,
  searchParams: undefined, desktopMode: undefined, cloudBaseConfigured: undefined, deploymentMode: undefined,
  hostedCloudMode: undefined, cloudProvider: undefined, photosEnabled: undefined, cloudMode: undefined,
  cloudBaseAdapter: undefined, desktopBridge: undefined, desktopNativeBackup: undefined,
  androidNativeBackup: undefined, themeChoice: undefined, systemTheme: undefined, clearSyncConflictRecord: undefined,
  clearSyncConflictStorageBlock: undefined, conflictRecoveryDownloadName: undefined,
  conflictRecoveryStorageFallbackActive: undefined, readSyncConflictRecord: undefined,
  // Runtime objects created later by the page
  deferredInstallPrompt: null, voiceReflection: null, photoMemories: null, demoLanguageSynced: null,
  googleCalendar: { configured: false, connected: false, hideRecurring: true, accounts: [], lastSyncedAt: 0, stale: false },
  // Interface language (zh/en/de); set at start from the URL / stored choice, changed by the language menu.
  currentLang: undefined,
  // Today / month calendar
  cursor: new Date(),
  selectedDate: "",
  selectedPlanningDate: "",
  calendarViewMode: "mood",
  dayPlanRoutinesExpanded: false,
  // Week and Review
  selectedWorkspaceWeek: "",
  weekChosenIn: "", // the calendar week in which the user last picked a week to show
  selectedReviewWeek: "",
  selectedFocusReviewMonth: "",
  pendingReviewScatterFocus: "",
  selectedArchiveWeek: "",
  focusReviewScope: "week",
  weekNavPulse: false,
  weekCalendarReadError: false,
  analyticsWindow: 30,
  selectedAnalyticsHabitIds: [],
  analyticsChartType: "line",
  // Habits
  editingHabitId: null,
  selectedHabitSettingsId: "",
  // Journal
  timelineCursor: new Date(),
  timelineRenderVersion: 0,
  selectedTimelineDate: undefined,
  timelineFilter: "all",
  journalMode: "timeline",
  journalVisibleCount: 24,
  journalFeedRevealFrom: 0,
  journalFeedFilterEntering: false,
  timelineListEntering: false,
  timelineListModel: { visible: [], month: [] },
  timelineCalendarEmpty: false,
  // Backup dialog
  pendingImport: null,
  pendingMediaImport: null,
  backupImportView: null, // { name, badge, summary } or { error }
  backupRestoring: "", // progress label while a restore copies photos
  // ui/week-journal.js
  journalLibraryPhotos: undefined, journalSaveTimer: undefined,
  // ui/profile-settings.js
  PROFILE_KEY: undefined, profileFrame: undefined, deviceProfileCache: undefined,
};
