// Life Ledger data core: backup files. Builds an export (whole workspace or one month/week/day), validates and
// normalises an imported file, merges a partial restore into the current data, and reads/writes the native file
// bridges (Mac: Tauri frame, Android: chunked document handles). No page code; the backup dialog calls these.
import { BACKUP_FORMAT, BACKUP_SCHEMA_VERSION, MAX_IMPORT_BYTES, cloneData, seed } from "./config.js";
import { backupPreferencesForScope, importedBackupPreferences, backupPrefProfile } from "./preferences.js";
import { validPlanning } from "./planning.js";
import { merge as mergeInsights, safeUrl } from "./insights.js";
import { canonicalJson } from "./parts.js";
import { writtenReview } from "./reviews.js";

const pad = value => String(value).padStart(2, "0");
const dayKey = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const noon = key => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d, 12); };

// ISO week "2026-W43" -> local Monday/Sunday at noon (same rule as the week page).
export function weekBounds(key) {
  const [yearText, weekText] = key.split("-W");
  const jan4 = new Date(+yearText, 0, 4, 12);
  const monday = new Date(jan4);
  monday.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (+weekText - 1) * 7);
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
  return { monday, sunday };
}
function mondayOf(date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

// The date span a backup covers. `month` is "YYYY-MM", `date` is "YYYY-MM-DD" (defaults: now).
export function exportRange(scope, { month, date } = {}) {
  const now = new Date();
  const selected = date || dayKey(now);
  let start = null, end = null;
  if (scope === "month") {
    // Safari and the Mac app show a plain text box for the month: "2026-3" is read as March, anything that is
    // not a month stops the export instead of writing an empty file (M2-38).
    const typed = String(month || "").trim().match(/^(\d{4})-(\d{1,2})$/);
    if (month && (!typed || Number(typed[2]) < 1 || Number(typed[2]) > 12)) throw new Error("invalid-month");
    const value = typed ? `${typed[1]}-${pad(Number(typed[2]))}` : `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const [year, m] = value.split("-").map(Number);
    start = `${value}-01`;
    end = dayKey(new Date(year, m, 0, 12));
  } else if (scope === "week") {
    const monday = mondayOf(noon(selected));
    const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
    start = dayKey(monday);
    end = dayKey(sunday);
  } else if (scope === "day") {
    start = end = selected;
  }
  return { scope, start, end };
}

export function withinRange(date, range) { return range.scope === "all" || (date >= range.start && date <= range.end); }

// The part of `state` inside `range`. Habits travel whole (the day's check-ins point at them). Long-term goals,
// focus and quote settings only go into a complete backup: a partial restore never used them, and a day exported
// for someone else no longer carries them (M2-20).
export function scopedState(state, range, lang) {
  const result = { habits: cloneData(state.habits), logs: {}, reviews: {}, dailyGoals: {}, weeklyGoals: {}, longTermGoals: cloneData(state.longTermGoals || []), weeklyOutputs: {}, weeklyReviews: {}, focusSessions: [], focusSettings: cloneData(state.focusSettings || seed.focusSettings), quoteSettings: cloneData(state.quoteSettings || { mode: "auto", items: [] }), ...(range.scope === "all" && state.insights ? { insights: cloneData(state.insights) } : {}), ...(range.scope === "all" && state.health ? { health: cloneData(state.health) } : {}), exportMeta: { ...range, exportedAt: new Date().toISOString() } };
  if (range.scope === "all" && state.planning !== undefined) result.planning = cloneData(state.planning);
  const weekOverlaps = key => {
    if (range.scope === "all") return true;
    const { monday, sunday } = weekBounds(key);
    return dayKey(sunday) >= range.start && dayKey(monday) <= range.end;
  };
  Object.entries(state.logs || {}).forEach(([key, value]) => { if (withinRange(key, range)) result.logs[key] = value; });
  Object.entries(state.dailyGoals || {}).forEach(([key, value]) => { if (withinRange(key, range)) result.dailyGoals[key] = value; });
  Object.entries(state.reviews || {}).forEach(([key, value]) => {
    // Monthly keys are "YYYY-MM"; the year-in-review text is "YYYY" (2026-12-31).
    const n = /^\d{4}$/.test(key) ? 4 : 7;
    if (range.scope === "all" || (range.start.slice(0, n) <= key && key <= range.end.slice(0, n))) result.reviews[key] = value;
  });
  for (const part of ["weeklyGoals", "weeklyOutputs", "weeklyReviews"]) {
    Object.entries(state[part] || {}).forEach(([key, value]) => { if (weekOverlaps(key)) result[part][key] = value; });
  }
  result.focusSessions = (state.focusSessions || []).filter(session => withinRange(session.date, range)).map(cloneData);
  if (range.scope !== "all") {
    result.longTermGoals = [];
    delete result.focusSettings;
    delete result.quoteSettings;
  }
  const ledger = globalThis.LifeLedgerLedger;
  if (state.ledger && ledger?.scopeLedgerForBackup) {
    result.ledger = ledger.scopeLedgerForBackup(
      state.ledger,
      date => withinRange(date, range),
      { lang, partial: range.scope !== "all" },
    );
  } else if (state.ledger) {
    if (range.scope !== "all") throw new Error("ledger-unavailable");
    result.ledger = cloneData(state.ledger);
  }
  return result;
}

// A complete backup file. options: { state, month, date, lang, storage, suffix }.
export function createBackup(scope, options = {}) {
  const range = exportRange(scope, options);
  const storage = options.storage || globalThis.localStorage;
  const suffix = options.suffix ?? (globalThis.window?.LifeLedgerStorageSuffix || "");
  const preferences = backupPreferencesForScope(scope, storage, { suffix });
  // The sample is fictional, but the name and photo next to it are the user's own: its file is made without them.
  const sample = suffix === "-preview-demo-showcase-v1" || Boolean(options.state?.meta?.demo?.active);
  if (sample) delete preferences?.values.deviceProfile;
  // A second device has the name and photo only in the synced record, not in its own settings (M2-37).
  const syncedProfile = backupPrefProfile(options.state?.profile);
  if (!sample && preferences?.values && !preferences.values.deviceProfile && syncedProfile) preferences.values.deviceProfile = syncedProfile;
  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: "Life Ledger · Deep Review",
    exportedAt: new Date().toISOString(),
    scope,
    range,
    data: scopedState(options.state, range, options.lang),
    ...(preferences ? { preferences } : {}),
  };
}

export function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// A restore skips the insights importer, so its link rule is applied here too.
function cleanedInsights(value) {
  const insights = cloneData(value);
  for (const week of Object.values(insights.weeks)) {
    for (const item of Array.isArray(week?.items) ? week.items : []) if (isRecord(item?.fact)) item.fact.url = safeUrl(item.fact.url);
  }
  return insights;
}

// Validates a parsed backup (current format or the older bare state) and returns { modern, scope, exportedAt,
// preferences, data } with every part normalised; throws on anything malformed.
export function importedPayload(raw) {
  const modern = raw?.format === BACKUP_FORMAT && isRecord(raw.data);
  if (modern && Number(raw.schemaVersion) > BACKUP_SCHEMA_VERSION) throw new Error("unsupported-backup-version");
  const payload = modern ? raw.data : raw;
  if (!isRecord(payload) || !Array.isArray(payload.habits) || !isRecord(payload.logs)) throw new Error("invalid-backup");
  if (payload.habits.some(habit => !isRecord(habit) || typeof habit.id !== "string" || !Array.isArray(habit.versions) || !habit.versions.every(v => isRecord(v) && typeof v.effectiveDate === "string"))) throw new Error("invalid-habits");
  for (const key of ["reviews", "dailyGoals", "weeklyGoals", "weeklyOutputs", "weeklyReviews"]) {
    if (payload[key] !== undefined && !isRecord(payload[key])) throw new Error(`invalid-${key}`);
  }
  if (!Object.values(payload.logs).every(log => isRecord(log) && (log.completed === undefined || Array.isArray(log.completed)))) throw new Error("invalid-logs");
  if (!Object.values(payload.weeklyGoals || {}).every(goals => Array.isArray(goals) && goals.every(goal => isRecord(goal) || typeof goal === "string"))) throw new Error("invalid-weeklyGoals");
  if (payload.planning !== undefined && !validPlanning(payload.planning)) throw new Error("invalid-planning");
  if (payload.focusSessions !== undefined && (!Array.isArray(payload.focusSessions) || !payload.focusSessions.every(isRecord))) throw new Error("invalid-focusSessions");
  if (payload.longTermGoals !== undefined && (!Array.isArray(payload.longTermGoals) || !payload.longTermGoals.every(isRecord))) throw new Error("invalid-longTermGoals");
  if (payload.focusSettings !== undefined && !isRecord(payload.focusSettings)) throw new Error("invalid-focusSettings");
  const scope = modern ? raw.scope : payload.exportMeta === undefined ? "all" : payload.exportMeta?.scope;
  if (!["all", "month", "week", "day"].includes(scope) ||
      (modern && payload.exportMeta?.scope !== undefined && payload.exportMeta.scope !== scope)) throw new Error("invalid-backup-scope");
  return {
    modern,
    scope,
    exportedAt: modern ? raw.exportedAt : payload.exportMeta?.exportedAt,
    preferences: modern ? importedBackupPreferences(raw) : null,
    data: {
      ...cloneData(seed),
      ...(scope === "all" && payload.planning !== undefined ? { planning: cloneData(payload.planning) } : {}),
      habits: cloneData(payload.habits),
      logs: cloneData(payload.logs),
      reviews: cloneData(payload.reviews || {}),
      dailyGoals: cloneData(payload.dailyGoals || {}),
      weeklyGoals: cloneData(payload.weeklyGoals || {}),
      longTermGoals: cloneData(payload.longTermGoals || []),
      weeklyOutputs: cloneData(payload.weeklyOutputs || {}),
      weeklyReviews: cloneData(payload.weeklyReviews || {}),
      focusSessions: cloneData(payload.focusSessions || []),
      focusSettings: { ...cloneData(seed.focusSettings), ...cloneData(payload.focusSettings || {}) },
      ...(isRecord(payload.quoteSettings) ? { quoteSettings: cloneData(payload.quoteSettings) } : {}),
      ...(isRecord(payload.ledger) ? { ledger: cloneData(payload.ledger) } : {}),
      ...(isRecord(payload.insights) && isRecord(payload.insights.weeks) && isRecord(payload.insights.marks) ? { insights: cleanedInsights(payload.insights) } : {}),
      ...(isRecord(payload.health) && (isRecord(payload.health.sleep) || isRecord(payload.health.steps) || isRecord(payload.health.vitals)) ? { health: cloneData(payload.health) } : {}),
    },
  };
}

// Days with a log or a daily goal, for the import preview.
export function importDayCount(candidate) {
  return new Set([...Object.keys(candidate.data.logs || {}), ...Object.keys(candidate.data.dailyGoals || {})]).size;
}

// Partial restore: the backup's records are added; the current copy wins where both have the same record.
export function mergeBackupData(current, incoming, lang) {
  // A partial restore adds a backup day to the same day here instead of replacing it (M2-17): check-ins are
  // combined, an empty field in the backup never erases one here, and two different texts are both kept
  // (restoring the same file twice changes nothing).
  function mergeText(here, backup) {
    const a = String(here || ""), b = String(backup || "");
    if (!b.trim() || a.includes(b)) return a;
    if (!a.trim() || b.includes(a)) return b;
    return `${a}\n\n${b}`;
  }
  // The backup is an older snapshot: it fills what is empty here and never overwrites a value set here.
  const blank = v => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
  function mergeDayLog(here, backup) {
    if (!here || typeof here !== "object") return cloneData(backup);
    if (!backup || typeof backup !== "object") return cloneData(here);
    const out = cloneData(here);
    for (const [key, value] of Object.entries(backup)) if (blank(out[key]) && !blank(value)) out[key] = cloneData(value);
    out.completed = [...new Set([...(here.completed || []), ...(backup.completed || [])])];
    out.moodReason = mergeText(here.moodReason, backup.moodReason);
    out.note = mergeText(here.note, backup.note);
    return out;
  }
  function mergeDayLogs(here = {}, backup = {}) {
    const out = { ...here };
    for (const [date, log] of Object.entries(backup)) out[date] = mergeDayLog(here[date], log);
    return out;
  }
  // Goals, plans and reviews are only added to (#134).
  function mergeTexts(here = {}, backup = {}) {
    const out = cloneData(here);
    for (const [key, value] of Object.entries(backup)) {
      const mine = out[key], own = text => /^\d{4}-\d{2}$/.test(key) ? writtenReview(text) : text; // a month's automatic draft is no text
      if (typeof mine === "string" && typeof value === "string") {
        if (own(value).trim()) out[key] = mergeText(own(mine), value);
      } else if (!String(own(mine) ?? "").trim()) out[key] = cloneData(value);
    }
    return out;
  }
  // Hand-made files can hold goals without id, also as plain text. Theirs comes from the content, so the same file
  // restored again finds them, whatever was done to them since.
  const goalId = goal => {
    const text = canonicalJson(goal);
    return String(goal?.id || `restored-${text.length}-${crc32(new TextEncoder().encode(text))}`);
  };
  // The pages show, tick and delete a goal by its id. No page shows daily goals: they are added as they are.
  const shownGoal = goal => goal?.id ? goal : { ...(typeof goal === "string" ? { text: goal, done: false } : goal), id: goalId(goal) };
  function addGoals(here, backup, added = shownGoal) {
    // Daily goals are not validated on import: what is no list stays as it is here.
    if (!Array.isArray(backup) || (here !== undefined && !Array.isArray(here))) return cloneData(here ?? backup);
    const out = cloneData(here || []), seen = new Set(out.map(goalId));
    for (const goal of backup) if (!seen.has(goalId(goal))) { seen.add(goalId(goal)); out.push(cloneData(added(goal))); }
    return out;
  }
  function addGoalLists(here = {}, backup = {}, added) {
    const out = cloneData(here);
    for (const [key, goals] of Object.entries(backup)) out[key] = addGoals(out[key], goals, added);
    return out;
  }
  const habits = new Map((current.habits || []).map(habit => [habit.id, cloneData(habit)]));
  (incoming.habits || []).forEach(habit => {
    const existing = habits.get(habit.id);
    if (!existing) {
      habits.set(habit.id, cloneData(habit));
      return;
    }
    const versions = new Map((habit.versions || []).map(version => [version.effectiveDate || JSON.stringify(version), cloneData(version)]));
    (existing.versions || []).forEach(version => versions.set(version.effectiveDate || JSON.stringify(version), cloneData(version)));
    habits.set(habit.id, { ...cloneData(habit), ...cloneData(existing), versions: [...versions.values()].sort((a, b) => String(a.effectiveDate).localeCompare(String(b.effectiveDate))) });
  });
  const focusSessions = new Map((current.focusSessions || []).map(session => [session.id, cloneData(session)]));
  (incoming.focusSessions || []).forEach(session => focusSessions.set(session.id, cloneData(session)));
  const ledger = globalThis.LifeLedgerLedger?.mergeLedgerForBackup
    ? globalThis.LifeLedgerLedger.mergeLedgerForBackup(current.ledger, incoming.ledger, { lang })
    : (incoming.ledger ? cloneData(incoming.ledger) : current.ledger ? cloneData(current.ledger) : undefined);
  return {
    ...cloneData(current),
    habits: [...habits.values()],
    logs: mergeDayLogs(current.logs || {}, incoming.logs || {}),
    reviews: mergeTexts(current.reviews, incoming.reviews),
    dailyGoals: addGoalLists(current.dailyGoals, incoming.dailyGoals, goal => goal),
    weeklyGoals: addGoalLists(current.weeklyGoals, incoming.weeklyGoals),
    longTermGoals: addGoals(current.longTermGoals || [], incoming.longTermGoals || []),
    weeklyOutputs: mergeTexts(current.weeklyOutputs, incoming.weeklyOutputs),
    weeklyReviews: mergeTexts(current.weeklyReviews, incoming.weeklyReviews),
    focusSessions: [...focusSessions.values()].sort((a, b) => Number(a.startedAt || 0) - Number(b.startedAt || 0)),
    focusSettings: { ...(current.focusSettings || seed.focusSettings) },
    ...(ledger ? { ledger } : {}),
    ...(current.insights || incoming.insights ? { insights: mergeInsights(current.insights, incoming.insights) } : {}),
  };
}

// ——— Native file bridges ———
export function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
export function base64ToBytes(base64) {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

// Mac (Tauri) "open backup" frame: [1][name length, u16 LE][name utf-8][file bytes].
export function decodeNativeOpenBackupPayload(buffer) {
  const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(buffer);
  if (bytes.length < 3 || bytes[0] !== 1) throw new Error("invalid-bridge-frame");
  const nameLength = bytes[1] | (bytes[2] << 8);
  const nameStart = 3;
  const nameEnd = nameStart + nameLength;
  if (nameLength < 1 || nameEnd > bytes.length) throw new Error("invalid-bridge-frame");
  const name = new TextDecoder().decode(bytes.subarray(nameStart, nameEnd));
  const data = bytes.subarray(nameEnd);
  const type = name.endsWith(".llmedia") ? "application/x-life-ledger-media" : "application/json";
  return { name, file: new File([data], name, { type }) };
}

// CRC-32 (IEEE), the same polynomial as java.util.zip.CRC32 that BackupPlugin.kt keeps per handle. Incremental:
// crc32(bytes, previousValue). Returns an unsigned 32-bit number.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
export function crc32(bytes, previous = 0) {
  let c = (previous ^ 0xffffffff) >>> 0;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
// The native side reports the CRC-32 of the bytes it moved through a handle (decimal string) when the handle
// closes. Compare it with ours. A missing/blank value (older native build, desktop bridge) is not a failure.
export function verifyNativeChecksum(result, expected) {
  const reported = result?.checksum;
  if (reported === undefined || reported === null || String(reported).trim() === "") return;
  if (String(reported).trim() !== String(expected >>> 0)) throw new Error("backup-checksum-mismatch");
}

// Android: a picked document as a byte sink / source over the bridge's base64 chunk calls.
export async function androidWriteSink(bridge, uri, chunkSize) {
  const { handle } = await bridge.openWrite(uri);
  let closed = false;
  let crc = 0;
  return {
    async write(chunk) {
      let offset = 0;
      while (offset < chunk.byteLength) {
        const slice = chunk.subarray(offset, offset + chunkSize);
        await bridge.writeChunk(handle, bytesToBase64(slice));
        crc = crc32(slice, crc);
        offset += slice.byteLength;
      }
    },
    async close() {
      if (closed) return;
      closed = true;
      verifyNativeChecksum(await bridge.closeWrite(handle), crc);
    },
  };
}
export async function androidReadSource(bridge, uri) {
  const { length } = await bridge.documentLength(uri);
  const { handle } = await bridge.openRead(uri);
  let pending = new Uint8Array(0);
  let closed = false;
  let crc = 0;
  return {
    length,
    async read(maxLength) {
      while (pending.byteLength < maxLength) {
        const chunk = await bridge.readChunk(handle, maxLength);
        if (chunk.done) break;
        const bytes = base64ToBytes(chunk.data);
        if (!bytes.byteLength) break;
        crc = crc32(bytes, crc);
        const next = new Uint8Array(pending.byteLength + bytes.byteLength);
        next.set(pending);
        next.set(bytes, pending.byteLength);
        pending = next;
      }
      const take = pending.subarray(0, Math.min(maxLength, pending.byteLength));
      pending = pending.subarray(take.byteLength);
      return take;
    },
    async close() {
      if (closed) return;
      closed = true;
      verifyNativeChecksum(await bridge.closeRead(handle), crc);
    },
  };
}
// Whole text of a source (JSON backups), refusing files over MAX_IMPORT_BYTES.
export async function readTextSource(source) {
  const chunks = [];
  let total = 0;
  while (true) {
    const part = await source.read(65_536);
    if (!part.byteLength) break;
    chunks.push(part);
    total += part.byteLength;
    if (total > MAX_IMPORT_BYTES) throw new Error("too-large");
  }
  // Closing here (not only in the caller's swallow-errors finally) is what lets the native checksum veto the import.
  await source.close?.();
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}
