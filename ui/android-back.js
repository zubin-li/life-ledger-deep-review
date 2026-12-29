// Android hardware Back closes the top layer instead of exiting the app (issue #90). Android app only: the
// browser and the Mac app keep their own Back behaviour. The layering logic lives in core/navigation.js.
import { createBackGuard } from "../core/navigation.js";
import { switchToView } from "./boot.js";
import { closeDrawer } from "./views/DayDrawer.jsx";
import { pageState } from "./page.js";

const $ = selector => document.querySelector(selector);
const SHEETS = "#moneyCatSheetRoot.money-open, #moneyImportSheetRoot.money-open, #moneySheetRoot.money-open";

const read = () => [{
  dialog: Boolean($("dialog[open]")),
  sheet: Boolean($(SHEETS)),
  todaySheet: Boolean($(".today-ledger-sheet.is-open")),
  drawer: Boolean($(".day-drawer.open")),
}, document.body.dataset.activeView];

const perform = action => {
  if (action === "dialog") {
    const dialog = [...document.querySelectorAll("dialog[open]")].pop();
    // Like Esc: a dialog with its own cancel handling (voice) gets to run it.
    if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
  } else if (action === "sheet") {
    $(SHEETS).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); // the sheets' own Esc path
  } else if (action === "todaySheet") $(".today-ledger-sheet [data-tls-close]")?.click();
  else if (action === "drawer") closeDrawer();
  else void switchToView("today");
};

export function bindAndroidBack() {
  if (!pageState.androidNativeBackup) return;
  const guard = createBackGuard({ history, read, perform });
  window.addEventListener("popstate", guard.onPop);
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; guard.sync(); });
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class", "open", "data-active-view"] });
  guard.sync();
}
