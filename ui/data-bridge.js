// Connects the data core (core/store.js, core/cloud.js) to the page: the data API for views
// (LifeLedgerData), the save/sync status the top bar and sidebar show, toasts, and re-rendering after a cloud
// copy arrived. runtime() (ui/start.js) calls connectData() where the old script did, before the page code
// that reads LifeLedgerData.

import { tr } from "./i18n.js";
import { renderAll } from "./page-render.js";
import { showToast } from "./toast-store.js";
import { pageState } from "./page.js";
import { refreshConflictRecoveryVisibility } from "./backup.js";
import { applyCloudPrefs, renderDeviceProfile, adoptCloudProfile } from "./profile-settings.js";
const core = () => globalThis.LifeLedgerCore;
let status = { mode: "", text: "" };
export const saveStatus = () => status;

export function setSaveMode(mode, text) {
  status = { mode, text };
  window.LifeLedgerShell?.notify();
}
export function saveModeTitle(mode = status.mode) {
  return mode === "auth" ? pageState.cloudProvider === "cloudbase" ? tr("cloudbase.title") : tr("save.authTitle") : "";
}
export function profileSaveModeText(mode = status.mode) {
  if (mode === "cloud") return pageState.cloudProvider === "cloudbase" ? tr("save.profileCloudBase") : tr("save.profileCloud");
  if (mode === "syncing") return tr("save.profileSyncing");
  if (mode === "auth") return tr("save.profileAuth");
  return pageState.cloudMode ? tr("save.profilePending") : tr("save.profileLocal");
}

export function connectData() {
  const { store, cloud } = core();
  // A failed save is never silent (12/2026: a full localStorage made "Import" do nothing).
  store.onLocalSaveError(error => {
    console.error("Life Ledger: saving on this device failed", error);
    setSaveMode("", tr("save.localFailed"));
    showToast(tr("save.localFailed"));
  });
  // The one write path for new code: read the state, or change it inside update() (saved, queued for sync,
  // subscribers notified).
  globalThis.LifeLedgerData = { read: store.getState, update: store.update, tidy: store.tidy, save: store.save, subscribe: store.subscribe, saved: store.lastSaveSucceeded };
  store.subscribe(() => globalThis.LifeLedgerUI?.notify());
  cloud.connect({
    status: (mode, key) => setSaveMode(mode, tr(key)),
    toast: key => showToast(tr(key)),
    remoteApplied: () => renderAll(),
    adoptRemote(payload, { full }) {
      adoptCloudProfile(payload, { skipCloud: true, preserveUpdatedAt: true });
      if (!full) return;
      renderDeviceProfile();
      applyCloudPrefs({ skipCloud: true, preserveUpdatedAt: true });
    },
    conflictChanged: () => refreshConflictRecoveryVisibility(),
  });
}

// Cloud actions of the data core, for the page code.
export const pullCloudState = (...args) => core().cloud.pull(...args);
export const pushCloudState = (...args) => core().cloud.push(...args);
export const runCloudReconnectSync = (...args) => core().cloud.reconnect(...args);
export const markAuthExpired = (...args) => core().cloud.markAuthExpired(...args);
export const syncConflictRecordOptions = (...args) => core().cloud.syncConflictRecordOptions(...args);
