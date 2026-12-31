// Page start-up, run where the old classic public/app.js used to run: public/state-store.js calls runtime() at
// the data-ui-runtime placeholder in index.html, after core.js and before the classic scripts that follow it.
// Order as before: runtime values from the data core, the page API for the classic scripts (public/*.js), the
// data bridge, then each module's own start-up step.
import { initRuntime } from "./runtime.js";
import { clearPending, finishClear } from "./replace-records.js";
import { publishPageApi } from "./page-api.js";
import { connectData } from "./data-bridge.js";
import { init as initFoundation } from "./foundation-bridge.js";
import { init as initBackup } from "./backup.js";
import { init as initWeekJournal } from "./week-journal.js";
import { init as initBoot } from "./boot.js";
import { init as initProfileSettings } from "./profile-settings.js";
// The Money page publishes window.LifeLedgerMoneyUI for ledger-ui.jsx (it ran as public/money-ui.js before).
import "./money-ui.js";

let started = false;
export async function runtime() {
  if (started) return;
  started = true;
  // Some modules read a setting when they load, before this: after the settings went, the page is loaded once more.
  if (clearPending()) {
    document.body.inert = true;
    if (await finishClear()) { location.reload(); await new Promise(() => {}); }
    document.body.inert = false;
  }
  initRuntime();
  publishPageApi();
  connectData();
  initFoundation();
  initBackup();
  initWeekJournal();
  initBoot();
  initProfileSettings();
}
