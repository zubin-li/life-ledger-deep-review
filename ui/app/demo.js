// Moved from ui/legacy/05-data-load-demo.js (the old public/app.js).
export function demoWorkspaceApi() {
  return window.LifeLedgerDemoWorkspace;
}

export function demoDismissedStorageKey() {
  return demoWorkspaceApi()?.resolveDismissedKey(previewName) || "life-ledger-demo-dismissed-v1";
}

export function isDemoWorkspaceActive() {
  return Boolean(demoWorkspaceApi()?.isDemoActive(state));
}

/** Demo workspaces pretend today is at least mid-month in the current month so review charts are not empty on the 1st. */
export function effectiveDemoTodayIso() {
  const real = isoDate(new Date());
  if (!isDemoWorkspaceActive()) return real;
  const cap = isoDate(demoWorkspaceApi().demoSeedAnchor(new Date()));
  if (cap.slice(0, 7) !== real.slice(0, 7)) return real;
  return cap > real ? cap : real;
}

export function demoPhotoAnchorDate() {
  const seededAt = state?.meta?.demo?.seededAt;
  if (seededAt && !Number.isNaN(Date.parse(seededAt))) return new Date(seededAt);
  return new Date();
}

export function mergeDemoTimelinePhotos(photos, from, to) {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return photos;
  const demoPhotos = api.demoPhotosForRange(from, to, demoPhotoAnchorDate());
  if (!demoPhotos.length) return photos;
  return [...photos, ...demoPhotos];
}

export function syncDemoCalendarPhotos(date) {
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

export function stripDemoCalendarPhotos() {
  [...calendarPhotosByDate.keys()].forEach(day => {
    const kept = (calendarPhotosByDate.get(day) || []).filter(photo => !photo.demo);
    if (kept.length) calendarPhotosByDate.set(day, kept);
    else calendarPhotosByDate.delete(day);
  });
}

export function maybeApplyDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api) return;
  const params = new URLSearchParams(location.search);
  if (previewName === api.DEMO_PREVIEW_ID && params.get("demo-reset") === "1") {
    stateStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(demoDismissedStorageKey());
    const url = new URL(location.href);
    url.searchParams.delete("demo-reset");
    history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    state = coreStore.loadState();
  }
  const macLocal = desktopMode === "tauri-local";
  const showcase = Boolean(api.isPreviewShowcaseEligible?.(previewName));
  const localEdition = macLocal || api.isLocalOnlyEligible({ deploymentMode, cloudBaseConfigured });
  if ((localEdition || showcase) && localStorage.getItem(LOCAL_EDITION_KEY) === "wipe") {
    wipeLocalRecords(); // finishing "清除本机数据": photos go here, before anything reopens them
    localStorage.setItem(demoDismissedStorageKey(), "1"); // the user chose a blank start
    localStorage.setItem(LOCAL_EDITION_KEY, LOCAL_EDITION);
    state = coreStore.loadState();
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

export function maybeRealignDemoInsights() {
  const api = demoWorkspaceApi();
  if (!api?.needsDemoInsightAlign?.(state)) return;
  const patch = api.realignDemoInsights(state, window.LifeLedgerLedger, new Date());
  if (!patch) return;
  state = { ...state, ...patch };
  saveState();
}

export function maybeClipDemoLedgerFuture() {
  if (!isDemoWorkspaceActive()) return;
  const clip = window.LifeLedgerLedger?.clipDemoTransactionsToRealToday;
  if (!clip) return;
  const real = isoDate(new Date());
  const next = clip(state.ledger, real);
  if (next === state.ledger || !next) return;
  state = { ...state, ledger: next };
  saveState();
}

export function renderDemoNotice() { window.LifeLedgerShell?.notify(); }

// Replaces the sample with a blank workspace: records, plans, money, focus and the sample photos on the walls.
export function dropSampleWorkspace(api) {
  state = api.buildClearedWorkspace({
    seedHabits: cloneData(seed.habits),
    starterPackVersion: STARTER_PACK_VERSION,
  });
  localStorage.setItem(demoDismissedStorageKey(), "1");
  stripDemoCalendarPhotos();
  void removeDemoWallPhotos().then(() => window.LifeLedgerTodayWidgets?.render?.());
  saveState();
}

export async function clearDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return;
  const copy = api.demoNoticeCopy(currentLang);
  if (!(await appConfirm(copy.confirm))) return;
  dropSampleWorkspace(api);
  renderDemoNotice();
  renderAll();
  showToast(copy.cleared);
}

export async function resetPreviewDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api || previewName !== api.DEMO_PREVIEW_ID) return;
  const copy = api.demoNoticeCopy(currentLang);
  if (!(await appConfirm(copy.confirm))) return;
  stateStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(demoDismissedStorageKey());
  state = coreStore.loadState();
  maybeApplyDemoWorkspace();
  maybeRealignDemoInsights();
  maybeClipDemoLedgerFuture();
  stripDemoCalendarPhotos();
  renderDemoNotice();
  renderAll();
  showToast(copy.cleared);
}

export function cleanStarterWorkspaceBase() {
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

export function dismissDemoMetadataAfterRestore() {
  const api = demoWorkspaceApi();
  if (!api) return;
  localStorage.setItem(demoDismissedStorageKey(), "1");
  if (!api.isDemoActive(state)) return;
  state.meta = {
    ...(state.meta || {}),
    demo: { version: api.DEMO_META_VERSION, active: false },
  };
}

export function init() {}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { demoWorkspaceApi, demoDismissedStorageKey, isDemoWorkspaceActive, effectiveDemoTodayIso, demoPhotoAnchorDate, mergeDemoTimelinePhotos, syncDemoCalendarPhotos, stripDemoCalendarPhotos, maybeApplyDemoWorkspace, maybeRealignDemoInsights, maybeClipDemoLedgerFuture, renderDemoNotice, dropSampleWorkspace, clearDemoWorkspace, resetPreviewDemoWorkspace, cleanStarterWorkspaceBase, dismissDemoMetadataAfterRestore };
export const variables = {
  
};
