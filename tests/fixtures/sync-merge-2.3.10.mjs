// A frozen copy of the merge of 2.3.10 (core/sync.js at 1a637ce), which knows nothing of state.times and merges
// it like any other part. Devices that are not updated keep running this. Do not change it with core/sync.js.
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
