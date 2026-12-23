
function datesForReview(scope, key) {
  const today = isoDate(new Date());
  let start;
  let end;
  if (scope === "week") {
    const range = weekDatesFromKey(key);
    start = new Date(range.monday);
    end = new Date(range.sunday);
  } else {
    const [year, month] = key.split("-").map(Number);
    start = new Date(year, month - 1, 1, 12);
    end = new Date(year, month, 0, 12);
  }
  const dates = [];
  for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
    const value = isoDate(date);
    if (value <= today) dates.push(value);
  }
  return dates;
}

function reviewPeriodLabel(scope, key) {
  if (scope === "week") {
    const { monday, sunday } = weekDatesFromKey(key);
    return formatCompactDateSpan(monday, sunday);
  }
  const [year, month] = key.split("-").map(Number);
  return currentLang === "zh" ? `${year}年${month}月` : `${monthName(month - 1)} ${year}`;
}

function exportRange(scope) {
  const selected = $("#exportDate").value || isoDate(new Date());
  let start = null, end = null;
  if (scope === "month") {
    const value = $("#exportMonth").value || monthKey(new Date());
    const [year, month] = value.split("-").map(Number);
    start = `${value}-01`;
    end = isoDate(new Date(year, month, 0, 12));
  } else if (scope === "week") {
    const dates = weekDatesFromKey(isoWeekKey(parseDate(selected)));
    start = isoDate(dates.monday);
    end = isoDate(dates.sunday);
  } else if (scope === "day") {
    start = end = selected;
  }
  return { scope, start, end };
}
function withinRange(date, range) { return range.scope === "all" || (date >= range.start && date <= range.end); }
function scopedState(range) {
  const result = { habits: cloneData(state.habits), logs: {}, reviews: {}, dailyGoals: {}, weeklyGoals: {}, longTermGoals: cloneData(state.longTermGoals || []), weeklyOutputs: {}, weeklyReviews: {}, focusSessions: [], focusSettings: cloneData(state.focusSettings || seed.focusSettings), quoteSettings: cloneData(state.quoteSettings || { mode: "auto", items: [] }), ...(range.scope === "all" && state.insights ? { insights: cloneData(state.insights) } : {}), ...(range.scope === "all" && state.health ? { health: cloneData(state.health) } : {}), exportMeta: { ...range, exportedAt: new Date().toISOString() } };
  Object.entries(state.logs || {}).forEach(([key, value]) => { if (withinRange(key, range)) result.logs[key] = value; });
  Object.entries(state.dailyGoals || {}).forEach(([key, value]) => { if (withinRange(key, range)) result.dailyGoals[key] = value; });
  Object.entries(state.reviews || {}).forEach(([key, value]) => {
    if (range.scope === "all" || (range.start.slice(0, 7) <= key && key <= range.end.slice(0, 7))) result.reviews[key] = value;
  });
  Object.entries(state.weeklyGoals || {}).forEach(([key, value]) => {
    const { monday, sunday } = weekDatesFromKey(key);
    if (range.scope === "all" || (isoDate(sunday) >= range.start && isoDate(monday) <= range.end)) result.weeklyGoals[key] = value;
  });
  Object.entries(state.weeklyOutputs || {}).forEach(([key, value]) => {
    const { monday, sunday } = weekDatesFromKey(key);
    if (range.scope === "all" || (isoDate(sunday) >= range.start && isoDate(monday) <= range.end)) result.weeklyOutputs[key] = value;
  });
  Object.entries(state.weeklyReviews || {}).forEach(([key, value]) => {
    const { monday, sunday } = weekDatesFromKey(key);
    if (range.scope === "all" || (isoDate(sunday) >= range.start && isoDate(monday) <= range.end)) result.weeklyReviews[key] = value;
  });
  result.focusSessions = (state.focusSessions || []).filter(session => withinRange(session.date, range)).map(cloneData);
  if (state.ledger && window.LifeLedgerLedger?.scopeLedgerForBackup) {
    result.ledger = window.LifeLedgerLedger.scopeLedgerForBackup(
      state.ledger,
      date => withinRange(date, range),
      { lang: currentLang },
    );
  } else if (state.ledger) {
    result.ledger = cloneData(state.ledger);
  }
  return result;
}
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
      const backup = createBackup("all");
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
function syncExportButtonPlacement() {
  const button = $("#exportButton");
  const anchor = $("#exportButtonAnchor");
  const topActions = $(".top-actions");
  if (!button || !anchor || !topActions) return;
  if (window.matchMedia("(max-width: 760px)").matches) topActions.append(button);
  else anchor.after(button);
}
function syncMobileToolbar() {
  const mobile = window.matchMedia("(max-width: 760px)").matches;
  const button = $("#mobileToolbarToggle");
  const actions = $("#mobileTopActions");
  if (!button || !actions) return;
  button.hidden = !mobile;
  actions.classList.toggle("mobile-collapsed", mobile && !mobileToolbarOpen);
  actions.classList.toggle("mobile-open", mobile && mobileToolbarOpen);
  button.setAttribute("aria-expanded", String(mobile && mobileToolbarOpen));
  button.setAttribute("aria-label", mobileToolbarOpen ? tr("toolbar.close") : tr("toolbar.open"));
}
// Settings codec and restore safety snapshot: core/preferences.js.
const { encodeBackupPreferences, decodeBackupPreferences, backupPreferencesForScope, importedBackupPreferences,
  applyBackupPreferences, restoreBackupPreferences, createRestoreSafetySnapshot, RESTORE_SAFETY_VERSION } = LifeLedgerCore.preferences;
function createBackup(scope) {
  const range = exportRange(scope);
  const preferences = backupPreferencesForScope(scope, localStorage, { suffix: window.LifeLedgerStorageSuffix || "" });
  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: "Life Ledger · Deep Review",
    exportedAt: new Date().toISOString(),
    scope,
    range,
    data: scopedState(range),
    ...(preferences ? { preferences } : {}),
  };
}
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
function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
function base64ToBytes(base64) {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
async function androidWriteSink(uri) {
  const { handle } = await window.LifeLedgerAndroidBackup.openWrite(uri);
  const chunkSize = window.LifeLedgerMediaBackup.STREAM_CHUNK_BYTES;
  let closed = false;
  return {
    async write(chunk) {
      let offset = 0;
      while (offset < chunk.byteLength) {
        const slice = chunk.subarray(offset, offset + chunkSize);
        await window.LifeLedgerAndroidBackup.writeChunk(handle, bytesToBase64(slice));
        offset += slice.byteLength;
      }
    },
    async close() {
      if (closed) return;
      closed = true;
      await window.LifeLedgerAndroidBackup.closeWrite(handle);
    },
  };
}
async function androidReadSource(uri) {
  const { length } = await window.LifeLedgerAndroidBackup.documentLength(uri);
  const { handle } = await window.LifeLedgerAndroidBackup.openRead(uri);
  let pending = new Uint8Array(0);
  let closed = false;
  return {
    length,
    async read(maxLength) {
      while (pending.byteLength < maxLength) {
        const chunk = await window.LifeLedgerAndroidBackup.readChunk(handle, maxLength);
        if (chunk.done) break;
        const bytes = base64ToBytes(chunk.data);
        if (!bytes.byteLength) break;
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
      await window.LifeLedgerAndroidBackup.closeRead(handle);
    },
  };
}
async function readAndroidTextBackup(source) {
  const chunks = [];
  let total = 0;
  while (true) {
    const part = await source.read(65_536);
    if (!part.byteLength) break;
    chunks.push(part);
    total += part.byteLength;
    if (total > MAX_IMPORT_BYTES) throw new Error("too-large");
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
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
function decodeNativeOpenBackupPayload(buffer) {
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
  const backup = createBackup(scope);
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

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
// Backups never contain the cloud photo wall (its files live in R2, only the list is in the record), so a restore
// or its Undo keeps the current list instead of silently emptying the wall on every device.
function keepCloudWallMedia(wallMedia) {
  if (cloudMode && isRecord(wallMedia) && !isRecord(state.wallMedia)) state.wallMedia = cloneData(wallMedia);
}
function importedPayload(raw) {
  const modern = raw?.format === BACKUP_FORMAT && isRecord(raw.data);
  if (modern && Number(raw.schemaVersion) > BACKUP_SCHEMA_VERSION) throw new Error("unsupported-backup-version");
  const payload = modern ? raw.data : raw;
  if (!isRecord(payload) || !Array.isArray(payload.habits) || !isRecord(payload.logs)) throw new Error("invalid-backup");
  if (payload.habits.some(habit => !isRecord(habit) || typeof habit.id !== "string" || !Array.isArray(habit.versions))) throw new Error("invalid-habits");
  for (const key of ["reviews", "dailyGoals", "weeklyGoals", "weeklyOutputs", "weeklyReviews"]) {
    if (payload[key] !== undefined && !isRecord(payload[key])) throw new Error(`invalid-${key}`);
  }
  if (payload.focusSessions !== undefined && !Array.isArray(payload.focusSessions)) throw new Error("invalid-focusSessions");
  if (payload.longTermGoals !== undefined && !Array.isArray(payload.longTermGoals)) throw new Error("invalid-longTermGoals");
  if (payload.focusSettings !== undefined && !isRecord(payload.focusSettings)) throw new Error("invalid-focusSettings");
  const scope = modern ? raw.scope : payload.exportMeta?.scope || "all";
  return {
    modern,
    scope: ["all", "month", "week", "day"].includes(scope) ? scope : "all",
    exportedAt: modern ? raw.exportedAt : payload.exportMeta?.exportedAt,
    preferences: modern ? importedBackupPreferences(raw) : null,
    data: {
      ...cloneData(seed),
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
      ...(isRecord(payload.insights) && isRecord(payload.insights.weeks) && isRecord(payload.insights.marks) ? { insights: cloneData(payload.insights) } : {}),
      ...(isRecord(payload.health) && (isRecord(payload.health.sleep) || isRecord(payload.health.steps) || isRecord(payload.health.vitals)) ? { health: cloneData(payload.health) } : {}),
    },
  };
}
function importStats(candidate) {
  const dayKeys = new Set([
    ...Object.keys(candidate.data.logs || {}),
    ...Object.keys(candidate.data.dailyGoals || {}),
  ]);
  const date = candidate.exportedAt && !Number.isNaN(Date.parse(candidate.exportedAt))
    ? new Intl.DateTimeFormat(i18n[currentLang].locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(candidate.exportedAt))
    : tr("backup.legacy");
  return tr("backup.summary", {
    scope: candidate.scope === "all" ? tr("backup.scopeAll") : tr("backup.scopePartial"),
    habits: candidate.data.habits.length,
    days: dayKeys.size,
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
      contents = await readAndroidTextBackup(jsonSource);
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
function mergeBackupData(current, incoming) {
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
  const ledger = window.LifeLedgerLedger?.mergeLedgerForBackup
    ? window.LifeLedgerLedger.mergeLedgerForBackup(current.ledger, incoming.ledger, { lang: currentLang })
    : (incoming.ledger ? cloneData(incoming.ledger) : current.ledger ? cloneData(current.ledger) : undefined);
  return {
    ...cloneData(current),
    habits: [...habits.values()],
    logs: { ...(current.logs || {}), ...(incoming.logs || {}) },
    reviews: { ...(current.reviews || {}), ...(incoming.reviews || {}) },
    dailyGoals: { ...(current.dailyGoals || {}), ...(incoming.dailyGoals || {}) },
    weeklyGoals: { ...(current.weeklyGoals || {}), ...(incoming.weeklyGoals || {}) },
    longTermGoals: [...new Map([...(current.longTermGoals || []), ...(incoming.longTermGoals || [])].map(goal => [goal.id, cloneData(goal)])).values()],
    weeklyOutputs: { ...(current.weeklyOutputs || {}), ...(incoming.weeklyOutputs || {}) },
    weeklyReviews: { ...(current.weeklyReviews || {}), ...(incoming.weeklyReviews || {}) },
    focusSessions: [...focusSessions.values()].sort((a, b) => Number(a.startedAt || 0) - Number(b.startedAt || 0)),
    focusSettings: { ...(current.focusSettings || seed.focusSettings) },
    ...(ledger ? { ledger } : {}),
    ...(current.insights || incoming.insights ? { insights: window.LifeLedgerInsights?.merge(current.insights, incoming.insights) || cloneData(current.insights || incoming.insights) } : {}),
  };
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
  sidebarCollapsed = localStorage.getItem(SIDEBAR_KEY) === "true";
  applySidebarState();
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
  applyNavOrder();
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
