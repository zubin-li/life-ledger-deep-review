// Cloud transport: pull/push of the whole state against the Cloudflare API (or CloudBase), with the sync gate,
// three-way merge, conflict records and retry. No DOM: what the user should see goes out through `hooks`,
// which the app connects once (status line, toasts, re-render after a cloud copy arrived, profile/prefs adoption).
import {
  BACKUP_FORMAT, BACKUP_SCHEMA_VERSION, cloneData, seed,
  cloudProvider, cloudBaseConfigured, STORAGE_KEY,
} from "./config.js";
import { stateStorage, getState, replaceState, writeLocal, save, connectSyncGate } from "./store.js";
import { encodeBackupPreferences } from "./preferences.js";
import { crc32 } from "./backup.js";
import { createPartCodec } from "./parts.js";
import {
  createCloudSyncRuntime, createCloudRevisionTracker, mergeCloudStates, mergeSyncObject, mergeRemoteCloudPayload,
  shouldBackfillCloudLedger, planCloudStateConflict, withoutTimes, withTimes, commitCloudConflictPlan, resolvePendingConflictOnRemoteGet,
  readSyncConflictRecord, writeSyncConflictRecord, syncConflictRecordPendingRemote, activateSyncConflictStorageBlock,
  cloudSyncStorageBlockPaused, cloudStateRevision,
} from "./sync.js";

export const cloudMode = cloudProvider !== "local";
export const cloudBaseAdapter = cloudProvider === "cloudbase" ? globalThis.LifeLedgerCloudBase.createAdapter() : null;

const hooks = {
  status(_mode, _key) {},
  toast(_key) {},
  remoteApplied() {},
  adoptRemote(_payload, _options) {},
  conflictChanged() {},
};
export function connect(uiHooks) { Object.assign(hooks, uiHooks); }

export let authExpired = false;
export function setAuthExpired(value) { authExpired = value; }

export function syncConflictRecordOptions() {
  return { backupFormat: BACKUP_FORMAT, backupSchemaVersion: BACKUP_SCHEMA_VERSION };
}
export function storageBlockPaused() { return cloudSyncStorageBlockPaused(cloudProvider); }
export function conflictBlocksAutoPush() {
  if (cloudProvider !== "cloudflare") return false;
  if (storageBlockPaused()) return true;
  return syncConflictRecordPendingRemote(readSyncConflictRecord(stateStorage, syncConflictRecordOptions()));
}

export const revisionTracker = createCloudRevisionTracker();
export const runtime = createCloudSyncRuntime({
  initialSyncReady: !cloudMode,
  pushDelayMs: 500,
  getCloudMode: () => cloudMode,
  getAuthExpired: () => authExpired,
  onDeferredPush: () => { void push(); },
});
export const syncReady = () => runtime.state.syncReady;
connectSyncGate(runtime);

// The server copy this device last agreed with: the base for merging both sides' edits (see mergeCloudStates).
const SYNC_BASE_STORAGE_KEY = "life-ledger-sync-base-v1" + (cloudMode ? "" : "-local");
// Where there is no room for a second copy of the records: a mark that the stored ones are the base, as they are right
// after a sync. Any change stored since breaks it.
const markOf = text => `=${text.length}:${crc32(new TextEncoder().encode(text))}`;
const storedRecords = () => textOf(JSON.parse(stateStorage.getItem(STORAGE_KEY)));
function storedSyncBase() { // read at the start, before anything changes the records
  try {
    const stored = stateStorage.getItem(SYNC_BASE_STORAGE_KEY) || "";
    return stored[0] !== "=" ? stored : markOf(storedRecords()) === stored ? storedRecords() : "";
  } catch { return ""; }
}
export function readSyncBase() {
  try { return syncBaseText ? JSON.parse(syncBaseText) : undefined; } catch { return undefined; }
}
const putSyncBase = value => stateStorage.setItem(SYNC_BASE_STORAGE_KEY, value);
function markSyncBase(text) {
  stateStorage.removeItem(SYNC_BASE_STORAGE_KEY); // an older base must not stay: this device's text would later pass for a new edit
  return storedRecords() === text && putSyncBase(markOf(text));
}
// Whole; else with the times, which are an extra, taken out of the stored records; else as a mark.
export function writeSyncBase(text) {
  if (text === syncBaseText && syncBaseStored) return;
  syncBaseText = text;
  const ways = [() => putSyncBase(text), () => { stateStorage.setItem(STORAGE_KEY, storedRecords()); putSyncBase(text); }, () => markSyncBase(text)];
  syncBaseStored = ways.some(store => { try { return store() !== false; } catch { return false; } });
}
async function onDisk() {
  const error = await stateStorage.flush?.();
  if (error) throw Object.assign(error, { status: "save.localFailed" });
}
// A sync is done once its base is on disk. Records edited meanwhile are uploaded next, and bring a base of their own.
async function keepSyncBase(text) {
  writeSyncBase(text);
  if (await stateStorage.flush?.()) {
    syncBaseStored = markSyncBase(text) !== false; // true: the whole one is not tried again, and its failure shown, at every sync
    await onDisk().catch(error => { syncBaseStored = false; throw error; });
  }
  else if (!syncBaseStored && textOf(getState()) === text) throw Object.assign(new Error("Sync base was not saved"), { status: "save.localFailed" });
}
// The times (core/times.js) are an extra and travel with the records where there is room. So they take no part in what
// counts as uploaded, nor in the base above: a copy that had to go up without them is not uploaded again and again.
const textOf = records => JSON.stringify(withoutTimes(records));
let syncBaseText = storedSyncBase(), syncBaseStored = true;
let roomForTimes = true; // false once the cloud refused a copy with them as too large, until the app is opened again
function forUpload(records) {
  const tooLong = cloudBaseAdapter && JSON.stringify(records).length > cloudBaseAdapter.maxStateChars;
  return roomForTimes && !tooLong ? records : withoutTimes(records);
}
// Takes a cloud copy in without losing this device's edits that are not uploaded yet.
export function mergeRemoteIntoLocal(remoteState) {
  const state = getState();
  const baseline = readSyncBase() || (JSON.stringify(state.habits) === JSON.stringify(seed.habits) ? { habits: seed.habits } : undefined);
  const merged = mergeCloudStates(baseline, state, remoteState);
  const remoteText = textOf(remoteState);
  // Now, before the records are replaced and their write is waited for: they can be the cloud's copy itself, and an
  // edit made during the wait would go out as that copy's hash, so its content would never be uploaded.
  parts.noteUnchanged(remoteState, merged);
  if (merged !== state) {
    replaceState(merged);
    writeLocal();
  }
  // Persist the records before their baseline: a crash may cause a redundant merge, never a false deletion.
  // The caller awaits this before reporting a successful pull.
  return onDisk().then(async () => {
    await keepSyncBase(remoteText);
    // Anything only this device has still has to reach the cloud.
    if (textOf(getState()) !== remoteText) runtime.state.dirty = true;
    return merged;
  });
}

// A first-device seed (Today prefs, profile) found during a pull; uploaded once the pull has opened the gate.
let seedPending = false;
let ledgerBackfillPending = false;
export function markSeedPending() { seedPending = true; }

/* life-ledger-cloud-auth-start */
// Only a real sign-in problem stops sync: 401/403 from the API, or Cloudflare Access redirecting the
// request to its login (fetch uses redirect:"manual", so that arrives as an opaque redirect).
// A 503 or HTML error page is Cloudflare failing for a moment (12/2026: error 1102 "exceeded resource
// limits" was read as "sign-in needed" and the Mac app stopped syncing for days), so it is retried.
export function isAuthFailure(response) {
  return response.status === 401
    || response.status === 403
    || response.type === "opaqueredirect"
    || (response.redirected && /cloudflareaccess\.com|\/cdn-cgi\/access\//.test(String(response.url)));
}
// Retry waits double after each failure (4 s up to 5 min) and reset after a successful sync.
const CLOUD_RETRY_MIN_MS = 4000;
const CLOUD_RETRY_MAX_MS = 5 * 60 * 1000;
export function nextCloudRetryDelay(previous) {
  return previous ? Math.min(previous * 2, CLOUD_RETRY_MAX_MS) : CLOUD_RETRY_MIN_MS;
}
/* life-ledger-cloud-auth-end */
let retryDelay = 0;
export const retryDelayMs = () => retryDelay;
let retryTimer = null;
let pullPromise = null;
let reconnectPromise = null;

// Holds the sync while the whole records are replaced: no new upload or download starts, and those on their way are
// waited for. An upload that lands unnoticed would count as another device's edit and undo part of the replacement.
// False when they did not end within `limit` ms. resume() catches up on what was held.
let paused = false;
export async function pause(limit = 10000) {
  paused = true;
  runtime.clearPendingPushTimer();
  clearTimeout(retryTimer);
  const ended = Promise.allSettled([push.inflight, pullPromise, reconnectPromise]).then(() => true);
  return Promise.race([ended, new Promise(resolve => setTimeout(resolve, limit, false))]);
}
export function resume() {
  paused = false;
  void reconnect();
}

export function markAuthExpired() {
  if (!authExpired) hooks.toast("save.authExpired");
  authExpired = true;
  runtime.onAuthFailure();
  clearTimeout(retryTimer);
  hooks.status("auth", "save.authExpired");
}
export function isCloudBaseAuthError(error) {
  return error?.name === "CloudBaseAuthRequiredError"
    || /login|sign-in|credential|auth/i.test(String(error?.message || ""));
}
function scheduleRetry() {
  clearTimeout(retryTimer);
  retryDelay = nextCloudRetryDelay(retryDelay);
  retryTimer = setTimeout(() => {
    if (!authExpired && navigator.onLine) void reconnect();
  }, retryDelay);
}
export async function reconnect() {
  if (!cloudMode || authExpired || !navigator.onLine) return;
  if (storageBlockPaused()) return;
  if (reconnectPromise) return reconnectPromise;
  reconnectPromise = (async () => {
    try {
      const result = await pull();
      if (result.outcome === "auth") markAuthExpired();
      if (runtime.shouldReconnectPush(result.outcome) && !conflictBlocksAutoPush()) await push();
    } catch (error) {
      console.warn("Cloud reconnect sync failed", error);
    }
  })().finally(() => {
    reconnectPromise = null;
  });
  return reconnectPromise;
}

export const parts = createPartCodec();
// An edit saved while the upload was on its way is not in the cloud yet: keep it queued.
function afterPushSuccess(sentText) {
  retryDelay = 0;
  clearTimeout(retryTimer);
  runtime.afterPushSuccess();
  if (textOf(getState()) === sentText) { hooks.status("cloud", "save.cloudSaved"); return; }
  // Edited while uploading: still "syncing" until that edit is up too (M2-32).
  hooks.status("cloud", "save.syncing");
  runtime.state.dirty = true;
  runtime.scheduleDeferredPush();
}

// One upload at a time: a second one sent before the first answered carried the same base revision and
// collided with it (M2-31). A save made meanwhile is picked up when the running upload finishes (afterPushSuccess).
export async function push(options = {}) {
  // One upload at a time; a second call while one runs marks "dirty" and waits for it (M2-31). Kept on the
  // function itself so the body stays self-contained.
  if (!options.queued && !options.mergeAttempt) {
    if (paused && !options.allowDuringPull) { runtime.state.dirty = true; return false; }
    if (push.inflight) { runtime.state.dirty = true; return push.inflight; }
    push.inflight = push({ ...options, queued: true }).finally(() => { push.inflight = null; });
    return push.inflight;
  }
  if (cloudProvider === "cloudflare" && storageBlockPaused()) {
    hooks.status("", "save.conflictStorageFailed");
    return false;
  }
  if (!runtime.canPush(options)) return false;
  runtime.clearPendingPushTimer();
  hooks.status("syncing", "save.syncing");
  try {
    if (cloudProvider === "cloudbase") {
      const state = getState();
      const sentText = textOf(state);
      await cloudBaseAdapter.putState(forUpload(state));
      await keepSyncBase(sentText);
      authExpired = false;
      afterPushSuccess(sentText);
      return true;
    }
    const baseRevision = revisionTracker.baseRevisionForPut();
    const sentState = forUpload(getState());
    const sentText = textOf(sentState);
    const texts = parts.texts(sentState);
    const core = parts.core(sentState, texts);
    const hashes = await parts.hashes(texts);
    const payloadText = parts.pack(core, texts, hashes);
    const response = await fetch(parts.url(hashes), {
      method: "PUT",
      redirect: "manual",
      headers: { "content-type": "application/json" },
      body: `{"payload":${payloadText},"baseRevision":${baseRevision}}`,
    });
    if (isAuthFailure(response)) { markAuthExpired(); return false; }
    if (response.status === 413 && sentState.times !== undefined) {
      roomForTimes = false;
      return push({ ...options, queued: true });
    }
    if (response.status === 409) {
      let conflictBody = null;
      try { conflictBody = parts.unpack(await response.json(), texts, hashes); } catch { conflictBody = null; }
      const losingState = cloneData(getState());
      const plan = planCloudStateConflict({
        losingState,
        storage: localStorage,
        conflictBody,
        baseRevision,
        provider: cloudProvider,
        backupFormat: BACKUP_FORMAT,
        backupSchemaVersion: BACKUP_SCHEMA_VERSION,
        encodePreferences: encodeBackupPreferences,
        cloneDataFn: cloneData,
        seed,
        base: readSyncBase(),
        suffix: globalThis.LifeLedgerStorageSuffix || "",
      });
      let commit = commitCloudConflictPlan(plan, stateStorage);
      // The conflict copy must be on disk before the remote copy replaces this one.
      if (commit.status !== "storage_failed" && await stateStorage.flush?.()) commit = { status: "storage_failed" };
      if (commit.status === "storage_failed") {
        activateSyncConflictStorageBlock(localStorage, sessionStorage);
        runtime.afterPushFailure();
        hooks.conflictChanged();
        hooks.status("", "save.conflictStorageFailed");
        return false;
      }
      hooks.conflictChanged();
      if (commit.status === "adopted") {
        // Another device (or the nightly import) saved first: both sides' edits are merged, then uploaded.
        const adoptedPlan = commit.plan;
        // Changes made after this conflict was planned are newer than the plan, even with clock skew.
        const latest = getState();
        const records = mergeSyncObject(withoutTimes(losingState), withoutTimes(latest), withoutTimes(adoptedPlan.adoptedState), "always");
        records.meta = { ...records.meta, updatedAt: Math.max(Number(latest.meta?.updatedAt) || 0, Number(adoptedPlan.adoptedState.meta?.updatedAt) || 0) };
        // Taken before the records can be the cloud's copy itself, which an edit made from here on would change.
        const remoteText = textOf(adoptedPlan.remoteState);
        replaceState(withTimes(records, [latest, adoptedPlan.adoptedState]));
        writeLocal();
        await onDisk();
        await keepSyncBase(remoteText);
        revisionTracker.noteRemoteBody({ revision: adoptedPlan.remoteRevision });
        hooks.adoptRemote(conflictBody?.payload, { full: true });
        hooks.remoteApplied();
        authExpired = false;
        runtime.afterPushSuccess();
        if (textOf(getState()) === remoteText) {
          hooks.status("cloud", "save.cloudSaved");
          return true;
        }
        runtime.state.dirty = true;
        if ((options.mergeAttempt || 0) < 3) return push({ ...options, mergeAttempt: (options.mergeAttempt || 0) + 1 });
        // Still racing after three merges: the edits stay queued and are retried with backoff.
        runtime.afterPushFailure();
        hooks.status("", "save.networkRetry");
        scheduleRetry();
        return false;
      }
      runtime.afterPushFailure();
      hooks.status("", "save.conflictPendingResolution");
      return false;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    parts.remember(body);
    revisionTracker.notePutSuccess(body);
    await keepSyncBase(sentText);
    authExpired = false;
    afterPushSuccess(sentText);
    return true;
  } catch (error) {
    if (cloudProvider === "cloudbase" && isCloudBaseAuthError(error)) {
      markAuthExpired();
      return false;
    }
    console.warn("Cloud sync failed", error);
    runtime.afterPushFailure();
    // 413: the cloud copy hit its size cap; retrying cannot help, so say so instead of "network" (still
    // retried slowly in case it was trimmed elsewhere). The hourly health check also alerts on unsent edits.
    hooks.status("", error?.status || (String(error?.message) === "HTTP 413" ? "save.cloudTooLarge" : "save.networkRetry"));
    scheduleRetry();
    return false;
  }
}

export async function pull() {
  if (paused) return { outcome: "paused" };
  if (cloudProvider === "cloudflare" && storageBlockPaused()) {
    hooks.status("", "save.conflictStorageFailed");
    return { outcome: "storage_blocked" };
  }
  if (pullPromise) return pullPromise;
  // A download started while an upload is out could answer with the copy from before it (M2-23).
  pullPromise = Promise.resolve(push.inflight).catch(() => {}).then(pullOnce).finally(() => { pullPromise = null; });
  return pullPromise;
}

async function fetchRemoteOutcome() {
  if (cloudProvider === "cloudbase") {
    const remote = await cloudBaseAdapter.getState();
    if (!remote) {
      hooks.adoptRemote(null, { full: false });
      return "missing";
    }
    const remoteState = mergeRemoteCloudPayload(remote?.payload, seed, cloneData, getState().ledger);
    if (remoteState) {
      const before = getState();
      if (await mergeRemoteIntoLocal(remoteState) !== before) hooks.remoteApplied();
    }
    hooks.adoptRemote(remote?.payload, { full: true });
    authExpired = false;
    if (shouldBackfillCloudLedger(remote?.payload, getState())) ledgerBackfillPending = true;
    return "loaded";
  }
  const texts = parts.texts(getState());
  const hashes = await parts.hashes(texts);
  const response = await fetch(parts.url(hashes), { headers: { accept: "application/json" }, redirect: "manual" });
  if (isAuthFailure(response)) return "auth";
  if (response.status === 404) {
    authExpired = false;
    parts.known = {};
    revisionTracker.reset();
    hooks.adoptRemote(null, { full: false });
    return "missing";
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const remote = parts.unpack(await response.json(), texts, hashes);
  // Older than what this device already saved (an answer that overtook a later upload): not applied (M2-23).
  if (cloudStateRevision(remote?.revision) < revisionTracker.getRevision()) { authExpired = false; return "loaded"; }
  const pendingResolved = resolvePendingConflictOnRemoteGet(
    remote,
    stateStorage,
    seed,
    cloneData,
    syncConflictRecordOptions(),
    writeSyncConflictRecord,
    { base: readSyncBase(), localState: getState() },
  );
  if (pendingResolved) {
    const remoteText = textOf(pendingResolved.remoteState);
    parts.noteUnchanged(pendingResolved.remoteState, pendingResolved.adoptedState); // as in mergeRemoteIntoLocal
    replaceState(pendingResolved.adoptedState);
    writeLocal();
    await onDisk();
    await keepSyncBase(remoteText);
    if (textOf(getState()) !== remoteText) runtime.state.dirty = true;
    revisionTracker.noteRemoteBody({ revision: pendingResolved.remoteRevision });
    hooks.adoptRemote(remote?.payload, { full: true });
    hooks.remoteApplied();
    hooks.conflictChanged();
    authExpired = false;
    return "loaded";
  }
  revisionTracker.noteRemoteBody(remote);
  const remoteState = mergeRemoteCloudPayload(remote?.payload, seed, cloneData, getState().ledger);
  if (remoteState) {
    const before = getState();
    if (await mergeRemoteIntoLocal(remoteState) !== before) hooks.remoteApplied();
  }
  hooks.adoptRemote(remote?.payload, { full: true });
  authExpired = false;
  if (shouldBackfillCloudLedger(remote?.payload, getState())) ledgerBackfillPending = true;
  return "loaded";
}

async function pullOnce() {
  hooks.status("syncing", "save.connecting");
  let pullError = null; // the real cause, so a broken merge is not logged as a bare "network" failure (ARCH-17)
  try {
    const result = await runtime.pullLifecycle({
      performGet: async () => {
        try {
          return await fetchRemoteOutcome();
        } catch (error) {
          if (cloudProvider === "cloudbase" && isCloudBaseAuthError(error)) return "auth";
          pullError = error;
          return "failure";
        }
      },
      performMissingInit: () => push({ force: true, allowDuringPull: true }),
    });
    if (result.outcome === "auth") markAuthExpired();
    else if (result.outcome === "loaded" && seedPending && !conflictBlocksAutoPush()) {
      // The gate is open now: mark the seed as a real local change so it is pushed against the pulled revision.
      seedPending = false;
      hooks.status("cloud", "save.cloudSaved");
      save({ bumpUpdatedAt: true });
    }
    else if (result.outcome === "loaded") {
      // A good download does not mean the upload works (12/2026: GET ok, PUT 1102): keep backing off while edits wait.
      if (!runtime.state.dirty) { retryDelay = 0; clearTimeout(retryTimer); }
      // A good download is not "saved": local edits still waiting for upload keep the syncing status (M2-32).
      hooks.status("cloud", runtime.state.dirty ? "save.syncing" : "save.cloudSaved");
      if (ledgerBackfillPending && !conflictBlocksAutoPush()) {
        ledgerBackfillPending = false;
        save({ bumpUpdatedAt: true });
      }
      if (!conflictBlocksAutoPush()) runtime.scheduleDeferredPush();
    }
    else if (result.outcome === "failure") {
      console.warn("Cloud pull failed", pullError);
      // Still signed out: keep the sign-in notice; focus/online try again (the retry timer skips while signed out).
      if (!authExpired) {
        if (pullError) hooks.status("", pullError.status || "save.networkRetry"); // a first upload says itself why it failed
        scheduleRetry();
      }
    }
    return result;
  } catch (error) {
    if (cloudProvider === "cloudbase" && isCloudBaseAuthError(error)) {
      markAuthExpired();
      return { outcome: "auth" };
    }
    console.warn("Cloud pull failed", error);
    runtime.state.syncReady = false;
    if (!authExpired) {
      hooks.status("", "save.networkRetry");
      scheduleRetry();
    }
    return { outcome: "failure" };
  }
}
