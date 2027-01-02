// Everything that replaces or removes the whole records (clear, reset, restore, undo) goes through here:
// cover the page, hold the sync, prepare, write once (stateStorage.replaceAll), load the page again.
// After the reload every part of the app reads the new records; nothing of the old ones is left in memory.
import { pageState } from "./page.js";
import { languageText } from "./i18n.js";
import { showToast } from "./toast-store.js";

// Steps that change the whole records run one after the other: none starts while another is between its check and
// its write. Questions to the user are asked before, so an open question holds nobody up.
let lastTurn = Promise.resolve();
export function inTurn(step) {
  const turn = lastTurn.then(step);
  lastTurn = turn.catch(() => {});
  return turn;
}

// While the page is inert nothing in it can be pressed or typed into; the Mac menu (desktop/mac/shell.js) looks at the
// same attribute. Not a dialog: that menu closes those. Open dialogs go first, they would stay above the cover.
const noShortcuts = event => event.stopImmediatePropagation();
function coverPage() {
  document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
  document.body.inert = true;
  window.addEventListener("keydown", noShortcuts, true);
  const cover = document.createElement("div");
  cover.className = "page-cover";
  cover.setAttribute("role", "status");
  cover.textContent = languageText("正在处理，请稍候…", "One moment…", "Einen Moment …");
  document.documentElement.append(cover);
  return () => {
    document.body.inert = false;
    window.removeEventListener("keydown", noShortcuts, true);
    cover.remove();
  };
}

// The Mac app's cloud window has no offline copy of the page: without the server a reload would end on an error page.
async function pageLoads() {
  if (!window.__TAURI__ || !pageState.cloudMode) return true;
  // A redirect is the sign-in page, which leads back here; an error page would not.
  return fetch(location.href, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(5000) }).then(answer => answer.ok || answer.type === "opaqueredirect", () => false);
}

// Work that writes into the records only when it is done, such as a photo upload: a restore is refused until then. Work
// that never ends goes with a reload, which the refusal says.
const running = new Set();
export function unfinished(work) {
  running.add(work);
  const done = () => { running.delete(work); };
  work.then(done, done);
  return work;
}

const NOTICE = "life-ledger-notice-after-reload";
// important: a dialog that stays until it is read, instead of the short notice at the bottom.
export const noticeAfterReload = (message, important = false) => { try { sessionStorage.setItem(NOTICE, JSON.stringify({ message, important })); } catch { /* no notice */ } };
export function showNoticeAfterReload() {
  let notice = null;
  try { notice = JSON.parse(sessionStorage.getItem(NOTICE)); sessionStorage.removeItem(NOTICE); } catch { /* no notice */ }
  if (notice?.important) void window.appAlert(notice.message);
  else if (notice) showToast(notice.message, { duration: 4500 });
}

// Right after an update a cache may still serve an older core.js or state-store.js next to this file.
export const olderFiles = () => !pageState.stateStorage.replaceAll || !pageState.stateStorage.recordKeys || !globalThis.LifeLedgerCore.restore?.droppedWithSample || !pageState.coreCloud.pause;
export const olderFilesText = () => languageText("应用刚更新过，请先刷新页面。没有改动。", "The app was just updated: reload the page first. Nothing was changed.", "Die App wurde gerade aktualisiert: bitte zuerst neu laden. Nichts wurde geändert.");

// Everything that can refuse comes first, so that a refusal has changed nothing. prepare(): whatever has to be waited
// for (photos, files). build(prepared): the new content of the record keys as in
// stateStorage.replaceAll, from the records as they are then; it must not wait. after(): this device's small settings.
// waitForSync: give up when a running sync does not end. Its late answer could mix older records into a restored copy.
// Never returns when the records were replaced. False when build() found nothing to do; throws when nothing was replaced.
export function replaceAndReload({ prepare, build, after, waitForSync = true }) {
  return inTurn(async () => {
    const uncover = coverPage();
    let replaced = false;
    try {
      if (olderFiles()) throw Object.assign(new Error("older files"), { notice: olderFilesText() });
      if (waitForSync && running.size) throw Object.assign(new Error("a photo is on its way"), { notice: languageText("照片墙还在处理照片，没有改动。请等它完成后再试。如果一直不完成，请刷新页面再试；那张照片要重新添加。", "A photo wall is still saving a photo; nothing was changed. Try again when it is done. If it never is, reload the page and try again; that photo has to be added again.", "Eine Fotowand speichert noch ein Foto; nichts wurde geändert. Bitte danach erneut versuchen. Falls es nie fertig wird: Seite neu laden und erneut versuchen; dieses Foto muss neu hinzugefügt werden.") });
      if (!await pageLoads()) throw Object.assign(new Error("page does not load"), { notice: languageText("现在连不上服务器，没有改动。请联网后再试。", "The server cannot be reached; nothing was changed. Try again when you are online.", "Der Server ist nicht erreichbar; nichts wurde geändert. Bitte online erneut versuchen.") });
      if (!await pageState.coreCloud.pause(waitForSync ? undefined : 0) && waitForSync) throw Object.assign(new Error("sync is busy"), { notice: languageText("还在同步，没有改动。请稍后再试。", "Still syncing; nothing was changed. Try again in a moment.", "Synchronisierung läuft noch; nichts wurde geändert. Bitte gleich erneut versuchen.") });
      const prepared = await prepare?.();
      replaced = await pageState.stateStorage.replaceAll(() => build(prepared));
      if (replaced) after?.();
      return replaced;
    } catch (error) {
      if (!replaced) throw error;
      console.warn("Settings after replacing the records", error);
      noticeAfterReload(languageText("记录已经换好，但有些设置没有存下。", "Your records were replaced, but some settings could not be saved.", "Die Einträge wurden ersetzt, aber einige Einstellungen konnten nicht gespeichert werden."), true);
    } finally {
      if (replaced) { location.reload(); await new Promise(() => {}); }
      pageState.coreCloud.resume?.();
      uncover();
    }
  });
}

// Tells the user that nothing was replaced. Resolves with false or nothing, never with true: see replaceAndReload().
export const orSayWhy = (work, text) => work.catch(error => {
  console.warn("The records were not replaced", error);
  void window.appAlert(error?.notice || (error?.otherWindow && languageText("另一个窗口改过记录，这里没有改动。请先刷新页面，再试一次。", "Your records were changed in another window; nothing was changed here. Reload the page and try again.", "Deine Einträge wurden in einem anderen Fenster geändert; hier wurde nichts geändert. Bitte neu laden und erneut versuchen.")) || text || languageText("没有完成，记录没有改动。", "This did not work; your records are unchanged.", "Das hat nicht geklappt; deine Einträge sind unverändert."));
});

// ---- "Clear this device": the records go in the one write above, together with a mark. The rest (small settings,
// stores of other features) goes at the next start; an interrupted clear is finished then.
const SAMPLE = "demo-showcase-v1";
const marks = { sample: `life-ledger-clearing-${SAMPLE}`, own: "life-ledger-clearing" };
const dismissed = { sample: `life-ledger-preview-${SAMPLE}-dismissed`, own: "life-ledger-demo-dismissed-v1" }; // as in public/demo-workspace.js
const isMark = key => key === marks.sample || key === marks.own;
// Behind the sample link only the sample's own keys; otherwise everything of the app except how it looks.
const goes = (scope, key) => scope === "sample" ? key.includes(SAMPLE)
  : (key.startsWith("life-ledger") || key.startsWith("ll-device-"))
    && (!config().KEEP_ON_CLEAR.has(key) || key === config().LOCAL_BACKUP_KEY || key === globalThis.LifeLedgerCore.profile.PROFILE_KEY);
const config = () => globalThis.LifeLedgerCore.config;

export function clearDevice() {
  const scope = pageState.previewName === SAMPLE ? "sample" : "own", { stateStorage } = pageState;
  return replaceAndReload({
    waitForSync: false, // the copy to compare with goes too, so a late answer changes nothing here
    build: () => {
      const keys = stateStorage.backend === "indexeddb" ? stateStorage.keys() : Object.keys(localStorage);
      // The record keys also when this window has never seen them: another window may have written them since, and then
      // the write is refused instead of leaving them behind.
      const { STORAGE_KEY, RESTORE_SAFETY_KEY, LOCAL_BACKUP_KEY } = pageState;
      const records = [STORAGE_KEY, RESTORE_SAFETY_KEY, `${RESTORE_SAFETY_KEY}-history`, ...(scope === "own" ? [LOCAL_BACKUP_KEY, "life-ledger-sync-base-v1", "life-ledger-sync-base-v1-local"] : []),
        ...(stateStorage.recordKeys || []).filter(key => goes(scope, key))]; // e.g. the sample opened in another window (#139)
      return { ...Object.fromEntries([...records, ...keys.filter(key => goes(scope, key))].map(key => [key, null])), [marks[scope]]: "1" };
    },
  });
}

// A feature with a store of its own registers here, when its module loads, how to empty it. Called at a start after
// "Clear this device", before the user can do anything. It must reject when it failed; it is then called again at the
// next start. It may be called more than once.
const stores = [];
export const onClear = empty => { stores.push(empty); };

export const clearPending = () => Object.values(marks).some(mark => globalThis.LifeLedgerCore.store.stateStorage.getItem(mark) !== null);
// Returns whether settings went, which can only happen once per clear.
export async function finishClear() {
  const { stateStorage } = globalThis.LifeLedgerCore.store;
  let went = false;
  for (const [scope, mark] of Object.entries(marks)) {
    const step = stateStorage.getItem(mark);
    if (step === null) continue;
    if (step === "1") { // "2": the settings went at an earlier start; what the user chose since stays
      Object.keys(localStorage).filter(key => goes(scope, key) && !isMark(key)).forEach(key => localStorage.removeItem(key));
      globalThis.LifeLedgerCore.devicePrefs.setPref(dismissed[scope], "1"); // a blank start, not the sample again
      stateStorage.setItem(mark, "2");
      went = true;
    }
    try {
      if (scope === "own") await Promise.race([Promise.all(stores.map(empty => empty())), new Promise((_, reject) => setTimeout(() => reject(new Error("no answer")), 5000))]);
      stateStorage.removeItem(mark);
    } catch (error) { console.warn("Clearing goes on at the next start", error); }
  }
  // Only when the mark is safely gone or moved on: otherwise the next start would do the same again, and reload again.
  return went && !await stateStorage.flush?.();
}
