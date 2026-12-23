// The data core (core/store.js, core/cloud.js) owns the state, saving and cloud sync. This file connects it
// to the page: the save-status badge, toasts and re-rendering after a cloud copy arrived.
const { pull: pullCloudState, push: pushCloudState, reconnect: runCloudReconnectSync, markAuthExpired,
  storageBlockPaused: cloudSyncStorageBlockPaused, conflictBlocksAutoPush: cloudSyncConflictBlocksAutoPush,
  syncConflictRecordOptions } = coreCloud;
// A failed save is never silent again (12/2026: a full localStorage made "Import" do nothing).
coreStore.onLocalSaveError(error => {
  console.error("Life Ledger: saving on this device failed", error);
  setSaveMode("", tr("save.localFailed"));
  showToast(tr("save.localFailed"));
});
const saveState = options => coreStore.save(options);
// The data API for new code (React views): read the current state, or change it inside update(); the change
// is then saved, queued for sync and every subscriber is notified. One write path.
const updateState = (change, options) => coreStore.update(change, options);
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
function setSaveMode(mode, text) {
  const badge = $("#saveMode");
  badge.classList.toggle("cloud", mode === "cloud");
  badge.classList.toggle("syncing", mode === "syncing");
  badge.classList.toggle("auth", mode === "auth");
  badge.title = mode === "auth"
    ? cloudProvider === "cloudbase" ? tr("cloudbase.title") : tr("save.authTitle")
    : "";
  $("span", badge).textContent = text;
  const profileMode = $("#profileSaveMode");
  if (profileMode) {
    profileMode.textContent = mode === "cloud"
      ? cloudProvider === "cloudbase" ? tr("save.profileCloudBase") : tr("save.profileCloud")
      : mode === "syncing"
        ? tr("save.profileSyncing")
        : mode === "auth"
          ? tr("save.profileAuth")
        : cloudMode
          ? tr("save.profilePending")
          : tr("save.profileLocal");
  }
  $("#cloudAccountButton")?.classList.toggle("connected", cloudProvider === "cloudbase" && mode === "cloud");
}
function setCloudBaseAuthStatus(message = "", isError = false) {
  const status = $("#cloudbaseAuthStatus");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("error", isError);
}
async function refreshCloudBaseAccount() {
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
async function openCloudBaseAuth() {
  if (!cloudBaseAdapter) return;
  setCloudBaseAuthStatus();
  await refreshCloudBaseAccount();
  $("#cloudbaseAuthDialog").showModal();
}
