// The fictional sample workspace (?local-preview=demo-showcase-v1 only) and the one-time drop of an old sample.
// Moved from ui/legacy/05-data-load-demo.js (the old public/app.js). Reads and writes the records through the
// data core's store; device flags through its device prefs.
import { pageState } from "./page.js";
import { showToast } from "./toast-store.js";
import { renderAll } from "./page-render.js";
import { removeDemoWallPhotos, wipeLocalRecords, calendarPhotosByDate } from "./runtime.js";
import { isoDate } from "../core/model.js";
const store = () => globalThis.LifeLedgerCore.store;
const data = () => store().getState();
const setFlag = (key, value) => globalThis.LifeLedgerCore.devicePrefs.setPref(key, value);
export function demoWorkspaceApi() {
  return window.LifeLedgerDemoWorkspace;
}

export function demoDismissedStorageKey() {
  return demoWorkspaceApi()?.resolveDismissedKey(pageState.previewName) || "life-ledger-demo-dismissed-v1";
}

export function isDemoWorkspaceActive() {
  return Boolean(demoWorkspaceApi()?.isDemoActive(data()));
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
  const seededAt = data()?.meta?.demo?.seededAt;
  if (seededAt && !Number.isNaN(Date.parse(seededAt))) return new Date(seededAt);
  return new Date();
}

export function mergeDemoTimelinePhotos(photos, from, to) {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(data())) return photos;
  const demoPhotos = api.demoPhotosForRange(from, to, demoPhotoAnchorDate());
  if (!demoPhotos.length) return photos;
  return [...photos, ...demoPhotos];
}

export function syncDemoCalendarPhotos(date) {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(data())) return;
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
  if (pageState.previewName === api.DEMO_PREVIEW_ID && params.get("demo-reset") === "1") {
    pageState.stateStorage.removeItem(pageState.STORAGE_KEY);
    localStorage.removeItem(demoDismissedStorageKey());
    const url = new URL(location.href);
    url.searchParams.delete("demo-reset");
    history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    store().replaceState(store().loadState());
  }
  const macLocal = pageState.desktopMode === "tauri-local";
  const showcase = Boolean(api.isPreviewShowcaseEligible?.(pageState.previewName));
  const localEdition = macLocal || api.isLocalOnlyEligible({ deploymentMode: pageState.deploymentMode, cloudBaseConfigured: pageState.cloudBaseConfigured });
  if (!showcase && localEdition && localStorage.getItem(pageState.LOCAL_EDITION_KEY) === "wipe") {
    wipeLocalRecords(); // finishing "清除本机数据": photos go here, before anything reopens them
    setFlag(demoDismissedStorageKey(), "1"); // the user chose a blank start
    setFlag(pageState.LOCAL_EDITION_KEY, pageState.LOCAL_EDITION);
    store().replaceState(store().loadState());
  }
  // No edition shows the fictional sample by itself any more (user 12/01: friends took the sample persona for the
  // owner's own leaked records). It is kept only behind ?local-preview=demo-showcase-v1, in its own storage key.
  // A device that still holds the sample drops it once at boot; the pre-sample backup in Settings stays.
  if (!showcase) {
    // A demo marker alone does not prove the workspace is fictional (M2-9): drop it at boot only while
    // nothing was saved since it was seeded; otherwise keep it until the user clears it in Settings.
    // ponytail: "untouched" = updatedAt within a minute of seededAt; a per-record origin tag is the upgrade.
    const meta = data().meta || {};
    const untouched = Math.abs((Number(meta.updatedAt) || 0) - Date.parse(meta.demo?.seededAt || "")) < 60_000;
    if (localEdition && api.isDemoActive(data()) && untouched) dropSampleWorkspace(api);
    return;
  }
  const eligible = true;
  const dismissed = localStorage.getItem(demoDismissedStorageKey()) === "1";
  const storedRaw = pageState.stateStorage.getItem(pageState.STORAGE_KEY);
  if (!api.shouldSeedDemo({ eligible, dismissed, storedRaw, state: data() })) return;
  const demoAnchor = api.demoSeedAnchor?.(new Date()) ?? new Date();
  const demoState = api.buildDemoWorkspace({
    now: demoAnchor,
    lang: pageState.currentLang,
    seedHabits: pageState.cloneData(pageState.seed.habits),
  });
  if (window.LifeLedgerLedger?.buildDemoSample) {
    demoState.ledger = window.LifeLedgerLedger.buildDemoSample({
      now: demoAnchor,
      realToday: isoDate(new Date()),
      lang: pageState.currentLang,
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
  store().replaceState({ ...pageState.cloneData(pageState.seed), ...demoState });
  store().save();
}

export function maybeRealignDemoInsights() {
  const api = demoWorkspaceApi();
  if (!api?.needsDemoInsightAlign?.(data())) return;
  const patch = api.realignDemoInsights(data(), window.LifeLedgerLedger, new Date());
  if (!patch) return;
  store().replaceState({ ...data(), ...patch });
  store().save();
}

export function maybeClipDemoLedgerFuture() {
  if (!isDemoWorkspaceActive()) return;
  const clip = window.LifeLedgerLedger?.clipDemoTransactionsToRealToday;
  if (!clip) return;
  const real = isoDate(new Date());
  const next = clip(data().ledger, real);
  if (next === data().ledger || !next) return;
  store().replaceState({ ...data(), ledger: next });
  store().save();
}

export function renderDemoNotice() { window.LifeLedgerShell?.notify(); }

// Replaces the sample with a blank workspace: records, plans, money, focus and the sample photos on the walls.
export function dropSampleWorkspace(api) {
  store().replaceState(api.buildClearedWorkspace({
    seedHabits: pageState.cloneData(pageState.seed.habits),
    starterPackVersion: pageState.STARTER_PACK_VERSION,
  }));
  setFlag(demoDismissedStorageKey(), "1");
  stripDemoCalendarPhotos();
  void removeDemoWallPhotos().then(() => window.LifeLedgerTodayWidgets?.render?.());
  store().save();
}

export async function clearDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(data())) return;
  const copy = api.demoNoticeCopy(pageState.currentLang);
  if (!(await window.appConfirm(copy.confirm))) return;
  dropSampleWorkspace(api);
  renderDemoNotice();
  renderAll();
  showToast(copy.cleared);
}

export async function resetPreviewDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api || pageState.previewName !== api.DEMO_PREVIEW_ID) return;
  const copy = api.demoNoticeCopy(pageState.currentLang);
  if (!(await window.appConfirm(copy.confirm))) return;
  pageState.stateStorage.removeItem(pageState.STORAGE_KEY);
  localStorage.removeItem(demoDismissedStorageKey());
  store().replaceState(store().loadState());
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
      seedHabits: pageState.cloneData(pageState.seed.habits),
      starterPackVersion: pageState.STARTER_PACK_VERSION,
    });
  }
  return {
    ...pageState.cloneData(pageState.seed),
    meta: { updatedAt: Date.now(), starterPackVersion: pageState.STARTER_PACK_VERSION },
  };
}

export function dismissDemoMetadataAfterRestore() {
  const api = demoWorkspaceApi();
  if (!api) return;
  setFlag(demoDismissedStorageKey(), "1");
  if (!api.isDemoActive(data())) return;
  store().replaceState({ ...data(), meta: { ...(data().meta || {}), demo: { version: api.DEMO_META_VERSION, active: false } } });
}

