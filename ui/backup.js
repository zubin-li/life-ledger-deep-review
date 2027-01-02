// Moved from ui/legacy/18-backup.js (the old public/app.js): export, picking and checking a file, conflict copies.
// Restoring and undoing: ui/restore-records.js.
import { readData } from "./data-store.js";
import { tr } from "./i18n.js";
import { $$, $ } from "./runtime.js";
import { pageState } from "./page.js";
import { showToast } from "./toast-store.js";
import { pulseModalDialog } from "./page-render.js";
import { olderFilesText } from "./replace-records.js";
import { isoDate } from "../core/model.js";
import { setSaveMode, pullCloudState, syncConflictRecordOptions } from "./data-bridge.js";
let backupCore, importedPayload;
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

// The chunked file bridge in use: the Mac app's, else Android's.
export const chunkBridge = () => pageState.desktopBridge?.chunks || window.LifeLedgerAndroidBackup;

const androidReadSource = uri => backupCore.androidReadSource(chunkBridge(), uri);

const androidWriteSink = uri => backupCore.androidWriteSink(chunkBridge(), uri, window.LifeLedgerMediaBackup.STREAM_CHUNK_BYTES);

export const photoSeal = async blob => [...new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, "0")).join("");
// Reads a whole native bundle, one photo at a time: its manifest and the SHA-256 of every photo, in order.
export async function readSeals(source) {
  const { manifest, entries } = await window.LifeLedgerMediaBackup.parseBundleStream(source, source.length);
  const seals = [];
  for (const entry of entries) seals.push(await photoSeal(await entry.readBlob()));
  await atEnd(source);
  return { manifest, seals };
}
// A file that was appended to while it was open still begins with what was confirmed.
export async function atEnd(source) {
  if ((await source.read(1)).byteLength) throw new Error("media backup is longer than when it was picked");
}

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
  const picked = await chunkBridge().pickExport(filename, "application/octet-stream");
  if (picked?.cancelled || !picked?.uri) return;
  const sink = await androidWriteSink(picked.uri);
  try {
    await window.LifeLedgerMediaBackup.writeBundle(sink, backup, photos);
    await sink.close();
    showToast(tr("toast.exported"));
  } finally {
    await (sink.abort || sink.close)().catch(() => {});
  }
}
export async function saveBackupBlob(blob, filename) {
  if (!pageState.desktopNativeBackup) {
    triggerFileDownload(blob, filename);
    showToast(tr("toast.exported"));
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
// Asked before anything is written: the backup that gets replaced can hold the only good copy of such a photo.
const goesWithout = empty => !empty.length || window.appConfirm(tr("backup.photosEmpty", { n: empty.length, days: [...new Set(empty.map(photo => photo.date))].join(", ") }));
// Export from the dialog: { scope, month, date, includePhotos }.
export async function exportBackup({ scope, month, date, includePhotos }) {
  let backup;
  try {
    backup = createBackupFile(scope, { month, date });
    if (includePhotos) {
      if (scope !== "month") throw new Error("photo-backup-month-only");
      // Right after an update a cache may still serve an older core: it would put an empty photo into the file.
      if (!window.LifeLedgerMediaBackup.NAMES_MISSING) throw new Error("older-files");
      const { start, end } = backup.range, empty = [];
      if (pageState.androidNativeBackup || pageState.desktopNativeBackup) {
        // Listed without their bytes, then read one at a time: a month does not have to fit in memory.
        const entries = await pageState.photoMemories.listEntries(start, end);
        if (!await goesWithout(entries.filter(entry => !entry.size))) return;
        await exportAndroidMediaBackup(backup, entries.filter(entry => entry.size).map(entry => ({ ...entry, read: () => pageState.photoMemories.readPhoto(entry.id) })));
      } else {
        const photos = await pageState.photoMemories.listRange(start, end);
        const blob = await window.LifeLedgerMediaBackup.createBundle(backup, photos, undefined, empty);
        if (!await goesWithout(empty)) return;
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
      : error?.message === "older-files" ? olderFilesText()
      : error?.message === "invalid-month" ? tr("backup.monthInvalid")
      // The Mac bridge rejects with a plain string, not an Error.
      : String(error?.message || error).includes("disk-full") ? tr("backup.diskFull") : tr("backup.mediaInvalid"));
  }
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
// Counts the choices: a file that is still being read when another is chosen, or the choice is cleared, shows nothing.
let choice = 0, previewing, restoring;
// The Mac keeps a picked file open. It is let go here, unless it is the chosen one or a restore is reading it.
function letGo(uri) {
  if (uri && uri !== restoring && uri !== pageState.pendingMediaImport?.androidUri) void chunkBridge()?.dropImport?.(uri).catch(() => {});
}
// The file of the restore that is asked about or running; without one, the last is over.
export function holdImport(uri) {
  const before = restoring;
  restoring = uri;
  letGo(before);
}
export function clearImportSelection() {
  const unneeded = [previewing, pageState.pendingMediaImport?.androidUri];
  choice += 1;
  previewing = null;
  pageState.pendingImport = null;
  pageState.pendingMediaImport = null;
  unneeded.forEach(letGo);
  pageState.backupImportView = null;
  if ($("#importFile")) $("#importFile").value = "";
  window.LifeLedgerViews.render("backupDialog");
}
export async function previewImportFile(file) {
  clearImportSelection();
  if (!file) return;
  const mine = choice;
  const mediaBundle = await window.LifeLedgerMediaBackup?.isBundle(file).catch(() => false);
  if (mine !== choice) return;
  if (!mediaBundle && file.size > pageState.MAX_IMPORT_BYTES) {
    showImportError(tr("backup.tooLarge"));
    return;
  }
  try {
    const media = mediaBundle ? await window.LifeLedgerMediaBackup.parseBundle(file) : null;
    if (media && !pageState.photosEnabled) throw new Error("media-cloud-only");
    const candidate = importedPayload(media ? media.manifest.backup : JSON.parse(await file.text()));
    if (mine === choice) showImportPreview(candidate, media, file.name, media ? "MEDIA" : "JSON");
  } catch (error) {
    if (mine !== choice) return;
    console.warn("Backup validation failed", error);
    showImportError(mediaBundle ? tr("backup.mediaInvalid") : tr("backup.invalid"));
  }
}
// "Choose backup file": Android and Mac use their native pickers, the web the hidden file input.
export async function chooseBackupFile(input) {
  if (pageState.androidNativeBackup || pageState.desktopNativeBackup) {
    await previewAndroidImport();
    return;
  }
  clearImportSelection(); // as the native pickers do: what is still being read must not show up behind the picker
  input.click();
}
export async function previewAndroidImport() {
  clearImportSelection();
  const mine = choice, mac = Boolean(pageState.desktopBridge);
  let uri;
  let bundle = false; // Mac only: its picker offers two extensions; an Android document may have none
  try {
    const picked = await chunkBridge().pickImport();
    if (picked?.cancelled || !picked?.uri) return;
    uri = picked.uri;
    if (mine !== choice) return;
    previewing = uri;
    const name = picked.displayName || "life-ledger-backup";
    bundle = mac && /\.llmedia$/i.test(name);
    const source = await androidReadSource(picked.uri);
    let sealed = null;
    try {
      sealed = await readSeals(source);
      await source.close(); // a native checksum mismatch shows here
    } catch (error) {
      if (bundle) throw error; // a bad bundle is a bad bundle, not a JSON file
      sealed = null;
    } finally {
      await source?.close().catch(() => {});
    }
    if (mine !== choice) return;
    if (sealed) {
      if (!pageState.photosEnabled) throw new Error("media-cloud-only");
      showImportPreview(importedPayload(sealed.manifest.backup), { ...sealed, androidUri: picked.uri, androidImport: true }, name, "MEDIA");
      return;
    }
    const jsonSource = await androidReadSource(picked.uri);
    let contents;
    try {
      contents = await backupCore.readTextSource(jsonSource);
    } finally {
      await jsonSource.close().catch(() => {});
    }
    if (mine === choice) showImportPreview(importedPayload(JSON.parse(contents)), null, name, "JSON");
  } catch (error) {
    if (mine !== choice) return;
    // The Mac bridge rejects with a plain string, not an Error (M7-18).
    const message = String(error?.message || (mac && error) || "");
    if (message.includes("backup-cancelled")) return;
    console.warn("Native backup import failed", error);
    showImportError(message.includes("too-large") ? tr("backup.tooLarge") : bundle ? tr("backup.mediaInvalid") : tr("backup.invalid"));
  } finally {
    if (previewing === uri) previewing = null;
    letGo(uri);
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
  backupCore = window.LifeLedgerCore.backup;
  ({ importedPayload } = backupCore);
}
