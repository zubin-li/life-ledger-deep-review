// The fictional sample workspace (?local-preview=demo-showcase-v1 only) and the one-time drop of an old sample.
// Moved from ui/legacy/05-data-load-demo.js (the old public/app.js). Reads and writes the records through the
// data core's store; device flags through its device prefs.
import { pageState } from "./page.js";
import { showToast } from "./toast-store.js";
import { renderAll } from "./page-render.js";
import { hasOwnMedia, removeDemoWallPhotos, wipeLocalRecords, calendarPhotosByDate } from "./runtime.js";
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

// Is the sample still exactly as the app wrote it? The app leaves a mark over every part of the records except
// `meta`; any difference, or no mark (samples from earlier versions), counts as the user's own change.
function recordsMark(workspace) {
  const { meta, ...records } = workspace;
  // Opening Money normalises the ledger in place; that is not an edit.
  if (records.ledger) records.ledger = window.LifeLedgerLedger.normalize(records.ledger);
  const text = globalThis.LifeLedgerCore.parts.canonicalJson(records);
  return `${text.length}-${globalThis.LifeLedgerCore.backup.crc32(new TextEncoder().encode(text))}`;
}
export function markSample(workspace) {
  return { ...workspace, meta: { ...workspace.meta, demo: { ...workspace.meta.demo, mark: recordsMark(workspace) } } };
}
const recordsUnchanged = () => isDemoWorkspaceActive() && Boolean(data().meta.demo.mark) && data().meta.demo.mark === recordsMark(data());

// Every step that waits for something and then replaces the whole workspace (clean-up, sample update, adjustments,
// clear, reset, restore, undo) runs here, one after the other: none starts while another is between its check and its
// write. Questions to the user are asked before, so an open question holds nobody up.
let lastTurn = Promise.resolve();
export function inTurn(step) {
  const turn = lastTurn.then(step);
  lastTurn = turn.catch(() => {});
  return turn;
}
// The same for a step that is only for an unchanged sample.
const whenUnchanged = step => inTurn(async () => {
  const unchanged = await checkSampleUnchanged();
  if (unchanged) step();
  return unchanged;
});

// The app's own adjustments (dates, language): only for an unchanged sample, which they leave unchanged. `adjust`
// builds the new state from the records as they are after the check, or returns nothing.
export const adjustSample = (adjust, options) => whenUnchanged(() => {
  const adjusted = adjust(), next = adjusted && markSample(adjusted), was = data().meta.demo;
  if (!next || JSON.stringify(next.meta.demo) === JSON.stringify(was)) return; // nothing to adjust, nothing to write
  store().replaceState(next);
  store().save(options);
  if (next.meta.demo.mark !== was.mark) renderAll();
});

// For the notice, which asks on every shell update: one answer per saved revision. Hidden until photos were checked.
let ownMedia = true, shown = { revision: -1, unchanged: false };
export function sampleLooksUnchanged() {
  if (ownMedia) return false;
  if (shown.revision !== store().getRevision()) shown = { revision: store().getRevision(), unchanged: recordsUnchanged() };
  return shown.unchanged;
}
// The one question before every step that rewrites, clips or drops the sample: is it unchanged? The cloud, photos of the
// user's own and storage that cannot be read count as changed. Photos first, then the records, so that the caller can
// act on the answer with nothing awaited in between.
let noticeFollows = false, latestRead;
// Checks can overlap (a photo is added meanwhile): all of them go by the newest reading, never by an older one.
async function readOwnMedia() {
  let read = latestRead = hasOwnMedia(), own = await read;
  while (read !== latestRead) { read = latestRead; own = await read; }
  ownMedia = own;
}
export async function checkSampleUnchanged() {
  if (!isDemoWorkspaceActive()) return false;
  // From now on the notice follows every save: its buttons go away with the first change.
  if (!noticeFollows) { noticeFollows = true; store().subscribe(renderDemoNotice); }
  await readOwnMedia();
  renderDemoNotice();
  return !ownMedia && recordsUnchanged();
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
  if (!api?.isDemoActive(data())) { stripDemoCalendarPhotos(); return; }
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
    void endSample(); // the user chose a blank start
    setFlag(pageState.LOCAL_EDITION_KEY, pageState.LOCAL_EDITION);
    store().replaceState(store().loadState());
  }
  // No edition shows the fictional sample by itself any more (user 12/01: friends took the sample persona for the
  // owner's own leaked records). It is kept only behind ?local-preview=demo-showcase-v1, in its own storage key.
  // A device that still holds the sample drops it once at boot; the pre-sample backup in Settings stays.
  if (!showcase) {
    // A demo marker alone does not prove the workspace is fictional (M2-9): drop it at boot only while it is
    // unchanged; otherwise keep it until the user clears it in Settings.
    if (localEdition && isDemoWorkspaceActive()) void whenUnchanged(() => {
      dropSampleWorkspace(api);
      renderAll();
    });
    return;
  }
  const eligible = true;
  const dismissed = localStorage.getItem(demoDismissedStorageKey()) === "1";
  const storedRaw = pageState.stateStorage.getItem(pageState.STORAGE_KEY);
  if (!api.shouldSeedDemo({ eligible, dismissed, storedRaw, state: data() })) return;
  if (!isDemoWorkspaceActive()) { seedSample(api); return; }
  // An older sample is brought up to date only while it is unchanged.
  void whenUnchanged(() => {
    seedSample(api);
    renderAll();
  });
}

function seedSample(api) {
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
  store().replaceState(markSample({ ...pageState.cloneData(pageState.seed), ...demoState }));
  store().save();
}

export function maybeRealignDemoInsights() {
  const api = demoWorkspaceApi();
  if (!api?.needsDemoInsightAlign?.(data())) return;
  void adjustSample(() => {
    const patch = api.realignDemoInsights(data(), window.LifeLedgerLedger, new Date());
    return patch && { ...data(), ...patch };
  });
}

export function maybeClipDemoLedgerFuture() {
  if (!isDemoWorkspaceActive()) return;
  const clip = window.LifeLedgerLedger?.clipDemoTransactionsToRealToday;
  if (!clip) return;
  const real = isoDate(new Date());
  if (!data().ledger?.transactions?.some(tx => tx.date > real)) return;
  void adjustSample(() => ({ ...data(), ledger: clip(data().ledger, real) }));
}

export function renderDemoNotice() { window.LifeLedgerShell?.notify(); }

const undoHoldsSample = () => {
  try {
    const copy = JSON.parse(pageState.stateStorage.getItem(pageState.RESTORE_SAFETY_KEY));
    return Boolean(demoWorkspaceApi().isDemoActive(copy.state ?? copy));
  } catch { return false; }
};
// The one way out of the sample, called by everything that replaces or removes its records. Whatever shows sample
// content (notice, walls, calendar, weather) goes by the records themselves; this is the rest: the sample does not come
// back by itself, what is on screen is drawn again, and its photos on the walls are deleted. Only those: the user's own
// have other ids. While the copy for Undo holds the sample, its photos stay, unseen, so that Undo brings all of it back.
export async function endSample({ undoable = true } = {}) {
  setFlag(demoDismissedStorageKey(), "1");
  stripDemoCalendarPhotos();
  window.LifeLedgerTodayWidgets?.sampleChanged?.();
  if (!undoable || !undoHoldsSample()) await removeDemoWallPhotos();
}
// Undo brought the sample back: as before the restore, it is not dismissed.
export function sampleReturned() {
  localStorage.removeItem(demoDismissedStorageKey());
  window.LifeLedgerTodayWidgets?.sampleChanged?.();
}

// Replaces the sample with a blank workspace: records, plans, money and focus.
export function dropSampleWorkspace(api) {
  store().replaceState(api.buildClearedWorkspace({
    seedHabits: pageState.cloneData(pageState.seed.habits),
    starterPackVersion: pageState.STARTER_PACK_VERSION,
  }));
  void endSample();
  store().save();
}

// Checked again after the answer: the records can change while the question is open (a sync, another card). A second
// press while the first is still being answered asks nothing.
let clearing = false;
async function confirmClearSample(copy, clear) {
  if (clearing) return;
  clearing = true;
  try {
    if (await checkSampleUnchanged()) {
      if (!(await window.appConfirm(copy.confirm))) return;
      if (await whenUnchanged(clear)) return;
    }
    if (isDemoWorkspaceActive()) showToast(copy.kept);
  } finally { clearing = false; }
}

export async function clearDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(data())) return;
  const copy = api.demoNoticeCopy(pageState.currentLang);
  await confirmClearSample(copy, () => {
    dropSampleWorkspace(api);
    renderDemoNotice();
    renderAll();
    showToast(copy.cleared);
  });
}

export async function resetPreviewDemoWorkspace() {
  const api = demoWorkspaceApi();
  if (!api || pageState.previewName !== api.DEMO_PREVIEW_ID) return;
  const copy = api.demoNoticeCopy(pageState.currentLang);
  await confirmClearSample(copy, () => {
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
  });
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

