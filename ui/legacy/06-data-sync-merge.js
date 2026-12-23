/* life-ledger-cloud-sync-gate-start */
function createCloudSyncRuntime(deps) {
  const state = {
    syncReady: deps.initialSyncReady ?? false,
    dirty: false,
    pullInFlight: 0,
    hadSuccessfulPull: false,
  };
  let pendingPushTimer = null;

  function clearPendingPushTimer() {
    if (pendingPushTimer != null) {
      clearTimeout(pendingPushTimer);
      pendingPushTimer = null;
    }
  }

  function beginPull() {
    clearPendingPushTimer();
    state.pullInFlight++;
  }

  function endPull() {
    state.pullInFlight = Math.max(0, state.pullInFlight - 1);
  }

  function shouldTouchUpdatedAt(options = {}) {
    if (options.preserveUpdatedAt) return false;
    if (options.bumpUpdatedAt) return true;
    if (!deps.getCloudMode()) return true;
    if (!state.syncReady) return false;
    return true;
  }

  function noteDirtyAfterSave(options = {}) {
    if (!deps.getCloudMode() || !state.syncReady) return;
    const touch = shouldTouchUpdatedAt(options);
    if (touch && (!options.skipCloud || options.bumpUpdatedAt)) state.dirty = true;
  }

  function scheduleDeferredPush() {
    if (!deps.getCloudMode() || !state.syncReady || state.pullInFlight > 0 || !state.dirty) return false;
    if (deps.getAuthExpired()) return false;
    clearPendingPushTimer();
    pendingPushTimer = setTimeout(() => {
      pendingPushTimer = null;
      deps.onDeferredPush?.();
    }, deps.pushDelayMs ?? 500);
    return true;
  }

  function afterLocalSave(options = {}) {
    noteDirtyAfterSave(options);
    if (!options.skipCloud) scheduleDeferredPush();
  }

  function canPush(options = {}) {
    if (!deps.getCloudMode() || deps.getAuthExpired()) return false;
    if (state.pullInFlight > 0 && !options.allowDuringPull) return false;
    if (options.force && options.allowDuringPull) return true;
    if (!state.syncReady) return false;
    if (options.force) return true;
    return state.dirty;
  }

  function onAuthFailure() {
    state.syncReady = false;
    state.dirty = false;
    clearPendingPushTimer();
  }

  function afterPushSuccess() {
    state.dirty = false;
  }

  function afterPushFailure() {
    state.dirty = true;
    state.syncReady = false;
    clearPendingPushTimer();
  }

  function shouldReconnectPush(pullOutcome) {
    if (pullOutcome === "auth" || pullOutcome === "failure") return false;
    if (pullOutcome === "missing") return false;
    return state.dirty;
  }

  async function pullLifecycle({ performGet, performMissingInit }) {
    beginPull();
    try {
      const outcome = await performGet();
      if (outcome === "auth") {
        onAuthFailure();
        return { outcome: "auth" };
      }
      if (outcome === "failure") {
        state.syncReady = false;
        return { outcome: "failure" };
      }
      if (outcome === "missing") {
        const initialized = await performMissingInit();
        if (!initialized) {
          state.syncReady = false;
          return { outcome: "failure" };
        }
        state.syncReady = true;
        state.hadSuccessfulPull = true;
        return { outcome: "missing" };
      }
      if (outcome === "loaded") {
        state.syncReady = true;
        state.hadSuccessfulPull = true;
        return { outcome: "loaded" };
      }
      state.syncReady = false;
      return { outcome: "failure" };
    } finally {
      endPull();
    }
  }

  async function reconnectLifecycle({ performGet, performMissingInit, performPush }) {
    const result = await pullLifecycle({ performGet, performMissingInit });
    if (!shouldReconnectPush(result.outcome)) return result;
    await performPush();
    return result;
  }

  return {
    state,
    beginPull,
    endPull,
    shouldTouchUpdatedAt,
    afterLocalSave,
    canPush,
    onAuthFailure,
    afterPushSuccess,
    afterPushFailure,
    shouldReconnectPush,
    pullLifecycle,
    reconnectLifecycle,
    clearPendingPushTimer,
    scheduleDeferredPush,
  };
}
/* life-ledger-cloud-sync-gate-end */
/* life-ledger-cloud-revision-start */
const SYNC_CONFLICT_STORAGE_KEY = "life-ledger-sync-conflict-v1";
const SYNC_CONFLICT_RECORD_VERSION = 1;
function cloudStateRevision(value) {
  const revision = Number(value);
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : 0;
}
function validCloudApplicationPayload(payload) {
  return payload
    && Array.isArray(payload.habits)
    && payload.logs
    && typeof payload.logs === "object"
    && !Array.isArray(payload.logs);
}
function createCloudRevisionTracker(initialRevision = 0) {
  let revision = cloudStateRevision(initialRevision);
  return {
    getRevision() { return revision; },
    reset() { revision = 0; },
    noteRemoteBody(body) { revision = cloudStateRevision(body?.revision); },
    notePutSuccess(body) { revision = cloudStateRevision(body?.revision); },
    baseRevisionForPut() { return revision; },
  };
}
function mergeRemoteCloudPayload(remotePayload, seed, cloneDataFn, localLedger) {
  if (!validCloudApplicationPayload(remotePayload)) return null;
  const merged = {
    ...cloneDataFn(seed),
    ...remotePayload,
    dailyGoals: remotePayload.dailyGoals || {},
    weeklyGoals: remotePayload.weeklyGoals || {},
    longTermGoals: remotePayload.longTermGoals || [],
    weeklyOutputs: remotePayload.weeklyOutputs || {},
    weeklyReviews: remotePayload.weeklyReviews || {},
  };
  if (remotePayload.ledger !== undefined) {
    merged.ledger = cloneDataFn(window.LifeLedgerLedger?.normalize(remotePayload.ledger) || remotePayload.ledger);
  } else if (localLedger !== undefined) {
    merged.ledger = cloneDataFn(localLedger);
  }
  return merged;
}
function shouldBackfillCloudLedger(remotePayload, localState) {
  if (!validCloudApplicationPayload(remotePayload)) return false;
  if (remotePayload.ledger !== undefined) return false;
  return (localState?.ledger?.transactions?.length ?? 0) > 0;
}
// Three-way merge of whole states (owner 12/14: desktop check-ins and moods vanished because a newer cloud
// copy replaced the not-yet-uploaded local one). `base` is the server copy this device last pulled or pushed.
// A side that left a value as in base takes the other side's change; when both changed it, objects merge per
// key, lists of {id} per item, lists of plain values as sets, and only a clash on one value goes to the side
// saved last. Without a base (first sync after this update) the newer whole copy wins, as before.
function syncSame(a, b) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
function syncIsObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function syncUnique(list, keyOf) {
  return new Set(list.map(keyOf)).size === list.length;
}
function mergeSyncSet(base, local, remote) {
  const inBase = new Set(base), inLocal = new Set(local), inRemote = new Set(remote);
  const kept = local.filter(v => !inBase.has(v) || inRemote.has(v));
  return [...kept, ...remote.filter(v => !inBase.has(v) && !inLocal.has(v))];
}
function mergeSyncById(base, local, remote, localNewer) {
  const id = v => String(v.id);
  const [b, l, r] = [base, local, remote].map(list => new Map(list.map(v => [id(v), v])));
  // Follow the order of the side that reordered; items only the other side added go last.
  const localKeptOrder = syncSame(local.map(id).filter(k => b.has(k)), base.map(id).filter(k => l.has(k)));
  const seen = new Set();
  const out = [];
  for (const item of localKeptOrder ? [...remote, ...local] : [...local, ...remote]) {
    const key = id(item);
    if (seen.has(key)) continue;
    seen.add(key);
    const value = mergeSyncValue(b.get(key), l.get(key), r.get(key), localNewer);
    if (value !== undefined) out.push(value);
  }
  return out;
}
function mergeSyncObject(base, local, remote, localNewer) {
  const b = syncIsObject(base) ? base : {};
  const out = {};
  for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const value = mergeSyncValue(b[key], local[key], remote[key], localNewer);
    if (value !== undefined) out[key] = value;
  }
  return out;
}
function mergeSyncValue(base, local, remote, localNewer) {
  const [l, r, b] = [local, remote, base].map(v => (v && typeof v === "object" ? JSON.stringify(v) : v));
  if (l === r) return local;
  if (l === b) return remote;
  if (r === b) return local;
  // Deleted on one side, changed on the other: keep the changed record.
  if (local === undefined) return remote;
  if (remote === undefined) return local;
  if (syncIsObject(local) && syncIsObject(remote)) return mergeSyncObject(base, local, remote, localNewer);
  if (Array.isArray(local) && Array.isArray(remote)) {
    const lists = [Array.isArray(base) ? base : [], local, remote];
    if (lists.every(list => list.every(v => v === null || typeof v !== "object") && syncUnique(list, v => v))) {
      return mergeSyncSet(...lists);
    }
    if (lists.every(list => list.every(v => syncIsObject(v) && v.id != null && typeof v.id !== "object")
      && syncUnique(list, v => String(v.id)))) {
      return mergeSyncById(...lists, localNewer);
    }
  }
  return localNewer ? local : remote;
}
function mergeCloudStates(base, local, remote) {
  if (!syncIsObject(local)) return remote;
  if (!syncIsObject(remote)) return local;
  const [l, r] = [JSON.stringify(local), JSON.stringify(remote)];
  if (l === r) return local;
  const localAt = Number(local.meta?.updatedAt) || 0;
  const remoteAt = Number(remote.meta?.updatedAt) || 0;
  if (!syncIsObject(base)) return remoteAt > localAt ? remote : local;
  const b = JSON.stringify(base);
  if (l === b) return remote;
  if (r === b) return local;
  const merged = mergeSyncObject(base, local, remote, localAt >= remoteAt);
  // A client that does not know a whole section yet never deletes it here.
  for (const key of Object.keys(local)) if (!(key in remote) && !(key in merged)) merged[key] = local[key];
  merged.meta = { ...(merged.meta || {}), updatedAt: Math.max(localAt, remoteAt) };
  return merged;
}
function createConflictRecoveryPortableBackup(currentState, storage, {
  backupFormat,
  backupSchemaVersion,
  encodePreferences,
  cloneDataFn,
  suffix = "",
} = {}) {
  const preferences = encodePreferences(storage, { suffix });
  return {
    format: backupFormat,
    schemaVersion: backupSchemaVersion,
    app: "Life Ledger · Deep Review",
    exportedAt: new Date().toISOString(),
    scope: "all",
    range: { scope: "all", start: "", end: "" },
    data: cloneDataFn(currentState),
    ...(preferences ? { preferences } : {}),
  };
}
function encodeSyncConflictRecord({
  backup,
  provider,
  baseRevision,
  remoteRevision,
  detectedAt = Date.now(),
  pendingRemoteResolution = false,
}) {
  return {
    version: SYNC_CONFLICT_RECORD_VERSION,
    detectedAt,
    provider,
    baseRevision: cloudStateRevision(baseRevision),
    remoteRevision: cloudStateRevision(remoteRevision),
    backup,
    ...(pendingRemoteResolution ? { pendingRemoteResolution: true } : {}),
  };
}
function decodeSyncConflictRecord(raw, { backupFormat, backupSchemaVersion } = {}) {
  if (!backupPrefIsRecord(raw) || raw.version !== SYNC_CONFLICT_RECORD_VERSION) return null;
  if (raw.pendingRemoteResolution !== undefined && raw.pendingRemoteResolution !== true) return null;
  const backup = raw.backup;
  if (!backupPrefIsRecord(backup) || backup.format !== backupFormat || backup.scope !== "all") return null;
  if (!Number.isFinite(Number(backup.schemaVersion)) || Number(backup.schemaVersion) > backupSchemaVersion) return null;
  if (!validCloudApplicationPayload(backup.data)) return null;
  if (decodeBackupPreferences(backup.preferences) === null && backup.preferences != null) return null;
  const detectedAt = Number(raw.detectedAt);
  if (!Number.isFinite(detectedAt) || detectedAt <= 0) return null;
  return {
    version: SYNC_CONFLICT_RECORD_VERSION,
    detectedAt,
    provider: typeof raw.provider === "string" ? raw.provider : "",
    baseRevision: cloudStateRevision(raw.baseRevision),
    remoteRevision: cloudStateRevision(raw.remoteRevision),
    backup,
    pendingRemoteResolution: raw.pendingRemoteResolution === true,
  };
}
function syncConflictRecordPendingRemote(record) {
  return record?.pendingRemoteResolution === true;
}
function readSyncConflictRecord(storage, options) {
  if (!storage || typeof storage.getItem !== "function") return null;
  let rawText = null;
  try { rawText = storage.getItem(SYNC_CONFLICT_STORAGE_KEY); } catch { return null; }
  if (!rawText) return null;
  try {
    return decodeSyncConflictRecord(JSON.parse(rawText), options);
  } catch {
    return null;
  }
}
function writeSyncConflictRecord(storage, record) {
  if (!storage || typeof storage.setItem !== "function" || !record) return false;
  try {
    storage.setItem(SYNC_CONFLICT_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}
function clearSyncConflictRecord(storage) {
  if (!storage || typeof storage.removeItem !== "function") return false;
  try {
    storage.removeItem(SYNC_CONFLICT_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
function conflictRecoveryDownloadName(record) {
  const stamp = new Date(record.detectedAt);
  const y = stamp.getFullYear();
  const m = String(stamp.getMonth() + 1).padStart(2, "0");
  const d = String(stamp.getDate()).padStart(2, "0");
  return `life-ledger-conflict-backup-${y}-${m}-${d}.json`;
}
function planCloudStateConflict({
  losingState,
  storage,
  conflictBody,
  baseRevision,
  provider,
  backupFormat,
  backupSchemaVersion,
  encodePreferences,
  cloneDataFn,
  seed,
  base,
  suffix = "",
}) {
  const backup = createConflictRecoveryPortableBackup(losingState, storage, {
    backupFormat,
    backupSchemaVersion,
    encodePreferences,
    cloneDataFn,
    suffix,
  });
  const record = encodeSyncConflictRecord({
    backup,
    provider,
    baseRevision,
    remoteRevision: conflictBody?.revision,
    detectedAt: Date.now(),
  });
  const remoteState = mergeRemoteCloudPayload(conflictBody?.payload, seed, cloneDataFn, losingState?.ledger);
  if (!remoteState) {
    return {
      kind: "malformed",
      record: encodeSyncConflictRecord({
        backup,
        provider,
        baseRevision,
        remoteRevision: conflictBody?.revision,
        detectedAt: record.detectedAt,
        pendingRemoteResolution: true,
      }),
    };
  }
  return {
    kind: "adopted",
    record,
    adoptedState: mergeCloudStates(base, cloneDataFn(losingState), remoteState),
    remoteState,
    remoteRevision: cloudStateRevision(conflictBody.revision),
  };
}
function commitCloudConflictPlan(plan, storage, persist = writeSyncConflictRecord) {
  if (!persist(storage, plan.record)) return { status: "storage_failed" };
  if (plan.kind === "adopted") return { status: "adopted", plan };
  return { status: "pending_remote" };
}
function resolvePendingConflictOnRemoteGet(remote, storage, seed, cloneDataFn, codecOptions, persist = writeSyncConflictRecord, { base, localState } = {}) {
  const pending = readSyncConflictRecord(storage, codecOptions);
  if (!syncConflictRecordPendingRemote(pending)) return null;
  const local = localState || pending?.backup?.data;
  const remoteState = mergeRemoteCloudPayload(remote?.payload, seed, cloneDataFn, local?.ledger);
  if (!remoteState) return null;
  const adoptedState = mergeCloudStates(base, cloneDataFn(local), remoteState);
  const cleared = encodeSyncConflictRecord({
    backup: pending.backup,
    provider: pending.provider,
    baseRevision: pending.baseRevision,
    remoteRevision: remote?.revision,
    detectedAt: pending.detectedAt,
  });
  if (!persist(storage, cleared)) return null;
  return {
    adoptedState,
    remoteState,
    remoteRevision: cloudStateRevision(remote?.revision),
    record: { ...cleared, pendingRemoteResolution: false },
  };
}
const SYNC_CONFLICT_STORAGE_BLOCK_KEY = "life-ledger-sync-conflict-storage-block-v1";
const SYNC_CONFLICT_STORAGE_BLOCK_VERSION = 1;
let cloudSyncConflictStorageBlockSession = false;
function encodeSyncConflictStorageBlockMarker(detectedAt = Date.now()) {
  return JSON.stringify({ version: SYNC_CONFLICT_STORAGE_BLOCK_VERSION, detectedAt });
}
function decodeSyncConflictStorageBlockMarker(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.version !== SYNC_CONFLICT_STORAGE_BLOCK_VERSION) return false;
    const detectedAt = Number(parsed.detectedAt);
    return Number.isFinite(detectedAt) && detectedAt > 0;
  } catch {
    return false;
  }
}
function readSyncConflictStorageBlockFromStore(store) {
  if (!store || typeof store.getItem !== "function") return false;
  try {
    const raw = store.getItem(SYNC_CONFLICT_STORAGE_BLOCK_KEY);
    return raw ? decodeSyncConflictStorageBlockMarker(raw) : false;
  } catch {
    return false;
  }
}
function activateSyncConflictStorageBlock(localStorageRef, sessionStorageRef) {
  cloudSyncConflictStorageBlockSession = true;
  const marker = encodeSyncConflictStorageBlockMarker();
  try { localStorageRef?.setItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY, marker); } catch { /* storage unavailable */ }
  try { sessionStorageRef?.setItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY, marker); } catch { /* storage unavailable */ }
}
function clearSyncConflictStorageBlock(localStorageRef, sessionStorageRef) {
  cloudSyncConflictStorageBlockSession = false;
  try { localStorageRef?.removeItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY); } catch { /* storage unavailable */ }
  try { sessionStorageRef?.removeItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY); } catch { /* storage unavailable */ }
}
function syncConflictStorageBlockActive(localStorageRef, sessionStorageRef) {
  if (cloudSyncConflictStorageBlockSession) return true;
  if (readSyncConflictStorageBlockFromStore(localStorageRef)) {
    cloudSyncConflictStorageBlockSession = true;
    return true;
  }
  if (readSyncConflictStorageBlockFromStore(sessionStorageRef)) {
    cloudSyncConflictStorageBlockSession = true;
    return true;
  }
  return false;
}
function cloudSyncStorageBlockPaused(
  provider = cloudProvider,
  localStorageRef = localStorage,
  sessionStorageRef = sessionStorage,
) {
  return provider === "cloudflare" && syncConflictStorageBlockActive(localStorageRef, sessionStorageRef);
}
function conflictRecoveryStorageFallbackActive(record, provider, localStorageRef, sessionStorageRef) {
  return !record && cloudSyncStorageBlockPaused(provider, localStorageRef, sessionStorageRef);
}
/* life-ledger-cloud-revision-end */
const cloudRevisionTracker = createCloudRevisionTracker();
// The server copy this device last agreed with: the base for merging both sides' edits (see mergeCloudStates).
const SYNC_BASE_STORAGE_KEY = "life-ledger-sync-base-v1";
let cloudSyncBaseText;
function readCloudSyncBase() {
  if (cloudSyncBaseText === undefined) {
    try { cloudSyncBaseText = stateStorage.getItem(SYNC_BASE_STORAGE_KEY) || ""; } catch { cloudSyncBaseText = ""; }
  }
  try { return cloudSyncBaseText ? JSON.parse(cloudSyncBaseText) : undefined; } catch { return undefined; }
}
function writeCloudSyncBase(text) {
  if (text === cloudSyncBaseText) return;
  cloudSyncBaseText = text;
  try { stateStorage.setItem(SYNC_BASE_STORAGE_KEY, text); } catch (error) { console.warn("Sync base was not saved", error); }
}
// Takes a cloud copy in without losing this device's edits that are not uploaded yet.
function mergeRemoteIntoLocal(remoteState) {
  const merged = mergeCloudStates(readCloudSyncBase(), state, remoteState);
  const remoteText = JSON.stringify(remoteState);
  writeCloudSyncBase(remoteText);
  if (merged !== state) {
    state = merged;
    stateStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
  // Anything only this device has still has to reach the cloud.
  if (JSON.stringify(state) !== remoteText) cloudSyncRuntime.state.dirty = true;
  return merged;
}
let cloudPendingConflictResolvedOnLastGet = false;
// A first-device seed (Today prefs, profile) found during a pull; uploaded once the pull has opened the gate.
let cloudSeedPending = false;
let cloudLedgerBackfillPending = false;
let cloudSyncRuntime = null;
function initCloudSyncRuntime() {
  cloudSyncRuntime = createCloudSyncRuntime({
    initialSyncReady: !cloudMode,
    pushDelayMs: 500,
    getCloudMode: () => cloudMode,
    getAuthExpired: () => authExpired,
    onDeferredPush: () => { void pushCloudState(); },
  });
}
initCloudSyncRuntime();
