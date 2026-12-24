function updateExportFields() {
  const scope = $('#exportForm input[name="exportScope"]:checked')?.value || "all";
  $("#exportMonth").hidden = scope !== "month";
  $("#exportDate").hidden = !["week", "day"].includes(scope);
  const includePhotos = $("#includePhotos");
  if (includePhotos) {
    includePhotos.disabled = scope !== "month";
    if (scope !== "month") includePhotos.checked = false;
  }
}
function setBackupTab(tab = "export") {
  const selected = tab === "import" ? "import" : "export";
  if (lastBackupTab && lastBackupTab !== selected) pulseBackupTabSwitch(selected);
  lastBackupTab = selected;
  $$('[data-backup-tab]').forEach(button => {
    const active = button.dataset.backupTab === selected;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
  $$('[data-backup-panel]').forEach(panel => { panel.hidden = panel.dataset.backupPanel !== selected; });
  $("#exportConfirm").hidden = selected !== "export";
  if (selected === "import") refreshConflictRecoveryVisibility();
}
function renderConflictLedgerPreview() {
  const el = $("#conflictLedgerPreview");
  if (!el) return;
  const record = readSyncConflictRecord(stateStorage, syncConflictRecordOptions());
  const L = globalThis.LifeLedgerLedger;
  if (!record || !L) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }
  const cmp = L.ledgerConflictCompare(record.backup?.data?.ledger, state.ledger, { lang: currentLang });
  if (!cmp) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }
  const { preserved, current } = cmp;
  const txLabel = languageText("笔交易", "transactions", "Buchungen");
  const preservedTitle = languageText("保留副本（本机）", "Preserved copy (this device)", "Aufbewahrte Kopie (dieses Gerät)");
  const currentTitle = languageText("当前记录（云端）", "Current records (cloud)", "Aktuelle Einträge (Cloud)");
  const hint = cmp.differs
    ? languageText(
      "记账条目数量不一致；下载保留副本可恢复本机账本。",
      "Money entry counts differ; download the preserved copy to recover this device’s ledger.",
      "Die Anzahl der Finanzeinträge weicht ab; lade die aufbewahrte Kopie herunter, um das Geräte-Ledger wiederherzustellen.",
    )
    : languageText(
      "记账条目数量一致。",
      "Money entry counts match.",
      "Finanzeinträge stimmen überein.",
    );
  el.hidden = false;
  el.innerHTML = `<p class="conflict-ledger-preview-kicker">${escapeHtml(languageText("记账合并预览", "Money merge preview", "Finanzen-Vorschau"))}</p>
    <dl class="conflict-ledger-preview-grid">
      <div><dt>${escapeHtml(preservedTitle)}</dt><dd>${preserved.transactions} ${escapeHtml(txLabel)} · ${preserved.categories} ${escapeHtml(languageText("分类", "categories", "Kategorien"))}</dd></div>
      <div><dt>${escapeHtml(currentTitle)}</dt><dd>${current.transactions} ${escapeHtml(txLabel)} · ${current.categories} ${escapeHtml(languageText("分类", "categories", "Kategorien"))}</dd></div>
    </dl>
    <p class="conflict-ledger-preview-hint">${escapeHtml(hint)}</p>`;
}
function refreshConflictRecoveryVisibility() {
  const row = $("#conflictRecoveryRow");
  if (!row) return;
  const record = readSyncConflictRecord(stateStorage, syncConflictRecordOptions());
  const fallback = conflictRecoveryStorageFallbackActive(record, cloudProvider, localStorage, sessionStorage);
  row.hidden = !record && !fallback;
  const dismiss = $("#dismissConflictRecovery");
  if (dismiss) dismiss.hidden = fallback || !record;
  renderConflictLedgerPreview();
}
function downloadStoredConflictRecovery() {
  const record = readSyncConflictRecord(stateStorage, syncConflictRecordOptions());
  const fallback = conflictRecoveryStorageFallbackActive(record, cloudProvider, localStorage, sessionStorage);
  if (fallback) {
    try {
      const backup = createBackupFile("all");
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      triggerFileDownload(blob, `life-ledger-conflict-backup-${isoDate(new Date())}.json`);
      clearSyncConflictStorageBlock(localStorage, sessionStorage);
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
  triggerFileDownload(blob, conflictRecoveryDownloadName(record));
  showToast(tr("backup.conflictDownloaded"));
}
async function dismissStoredConflictRecovery() {
  const record = readSyncConflictRecord(stateStorage, syncConflictRecordOptions());
  if (!record) {
    refreshConflictRecoveryVisibility();
    return;
  }
  if (!await appConfirm(tr("backup.conflictDismissConfirm"))) return;
  clearSyncConflictRecord(stateStorage);
  refreshConflictRecoveryVisibility();
}
function openBackupDialog() {
  $("#exportMonth").value = monthKey(new Date());
  $("#exportDate").value = isoDate(new Date());
  updateExportFields();
  clearImportSelection();
  $("#undoRestore").hidden = !stateStorage.getItem(RESTORE_SAFETY_KEY);
  $("#mediaBackupOption").hidden = !photosEnabled;
  lastBackupTab = "";
  setBackupTab("export");
  refreshConflictRecoveryVisibility();
  pulseModalDialog($("#exportDialog"));
  $("#exportDialog").showModal();
}
// Settings codec and restore safety snapshot: core/preferences.js.
const { encodeBackupPreferences, decodeBackupPreferences, backupPreferencesForScope, importedBackupPreferences,
  applyBackupPreferences, restoreBackupPreferences, createRestoreSafetySnapshot, RESTORE_SAFETY_VERSION } = LifeLedgerCore.preferences;
// Backup files (export, validation, merge, native file bridges): core/backup.js.
const backupCore = LifeLedgerCore.backup;
const { importedPayload, isRecord } = backupCore;
const createBackupFile = scope => backupCore.createBackup(scope, { state, month: $("#exportMonth").value, date: $("#exportDate").value, lang: currentLang });
const mergeBackupData = (current, incoming) => backupCore.mergeBackupData(current, incoming, currentLang);
const androidReadSource = uri => backupCore.androidReadSource(window.LifeLedgerAndroidBackup, uri);
const androidWriteSink = uri => backupCore.androidWriteSink(window.LifeLedgerAndroidBackup, uri, window.LifeLedgerMediaBackup.STREAM_CHUNK_BYTES);
function triggerFileDownload(blob, filename) {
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
function inspectorSolidColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : colors.sage.solid;
}
async function exportAndroidJsonBackup(backup, filename) {
  const picked = await window.LifeLedgerAndroidBackup.pickExport(filename, "application/json");
  if (picked?.cancelled || !picked?.uri) return;
  const sink = await androidWriteSink(picked.uri);
  try {
    await sink.write(new TextEncoder().encode(JSON.stringify(backup, null, 2)));
    showToast(tr("toast.exported"));
  } finally {
    await sink.close().catch(() => {});
  }
}
async function exportAndroidMediaBackup(backup, photos) {
  const filename = `life-ledger-media-${backup.range.start.slice(0, 7)}-${isoDate(new Date())}.llmedia`;
  const picked = await window.LifeLedgerAndroidBackup.pickExport(filename, "application/octet-stream");
  if (picked?.cancelled || !picked?.uri) return;
  const sink = await androidWriteSink(picked.uri);
  try {
    await window.LifeLedgerMediaBackup.writeBundle(sink, backup, photos);
    showToast(tr("toast.exported"));
  } finally {
    await sink.close().catch(() => {});
  }
}
async function saveBackupBlob(blob, filename) {
  if (!desktopNativeBackup) {
    triggerFileDownload(blob, filename);
    showToast(tr("toast.exported"));
    return;
  }
  if (filename.endsWith(".llmedia") || blob.type === "application/x-life-ledger-media") {
    const result = await desktopBridge.saveBackupBinary(new Uint8Array(await blob.arrayBuffer()), filename);
    if (!result?.cancelled) showToast(tr("toast.exported"));
    return;
  }
  if (blob.type !== "application/json" && !filename.endsWith(".json")) {
    triggerFileDownload(blob, filename);
    showToast(tr("toast.exported"));
    return;
  }
  const contents = await blob.text();
  const result = await desktopBridge.saveBackupJson({ filename, contents });
  if (!result?.cancelled) showToast(tr("toast.exported"));
}
async function downloadExport(event) {
  event.preventDefault();
  const scope = $('#exportForm input[name="exportScope"]:checked').value;
  const backup = createBackupFile(scope);
  const includePhotos = photosEnabled && $("#includePhotos")?.checked;
  const confirmButton = $("#exportConfirm");
  const originalLabel = confirmButton.textContent;
  confirmButton.disabled = true;
  try {
    if (includePhotos) {
      if (scope !== "month") throw new Error("photo-backup-month-only");
      confirmButton.textContent = tr("backup.mediaExporting");
      const photos = await photoMemories?.listRange(backup.range.start, backup.range.end) || [];
      if (androidNativeBackup) {
        await exportAndroidMediaBackup(backup, photos);
      } else {
        const blob = await window.LifeLedgerMediaBackup.createBundle(backup, photos);
        await saveBackupBlob(blob, `life-ledger-media-${backup.range.start.slice(0, 7)}-${isoDate(new Date())}.llmedia`);
      }
    } else {
      const filename = `life-ledger-backup-${scope}-${backup.range.start || "all"}-${isoDate(new Date())}.json`;
      if (androidNativeBackup) {
        await exportAndroidJsonBackup(backup, filename);
      } else {
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        await saveBackupBlob(blob, filename);
      }
    }
  } catch (error) {
    console.warn("Backup export failed", error);
    void appAlert(error?.message === "photo-backup-month-only" ? tr("backup.mediaOnlyMonth") : tr("backup.mediaInvalid"));
  } finally {
    confirmButton.disabled = false;
    confirmButton.textContent = originalLabel;
  }
}

// Backups never contain the cloud photo wall (its files live in R2, only the list is in the record), so a restore
// or its Undo keeps the current list instead of silently emptying the wall on every device.
function keepCloudWallMedia(wallMedia) {
  if (cloudMode && isRecord(wallMedia) && !isRecord(state.wallMedia)) state.wallMedia = cloneData(wallMedia);
}
function importStats(candidate) {
  const date = candidate.exportedAt && !Number.isNaN(Date.parse(candidate.exportedAt))
    ? new Intl.DateTimeFormat(i18n[currentLang].locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(candidate.exportedAt))
    : tr("backup.legacy");
  return tr("backup.summary", {
    scope: candidate.scope === "all" ? tr("backup.scopeAll") : tr("backup.scopePartial"),
    habits: candidate.data.habits.length,
    days: backupCore.importDayCount(candidate),
    date,
  });
}
function clearImportSelection() {
  pendingImport = null;
  pendingMediaImport = null;
  $("#importFile").value = "";
  $("#importPreview").hidden = true;
  $("#importError").hidden = true;
  $("#chooseImportFile").hidden = false;
}
async function previewImportFile(file) {
  clearImportSelection();
  if (!file) return;
  const mediaBundle = await window.LifeLedgerMediaBackup?.isBundle(file).catch(() => false);
  if (!mediaBundle && file.size > MAX_IMPORT_BYTES) {
    $("#importError").textContent = tr("backup.tooLarge");
    $("#importError").hidden = false;
    return;
  }
  try {
    const media = mediaBundle ? await window.LifeLedgerMediaBackup.parseBundle(file) : null;
    if (media && !photosEnabled) throw new Error("media-cloud-only");
    const candidate = importedPayload(media ? media.manifest.backup : JSON.parse(await file.text()));
    pendingImport = candidate;
    pendingMediaImport = media;
    $("#importFileName").textContent = file.name;
    $("#importSummary").textContent = importStats(candidate);
    $(".import-file-badge").textContent = media ? "MEDIA" : "JSON";
    $("#chooseImportFile").hidden = true;
    $("#importPreview").hidden = false;
  } catch (error) {
    console.warn("Backup validation failed", error);
    $("#importError").textContent = mediaBundle ? tr("backup.mediaInvalid") : tr("backup.invalid");
    $("#importError").hidden = false;
  }
}
async function previewAndroidImport() {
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
      await source.close().catch(() => {});
    }
    if (manifest) {
      if (!photosEnabled) throw new Error("media-cloud-only");
      const candidate = importedPayload(manifest.backup);
      pendingImport = candidate;
      pendingMediaImport = { manifest, androidUri: picked.uri, androidImport: true };
      $("#importFileName").textContent = name;
      $("#importSummary").textContent = importStats(candidate);
      $(".import-file-badge").textContent = "MEDIA";
      $("#chooseImportFile").hidden = true;
      $("#importPreview").hidden = false;
      return;
    }
    const jsonSource = await androidReadSource(picked.uri);
    let contents;
    try {
      contents = await backupCore.readTextSource(jsonSource);
    } finally {
      await jsonSource.close().catch(() => {});
    }
    const candidate = importedPayload(JSON.parse(contents));
    pendingImport = candidate;
    pendingMediaImport = null;
    $("#importFileName").textContent = name;
    $("#importSummary").textContent = importStats(candidate);
    $(".import-file-badge").textContent = "JSON";
    $("#chooseImportFile").hidden = true;
    $("#importPreview").hidden = false;
  } catch (error) {
    if (String(error?.message || "").includes("backup-cancelled")) return;
    console.warn("Android backup import failed", error);
    $("#importError").textContent = String(error?.message || "").includes("too-large")
      ? tr("backup.tooLarge")
      : tr("backup.invalid");
    $("#importError").hidden = false;
  }
}
function syncBackupPreferencesToRuntime() {
  const storedLang = localStorage.getItem(LANGUAGE_KEY);
  const explicitLang = localStorage.getItem(LANGUAGE_PREFERENCE_KEY);
  currentLang = explicitLang !== "false" && supportedLanguages.includes(storedLang)
    ? storedLang
    : supportedLanguages.includes(requestedLanguage)
      ? requestedLanguage
      : "en";
  voiceReflection?.setLanguage?.(currentLang);
  photoMemories?.setLanguage?.(currentLang);
  const storedTheme = localStorage.getItem(THEME_KEY);
  themeChoice = ["system", "light", "dark"].includes(storedTheme) ? storedTheme : "system";
  applyTheme();
  applyFont();
  window.LifeLedgerShell?.reload();
  calendarViewMode = localStorage.getItem(CALENDAR_VIEW_KEY) === "heatmap" ? "heatmap" : "mood";
  reminderSettings = loadReminderSettings();
  if (reminderSettings.enabled && reminderPermission() !== "granted") {
    reminderSettings = { ...reminderSettings, enabled: false };
    try { localStorage.setItem(REMINDER_KEY, JSON.stringify({ enabled: false, time: reminderSettings.time })); } catch { /* quota */ }
  }
  if ($("#reminderEnabled")) $("#reminderEnabled").checked = Boolean(reminderSettings.enabled);
  if ($("#reminderTime")) $("#reminderTime").value = reminderSettings.time;
  updateReminderStatus();
  armReminderClock();
  deviceProfileCache = null;
  if (cloudMode && state) {
    const localProfile = readDeviceProfile(localStorage.getItem(PROFILE_KEY));
    let frame = profileFrame();
    try { frame = profileFrame(JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}").frame); } catch { frame = profileFrame(); }
    if (localProfile.name || localProfile.avatar) state.profile = { ...localProfile, frame };
    else delete state.profile;
  }
  renderDeviceProfile();
  renderNavOrderSettings();
  syncWeekCollapseState();
  window.LifeLedgerTodayCards?.reload?.();
  window.LifeLedgerTodayWidgets?.reload?.();
  if (cloudMode && state && !(window.LifeLedgerStorageSuffix || "")) {
    const nextPrefs = localPrefs();
    if (Object.keys(nextPrefs).length) state.prefs = nextPrefs;
    else delete state.prefs;
  }
}
async function restorePendingImport() {
  if (!pendingImport) return;
  const isComplete = pendingImport.scope === "all";
  const warning = `${tr(isComplete ? "backup.confirmFull" : "backup.confirmPartial")}${cloudMode ? `\n\n${tr("backup.cloudWarning")}` : ""}`;
  if (!(await appConfirm(warning))) return;
  const media = pendingMediaImport;
  const restoreButton = $("#restoreImport");
  const originalLabel = restoreButton.textContent;
  restoreButton.disabled = true;
  const suffix = window.LifeLedgerStorageSuffix || "";
  stateStorage.setItem(RESTORE_SAFETY_KEY, JSON.stringify(createRestoreSafetySnapshot(state, localStorage, { suffix })));
  const demoWasActive = isDemoWorkspaceActive();
  const wallMedia = state.wallMedia;
  state = isComplete
    ? cloneData(pendingImport.data)
    : mergeBackupData(demoWasActive ? cleanStarterWorkspaceBase() : state, pendingImport.data);
  keepCloudWallMedia(wallMedia);
  if (demoWasActive) {
    dismissDemoMetadataAfterRestore();
    stripDemoCalendarPhotos();
  }
  if (isComplete && pendingImport.preferences && applyBackupPreferences(localStorage, pendingImport.preferences, { suffix })) {
    syncBackupPreferencesToRuntime();
  }
  saveState();
  if (media?.androidImport && media?.androidUri) {
    restoreButton.textContent = tr("backup.mediaRestoring");
    const source = await androidReadSource(media.androidUri);
    try {
      const parsed = await window.LifeLedgerMediaBackup.parseBundleStream(source, source.length);
      for (const entry of parsed.entries) {
        await photoMemories.restorePhoto(entry.photo, await entry.readBlob());
      }
    } catch (error) {
      console.warn("Photo restore failed", error);
      void appAlert(tr("backup.mediaInvalid"));
    } finally {
      await source.close().catch(() => {});
    }
  } else if (media?.entries?.length) {
    restoreButton.textContent = tr("backup.mediaRestoring");
    try {
      for (const entry of media.entries) await photoMemories.restorePhoto(entry.photo, entry.blob);
    } catch (error) {
      console.warn("Photo restore failed", error);
      void appAlert(tr("backup.mediaInvalid"));
    }
  }
  selectedAnalyticsHabitIds = [];
  clearImportSelection();
  $("#undoRestore").hidden = false;
  $("#exportDialog").close();
  renderAll();
  if ($("#dayDrawer")?.classList.contains("open")) renderDrawer();
  showToast(tr("toast.restored"));
  restoreButton.disabled = false;
  restoreButton.textContent = originalLabel;
}
function undoLastRestore() {
  try {
    const safety = JSON.parse(stateStorage.getItem(RESTORE_SAFETY_KEY));
    if (!isRecord(safety)) throw new Error("invalid-restore-safety");
    // Historical snapshots stored the raw application state (habits/logs at top level); they carry no preferences.
    const legacyRawState = Array.isArray(safety.habits) && isRecord(safety.logs);
    const hasPreferences = !legacyRawState && safety.preferences !== undefined;
    if (hasPreferences && (safety.version !== RESTORE_SAFETY_VERSION || !decodeBackupPreferences(safety.preferences))) {
      throw new Error("invalid-restore-safety-preferences");
    }
    const previous = importedPayload(legacyRawState ? safety : safety.state).data;
    const suffix = window.LifeLedgerStorageSuffix || "";
    const wallMedia = state.wallMedia;
    state = previous;
    keepCloudWallMedia(wallMedia);
    if (hasPreferences && restoreBackupPreferences(localStorage, safety.preferences, { suffix })) {
      syncBackupPreferencesToRuntime();
    }
    saveState();
    // Undo is single-use: drop the safety copy so no redo toggle is created.
    stateStorage.removeItem(RESTORE_SAFETY_KEY);
    $("#undoRestore").hidden = true;
    selectedAnalyticsHabitIds = [];
    renderAll();
    if ($("#dayDrawer")?.classList.contains("open")) renderDrawer();
    showToast(tr("toast.restoreUndone"));
  } catch (error) {
    console.warn("Restore safety copy is unavailable", error);
    stateStorage.removeItem(RESTORE_SAFETY_KEY);
    $("#undoRestore").hidden = true;
  }
}

async function installApp() {
  if (!deferredInstallPrompt) {
    showToast(tr("pwa.manual"));
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  $$('[data-install-app]').forEach(button => {
    button.classList.remove("ready");
    button.setAttribute("title", tr("pwa.install"));
  });
}
