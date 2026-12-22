
function loadState() {
  try {
    const stored = JSON.parse(stateStorage.getItem(STORAGE_KEY));
    if (!stored?.habits) return { ...cloneData(seed), meta: { updatedAt: 0, starterPackVersion: STARTER_PACK_VERSION } };
    const hydrated = { ...cloneData(seed), ...stored, dailyGoals: stored.dailyGoals || {}, weeklyGoals: stored.weeklyGoals || {}, longTermGoals: stored.longTermGoals || [], weeklyOutputs: stored.weeklyOutputs || {}, weeklyReviews: stored.weeklyReviews || {} };
    const migrated = migrateLocalStarterPack(hydrated);
    if (migrated !== hydrated) stateStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
    return migrated;
  } catch {
    return { ...cloneData(seed), meta: { updatedAt: 0, starterPackVersion: STARTER_PACK_VERSION } };
  }
}

function demoWorkspaceApi() {
  return window.LifeLedgerDemoWorkspace;
}

function demoDismissedStorageKey() {
  return demoWorkspaceApi()?.resolveDismissedKey(previewName) || "life-ledger-demo-dismissed-v1";
}

function isDemoWorkspaceActive() {
  return Boolean(demoWorkspaceApi()?.isDemoActive(state));
}

/** Demo workspaces pretend today is at least mid-month in the current month so review charts are not empty on the 1st. */
function effectiveDemoTodayIso() {
  const real = isoDate(new Date());
  if (!isDemoWorkspaceActive()) return real;
  const cap = isoDate(demoWorkspaceApi().demoSeedAnchor(new Date()));
  if (cap.slice(0, 7) !== real.slice(0, 7)) return real;
  return cap > real ? cap : real;
}

function demoPhotoAnchorDate() {
  const seededAt = state?.meta?.demo?.seededAt;
  if (seededAt && !Number.isNaN(Date.parse(seededAt))) return new Date(seededAt);
  return new Date();
}

function mergeDemoTimelinePhotos(photos, from, to) {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return photos;
  const demoPhotos = api.demoPhotosForRange(from, to, demoPhotoAnchorDate());
  if (!demoPhotos.length) return photos;
  return [...photos, ...demoPhotos];
}

function syncDemoCalendarPhotos(date) {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return;
  const year = date.getFullYear();
  const month = date.getMonth();
  const from = isoDate(new Date(year, month, 1, 12));
  const to = isoDate(new Date(year, month + 1, 0, 12));
  [...calendarPhotosByDate.keys()].filter(day => day >= from && day <= to).forEach(day => {
    const kept = (calendarPhotosByDate.get(day) || []).filter(photo => !photo.demo);
    if (kept.length) calendarPhotosByDate.set(day, kept);
    else calendarPhotosByDate.delete(day);
  });
  api.demoPhotosForRange(from, to, demoPhotoAnchorDate()).forEach(photo => {
    const existing = (calendarPhotosByDate.get(photo.date) || []).filter(item => !item.demo);
    calendarPhotosByDate.set(photo.date, [...existing, photo]);
  });
}

function stripDemoCalendarPhotos() {
  [...calendarPhotosByDate.keys()].forEach(day => {
    const kept = (calendarPhotosByDate.get(day) || []).filter(photo => !photo.demo);
    if (kept.length) calendarPhotosByDate.set(day, kept);
    else calendarPhotosByDate.delete(day);
  });
}

function maybeApplyDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api) return;
  const params = new URLSearchParams(location.search);
  if (previewName === api.DEMO_PREVIEW_ID && params.get("demo-reset") === "1") {
    stateStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(demoDismissedStorageKey());
    const url = new URL(location.href);
    url.searchParams.delete("demo-reset");
    history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    state = loadState();
  }
  const macLocal = desktopMode === "tauri-local";
  const showcase = Boolean(api.isPreviewShowcaseEligible?.(previewName));
  const localEdition = macLocal || api.isLocalOnlyEligible({ deploymentMode, cloudBaseConfigured });
  if ((localEdition || showcase) && localStorage.getItem(LOCAL_EDITION_KEY) === "wipe") {
    wipeLocalRecords(); // finishing "清除本机数据": photos go here, before anything reopens them
    localStorage.setItem(demoDismissedStorageKey(), "1"); // the user chose a blank start
    localStorage.setItem(LOCAL_EDITION_KEY, LOCAL_EDITION);
    state = loadState();
  }
  // No edition shows the fictional sample by itself any more (user 12/01: friends took the sample persona for the
  // owner's own leaked records). It is kept only behind ?local-preview=demo-showcase-v1, in its own storage key.
  // A device that still holds the sample drops it once at boot; the pre-sample backup in Settings stays.
  if (!showcase) {
    if (localEdition && api.isDemoActive(state)) dropSampleWorkspace(api);
    return;
  }
  const eligible = true;
  const dismissed = localStorage.getItem(demoDismissedStorageKey()) === "1";
  const storedRaw = stateStorage.getItem(STORAGE_KEY);
  if (!api.shouldSeedDemo({ eligible, dismissed, storedRaw, state })) return;
  const demoAnchor = api.demoSeedAnchor?.(new Date()) ?? new Date();
  const demoState = api.buildDemoWorkspace({
    now: demoAnchor,
    lang: currentLang,
    seedHabits: cloneData(seed.habits),
  });
  if (window.LifeLedgerLedger?.buildDemoSample) {
    demoState.ledger = window.LifeLedgerLedger.buildDemoSample({
      now: demoAnchor,
      realToday: isoDate(new Date()),
      lang: currentLang,
      contentSeed: demoState.meta?.demo?.contentSeed,
    });
    const habitIds = (demoState.habits || []).map(h => h.id);
    window.LifeLedgerLedger.alignDemoMoodWithSpend?.(demoState.logs, demoState.ledger, demoAnchor);
    window.LifeLedgerLedger.alignDemoMoodWithBudgetOverspend?.(demoState.logs, demoState.ledger, demoAnchor);
    window.LifeLedgerLedger.alignDemoHabitCompletionWithSpend?.(demoState.logs, demoState.ledger, habitIds, demoAnchor);
    demoState.focusSessions = window.LifeLedgerLedger.alignDemoFocusWithSpend?.(
      demoState.focusSessions,
      demoState.ledger,
      demoAnchor,
    ) ?? demoState.focusSessions;
  }
  state = { ...cloneData(seed), ...demoState };
  saveState();
}

function maybeRealignDemoInsights() {
  const api = demoWorkspaceApi();
  if (!api?.needsDemoInsightAlign?.(state)) return;
  const patch = api.realignDemoInsights(state, window.LifeLedgerLedger, new Date());
  if (!patch) return;
  state = { ...state, ...patch };
  saveState();
}

function maybeClipDemoLedgerFuture() {
  if (!isDemoWorkspaceActive()) return;
  const clip = window.LifeLedgerLedger?.clipDemoTransactionsToRealToday;
  if (!clip) return;
  const real = isoDate(new Date());
  const next = clip(state.ledger, real);
  if (next === state.ledger || !next) return;
  state = { ...state, ledger: next };
  saveState();
}

function renderDemoNotice() {
  const notice = $("#demoWorkspaceNotice");
  if (!notice) return;
  const api = demoWorkspaceApi();
  const active = Boolean(api?.isDemoActive(state));
  notice.hidden = !active;
  if (!active) return;
  const copy = api.demoNoticeCopy(currentLang);
  setText("#demoWorkspaceNoticeText", copy.message);
  const clearButton = $("#clearDemoWorkspace");
  if (clearButton) {
    clearButton.textContent = copy.clear;
    clearButton.setAttribute("aria-label", copy.clear);
  }
  const resetButton = $("#demoPreviewReset");
  if (resetButton) {
    const showPreviewReset = previewName === api.DEMO_PREVIEW_ID;
    resetButton.hidden = !showPreviewReset;
    resetButton.textContent = copy.previewReset;
    resetButton.setAttribute("aria-label", copy.previewReset);
  }
}

// Replaces the sample with a blank workspace: records, plans, money, focus and the sample photos on the walls.
function dropSampleWorkspace(api) {
  state = api.buildClearedWorkspace({
    seedHabits: cloneData(seed.habits),
    starterPackVersion: STARTER_PACK_VERSION,
  });
  localStorage.setItem(demoDismissedStorageKey(), "1");
  stripDemoCalendarPhotos();
  void removeDemoWallPhotos().then(() => window.LifeLedgerTodayWidgets?.render?.());
  saveState();
}

async function clearDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return;
  const copy = api.demoNoticeCopy(currentLang);
  if (!(await appConfirm(copy.confirm))) return;
  dropSampleWorkspace(api);
  renderDemoNotice();
  renderAll();
  showToast(copy.cleared);
}

async function resetPreviewDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api || previewName !== api.DEMO_PREVIEW_ID) return;
  const copy = api.demoNoticeCopy(currentLang);
  if (!(await appConfirm(copy.confirm))) return;
  stateStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(demoDismissedStorageKey());
  state = loadState();
  maybeApplyDemoWorkspace();
  maybeRealignDemoInsights();
  maybeClipDemoLedgerFuture();
  stripDemoCalendarPhotos();
  renderDemoNotice();
  renderAll();
  showToast(copy.cleared);
}

function cleanStarterWorkspaceBase() {
  const api = demoWorkspaceApi();
  if (api) {
    return api.buildClearedWorkspace({
      seedHabits: cloneData(seed.habits),
      starterPackVersion: STARTER_PACK_VERSION,
    });
  }
  return {
    ...cloneData(seed),
    meta: { updatedAt: Date.now(), starterPackVersion: STARTER_PACK_VERSION },
  };
}

function dismissDemoMetadataAfterRestore() {
  const api = demoWorkspaceApi();
  if (!api) return;
  localStorage.setItem(demoDismissedStorageKey(), "1");
  if (!api.isDemoActive(state)) return;
  state.meta = {
    ...(state.meta || {}),
    demo: { version: api.DEMO_META_VERSION, active: false },
  };
}

function migrateLocalStarterPack(stored) {
  const requestedMode = new URLSearchParams(location.search).get("mode");
  if (requestedMode === "cloudflare" || window.LifeLedgerCloudBase?.deploymentConfig?.().configured) return stored;
  if ((stored.meta?.starterPackVersion || 0) >= STARTER_PACK_VERSION) return stored;

  const habits = Array.isArray(stored.habits) ? stored.habits : [];
  const ids = new Set(habits.map(habit => habit.id));
  const legacyCount = [...LEGACY_STARTER_HABIT_IDS].filter(id => ids.has(id)).length;
  const alreadyCurrent = [...CURRENT_STARTER_HABIT_IDS].some(id => id !== "strength" && ids.has(id));
  const meta = { ...(stored.meta || {}), starterPackVersion: STARTER_PACK_VERSION };

  if (legacyCount < 3 || alreadyCurrent) return { ...stored, meta };

  const customHabits = habits.filter(habit => !LEGACY_STARTER_HABIT_IDS.has(habit.id));
  return {
    ...stored,
    habits: [...cloneData(seed.habits), ...customHabits],
    meta: { ...meta, updatedAt: Date.now() },
  };
}
