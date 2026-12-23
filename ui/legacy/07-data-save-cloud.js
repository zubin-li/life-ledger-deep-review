// A failed save is never silent again (12/2026: a full localStorage made "Import" do nothing).
function reportLocalSaveFailure(error) {
  console.error("Life Ledger: saving on this device failed", error);
  setSaveMode("", tr("save.localFailed"));
  showToast(tr("save.localFailed"));
}
stateStorage.onError?.(reportLocalSaveFailure);
function saveState(options = {}) {
  window.LifeLedgerLedger?.invalidateReadCache();
  const priorUpdatedAt = state.meta?.updatedAt || 0;
  const touchUpdatedAt = cloudSyncRuntime.shouldTouchUpdatedAt(options);
  state.meta = { ...(state.meta || {}), updatedAt: touchUpdatedAt ? Date.now() : priorUpdatedAt };
  try { stateStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (error) { reportLocalSaveFailure(error); }
  requestPersistentStorage();
  cloudSyncRuntime.afterLocalSave(options);
  globalThis.LifeLedgerUI?.notify({ changed: true });
}
// The data API for new code (React islands, new features): read the current state, or change it inside
// update(); the change is then saved, queued for sync and every mounted view is notified. One write path.
function updateState(change, options) {
  const result = change(state);
  saveState(options);
  return result;
}
globalThis.LifeLedgerData = { read: () => state, update: updateState };
async function requestPersistentStorage() {
  if (persistenceRequested || location.protocol === "file:" || !navigator.storage?.persist) return;
  persistenceRequested = true;
  try {
    if (!await navigator.storage.persisted?.()) await navigator.storage.persist();
  } catch (error) {
    console.warn("Persistent storage request was not granted", error);
  }
}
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
/* life-ledger-cloud-auth-start */
// Only a real sign-in problem stops sync: 401/403 from the API, or Cloudflare Access redirecting the
// request to its login (fetch uses redirect:"manual", so that arrives as an opaque redirect).
// A 503 or HTML error page is Cloudflare failing for a moment (12/2026: error 1102 "exceeded resource
// limits" was read as "sign-in needed" and the Mac app stopped syncing for days), so it is retried.
function isAuthFailure(response) {
  return response.status === 401
    || response.status === 403
    || response.type === "opaqueredirect"
    || (response.redirected && /cloudflareaccess\.com|\/cdn-cgi\/access\//.test(String(response.url)));
}
// Retry waits double after each failure (4 s up to 5 min) and reset after a successful sync.
const CLOUD_RETRY_MIN_MS = 4000;
const CLOUD_RETRY_MAX_MS = 5 * 60 * 1000;
function nextCloudRetryDelay(previous) {
  return previous ? Math.min(previous * 2, CLOUD_RETRY_MAX_MS) : CLOUD_RETRY_MIN_MS;
}
/* life-ledger-cloud-auth-end */
let cloudRetryDelay = 0;
function markAuthExpired() {
  if (!authExpired) showToast(tr("save.authExpired"));
  authExpired = true;
  cloudSyncRuntime.onAuthFailure();
  clearTimeout(cloudRetryTimer);
  setSaveMode("auth", tr("save.authExpired"));
}
function isCloudBaseAuthError(error) {
  return error?.name === "CloudBaseAuthRequiredError"
    || /login|sign-in|credential|auth/i.test(String(error?.message || ""));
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
function scheduleCloudRetry() {
  clearTimeout(cloudRetryTimer);
  cloudRetryDelay = nextCloudRetryDelay(cloudRetryDelay);
  cloudRetryTimer = setTimeout(() => {
    if (!authExpired && navigator.onLine) void runCloudReconnectSync();
  }, cloudRetryDelay);
}
async function runCloudReconnectSync() {
  if (!cloudMode || authExpired || !navigator.onLine) return;
  if (cloudSyncStorageBlockPaused()) return;
  if (cloudReconnectPromise) return cloudReconnectPromise;
  cloudReconnectPromise = (async () => {
    try {
      const result = await pullCloudState();
      if (result.outcome === "auth") markAuthExpired();
      if (cloudSyncRuntime.shouldReconnectPush(result.outcome) && !cloudSyncConflictBlocksAutoPush()) await pushCloudState();
    } catch (error) {
      console.warn("Cloud reconnect sync failed", error);
    }
  })().finally(() => {
    cloudReconnectPromise = null;
  });
  return cloudReconnectPromise;
}
// The ledger/insights JSON of this moment (taken synchronously, before any await).
function cloudPartTexts(source) {
  const texts = {};
  for (const name of CLOUD_PARTS) if (source[name] !== undefined) texts[name] = JSON.stringify(source[name]);
  return texts;
}
// Same rule as the cloud (src/state-store.js): keys sorted, so a merge that reorders keys is no change.
const cloudCanonicalJson = value => JSON.stringify(value, (_key, item) => (item && typeof item === "object" && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
  : item));
async function cloudPartHashes(texts) {
  const hashes = {};
  // No WebCrypto (insecure origin): no hashes, so the whole state is sent as before.
  if (!globalThis.crypto?.subtle) return hashes;
  for (const [name, text] of Object.entries(texts)) {
    const cached = cloudPartHashCache[name];
    if (cached?.text === text) { hashes[name] = cached.hash; continue; }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cloudCanonicalJson(JSON.parse(text))));
    const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
    cloudPartHashCache[name] = { text, hash };
    hashes[name] = hash;
  }
  return hashes;
}
function cloudApiWithParts(hashes) {
  const have = Object.entries(hashes).map(([name, hash]) => `${name}:${hash}`).join(",");
  return have ? `${CLOUD_API}?have=${have}` : CLOUD_API;
}
// What the cloud holds now; a reply without parts means it holds none, so older hashes are forgotten.
function rememberCloudParts(body) {
  if (!body || typeof body !== "object" || !("revision" in body)) return;
  cloudKnownParts = body.parts && typeof body.parts === "object" ? { ...body.parts } : {};
}
// After a pull: a part this device took over from the cloud is the cloud's part, even when tidying it on
// arrival (ledger normalize fills defaults) changed its text. Until this device edits it, only the reference is sent.
function noteUnchangedCloudParts(remoteState) {
  for (const name of CLOUD_PARTS) {
    const hash = cloudKnownParts[name];
    if (typeof hash !== "string" || remoteState?.[name] === undefined) continue;
    const text = JSON.stringify(state[name]);
    if (text === JSON.stringify(remoteState[name])) cloudPartHashCache[name] = { text, hash };
  }
}
// The cloud left out the parts this device said it has: put this device's copy back.
function unpackCloudBody(body, texts, hashes) {
  rememberCloudParts(body);
  const payload = body?.payload;
  if (!payload || typeof payload !== "object") return body;
  for (const name of CLOUD_PARTS) {
    const ref = payload[name];
    if (!ref || typeof ref !== "object" || typeof ref.$part !== "string") continue;
    if (hashes[name] !== ref.$part) throw new Error(`Cloud left out ${name} this device does not have`);
    payload[name] = JSON.parse(texts[name]);
  }
  return body;
}
// Everything except ledger/insights, taken in the same instant as the part texts.
function cloudCoreText(source, texts) {
  return JSON.stringify(source, function (key, value) {
    return this === source && key in texts ? undefined : value;
  });
}
// Whole state as JSON, with the parts the cloud already has replaced by their hash.
function packCloudPayload(coreText, texts, hashes) {
  let out = coreText.slice(0, -1);
  for (const [name, text] of Object.entries(texts)) {
    // Only a real hash the cloud confirmed becomes a reference; anything else sends the full text.
    const value = typeof hashes[name] === "string" && cloudKnownParts[name] === hashes[name] ? JSON.stringify({ $part: hashes[name] }) : text;
    out += `${out.length > 1 ? "," : ""}${JSON.stringify(name)}:${value}`;
  }
  return `${out}}`;
}
// An edit saved while the upload was on its way is not in the cloud yet: keep it queued.
function afterCloudPushSuccess(sentText) {
  cloudRetryDelay = 0;
  clearTimeout(cloudRetryTimer);
  cloudSyncRuntime.afterPushSuccess();
  setSaveMode("cloud", tr("save.cloudSaved"));
  if (JSON.stringify(state) === sentText) return;
  cloudSyncRuntime.state.dirty = true;
  cloudSyncRuntime.scheduleDeferredPush();
}
async function pushCloudState(options = {}) {
  if (cloudProvider === "cloudflare" && cloudSyncStorageBlockPaused()) {
    setSaveMode("", tr("save.conflictStorageFailed"));
    return false;
  }
  if (!cloudSyncRuntime.canPush(options)) return false;
  cloudSyncRuntime.clearPendingPushTimer();
  setSaveMode("syncing", tr("save.syncing"));
  try {
    if (cloudProvider === "cloudbase") {
      const sentText = JSON.stringify(state);
      await cloudBaseAdapter.putState(state);
      writeCloudSyncBase(sentText);
      authExpired = false;
      afterCloudPushSuccess(sentText);
      return true;
    }
    const baseRevision = cloudRevisionTracker.baseRevisionForPut();
    const sentState = state;
    const sentText = JSON.stringify(sentState);
    const partTexts = cloudPartTexts(sentState);
    const coreText = cloudCoreText(sentState, partTexts);
    const partHashes = await cloudPartHashes(partTexts);
    const payloadText = packCloudPayload(coreText, partTexts, partHashes);
    const response = await fetch(cloudApiWithParts(partHashes), {
      method: "PUT",
      redirect: "manual",
      headers: { "content-type": "application/json" },
      body: `{"payload":${payloadText},"baseRevision":${baseRevision}}`,
    });
    if (isAuthFailure(response)) { markAuthExpired(); return false; }
    if (response.status === 409) {
      let conflictBody = null;
      try { conflictBody = unpackCloudBody(await response.json(), partTexts, partHashes); } catch { conflictBody = null; }
      const plan = planCloudStateConflict({
        losingState: state,
        storage: localStorage,
        conflictBody,
        baseRevision,
        provider: cloudProvider,
        backupFormat: BACKUP_FORMAT,
        backupSchemaVersion: BACKUP_SCHEMA_VERSION,
        encodePreferences: encodeBackupPreferences,
        cloneDataFn: cloneData,
        seed,
        base: readCloudSyncBase(),
        suffix: window.LifeLedgerStorageSuffix || "",
      });
      let commit = commitCloudConflictPlan(plan, stateStorage);
      // The conflict copy must be on disk before the remote copy replaces this one.
      if (commit.status !== "storage_failed" && await stateStorage.flush?.()) commit = { status: "storage_failed" };
      if (commit.status === "storage_failed") {
        activateSyncConflictStorageBlock(localStorage, sessionStorage);
        cloudSyncRuntime.afterPushFailure();
        refreshConflictRecoveryVisibility();
        setSaveMode("", tr("save.conflictStorageFailed"));
        return false;
      }
      refreshConflictRecoveryVisibility();
      if (commit.status === "adopted") {
        // Another device (or the nightly import) saved first: both sides' edits are merged, then uploaded.
        const adoptedPlan = commit.plan;
        state = adoptedPlan.adoptedState;
        stateStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        writeCloudSyncBase(JSON.stringify(adoptedPlan.remoteState));
        cloudRevisionTracker.noteRemoteBody({ revision: adoptedPlan.remoteRevision });
        adoptCloudProfile(conflictBody?.payload, { skipCloud: true, preserveUpdatedAt: true });
        renderDeviceProfile();
        applyCloudPrefs({ skipCloud: true, preserveUpdatedAt: true });
        renderAll();
        authExpired = false;
        cloudSyncRuntime.afterPushSuccess();
        if (JSON.stringify(state) === JSON.stringify(adoptedPlan.remoteState)) {
          setSaveMode("cloud", tr("save.cloudSaved"));
          return true;
        }
        cloudSyncRuntime.state.dirty = true;
        if ((options.mergeAttempt || 0) < 3) return pushCloudState({ ...options, mergeAttempt: (options.mergeAttempt || 0) + 1 });
        // Still racing after three merges: the edits stay queued and are retried with backoff.
        cloudSyncRuntime.afterPushFailure();
        setSaveMode("", tr("save.networkRetry"));
        scheduleCloudRetry();
        return false;
      }
      cloudSyncRuntime.afterPushFailure();
      setSaveMode("", tr("save.conflictPendingResolution"));
      return false;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    rememberCloudParts(body);
    cloudRevisionTracker.notePutSuccess(body);
    writeCloudSyncBase(sentText);
    authExpired = false;
    afterCloudPushSuccess(sentText);
    return true;
  } catch (error) {
    if (cloudProvider === "cloudbase" && isCloudBaseAuthError(error)) {
      markAuthExpired();
      return false;
    }
    console.warn("Cloud sync failed", error);
    cloudSyncRuntime.afterPushFailure();
    // 413: the cloud copy hit its size cap; retrying cannot help, so say so instead of "network" (still
    // retried slowly in case it was trimmed elsewhere). The hourly health check also alerts on unsent edits.
    setSaveMode("", tr(String(error?.message) === "HTTP 413" ? "save.cloudTooLarge" : "save.networkRetry"));
    scheduleCloudRetry();
    return false;
  }
}
async function pullCloudState() {
  if (cloudProvider === "cloudflare" && cloudSyncStorageBlockPaused()) {
    setSaveMode("", tr("save.conflictStorageFailed"));
    return { outcome: "storage_blocked" };
  }
  if (cloudPullPromise) return cloudPullPromise;
  cloudPullPromise = pullCloudStateOnce().finally(() => { cloudPullPromise = null; });
  return cloudPullPromise;
}
async function fetchCloudRemoteOutcome() {
  if (cloudProvider === "cloudbase") {
    const remote = await cloudBaseAdapter.getState();
    if (!remote) {
      adoptCloudProfile(null, { skipCloud: true, preserveUpdatedAt: true });
      return "missing";
    }
    const remoteState = mergeRemoteCloudPayload(remote?.payload, seed, cloneData, state.ledger);
    if (remoteState) {
      const before = state;
      if (mergeRemoteIntoLocal(remoteState) !== before) renderAll();
    }
    adoptCloudProfile(remote?.payload, { skipCloud: true, preserveUpdatedAt: true });
    renderDeviceProfile();
    applyCloudPrefs({ skipCloud: true, preserveUpdatedAt: true });
    authExpired = false;
    if (shouldBackfillCloudLedger(remote?.payload, state)) cloudLedgerBackfillPending = true;
    return "loaded";
  }
  const partTexts = cloudPartTexts(state);
  const partHashes = await cloudPartHashes(partTexts);
  const response = await fetch(cloudApiWithParts(partHashes), { headers: { accept: "application/json" }, redirect: "manual" });
  if (isAuthFailure(response)) return "auth";
  if (response.status === 404) {
    authExpired = false;
    cloudKnownParts = {};
    cloudRevisionTracker.reset();
    adoptCloudProfile(null, { skipCloud: true, preserveUpdatedAt: true });
    return "missing";
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const remote = unpackCloudBody(await response.json(), partTexts, partHashes);
  cloudPendingConflictResolvedOnLastGet = false;
  const pendingResolved = resolvePendingConflictOnRemoteGet(
    remote,
    stateStorage,
    seed,
    cloneData,
    syncConflictRecordOptions(),
    writeSyncConflictRecord,
    { base: readCloudSyncBase(), localState: state },
  );
  if (pendingResolved) {
    cloudPendingConflictResolvedOnLastGet = true;
    state = pendingResolved.adoptedState;
    stateStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    const remoteText = JSON.stringify(pendingResolved.remoteState);
    writeCloudSyncBase(remoteText);
    if (JSON.stringify(state) !== remoteText) cloudSyncRuntime.state.dirty = true;
    cloudRevisionTracker.noteRemoteBody({ revision: pendingResolved.remoteRevision });
    noteUnchangedCloudParts(pendingResolved.remoteState);
    adoptCloudProfile(remote?.payload, { skipCloud: true, preserveUpdatedAt: true });
    renderDeviceProfile();
    applyCloudPrefs({ skipCloud: true, preserveUpdatedAt: true });
    renderAll();
    refreshConflictRecoveryVisibility();
    authExpired = false;
    return "loaded";
  }
  cloudRevisionTracker.noteRemoteBody(remote);
  const remoteState = mergeRemoteCloudPayload(remote?.payload, seed, cloneData, state.ledger);
  if (remoteState) {
    const before = state;
    if (mergeRemoteIntoLocal(remoteState) !== before) renderAll();
    noteUnchangedCloudParts(remoteState);
  }
  adoptCloudProfile(remote?.payload, { skipCloud: true, preserveUpdatedAt: true });
  renderDeviceProfile();
  applyCloudPrefs({ skipCloud: true, preserveUpdatedAt: true });
  authExpired = false;
  if (shouldBackfillCloudLedger(remote?.payload, state)) cloudLedgerBackfillPending = true;
  return "loaded";
}
async function pullCloudStateOnce() {
  setSaveMode("syncing", tr("save.connecting"));
  try {
    const result = await cloudSyncRuntime.pullLifecycle({
      performGet: async () => {
        try {
          return await fetchCloudRemoteOutcome();
        } catch (error) {
          if (cloudProvider === "cloudbase" && isCloudBaseAuthError(error)) return "auth";
          return "failure";
        }
      },
      performMissingInit: () => pushCloudState({ force: true, allowDuringPull: true }),
    });
    if (result.outcome === "auth") markAuthExpired();
    else if (result.outcome === "loaded" && cloudSeedPending && !cloudSyncConflictBlocksAutoPush()) {
      // The gate is open now: mark the seed as a real local change so it is pushed against the pulled revision.
      cloudSeedPending = false;
      setSaveMode("cloud", tr("save.cloudSaved"));
      saveState({ bumpUpdatedAt: true });
    }
    else if (result.outcome === "loaded") {
      // A good download does not mean the upload works (12/2026: GET ok, PUT 1102): keep backing off while edits wait.
      if (!cloudSyncRuntime.state.dirty) { cloudRetryDelay = 0; clearTimeout(cloudRetryTimer); }
      setSaveMode("cloud", tr("save.cloudSaved"));
      if (cloudLedgerBackfillPending && !cloudSyncConflictBlocksAutoPush()) {
        cloudLedgerBackfillPending = false;
        saveState({ bumpUpdatedAt: true });
      }
      cloudPendingConflictResolvedOnLastGet = false;
      if (!cloudSyncConflictBlocksAutoPush()) {
        cloudSyncRuntime.scheduleDeferredPush();
      }
    }
    else if (result.outcome === "failure") {
      console.warn("Cloud pull failed");
      // Still signed out: keep the sign-in notice; focus/online try again (the retry timer skips while signed out).
      if (!authExpired) {
        setSaveMode("", tr("save.networkRetry"));
        scheduleCloudRetry();
      }
    }
    return result;
  } catch (error) {
    if (cloudProvider === "cloudbase" && isCloudBaseAuthError(error)) {
      markAuthExpired();
      return { outcome: "auth" };
    }
    console.warn("Cloud pull failed", error);
    cloudSyncRuntime.state.syncReady = false;
    if (!authExpired) {
      setSaveMode("", tr("save.networkRetry"));
      scheduleCloudRetry();
    }
    return { outcome: "failure" };
  }
}
