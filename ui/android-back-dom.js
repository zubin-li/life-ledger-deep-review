// DOM side of Android Back (issue #90): which layers are open, and how to close one. Kept free of page imports
// (the drawer and view switcher are injected) so tests can run it against a small document stub.
import { createBackGuard } from "../core/navigation.js";

const SHEETS = "#moneyImportSheetRoot.money-open, #moneySheetRoot.money-open";
const PICKER = "#moneyPickerPanel:not([hidden])";

export function createAndroidBackDom({ doc, closeDrawer, switchToView, KeyboardEventCtor = globalThis.KeyboardEvent }) {
  const $ = selector => doc.querySelector(selector);
  const read = () => [{
    picker: Boolean($(PICKER)),
    dialog: Boolean($("dialog[open]")),
    sheet: Boolean($(SHEETS)),
    todaySheet: Boolean($(".today-ledger-sheet.is-open")),
    drawer: Boolean($(".day-drawer.open")),
  }, doc.body.dataset.activeView];
  const escape = el => el.dispatchEvent(new KeyboardEventCtor("keydown", { key: "Escape", bubbles: true }));
  const perform = action => {
    if (action === "picker") escape($(PICKER)); // the chooser's own Esc path (closeCategoryPicker)
    else if (action === "dialog") {
      const dialog = [...doc.querySelectorAll("dialog[open]")].pop();
      // Like Esc: a dialog with its own cancel handling (voice) gets to run it.
      if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
    } else if (action === "sheet") escape($(SHEETS)); // the sheets' own Esc path
    else if (action === "todaySheet") $(".today-ledger-sheet [data-tls-close]")?.click();
    else if (action === "drawer") closeDrawer();
    else return switchToView("today");
  };
  return { read, perform };
}

// Installs nothing unless `enabled` (the Android app). Returns the guard, or null when not installed.
export function installAndroidBack({ enabled, doc, win, history, closeDrawer, switchToView, MutationObserverCtor = globalThis.MutationObserver, raf = cb => win.requestAnimationFrame(cb) }) {
  if (!enabled) return null;
  const { read, perform } = createAndroidBackDom({ doc, closeDrawer, switchToView, KeyboardEventCtor: win.KeyboardEvent });
  const guard = createBackGuard({ history, read, perform });
  win.addEventListener("popstate", guard.onPop);
  let queued = false;
  new MutationObserverCtor(() => {
    if (queued) return;
    queued = true;
    raf(() => { queued = false; guard.sync(); });
  }).observe(doc.body, { subtree: true, attributes: true, attributeFilter: ["class", "open", "hidden", "data-active-view"] });
  guard.sync();
  return guard;
}
