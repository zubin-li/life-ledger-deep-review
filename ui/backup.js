// Moved from ui/legacy/18-backup.js (the old public/app.js). A restore replaces the records in the data core's
// store (coreStore.replaceState), adjusts them (cloud wall list, demo flag, synced profile and prefs) and saves once.
import { readData } from "./data-store.js";
import { tr, languageText } from "./i18n.js";
import { $$, $ } from "./runtime.js";
import { pageState } from "./page.js";
import { showToast } from "./toast-store.js";
import { renderDrawer } from "./views/DayDrawer.jsx";
import { renderAll, pulseModalDialog } from "./page-render.js";
import { cleanStarterWorkspaceBase, isDemoWorkspaceActive, checkSampleUnchanged, endSample, inTurn, sampleReturned } from "./demo.js";
import { localPrefs, renderNavOrderSettings, renderDeviceProfile } from "./profile-settings.js";
import { syncWeekCollapseState } from "./week-collapse.js";
import { reloadReminders } from "./reminders.js";
import { applyFont, applyTheme } from "./page-language.js";
import { isoDate } from "../core/model.js";
import { setSaveMode, pullCloudState, syncConflictRecordOptions } from "./data-bridge.js";
import { readDeviceProfile } from "./profile-settings.js";
let encodeBackupPreferences, decodeBackupPreferences, backupPreferencesForScope, importedBackupPreferences, applyBackupPreferences, restoreBackupPreferences, createRestoreSafetySnapshot, RESTORE_SAFETY_VERSION, backupCore, importedPayload, isRecord;
export function refreshConflictRecoveryVisibility() {
  window.LifeLedgerViews.render("backupDialog");
}
export function downloadStoredConflictRecovery() {
  const record = pageState.readSyncConflictRecord(pageState.stateStorage, syncConflictRecordOptions());
  const fallback = pageState.conflictRecoveryStorageFallbackActive(record, pageState.cloudProvider, localStorage, sessionStorage);
  if (fallback) {
    try {
      const backup = createBackupFile("all");
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      triggerFileDownload(blob, `life-ledger-conflict-backup-${isoDate(new Date())}.json`);
      pageState.clearSyncConflictStorageBlock(localStorage, sessionStorage);
      refreshConflictRecoveryVisibility();
      void pullCloudState();
      showToast(tr("backup.conflictDownloaded"));
    } catch (error) {
      console.warn("Conflict storage fallback download failed", error);
      setSaveMode("", tr("save.conflictStorageFailed"));
    }
    return;
  }
  if (!record) {
    refreshConflictRecoveryVisibility();
    return;
  }
  const blob = new Blob([JSON.stringify(record.backup, null, 2)], { type: "application/json" });
  triggerFileDownload(blob, pageState.conflictRecoveryDownloadName(record));
  showToast(tr("backup.conflictDownloaded"));
}
export async function dismissStoredConflictRecovery() {
  const record = pageState.readSyncConflictRecord(pageState.stateStorage, syncConflictRecordOptions());
  if (!record) {
    refreshConflictRecoveryVisibility();
    return;
  }
  if (!await window.appConfirm(tr("backup.conflictDismissConfirm"))) return;
  pageState.clearSyncConflictRecord(pageState.stateStorage);
  refreshConflictRecoveryVisibility();
}
export function openBackupDialog(tab = "export") {
  clearImportSelection();
  pageState.backupTab = tab === "import" ? "import" : "export";
  window.LifeLedgerViews.render("backupOpen");
  pulseModalDialog($("#exportDialog"));
  $("#exportDialog").showModal();
}
// Settings codec and restore safety snapshot: core/preferences.js.

// Backup files (export, validation, merge, native file bridges): core/backup.js.

const createBackupFile = (scope, range = {}) => backupCore.createBackup(scope, { ...range, state: readData(), lang: pageState.currentLang });

const mergeBackupData = (current, incoming) => backupCore.mergeBackupData(current, incoming, pageState.currentLang);

const androidReadSource = uri => backupCore.androidReadSource(window.LifeLedgerAndroidBackup, uri);

const androidWriteSink = uri => backupCore.androidWriteSink(window.LifeLedgerAndroidBackup, uri, window.LifeLedgerMediaBackup.STREAM_CHUNK_BYTES);

export function triggerFileDownload(blob, filename) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  // WebKit may cancel a download when a Blob URL is revoked immediately.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export async function exportAndroidJsonBackup(backup, filename) {
  const picked = await window.LifeLedgerAndroidBackup.pickExport(filename, "application/json");
  if (picked?.cancelled || !picked?.uri) return;
  const sink = await androidWriteSink(picked.uri);
  try {
    await sink.write(new TextEncoder().encode(JSON.stringify(backup, null, 2)));
    await sink.close();
    showToast(tr("toast.exported"));
  } finally {
    await sink.close().catch(() => {});
  }
}
export async function exportAndroidMediaBackup(backup, photos) {
  const filename = `life-ledger-media-${backup.range.start.slice(0, 7)}-${isoDate(new Date())}.llmedia`;
  const picked = await window.LifeLedgerAndroidBackup.pickExport(filename, "application/octet-stream");
  if (picked?.cancelled || !picked?.uri) return;
  const sink = await androidWriteSink(picked.uri);
  try {
    await window.LifeLedgerMediaBackup.writeBundle(sink, backup, photos);
    await sink.close();
    showToast(tr("toast.exported"));
  } finally {
    await sink.close().catch(() => {});
  }
}
export async function saveBackupBlob(blob, filename) {
  if (!pageState.desktopNativeBackup) {
    triggerFileDownload(blob, filename);
    showToast(tr("toast.exported"));
    return;
  }
  if (filename.endsWith(".llmedia") || blob.type === "application/x-life-ledger-media") {
    const result = await pageState.desktopBridge.saveBackupBinary(new Uint8Array(await blob.arrayBuffer()), filename);
    if (!result?.cancelled) showToast(tr("toast.exported"));
    return;
  }
  if (blob.type !== "application/json" && !filename.endsWith(".json")) {
    triggerFileDownload(blob, filename);
    showToast(tr("toast.exported"));
    return;
  }
  const contents = await blob.text();
  const result = await pageState.desktopBridge.saveBackupJson({ filename, contents });
  if (!result?.cancelled) showToast(tr("toast.exported"));
}
// Export from the dialog: { scope, month, date, includePhotos }.
export async function exportBackup({ scope, month, date, includePhotos }) {
  let backup;
  try {
    backup = createBackupFile(scope, { month, date });
    if (includePhotos) {
      if (scope !== "month") throw new Error("photo-backup-month-only");
      const photos = await pageState.photoMemories?.listRange(backup.range.start, backup.range.end) || [];
      if (pageState.androidNativeBackup) {
        await exportAndroidMediaBackup(backup, photos);
      } else {
        const blob = await window.LifeLedgerMediaBackup.createBundle(backup, photos);
        await saveBackupBlob(blob, `life-ledger-media-${backup.range.start.slice(0, 7)}-${isoDate(new Date())}.llmedia`);
      }
    } else {
      const filename = `life-ledger-backup-${scope}-${backup.range.start || "all"}-${isoDate(new Date())}.json`;
      if (pageState.androidNativeBackup) {
        await exportAndroidJsonBackup(backup, filename);
      } else {
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        await saveBackupBlob(blob, filename);
      }
    }
  } catch (error) {
    console.warn("Backup export failed", error);
    void window.appAlert(error?.message === "photo-backup-month-only" ? tr("backup.mediaOnlyMonth")
      : error?.message === "invalid-month" ? tr("backup.monthInvalid") : tr("backup.mediaInvalid"));
  }
}

// Backups never contain the cloud photo wall (its files live in R2, only the list is in the record), so a restore
// or its Undo keeps the current list instead of silently emptying the wall on every device.
export function keepCloudWallMedia(records, wallMedia) {
  return pageState.cloudMode && isRecord(wallMedia) && !isRecord(records.wallMedia) ? { ...records, wallMedia: pageState.cloneData(wallMedia) } : records;
}
export function importStats(candidate) {
  const date = candidate.exportedAt && !Number.isNaN(Date.parse(candidate.exportedAt))
    ? new Intl.DateTimeFormat(pageState.i18n[pageState.currentLang].locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(candidate.exportedAt))
    : tr("backup.legacy");
  return tr("backup.summary", {
    scope: candidate.scope === "all" ? tr("backup.scopeAll") : tr("backup.scopePartial"),
    habits: candidate.data.habits.length,
    days: backupCore.importDayCount(candidate),
    date,
  });
}
// The picked backup (pendingImport / pendingMediaImport) and what the dialog shows for it (backupImportView).
export function showImportPreview(candidate, media, name, badge) {
  pageState.pendingImport = candidate;
  pageState.pendingMediaImport = media;
  pageState.backupImportView = { name, badge, summary: importStats(candidate) };
  window.LifeLedgerViews.render("backupDialog");
}
export function showImportError(message) {
  pageState.backupImportView = { error: message };
  window.LifeLedgerViews.render("backupDialog");
}
export function clearImportSelection() {
  pageState.pendingImport = null;
  pageState.pendingMediaImport = null;
  pageState.backupImportView = null;
  if ($("#importFile")) $("#importFile").value = "";
  window.LifeLedgerViews.render("backupDialog");
}
export async function previewImportFile(file) {
  clearImportSelection();
  if (!file) return;
  const mediaBundle = await window.LifeLedgerMediaBackup?.isBundle(file).catch(() => false);
  if (!mediaBundle && file.size > pageState.MAX_IMPORT_BYTES) {
    showImportError(tr("backup.tooLarge"));
    return;
  }
  try {
    const media = mediaBundle ? await window.LifeLedgerMediaBackup.parseBundle(file) : null;
    if (media && !pageState.photosEnabled) throw new Error("media-cloud-only");
    const candidate = importedPayload(media ? media.manifest.backup : JSON.parse(await file.text()));
    showImportPreview(candidate, media, file.name, media ? "MEDIA" : "JSON");
  } catch (error) {
    console.warn("Backup validation failed", error);
    showImportError(mediaBundle ? tr("backup.mediaInvalid") : tr("backup.invalid"));
  }
}
// "Choose backup file": Android and Mac use their native pickers, the web the hidden file input.
export async function chooseBackupFile(input) {
  if (pageState.androidNativeBackup) {
    await previewAndroidImport();
    return;
  }
  if (!pageState.desktopNativeBackup) {
    input.click();
    return;
  }
  try {
    const payload = await pageState.desktopBridge.openBackupFile();
    const { file } = backupCore.decodeNativeOpenBackupPayload(payload);
    await previewImportFile(file);
  } catch (error) {
    if (String(error?.message || error || "").includes("backup-cancelled")) return;
    console.warn("Native backup import failed", error);
    clearImportSelection();
    // The Mac bridge rejects with a plain string, not an Error (M7-18).
    showImportError(String(error?.message || error || "").includes("file-too-large") ? tr("backup.tooLarge") : tr("backup.invalid"));
  }
}
export async function previewAndroidImport() {
  clearImportSelection();
  try {
    const picked = await window.LifeLedgerAndroidBackup.pickImport();
    if (picked?.cancelled || !picked?.uri) return;
    const name = picked.displayName || "life-ledger-backup";
    const source = await androidReadSource(picked.uri);
    let manifest = null;
    try {
      manifest = await window.LifeLedgerMediaBackup.parseBundlePreview(source, source.length);
    } catch (error) {
      manifest = null;
    } finally {
      await source?.close().catch(() => {});
    }
    if (manifest) {
      if (!pageState.photosEnabled) throw new Error("media-cloud-only");
      showImportPreview(importedPayload(manifest.backup), { manifest, androidUri: picked.uri, androidImport: true }, name, "MEDIA");
      return;
    }
    const jsonSource = await androidReadSource(picked.uri);
    let contents;
    try {
      contents = await backupCore.readTextSource(jsonSource);
    } finally {
      await jsonSource.close().catch(() => {});
    }
    showImportPreview(importedPayload(JSON.parse(contents)), null, name, "JSON");
  } catch (error) {
    if (String(error?.message || "").includes("backup-cancelled")) return;
    console.warn("Android backup import failed", error);
    showImportError(String(error?.message || "").includes("too-large") ? tr("backup.tooLarge") : tr("backup.invalid"));
  }
}
export function syncBackupPreferencesToRuntime() {
  const storedLang = localStorage.getItem(pageState.LANGUAGE_KEY);
  const explicitLang = localStorage.getItem(pageState.LANGUAGE_PREFERENCE_KEY);
  pageState.currentLang = explicitLang !== "false" && pageState.supportedLanguages.includes(storedLang)
    ? storedLang
    : pageState.supportedLanguages.includes(pageState.requestedLanguage)
      ? pageState.requestedLanguage
      : "en";
  pageState.voiceReflection?.setLanguage?.(pageState.currentLang);
  pageState.photoMemories?.setLanguage?.(pageState.currentLang);
  const storedTheme = localStorage.getItem(pageState.THEME_KEY);
  pageState.themeChoice = ["system", "light", "dark"].includes(storedTheme) ? storedTheme : "system";
  applyTheme();
  applyFont();
  window.LifeLedgerShell?.reload();
  pageState.calendarViewMode = localStorage.getItem(pageState.CALENDAR_VIEW_KEY) === "heatmap" ? "heatmap" : "mood";
  reloadReminders();
  pageState.deviceProfileCache = null;
  if (pageState.cloudMode && readData()) {
    const localProfile = readDeviceProfile(localStorage.getItem(pageState.PROFILE_KEY));
    let frame = pageState.profileFrame();
    try { frame = pageState.profileFrame(JSON.parse(localStorage.getItem(pageState.PROFILE_KEY) || "{}").frame); } catch { frame = pageState.profileFrame(); }
    const { profile, ...records } = readData();
    // A backup without a name or photo keeps the synced one instead of clearing it on every device (M2-25).
    pageState.coreStore.replaceState(localProfile.name || localProfile.avatar ? { ...records, profile: { ...localProfile, frame } } : profile ? { ...records, profile } : records);
  }
  renderDeviceProfile();
  renderNavOrderSettings();
  syncWeekCollapseState();
  window.LifeLedgerTodayCards?.reload?.();
  window.LifeLedgerTodayWidgets?.reload?.();
  if (pageState.cloudMode && readData() && !(window.LifeLedgerStorageSuffix || "")) {
    const nextPrefs = localPrefs();
    const { prefs, ...records } = readData();
    pageState.coreStore.replaceState(Object.keys(nextPrefs).length ? { ...records, prefs: nextPrefs } : records);
  }
}
// One restore at a time, from the question to the end, and always of the file that was confirmed: another one can be
// picked in the dialog meanwhile.
let restoring = false;
export async function restorePendingImport() {
  const picked = pageState.pendingImport, media = pageState.pendingMediaImport;
  if (!picked || restoring) return;
  restoring = true;
  try {
    const warning = `${tr(picked.scope === "all" ? "backup.confirmFull" : "backup.confirmPartial")}${pageState.cloudMode ? `\n\n${tr("backup.cloudWarning")}` : ""}`;
    if (await window.appConfirm(warning)) await inTurn(() => restoreImport(picked, media));
  } finally { restoring = false; }
}
async function restoreImport(picked, media) {
  const isComplete = picked.scope === "all";
  // Validate media first. A truncated/unreadable bundle must never replace the current records.
  try {
    if (media?.androidImport && media?.androidUri) {
      const source = await androidReadSource(media.androidUri);
      try {
        await window.LifeLedgerMediaBackup.parseBundlePreview(source, source.length);
      } finally { await source.close(); }
    }
  } catch (error) {
    console.warn("Media backup validation failed", error);
    void window.appAlert(tr("backup.mediaInvalid"));
    return;
  }
  const suffix = window.LifeLedgerStorageSuffix || "";
  // Refuse to overwrite an outstanding undo point: undo or export it first.
  if (pageState.stateStorage.getItem(pageState.RESTORE_SAFETY_KEY)) {
    void window.appAlert(languageText("请先撤销上次恢复或导出当前记录，再处理恢复副本。", "Undo the previous restore before restoring again. Export current records first.", "Vor einer weiteren Wiederherstellung zuerst die letzte rückgängig machen. Aktuelle Einträge vorher exportieren."));
    return;
  }
  const demoWasActive = isDemoWorkspaceActive();
  // A complete restore replaces everything, as its question says, and Undo brings it back. A merge starts from blank
  // records only instead of an unchanged sample; into one with the user's changes it merges like into any records.
  const sampleEnds = demoWasActive && (isComplete || await checkSampleUnchanged());
  const checkedState = JSON.stringify(readData());
  pageState.stateStorage.setItem(pageState.RESTORE_SAFETY_KEY, JSON.stringify(createRestoreSafetySnapshot(readData(), localStorage, { suffix })));
  const safetyError = await pageState.stateStorage.flush?.();
  if (safetyError) throw safetyError;
  if (JSON.stringify(readData()) !== checkedState) {
    pageState.coreStore.removeRestoreSafety(pageState.RESTORE_SAFETY_KEY); // nothing was replaced
    throw new Error("records-changed-during-restore");
  }
  const beforeRestore = pageState.cloneData(readData());
  const beforePreferences = createRestoreSafetySnapshot(beforeRestore, localStorage, { suffix }).preferences;
  const restored = isComplete
    ? pageState.cloneData(picked.data)
    : mergeBackupData(sampleEnds ? cleanStarterWorkspaceBase() : readData(), picked.data);
  // Older full exports omitted planning. Absence is not a request to erase local phases.
  if (isComplete && !demoWasActive && restored.planning === undefined && readData().planning !== undefined) {
    restored.planning = pageState.cloneData(readData().planning);
  }
  // Backups from before the ledger existed have none: keep the current one rather than erasing it here while
  // other devices put it back on the next sync (M2-15).
  if (isComplete && !demoWasActive && restored.ledger === undefined && readData().ledger !== undefined) {
    restored.ledger = pageState.cloneData(readData().ledger);
  }
  // Same for the synced name and photo: a backup never carries the record's copy, so keep it (M2-25). The sample has none.
  if (isComplete && restored.profile === undefined && readData().profile !== undefined) {
    restored.profile = pageState.cloneData(readData().profile);
  }
  // A day that already holds three photos must not stop the restore there and skip every later day: that one
  // photo is left out and counted, the rest go on (M2-18). Any other failure still stops before the records are
  // replaced; photos already written carry their backup id, so retrying does not add them twice.
  let skippedPhotos = 0;
  const restoreOnePhoto = async (photo, blob) => {
    try { await pageState.photoMemories.restorePhoto(photo, blob); return 0; } catch (error) {
      if (error?.code === "PHOTO_DAY_LIMIT") return 1;
      throw error;
    }
  };
  if (media?.androidImport && media?.androidUri) {
    pageState.backupRestoring = tr("backup.mediaRestoring");
    window.LifeLedgerViews.render("backupDialog");
    let source;
    try {
      source = await androidReadSource(media.androidUri);
      const parsed = await window.LifeLedgerMediaBackup.parseBundleStream(source, source.length);
      for (const entry of parsed.entries) skippedPhotos += await restoreOnePhoto(entry.photo, await entry.readBlob());
      await source.close(); // surfaces a native checksum mismatch; the finally below only cleans up
    } catch (error) {
      console.warn("Photo restore failed", error);
      void window.appAlert(tr("backup.mediaInvalid"));
      pageState.backupRestoring = "";
      pageState.coreStore.removeRestoreSafety(pageState.RESTORE_SAFETY_KEY); // nothing was replaced
      return;
    } finally {
      await source?.close().catch(() => {});
    }
  } else if (media?.entries?.length) {
    pageState.backupRestoring = tr("backup.mediaRestoring");
    window.LifeLedgerViews.render("backupDialog");
    try {
      for (const entry of media.entries) skippedPhotos += await restoreOnePhoto(entry.photo, entry.blob);
    } catch (error) {
      console.warn("Photo restore failed", error);
      void window.appAlert(tr("backup.mediaInvalid"));
      pageState.backupRestoring = "";
      pageState.coreStore.removeRestoreSafety(pageState.RESTORE_SAFETY_KEY); // nothing was replaced
      return;
    }
  }
  if (JSON.stringify(readData()) !== JSON.stringify(beforeRestore)) {
    pageState.backupRestoring = "";
    pageState.coreStore.removeRestoreSafety(pageState.RESTORE_SAFETY_KEY); // nothing was replaced
    throw new Error("records-changed-during-restore");
  }
  let replacementText;
  try {
  pageState.coreStore.replaceState(keepCloudWallMedia(restored, readData().wallMedia));
  if (isComplete && picked.preferences && applyBackupPreferences(localStorage, picked.preferences, { suffix })) {
    syncBackupPreferencesToRuntime();
  }
  replacementText = JSON.stringify(readData());
  pageState.coreStore.writeLocal();
  const persistenceError = await pageState.stateStorage.flush?.();
  if (persistenceError) throw persistenceError;
  pageState.coreStore.save();
  } catch (error) {
    if (JSON.stringify(readData()) === replacementText) {
      pageState.coreStore.replaceState(beforeRestore);
      restoreBackupPreferences(localStorage, beforePreferences, { suffix });
      syncBackupPreferencesToRuntime();
    }
    pageState.coreStore.writeLocal();
    pageState.backupRestoring = "";
    throw error;
  }
  if (sampleEnds) void endSample();
  pageState.selectedAnalyticsHabitIds = [];
  pageState.backupRestoring = "";
  if (skippedPhotos) void window.appAlert(tr("backup.mediaDayFull").replace("{n}", String(skippedPhotos)));
  clearImportSelection();
  $("#exportDialog")?.close();
  renderAll();
  if ($("#dayDrawer")?.classList.contains("open")) renderDrawer();
  showToast(tr("toast.restored"));
}
export async function undoLastRestore() { await inTurn(undoRestore); }
async function undoRestore() {
  let validated = false, undoApplied = false, undoReplacementText, beforeUndoState, beforePreferences;
  const suffix = window.LifeLedgerStorageSuffix || "";
  try {
    const safety = JSON.parse(pageState.stateStorage.getItem(pageState.RESTORE_SAFETY_KEY));
    if (!isRecord(safety)) throw new Error("invalid-restore-safety");
    // Historical snapshots stored the raw application state (habits/logs at top level); they carry no preferences.
    const legacyRawState = Array.isArray(safety.habits) && isRecord(safety.logs);
    const hasPreferences = !legacyRawState && safety.preferences !== undefined;
    if (hasPreferences && (safety.version !== RESTORE_SAFETY_VERSION || !decodeBackupPreferences(safety.preferences))) {
      throw new Error("invalid-restore-safety-preferences");
    }
    const previousState = legacyRawState ? safety : safety.state;
    const previous = importedPayload(previousState).data;
    // Sample records come back with the notice that says what they are.
    if (previousState.meta?.demo) previous.meta = { ...previous.meta, demo: previousState.meta.demo };
    // The synced name and photo are not part of a backup. They come back as they were; if there were none, only one that
    // was set after the restore stays (another device, say), not one that the restored file brought.
    const synced = readData().profile, profile = previousState.profile ?? (synced?.updatedAt > safety.savedAt ? synced : undefined);
    if (profile) previous.profile = readDeviceProfile(profile);
    validated = true;
    // Keep the post-restore edits recoverable even though undo replaces the workspace.
    const historyKey = `${pageState.RESTORE_SAFETY_KEY}-history`;
    const beforeUndo = JSON.stringify(readData());
    const history = JSON.parse(pageState.stateStorage.getItem(historyKey) || "[]");
    if (!Array.isArray(history)) throw new Error("invalid-restore-history");
    // Keep the five newest archives; refusing here left the safety copy behind and blocked every later restore.
    if (history.length >= 5) history.splice(0, history.length - 4);
    beforeUndoState = JSON.parse(beforeUndo);
    beforePreferences = createRestoreSafetySnapshot(readData(), localStorage, { suffix }).preferences;
    history.push(createRestoreSafetySnapshot(readData(), localStorage, { suffix }));
    pageState.stateStorage.setItem(historyKey, JSON.stringify(history));
    const historyError = await pageState.stateStorage.flush?.();
    if (historyError) throw historyError;
    if (JSON.stringify(readData()) !== beforeUndo) throw new Error("records-changed-during-undo");
    const sampleWasActive = isDemoWorkspaceActive();
    undoApplied = true;
    pageState.coreStore.replaceState(keepCloudWallMedia(previous, readData().wallMedia));
    if (hasPreferences && restoreBackupPreferences(localStorage, safety.preferences, { suffix })) {
      syncBackupPreferencesToRuntime();
    }
    // This device's own copy may be older than the synced one and must not replace it.
    if (previous.profile) pageState.coreStore.replaceState({ ...readData(), profile: previous.profile });
    undoReplacementText = JSON.stringify(readData());
    pageState.coreStore.writeLocal();
    const persistenceError = await pageState.stateStorage.flush?.();
    if (persistenceError) throw persistenceError;
    pageState.coreStore.save();
    // Undo is single-use: drop the safety copy so no redo toggle is created.
    pageState.coreStore.removeRestoreSafety(pageState.RESTORE_SAFETY_KEY);
    if (isDemoWorkspaceActive()) sampleReturned(); else if (sampleWasActive) void endSample();
    window.LifeLedgerViews.render("backupDialog");
    pageState.selectedAnalyticsHabitIds = [];
    renderAll();
    if ($("#dayDrawer")?.classList.contains("open")) renderDrawer();
    showToast(tr("toast.restoreUndone"));
    void checkSampleUnchanged(); // the sample may be back: its notice needs the answer
  } catch (error) {
    if (!validated) pageState.coreStore.removeRestoreSafety(pageState.RESTORE_SAFETY_KEY);
    if (undoApplied && beforeUndoState && JSON.stringify(readData()) === undoReplacementText) {
      pageState.coreStore.replaceState(beforeUndoState);
      if (beforePreferences) restoreBackupPreferences(localStorage, beforePreferences, { suffix });
      try { pageState.coreStore.writeLocal(); } catch { /* safety copy remains */ }
    }
    if (validated) showToast(languageText("未能撤销恢复；当前记录和恢复副本已保留，请先导出备份。", "Restore could not be undone; current records and the recovery copy are kept. Export a backup first.", "Wiederherstellung nicht rückgängig gemacht; Einträge und Wiederherstellungskopie bleiben. Bitte zuerst exportieren."));
    console.warn("Restore safety copy is unavailable", error);
    window.LifeLedgerViews.render("backupDialog");
  }
}

export async function installApp() {
  if (!pageState.deferredInstallPrompt) {
    showToast(tr("pwa.manual"));
    return;
  }
  pageState.deferredInstallPrompt.prompt();
  await pageState.deferredInstallPrompt.userChoice;
  pageState.deferredInstallPrompt = null;
  $$('[data-install-app]').forEach(button => {
    button.classList.remove("ready");
    button.setAttribute("title", tr("pwa.install"));
  });
}

export function init() {
  ({ encodeBackupPreferences, decodeBackupPreferences, backupPreferencesForScope, importedBackupPreferences,
    applyBackupPreferences, restoreBackupPreferences, createRestoreSafetySnapshot, RESTORE_SAFETY_VERSION } = window.LifeLedgerCore.preferences);
  backupCore = window.LifeLedgerCore.backup;
  ({ importedPayload, isRecord } = backupCore);
}
