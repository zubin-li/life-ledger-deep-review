// Sync engine: push/pull gate, three-way merge, revision tracking and conflict records. Pure logic with no
// DOM access; the store (core/store.js) and the cloud transport (core/cloud.js) drive it.
import { backupPrefIsRecord, decodeBackupPreferences } from "./preferences.js";
import { canonicalJson } from "./parts.js";
import { follow } from "./times.js";

/* life-ledger-cloud-sync-gate-start */
export function createCloudSyncRuntime(deps) {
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
    return true;
  }

  function noteDirtyAfterSave(options = {}) {
    if (!deps.getCloudMode()) return;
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
// Each record's last change (core/times.js) takes no part in deciding which content stays: records are merged
// without the times, and each record then takes the time that fits what stayed.
export function withoutTimes(records) {
  if (records?.times === undefined) return records;
  const { times, ...rest } = records;
  return rest;
}
// `records` itself when its times already say so: a caller can tell that nothing is to be written or uploaded.
// `cloudCopy` itself when the records differ from it in the order of names only: each device would otherwise keep its
// own order and upload it again after every download, without anyone editing.
export function withTimes(records, sources, cloudCopy) {
  let times = records.times;
  // Times that cannot be followed must not stop the records from arriving.
  try { times = follow(records, sources); }
  catch (error) { console.warn("Life Ledger: change times were not followed", error); }
  const result = canonicalJson(times) === canonicalJson(records.times) ? records : { ...records, times };
  const orderOnly = JSON.stringify(result) !== JSON.stringify(cloudCopy)
    && JSON.stringify(withoutTimes(result)) === JSON.stringify(withoutTimes(cloudCopy))
    && canonicalJson(result.times) === canonicalJson(cloudCopy.times);
  return orderOnly ? cloudCopy : result;
}
/* life-ledger-cloud-revision-start */
export const SYNC_CONFLICT_STORAGE_KEY = "life-ledger-sync-conflict-v1";
export const SYNC_CONFLICT_RECORD_VERSION = 1;
export function cloudStateRevision(value) {
  const revision = Number(value);
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : 0;
}
export function validCloudApplicationPayload(payload) {
  return payload
    && Array.isArray(payload.habits)
    && payload.logs
    && typeof payload.logs === "object"
    && !Array.isArray(payload.logs);
}
export function createCloudRevisionTracker(initialRevision = 0) {
  let revision = cloudStateRevision(initialRevision);
  return {
    getRevision() { return revision; },
    reset() { revision = 0; },
    noteRemoteBody(body) { revision = cloudStateRevision(body?.revision); },
    notePutSuccess(body) { revision = cloudStateRevision(body?.revision); },
    baseRevisionForPut() { return revision; },
  };
}
export function mergeRemoteCloudPayload(remotePayload, seed, cloneDataFn, localLedger) {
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
    merged.ledger = cloneDataFn(globalThis.LifeLedgerLedger?.normalize(remotePayload.ledger) || remotePayload.ledger);
  } else if (localLedger !== undefined) {
    merged.ledger = cloneDataFn(localLedger);
  }
  return merged;
}
export function shouldBackfillCloudLedger(remotePayload, localState) {
  if (!validCloudApplicationPayload(remotePayload)) return false;
  if (remotePayload.ledger !== undefined) return false;
  return (localState?.ledger?.transactions?.length ?? 0) > 0;
}
// Three-way merge of whole states (owner 12/14: desktop check-ins and moods vanished because a newer cloud
// copy replaced the not-yet-uploaded local one). `base` is the server copy this device last pulled or pushed.
// A side that left a value as in base takes the other side's change; when both changed it, objects merge per
// key, lists of {id} per item, lists of plain values as sets, and only a clash on one value goes to the side
// saved last. Without a base (first sync after this update) the newer whole copy wins, as before.
export function syncSame(a, b) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
export function syncIsObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
export function syncUnique(list, keyOf) {
  return new Set(list.map(keyOf)).size === list.length;
}
export function mergeSyncSet(base, local, remote) {
  const inBase = new Set(base), inLocal = new Set(local), inRemote = new Set(remote);
  const kept = local.filter(v => !inBase.has(v) || inRemote.has(v));
  return [...kept, ...remote.filter(v => !inBase.has(v) && !inLocal.has(v))];
}
export function mergeSyncById(base, local, remote, localNewer, id = v => String(v.id)) {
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
// Amount, currency and exchange rate of one entry are one value: two devices changing them differently get one
// side's set, never the amount of one with the currency of the other (M2-33).
const SYNC_MONEY_FIELDS = ["amountMinor", "currency", "originalAmountMinor", "originalCurrency", "fxRate", "fxSource", "fxDate"];
export function mergeSyncObject(base, local, remote, localNewer) {
  const b = syncIsObject(base) ? base : {};
  // A record with its own edit time settles a clash by that time, not by when the whole copy was saved (M2-35).
  // "always" (a conflict plan merged with edits made after it) keeps this device's side regardless of clocks.
  const localAt = Number(local.updatedAt), remoteAt = Number(remote.updatedAt);
  if (localNewer !== "always" && local.updatedAt != null && remote.updatedAt != null && Number.isFinite(localAt) && Number.isFinite(remoteAt) && localAt !== remoteAt) {
    localNewer = localAt > remoteAt;
  }
  const out = {};
  for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const value = mergeSyncValue(b[key], local[key], remote[key], localNewer);
    if (value !== undefined) out[key] = value;
  }
  const moneyChanged = side => SYNC_MONEY_FIELDS.some(key => !syncSame(side[key], b[key]));
  if (moneyChanged(local) && moneyChanged(remote) && !SYNC_MONEY_FIELDS.every(key => syncSame(local[key], remote[key]))) {
    const winner = localNewer ? local : remote;
    for (const key of SYNC_MONEY_FIELDS) {
      if (winner[key] === undefined) delete out[key];
      else out[key] = winner[key];
    }
  }
  return out;
}
export function mergeSyncValue(base, local, remote, localNewer) {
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
    // Habit versions have no id but one per start date: merged per version, not as one whole list (M2-21).
    if (lists.every(list => list.every(v => syncIsObject(v) && v.id == null && typeof v.effectiveDate === "string")
      && syncUnique(list, v => v.effectiveDate)) && (local.length || remote.length)) {
      return mergeSyncById(...lists, localNewer, v => v.effectiveDate);
    }
  }
  return localNewer ? local : remote;
}
export function mergeCloudStates(base, local, remote) {
  if (!syncIsObject(local)) return remote;
  if (!syncIsObject(remote)) return local;
  const here = withoutTimes(local), there = withoutTimes(remote);
  const merged = mergeRecords(withoutTimes(base), here, there);
  return withTimes(merged === here ? local : merged === there ? remote : merged, [local, remote], remote);
}
function mergeRecords(base, local, remote) {
  const [l, r] = [JSON.stringify(local), JSON.stringify(remote)];
  if (l === r) return local;
  const localAt = Number(local.meta?.updatedAt) || 0;
  const remoteAt = Number(remote.meta?.updatedAt) || 0;
  // No baseline means neither side can prove a deletion. Merge additions conservatively.
  if (!syncIsObject(base)) base = {};
  const b = JSON.stringify(base);
  if (l === b) return remote;
  if (r === b) return local;
  const merged = mergeSyncObject(base, local, remote, localAt >= remoteAt);
  // A client that does not know a whole section yet never deletes it here.
  for (const key of Object.keys(local)) if (!(key in remote) && !(key in merged)) merged[key] = local[key];
  merged.meta = { ...(merged.meta || {}), updatedAt: Math.max(localAt, remoteAt) };
  return merged;
}
export function createConflictRecoveryPortableBackup(currentState, storage, {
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
    // Without the times for now: they come with the backup version that reads them.
    data: cloneDataFn(withoutTimes(currentState)),
    ...(preferences ? { preferences } : {}),
  };
}
export function encodeSyncConflictRecord({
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
export function decodeSyncConflictRecord(raw, { backupFormat, backupSchemaVersion } = {}) {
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
export function syncConflictRecordPendingRemote(record) {
  return record?.pendingRemoteResolution === true;
}
export function readSyncConflictRecord(storage, options) {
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
export function writeSyncConflictRecord(storage, record) {
  if (!storage || typeof storage.setItem !== "function" || !record) return false;
  try {
    storage.setItem(SYNC_CONFLICT_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}
export function clearSyncConflictRecord(storage) {
  if (!storage || typeof storage.removeItem !== "function") return false;
  try {
    storage.removeItem(SYNC_CONFLICT_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
export function conflictRecoveryDownloadName(record) {
  const stamp = new Date(record.detectedAt);
  const y = stamp.getFullYear();
  const m = String(stamp.getMonth() + 1).padStart(2, "0");
  const d = String(stamp.getDate()).padStart(2, "0");
  return `life-ledger-conflict-backup-${y}-${m}-${d}.json`;
}
export function planCloudStateConflict({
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
export function commitCloudConflictPlan(plan, storage, persist = writeSyncConflictRecord) {
  if (!persist(storage, plan.record)) return { status: "storage_failed" };
  if (plan.kind === "adopted") return { status: "adopted", plan };
  return { status: "pending_remote" };
}
export function resolvePendingConflictOnRemoteGet(remote, storage, seed, cloneDataFn, codecOptions, persist = writeSyncConflictRecord, { base, localState } = {}) {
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
export const SYNC_CONFLICT_STORAGE_BLOCK_KEY = "life-ledger-sync-conflict-storage-block-v1";
export const SYNC_CONFLICT_STORAGE_BLOCK_VERSION = 1;
let cloudSyncConflictStorageBlockSession = false;
export function encodeSyncConflictStorageBlockMarker(detectedAt = Date.now()) {
  return JSON.stringify({ version: SYNC_CONFLICT_STORAGE_BLOCK_VERSION, detectedAt });
}
export function decodeSyncConflictStorageBlockMarker(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.version !== SYNC_CONFLICT_STORAGE_BLOCK_VERSION) return false;
    const detectedAt = Number(parsed.detectedAt);
    return Number.isFinite(detectedAt) && detectedAt > 0;
  } catch {
    return false;
  }
}
export function readSyncConflictStorageBlockFromStore(store) {
  if (!store || typeof store.getItem !== "function") return false;
  try {
    const raw = store.getItem(SYNC_CONFLICT_STORAGE_BLOCK_KEY);
    return raw ? decodeSyncConflictStorageBlockMarker(raw) : false;
  } catch {
    return false;
  }
}
export function activateSyncConflictStorageBlock(localStorageRef, sessionStorageRef) {
  cloudSyncConflictStorageBlockSession = true;
  const marker = encodeSyncConflictStorageBlockMarker();
  try { localStorageRef?.setItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY, marker); } catch { /* storage unavailable */ }
  try { sessionStorageRef?.setItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY, marker); } catch { /* storage unavailable */ }
}
export function clearSyncConflictStorageBlock(localStorageRef, sessionStorageRef) {
  cloudSyncConflictStorageBlockSession = false;
  try { localStorageRef?.removeItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY); } catch { /* storage unavailable */ }
  try { sessionStorageRef?.removeItem?.(SYNC_CONFLICT_STORAGE_BLOCK_KEY); } catch { /* storage unavailable */ }
}
export function syncConflictStorageBlockActive(localStorageRef, sessionStorageRef) {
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
export function cloudSyncStorageBlockPaused(
  provider,
  localStorageRef = globalThis.localStorage,
  sessionStorageRef = globalThis.sessionStorage,
) {
  return provider === "cloudflare" && syncConflictStorageBlockActive(localStorageRef, sessionStorageRef);
}
export function conflictRecoveryStorageFallbackActive(record, provider, localStorageRef, sessionStorageRef) {
  return !record && cloudSyncStorageBlockPaused(provider, localStorageRef, sessionStorageRef);
}
/* life-ledger-cloud-revision-end */
