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
  return fetch(location.href, { method: "HEAD", cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(5000) }).then(() => true, () => false);
}

const NOTICE = "life-ledger-notice-after-reload";
export const noticeAfterReload = message => { try { sessionStorage.setItem(NOTICE, message); } catch { /* no notice */ } };
export function showNoticeAfterReload() {
  let message = null;
  try { message = sessionStorage.getItem(NOTICE); sessionStorage.removeItem(NOTICE); } catch { /* no notice */ }
  if (message) showToast(message, { duration: 4500 });
}

// prepare(): whatever has to be waited for (photos, files). build(prepared): the new content of the record keys as in
// stateStorage.replaceAll, from the records as they are then; it must not wait. after(): this device's small settings.
// waitForSync: give up when the sync cannot be held. Its late answer could mix older records into a restored copy.
// Never returns when the records were replaced. False when build() found nothing to do; throws when nothing was replaced.
export function replaceAndReload({ prepare, build, after, waitForSync = true }) {
  return inTurn(async () => {
    const uncover = coverPage();
    let replaced = false;
    try {
      const prepared = await prepare?.();
      if (!await pageLoads()) throw Object.assign(new Error("page does not load"), { notice: languageText("现在连不上服务器，没有改动。请联网后再试。", "The server cannot be reached; nothing was changed. Try again when you are online.", "Der Server ist nicht erreichbar; nichts wurde geändert. Bitte online erneut versuchen.") });
      if (!await pageState.coreCloud.pause() && waitForSync) throw Object.assign(new Error("sync is busy"), { notice: languageText("还在同步，没有改动。请稍后再试。", "Still syncing; nothing was changed. Try again in a moment.", "Synchronisierung läuft noch; nichts wurde geändert. Bitte gleich erneut versuchen.") });
      replaced = await pageState.stateStorage.replaceAll(() => build(prepared));
      if (replaced) after?.();
      return replaced;
    } catch (error) {
      if (!replaced) throw error;
      console.warn("Settings after replacing the records", error);
    } finally {
      if (replaced) { location.reload(); await new Promise(() => {}); }
      pageState.coreCloud.resume();
      uncover();
    }
  });
}

// Tells the user that nothing was replaced. Resolves with false or nothing, never with true: see replaceAndReload().
export const orSayWhy = (work, text) => work.catch(error => {
  console.warn("The records were not replaced", error);
  void window.appAlert(error?.notice || text || languageText("没有完成，记录没有改动。", "This did not work; your records are unchanged.", "Das hat nicht geklappt; deine Einträge sind unverändert."));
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
      const keys = stateStorage.keys().length ? stateStorage.keys() : Object.keys(localStorage);
      return { ...Object.fromEntries(keys.filter(key => goes(scope, key)).map(key => [key, null])), [marks[scope]]: "1" };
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
