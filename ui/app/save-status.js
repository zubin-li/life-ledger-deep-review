// Moved from ui/legacy/07-data-save-cloud.js (the old public/app.js).
let pullCloudState, pushCloudState, runCloudReconnectSync, markAuthExpired, cloudSyncStorageBlockPaused, cloudSyncConflictBlocksAutoPush, syncConflictRecordOptions;
// The data core (core/store.js, core/cloud.js) owns the state, saving and cloud sync. This file connects it
// to the page: the save-status badge, toasts and re-rendering after a cloud copy arrived.

// A failed save is never silent again (12/2026: a full localStorage made "Import" do nothing).

const saveState = options => coreStore.save(options);

// The data API for new code (React views): read the current state, or change it inside update(); the change
// is then saved, queued for sync and every subscriber is notified. One write path.
const updateState = (change, options) => coreStore.update(change, options);

// The top bar badge and the sidebar line show this (ui/shell).
let lastSaveMode = "";
let lastSaveText = "";

export function setSaveMode(mode, text) {
  lastSaveMode = mode;
  lastSaveText = text;
  window.LifeLedgerShell?.notify();
}
export function saveModeTitle(mode = lastSaveMode) {
  return mode === "auth" ? cloudProvider === "cloudbase" ? tr("cloudbase.title") : tr("save.authTitle") : "";
}
export function profileSaveModeText(mode = lastSaveMode) {
  return mode === "cloud"
      ? cloudProvider === "cloudbase" ? tr("save.profileCloudBase") : tr("save.profileCloud")
      : mode === "syncing"
        ? tr("save.profileSyncing")
        : mode === "auth"
          ? tr("save.profileAuth")
        : cloudMode
          ? tr("save.profilePending")
          : tr("save.profileLocal");
}
export function setCloudBaseAuthStatus(message = "", isError = false) {
  const status = $("#cloudbaseAuthStatus");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("error", isError);
}
export async function refreshCloudBaseAccount() {
  if (!cloudBaseAdapter) return null;
  try {
    cloudBaseLoginState = await cloudBaseAdapter.loginState();
  } catch (error) {
    console.warn("CloudBase account check failed", error);
    cloudBaseLoginState = null;
  }
  $("#cloudbaseSignOut").hidden = !cloudBaseLoginState?.user;
  return cloudBaseLoginState;
}
export async function openCloudBaseAuth() {
  if (!cloudBaseAdapter) return;
  setCloudBaseAuthStatus();
  await refreshCloudBaseAccount();
  $("#cloudbaseAuthDialog").showModal();
}

export function init() {
  ({ pull: pullCloudState, push: pushCloudState, reconnect: runCloudReconnectSync, markAuthExpired,
    storageBlockPaused: cloudSyncStorageBlockPaused, conflictBlocksAutoPush: cloudSyncConflictBlocksAutoPush,
    syncConflictRecordOptions } = coreCloud);
  coreStore.onLocalSaveError(error => {
    console.error("Life Ledger: saving on this device failed", error);
    setSaveMode("", tr("save.localFailed"));
    showToast(tr("save.localFailed"));
  });
  globalThis.LifeLedgerData = { read: coreStore.getState, update: updateState, subscribe: coreStore.subscribe };
  coreStore.subscribe(() => globalThis.LifeLedgerUI?.notify());
  coreCloud.connect({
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
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { setSaveMode, saveModeTitle, profileSaveModeText, setCloudBaseAuthStatus, refreshCloudBaseAccount, openCloudBaseAuth, saveState, updateState };
export const variables = {
  pullCloudState: [() => pullCloudState, value => { pullCloudState = value; }],
  pushCloudState: [() => pushCloudState, value => { pushCloudState = value; }],
  runCloudReconnectSync: [() => runCloudReconnectSync, value => { runCloudReconnectSync = value; }],
  markAuthExpired: [() => markAuthExpired, value => { markAuthExpired = value; }],
  cloudSyncStorageBlockPaused: [() => cloudSyncStorageBlockPaused, value => { cloudSyncStorageBlockPaused = value; }],
  cloudSyncConflictBlocksAutoPush: [() => cloudSyncConflictBlocksAutoPush, value => { cloudSyncConflictBlocksAutoPush = value; }],
  syncConflictRecordOptions: [() => syncConflictRecordOptions, value => { syncConflictRecordOptions = value; }],
  lastSaveMode: [() => lastSaveMode, value => { lastSaveMode = value; }],
  lastSaveText: [() => lastSaveText, value => { lastSaveText = value; }]
};
