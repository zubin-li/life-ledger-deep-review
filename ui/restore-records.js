// The three ways back to other records, with their questions: a backup file, "Undo last restore" and "Restore earlier
// records". What the records become is decided in core/restore.js; replaceAndReload() writes it in one step.
import { readData } from "./data-store.js";
import { tr, languageText } from "./i18n.js";
import { atEnd, chunkBridge, holdImport, photoSeal, readSeals } from "./backup.js";
import { pageState } from "./page.js";
import { cleanStarterWorkspaceBase, isDemoWorkspaceActive, checkSampleUnchanged, sampleRecordsUnchanged } from "./demo.js";
import { noticeAfterReload, olderFiles, olderFilesText, orSayWhy, replaceAndReload } from "./replace-records.js";

const core = () => globalThis.LifeLedgerCore;
const place = () => ({ current: readData(), storage: localStorage, suffix: window.LifeLedgerStorageSuffix || "", cloud: pageState.cloudMode, now: Date.now() });
const undoCopyWaits = () => pageState.stateStorage.getItem(pageState.RESTORE_SAFETY_KEY) !== null;
const undoFirst = () => languageText("请先撤销上次恢复或导出当前记录，再处理恢复副本。", "Undo the previous restore before restoring again. Export current records first.", "Vor einer weiteren Wiederherstellung zuerst die letzte rückgängig machen. Aktuelle Einträge vorher exportieren.");

// One at a time, from the question to the end, and always of the file that was confirmed: another one can be picked in
// the dialog meanwhile.
let asking = false;
async function askedOnce(work) {
  if (asking) return;
  asking = true;
  try { await work(); } finally { asking = false; holdImport(); }
}

// Kept after a failed try: the photos that try added are the file's, not the user's additions to the sample.
let sampleWasUnchanged = false;
export const restorePendingImport = () => askedOnce(async () => {
  const picked = pageState.pendingImport, media = pageState.pendingMediaImport;
  if (!picked) return;
  if (undoCopyWaits()) { void window.appAlert(undoFirst()); return; }
  if (olderFiles()) { void window.appAlert(olderFilesText()); return; }
  // A complete file without plans or a ledger takes the sample's too, the user's own entries in them included (#140).
  const dropped = core().restore.droppedWithSample({ picked, current: readData(), sampleShown: isDemoWorkspaceActive() });
  const drops = dropped.length ? `\n\n${tr(dropped.length > 1 ? "backup.sampleDropsBoth" : dropped[0] === "ledger" ? "backup.sampleDropsLedger" : "backup.sampleDropsPlanning")}` : "";
  holdImport(media?.androidUri);
  if (!await window.appConfirm(`${pageState.backupImportView.name}\n\n${tr(picked.scope === "all" ? "backup.confirmFull" : "backup.confirmPartial")}${drops}${pageState.cloudMode ? `\n\n${tr("backup.cloudWarning")}` : ""}`)) return;
  let settings, left = 0;
  await orSayWhy(replaceAndReload({
    // The sample is looked at before the file's photos are there: they are not the user's own additions to it. Photos are
    // only added: when the records cannot be written nothing is lost, and trying again adds none twice.
    prepare: async () => ({ unchanged: sampleWasUnchanged ||= await checkSampleUnchanged(), skipped: await restorePhotos(media) }),
    build: ({ unchanged, skipped }) => {
      if (undoCopyWaits()) throw Object.assign(new Error("undo copy waits"), { notice: undoFirst() }); // another window restored
      // A complete restore replaces everything, as its question says. A part starts from blank records only instead of
      // an unchanged sample; into one with the user's changes it merges like into any records.
      const sampleShown = isDemoWorkspaceActive(), sampleEnds = sampleShown && (picked.scope === "all" || (unchanged && sampleRecordsUnchanged()));
      const next = core().restore.restoredRecords({ ...place(), picked, lang: pageState.currentLang, sampleShown, sampleEnds, blank: cleanStarterWorkspaceBase() });
      settings = next.settings;
      left = skipped;
      return { [pageState.RESTORE_SAFETY_KEY]: JSON.stringify(next.undoCopy), [pageState.STORAGE_KEY]: JSON.stringify(next.records) };
    },
    after: () => {
      noticeAfterReload(left ? tr("backup.mediaDayFull").replace("{n}", String(left)) : tr("toast.restored"), left > 0);
      settings.write();
    },
  }));
});

// Returns how many photos were left out: a day that already holds three must not stop the rest (M2-18).
async function restorePhotos(media) {
  let skipped = 0, stored = 0, source;
  const restoreOne = async (photo, blob) => {
    try { await pageState.photoMemories.restorePhoto(photo, blob); return 1; } catch (error) {
      if (error?.code !== "PHOTO_DAY_LIMIT") throw error;
      skipped += 1;
      return 0;
    }
  };
  const broken = cause => { throw Object.assign(new Error("media backup unreadable or changed", { cause }), { broken: true }); };
  const fromFile = work => work.catch(broken);
  try {
    if (media?.androidImport && media?.androidUri) {
      const { parseBundleStream } = window.LifeLedgerMediaBackup;
      const open = () => fromFile(core().backup.androidReadSource(chunkBridge(), media.androidUri));
      // The picked file can be rewritten in place: it must still be what was read for the preview.
      const confirmed = (now, before) => { if (JSON.stringify(now) !== JSON.stringify(before)) broken(); };
      // The whole file is checked before the first photo is written.
      source = await open();
      const checked = await fromFile(readSeals(source));
      await fromFile(source.close()); // a native checksum mismatch shows here
      confirmed([checked.manifest, checked.seals], [media.manifest, media.seals]);
      source = await open();
      const parsed = await fromFile(parseBundleStream(source, source.length));
      confirmed(parsed.manifest, media.manifest);
      for (const [index, entry] of parsed.entries.entries()) {
        const blob = await fromFile(entry.readBlob());
        // Compared before it is stored: a restore only adds photos, so a wrong one would stay.
        confirmed(await fromFile(photoSeal(blob)), media.seals[index]);
        stored += await restoreOne(entry.photo, blob);
      }
      await fromFile(atEnd(source));
      await fromFile(source.close());
    } else {
      for (const entry of media?.entries || []) await restoreOne(entry.photo, entry.blob);
    }
  } catch (error) {
    // Mac: the file is fine when it is this device's photo library that is full; no record has been written yet.
    const full = pageState.desktopBridge && error?.code === "PHOTO_LOCAL_FULL";
    const why = tr(error?.broken ? "backup.mediaBroken" : full ? "backup.deviceFull" : "backup.mediaInvalid");
    throw Object.assign(error, { notice: stored ? `${why}\n${tr("backup.mediaKept")}` : why });
  } finally { await source?.close().catch(() => {}); }
  return skipped;
}

export const undoLastRestore = () => askedOnce(async () => {
  const { stateStorage, RESTORE_SAFETY_KEY } = pageState, archiveKey = `${RESTORE_SAFETY_KEY}-history`;
  if (olderFiles()) { void window.appAlert(olderFilesText()); return; } // not a broken undo copy
  const { readUndoCopy } = core().restore;
  const readCopy = () => readUndoCopy(stateStorage.getItem(RESTORE_SAFETY_KEY));
  try { readCopy(); } catch (error) {
    console.warn("Restore safety copy is unavailable", error);
    if (!await window.appConfirm(languageText(
      "恢复副本读不出来，无法撤销。要删除它吗？当前记录保持不变；删除后才能再次恢复。",
      "The copy for Undo cannot be read. Remove it? Your current records stay as they are. You can restore again only after it is removed.",
      "Die Kopie zum Rückgängigmachen ist nicht lesbar. Entfernen? Deine aktuellen Einträge bleiben, wie sie sind. Erst danach ist eine neue Wiederherstellung möglich."))) return;
    stateStorage.removeItem(RESTORE_SAFETY_KEY);
    window.LifeLedgerViews.render("backupDialog");
    return;
  }
  if (!await window.appConfirm(languageText(
    "回到恢复前？恢复之后在这台设备上看到的改动会一起撤掉。名字和头像如果之后又改过，会保留新的。",
    "Go back to before the restore? Changes made since then that you can see on this device are undone too. A name or photo changed since then stays.",
    "Zum Stand vor der Wiederherstellung zurück? Seitdem auf diesem Gerät sichtbare Änderungen werden ebenfalls zurückgenommen. Ein seitdem geänderter Name oder ein geändertes Foto bleibt."))) return;
  let settings;
  await orSayWhy(replaceAndReload({
    build: () => {
      if (!undoCopyWaits()) return null; // undone in another window
      const next = core().restore.undoneRecords({ ...place(), copy: readCopy(), archive: JSON.parse(stateStorage.getItem(archiveKey) || "[]") });
      settings = next.settings;
      settings.write(); // before the records, because the copy they come from goes with this write
      return { [archiveKey]: JSON.stringify(next.archive), [pageState.STORAGE_KEY]: JSON.stringify(next.records), [RESTORE_SAFETY_KEY]: null };
    },
    after: () => noticeAfterReload(tr("toast.restoreUndone")),
  }).catch(error => { settings?.putBack(); throw error; }), languageText("未能撤销恢复；当前记录和恢复副本已保留，请先导出备份。", "Restore could not be undone; current records and the recovery copy are kept. Export a backup first.", "Wiederherstellung nicht rückgängig gemacht; Einträge und Wiederherstellungskopie bleiben. Bitte zuerst exportieren."));
});

export const restoreLocalRecords = () => askedOnce(async () => {
  if (pageState.previewName === "demo-showcase-v1") return;
  if (undoCopyWaits()) { void window.appAlert(undoFirst()); return; }
  if (!(await window.appConfirm(languageText("用之前的记录替换当前记录？当前记录会保留为本机恢复副本，照片不会删除。", "Replace current records with earlier records? A local recovery copy will be kept; photos will be preserved.", "Aktuelle Einträge durch frühere ersetzen? Eine lokale Wiederherstellungskopie bleibt erhalten; Fotos bleiben bestehen.")))) return;
  let settings;
  await orSayWhy(replaceAndReload({
    build: () => {
      if (undoCopyWaits()) throw Object.assign(new Error("undo copy waits"), { notice: undoFirst() });
      let keys;
      try { keys = JSON.parse(pageState.stateStorage.getItem(pageState.LOCAL_BACKUP_KEY)).keys; } catch { /* unreadable */ }
      const next = keys && core().restore.earlierRecords({ ...place(), keys, recordKey: pageState.STORAGE_KEY });
      if (!next) throw new Error("no earlier records");
      settings = next.settings;
      return { [pageState.RESTORE_SAFETY_KEY]: JSON.stringify(next.undoCopy), [pageState.STORAGE_KEY]: JSON.stringify(next.records) };
    },
    after: () => { noticeAfterReload(tr("toast.restored")); settings.write(); },
  }));
});
