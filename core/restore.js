// What the records and this device's small settings become after a restore, its undo, or "Restore earlier records".
// Pure: everything comes in as arguments and nothing is written here (ui/restore-records.js does that in one step).
//
// `now` is one moment for the undo copy and for a name or photo that was put back: later than that means the user
// (or another device) changed it afterwards, and Undo then keeps it. `cloud`: the synced editions keep the name, photo
// and shared choices in the records too, where they have to win over what other devices still have.
import { cloneData, STARTER_PACK_VERSION } from "./config.js";
import { importedPayload, isRecord, mergeBackupData } from "./backup.js";
import { applyBackupPreferences, createRestoreSafetySnapshot, decodeBackupPreferences, encodeBackupPreferences, RESTORE_SAFETY_VERSION } from "./preferences.js";
import { PROFILE_KEY, profileUpdatedAt, readProfile, SYNCED_PREF_KEYS } from "./profile.js";

// Changes to a storage that are only noted down: write() makes them, putBack() returns what was there.
export function draftStorage(storage) {
  const changes = new Map();
  let before = [];
  const put = ([key, value]) => value === null ? storage.removeItem(key) : storage.setItem(key, value);
  return {
    getItem: key => changes.has(key) ? changes.get(key) : storage.getItem(key),
    setItem(key, value) { changes.set(key, String(value)); },
    removeItem(key) { changes.set(key, null); },
    write() {
      before = [...changes.keys()].map(key => [key, storage.getItem(key)]);
      changes.forEach((value, key) => put([key, value]));
    },
    putBack() { before.forEach(put); },
  };
}

const hasName = profile => Boolean(profile && (profile.name || profile.avatar));
const storedName = settings => { const raw = settings.getItem(PROFILE_KEY); return raw === null ? undefined : readProfile(raw); };
function setName(settings, profile) {
  if (profile) settings.setItem(PROFILE_KEY, JSON.stringify(profile)); else settings.removeItem(PROFILE_KEY);
}
const sharedChoices = settings => {
  const choices = Object.fromEntries(SYNCED_PREF_KEYS.map(key => [key, settings.getItem(key)]).filter(([, value]) => value !== null));
  return Object.keys(choices).length ? choices : undefined;
};
const undoCopyOf = (current, storage, { suffix, now }) => ({ ...createRestoreSafetySnapshot(current, storage, { suffix }), savedAt: now });
// Parts no backup file holds. The list of the cloud photo wall: without it the wall would be emptied on every device.
function finished(records, current, { cloud, now, demo, meta = current.meta }) {
  const { demo: _, ...rest } = meta || {};
  const out = { ...records, meta: { ...rest, starterPackVersion: rest.starterPackVersion ?? STARTER_PACK_VERSION, ...(demo && { demo }), updatedAt: now } };
  if (cloud && isRecord(current.wallMedia) && !isRecord(records.wallMedia)) out.wallMedia = cloneData(current.wallMedia);
  for (const part of ["profile", "prefs"]) if (out[part] === undefined) delete out[part];
  return out;
}

// The plans and ledger a complete file without them takes away: those of the sample are not kept (see below), and the
// user's own entries in them go too. Named in the question before the restore, so it can be cancelled (#140).
export function droppedWithSample({ picked, current, sampleShown }) {
  if (picked.scope !== "all" || !sampleShown) return [];
  return ["planning", "ledger"].filter(part => picked.data[part] === undefined && current[part] !== undefined);
}

// picked: importedPayload() of the file. sampleShown: the fictional sample is open. sampleEnds: it is replaced and not
// merged into. blank: an empty workspace. Returns { records, undoCopy, settings }.
export function restoredRecords({ picked, current, storage, suffix = "", cloud = false, now = Date.now(), lang, sampleShown = false, sampleEnds = false, blank }) {
  const complete = picked.scope === "all", settings = draftStorage(storage);
  const undoCopy = undoCopyOf(current, storage, { suffix, now });
  const records = complete ? cloneData(picked.data) : mergeBackupData(sampleEnds ? blank : current, picked.data, lang);
  if (complete) {
    // Older files have no plans or ledger: absence is not a request to erase them (M2-15). Fictional ones never stay.
    if (!sampleShown) for (const part of ["planning", "ledger"]) if (records[part] === undefined && current[part] !== undefined) records[part] = cloneData(current[part]);
    records.profile ??= cloneData(current.profile);
    records.prefs = cloneData(current.prefs);
    if (picked.preferences && applyBackupPreferences(settings, picked.preferences, { suffix })) {
      const name = storedName(settings);
      if (hasName(name)) setName(settings, { ...name, updatedAt: now });
      else setName(settings, storedName(storage)); // a file without a name or photo keeps this one (M2-25)
      if (cloud) {
        if (hasName(name)) records.profile = storedName(settings);
        if (!suffix) records.prefs = sharedChoices(settings);
      }
    }
  }
  return { records: finished(records, current, { cloud, now, demo: sampleEnds ? undefined : current.meta?.demo }), undoCopy, settings };
}

// The undo copy as stored; throws when its records cannot be read. Settings that cannot be read are left out. Early
// versions kept the bare records, without settings or time.
export function readUndoCopy(text) {
  const copy = JSON.parse(text);
  if (!isRecord(copy)) throw new Error("invalid-restore-safety");
  const bare = Array.isArray(copy.habits) && isRecord(copy.logs);
  const readable = !bare && copy.version === RESTORE_SAFETY_VERSION && decodeBackupPreferences(copy.preferences);
  const preferences = readable ? copy.preferences : undefined;
  const stored = bare ? copy : copy.state;
  return { stored, data: importedPayload(stored).data, preferences, savedAt: bare ? undefined : copy.savedAt };
}

// Returns { records, archive, settings }; archive: the records Undo replaces, kept among the five newest.
export function undoneRecords({ copy, archive = [], current, storage, suffix = "", cloud = false, now = Date.now() }) {
  if (!Array.isArray(archive)) throw new Error("invalid-restore-history");
  const settings = draftStorage(storage), records = copy.data;
  const kept = [...archive.slice(-4), undoCopyOf(current, storage, { suffix, now })];
  if (copy.preferences) applyBackupPreferences(settings, copy.preferences, { suffix });
  const name = cloud ? current.profile && readProfile(current.profile) : storedName(storage);
  // Without readable settings only a name in the stored records says what was there before.
  const known = copy.savedAt !== undefined && (copy.preferences || (cloud && copy.stored.profile));
  let after = name;
  if (known && !(profileUpdatedAt(name?.updatedAt) > copy.savedAt)) {
    const before = cloud && copy.stored.profile ? readProfile(copy.stored.profile) : copy.preferences ? storedName(settings) : undefined;
    // An empty one with a time, not none: without it the synced copy would bring the restored name back.
    after = hasName(before) ? { ...before, updatedAt: now } : name && { ...readProfile({}), updatedAt: now };
  }
  setName(settings, cloud ? after ?? storedName(storage) : after);
  records.profile = cloud ? after : cloneData(copy.stored.profile);
  if (cloud) records.prefs = copy.preferences && !suffix ? sharedChoices(settings) : cloneData(current.prefs);
  // Sample records come back with the notice that says what they are.
  return { records: finished(records, current, { cloud, now, demo: copy.stored.meta?.demo }), archive: kept, settings };
}

// keys: what was set aside when the sample was loaded ({ storage key: text }). Only the records and the settings a
// backup knows come back, not the copies and sync notes of that time. Null when there are no records in it.
export function earlierRecords({ keys, recordKey, current, storage, suffix = "", cloud = false, now = Date.now() }) {
  let stored;
  try { stored = JSON.parse(keys[recordKey]); } catch { return null; }
  if (!isRecord(stored) || !Array.isArray(stored.habits)) return null;
  const settings = draftStorage(storage), then = { getItem: key => keys[key] ?? null };
  const undoCopy = undoCopyOf(current, storage, { suffix, now });
  applyBackupPreferences(settings, encodeBackupPreferences(then, { suffix }), { suffix, keepMissing: true });
  const name = storedName(then);
  if (hasName(name)) setName(settings, { ...name, updatedAt: now });
  const records = { ...stored, profile: hasName(name) ? { ...name, updatedAt: now } : stored.profile ?? cloneData(current.profile) };
  if (cloud && !suffix) records.prefs = sharedChoices(settings);
  return { records: finished(records, current, { cloud, now, demo: stored.meta?.demo, meta: stored.meta }), undoCopy, settings };
}
