// Import & export dialog. The data work stays with the old backup routines (export a file, check a picked file,
// restore / undo, conflict copy); they keep the picked file in pendingImport and its preview in backupImportView
// and ask for a repaint with LifeLedgerViews.render("backupDialog"). openBackupDialog() repaints "backupOpen"
// to reset the form. Everything shown here is derived on each paint.
/* global localStorage, sessionStorage */
import { pageState } from "../page.js";
import React, { useLayoutEffect, useRef, useState } from "react";
import { dataReady, readData, useViewTick } from "../data-store.js";
import { T, useLang } from "../kit/T.jsx";
import { tr, languageText } from "../i18n.js";
import { isoDate } from "../../core/model.js";
import { pulseBackupTabSwitch } from "../page-render.js";
import { undoLastRestore, restorePendingImport, clearImportSelection, chooseBackupFile, previewImportFile, dismissStoredConflictRecovery, downloadStoredConflictRecovery, exportBackup } from "../backup.js";
import { syncConflictRecordOptions } from "../data-bridge.js";

const pad = n => String(n).padStart(2, "0");
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

function ConflictPreview() {
  const ledger = globalThis.LifeLedgerLedger;
  const record = pageState.readSyncConflictRecord(pageState.stateStorage, syncConflictRecordOptions());
  const cmp = record && ledger ? ledger.ledgerConflictCompare(record.backup?.data?.ledger, readData().ledger, { lang: pageState.currentLang }) : null;
  if (!cmp) return <div className="conflict-ledger-preview" id="conflictLedgerPreview" hidden></div>;
  const { preserved, current } = cmp;
  const tx = languageText("笔交易", "transactions", "Buchungen");
  const cats = languageText("分类", "categories", "Kategorien");
  return (
    <div className="conflict-ledger-preview" id="conflictLedgerPreview">
      <p className="conflict-ledger-preview-kicker">{languageText("记账合并预览", "Money merge preview", "Finanzen-Vorschau")}</p>
      <dl className="conflict-ledger-preview-grid">
        <div><dt>{languageText("保留副本（本机）", "Preserved copy (this device)", "Aufbewahrte Kopie (dieses Gerät)")}</dt><dd>{`${preserved.transactions} ${tx} · ${preserved.categories} ${cats}`}</dd></div>
        <div><dt>{languageText("当前记录（云端）", "Current records (cloud)", "Aktuelle Einträge (Cloud)")}</dt><dd>{`${current.transactions} ${tx} · ${current.categories} ${cats}`}</dd></div>
      </dl>
      <p className="conflict-ledger-preview-hint">{cmp.differs
        ? languageText("记账条目数量不一致；下载保留副本可恢复本机账本。", "Money entry counts differ; download the preserved copy to recover this device’s ledger.", "Die Anzahl der Finanzeinträge weicht ab; lade die aufbewahrte Kopie herunter, um das Geräte-Ledger wiederherzustellen.")
        : languageText("记账条目数量一致。", "Money entry counts match.", "Finanzeinträge stimmen überein.")}</p>
    </div>
  );
}

const SCOPES = [["all", "export.all", "全部历史", "export.allHelp", "所有习惯、心情、记录、目标和复盘", "exportAll"],
  ["month", "export.month", "指定月份", "export.monthHelp", "选择一个月份", "exportMonth"],
  ["week", "export.week", "指定一周", "export.weekHelp", "输入该周中的任意日期", "exportWeek"],
  ["day", "export.day", "指定一天", "export.dayHelp", "仅导出当天内容", "exportDay"]];

export function BackupDialog() {
  useViewTick("backupDialog");
  const opened = useViewTick("backupOpen");
  useLang();
  const live = opened > 0 && dataReady();
  const text = (key, fallback) => (live ? tr(key) : fallback);
  const [tab, setTab] = useState("export");
  const [scope, setScope] = useState("all");
  const [month, setMonth] = useState("");
  const [date, setDate] = useState("");
  const [photos, setPhotos] = useState(false);
  const [exporting, setExporting] = useState("");
  const fileInput = useRef(null);
  useLayoutEffect(() => {
    if (!opened) return;
    setMonth(thisMonth());
    setDate(isoDate(new Date()));
    setTab("export");
  }, [opened]);
  const pickTab = next => {
    if (next !== tab) pulseBackupTabSwitch(next);
    setTab(next);
  };
  const pickScope = next => {
    setScope(next);
    if (next !== "month") setPhotos(false);
  };
  const close = () => {
    clearImportSelection();
    document.querySelector("#exportDialog").close();
  };
  const record = live ? pageState.readSyncConflictRecord(pageState.stateStorage, syncConflictRecordOptions()) : null;
  const fallback = live && pageState.conflictRecoveryStorageFallbackActive(record, pageState.cloudProvider, localStorage, sessionStorage);
  const undo = live && Boolean(pageState.stateStorage.getItem(pageState.RESTORE_SAFETY_KEY));
  const view = live ? pageState.backupImportView : null;
  const preview = view && !view.error ? view : null;
  const tabButton = (value, key, fallbackText) => (
    <button id={value === "export" ? "backupExportTab" : "backupImportTab"} className={tab === value ? "active" : undefined} type="button" role="tab" aria-selected={String(tab === value)}
      tabIndex={live ? (tab === value ? 0 : -1) : undefined} aria-controls={value === "export" ? "backupExportPanel" : "backupImportPanel"} data-backup-tab={value} onClick={() => pickTab(value)}>
      <T k={key}>{fallbackText}</T>
    </button>
  );
  return (
    <dialog id="exportDialog" className="export-dialog">
      <form method="dialog" id="exportForm" onSubmit={async event => {
        event.preventDefault();
        setExporting(photos ? "media" : "plain");
        try { await exportBackup({ scope, month, date, includePhotos: pageState.photosEnabled && photos }); } finally { setExporting(""); }
      }}>
        <header>
          <div>
            <span className="kicker" id="backupKicker"><T k="backup.kicker">{"YOUR DATA"}</T></span>
            <h2 id="exportDialogTitle"><T k="export.title">{"导入与导出"}</T></h2>
          </div>
          <button className="icon-button close-export-dialog" type="button" aria-label="关闭" onClick={close}>{"×"}</button>
        </header>
        <div className="backup-intro">
          <span className="backup-intro-icon" aria-hidden="true">{"✓"}</span>
          {" "}
          <div>
            <strong id="backupIntroTitle"><T k="backup.introTitle">{"记录保存在这台设备"}</T></strong>
            <small id="backupIntroHelp"><T k="backup.introHelp">{"定期导出完整备份，即可在换设备或换浏览器后恢复。"}</T></small>
          </div>
        </div>
        <div className="backup-tabs" role="tablist" aria-label={text("backup.tabsAria", "选择数据操作")}>
          {tabButton("export", "backup.tabExport", "导出")}
          {" "}
          {tabButton("import", "backup.tabImport", "导入")}
        </div>
        <section className="backup-section" id="backupExportPanel" role="tabpanel" aria-labelledby="backupExportTab" data-backup-panel="export" hidden={tab !== "export"}>
          <div className="backup-section-heading">
            <div>
              <span className="kicker">{"EXPORT"}</span>
              <h3 id="exportSectionTitle"><T k="backup.exportTitle">{"导出备份"}</T></h3>
            </div>
            <small id="exportSectionHelp"><T k="backup.exportHelp">{"JSON 文件只在你选择的位置保存。"}</T></small>
          </div>
          <div className="export-options">
            {SCOPES.map(([value, titleKey, title, helpKey, help, id], i) => (
              <React.Fragment key={value}>
                {i > 0 && " "}
                <label>
                  <input type="radio" name="exportScope" value={value} checked={scope === value} onChange={() => pickScope(value)} />
                  <span>
                    <strong id={`${id}Title`}><T k={titleKey}>{title}</T></strong>
                    <small id={`${id}Help`}><T k={helpKey}>{help}</T></small>
                  </span>
                </label>
              </React.Fragment>
            ))}
            {" "}
            <div className="export-date-fields">
              <input id="exportMonth" type="month" value={month} onChange={event => setMonth(event.target.value)} hidden={live ? scope !== "month" : undefined} />
              <input id="exportDate" type="date" value={date} onChange={event => setDate(event.target.value)} hidden={live ? !["week", "day"].includes(scope) : undefined} />
            </div>
          </div>
          {" "}
          <label className="media-backup-option" id="mediaBackupOption" hidden={!live || !pageState.photosEnabled}>
            <input id="includePhotos" type="checkbox" checked={photos} disabled={live ? scope !== "month" : undefined} onChange={event => setPhotos(event.target.checked)} />
            <span>
              <strong id="mediaBackupTitle"><T k="backup.mediaTitle">{"包含照片"}</T></strong>
              <small id="mediaBackupHelp"><T k="backup.mediaHelp">{"照片备份按月份生成独立的便携文件。"}</T></small>
            </span>
          </label>
        </section>
        <section className="backup-section restore-section" id="backupImportPanel" role="tabpanel" aria-labelledby="backupImportTab" data-backup-panel="import" hidden={tab !== "import"}>
          <div className="backup-section-heading">
            <div>
              <span className="kicker">{"RESTORE"}</span>
              <h3 id="restoreSectionTitle"><T k="backup.restoreTitle">{"从备份恢复"}</T></h3>
            </div>
            <small id="restoreSectionHelp"><T k="backup.restoreHelp">{"支持新版备份和早期导出的 JSON。"}</T></small>
          </div>
          <div className="conflict-recovery-card" id="conflictRecoveryRow" hidden={!record && !fallback}>
            <div className="conflict-recovery-copy">
              <strong id="conflictRecoveryTitle"><T k="backup.conflictTitle">{"同步冲突后已保留本机副本"}</T></strong>
              {" "}
              <small id="conflictRecoveryHelp"><T k="backup.conflictHelp">{"同步冲突后保留了这台设备的副本；决定是否恢复前请先下载。"}</T></small>
              {" "}
              {live ? <ConflictPreview /> : <div className="conflict-ledger-preview" id="conflictLedgerPreview" hidden></div>}
            </div>
            <div className="conflict-recovery-actions">
              <button className="secondary-button" id="downloadConflictRecovery" type="button" onClick={() => downloadStoredConflictRecovery()}>{text("backup.conflictDownload", "下载保留副本")}</button>
              {" "}
              <button className="text-button" id="dismissConflictRecovery" type="button" hidden={live && (fallback || !record) ? true : undefined}
                onClick={() => { void dismissStoredConflictRecovery(); }}>{text("backup.conflictDismiss", "移除保留副本")}</button>
            </div>
          </div>
          {" "}
          <input id="importFile" type="file" accept="application/json,.json,application/x-life-ledger-media,.llmedia" hidden ref={fileInput}
            onChange={event => previewImportFile(event.target.files?.[0])} />
          {" "}
          <button className="restore-file-button" id="chooseImportFile" type="button" hidden={Boolean(preview)} onClick={() => chooseBackupFile(fileInput.current)}>
            <span className="restore-file-icon" aria-hidden="true">{"＋"}</span>
            {" "}
            <span>
              <strong id="chooseImportTitle"><T k="backup.chooseTitle">{"选择备份文件"}</T></strong>
              <small id="chooseImportHelp"><T k="backup.chooseHelp">{"文件会先在本机检查，不会上传。"}</T></small>
            </span>
          </button>
          {" "}
          <p className="import-error" id="importError" role="alert" hidden={!view?.error}>{view?.error || ""}</p>
          <div className="import-preview" id="importPreview" hidden={!preview}>
            <div className="import-preview-copy">
              <span className="import-file-badge">{preview?.badge || "JSON"}</span>
              <div>
                <strong id="importFileName">{preview?.name || ""}</strong>
                <small id="importSummary">{preview?.summary || ""}</small>
              </div>
            </div>
            <div className="import-preview-actions">
              <button className="secondary-button" id="clearImportFile" type="button" onClick={() => {
                clearImportSelection();
                if (!pageState.desktopNativeBackup && !pageState.androidNativeBackup) fileInput.current.click();
              }}>{text("backup.reselect", "重新选择")}</button>
              {" "}
              <button className="primary-button" id="restoreImport" type="button" disabled={live && pageState.backupRestoring ? true : undefined}
                onClick={() => restorePendingImport()}>{live && pageState.backupRestoring ? pageState.backupRestoring : text("backup.restore", "恢复此备份")}</button>
            </div>
            <p id="importSafetyNote"><T k="backup.safety">{"恢复前会在本机保留一份安全副本。完整备份将替换当前记录，部分备份将合并到现有记录。"}</T></p>
          </div>
          {" "}
          <button className="text-button undo-restore-button" id="undoRestore" type="button" hidden={!undo} onClick={() => undoLastRestore()}>{text("backup.undo", "撤销上一次恢复")}</button>
        </section>
        <footer>
          <button className="secondary-button close-export-dialog" type="button" id="exportCancel" onClick={close}><T k="export.cancel">{"完成"}</T></button>
          <button className="primary-button" type="submit" id="exportConfirm" hidden={tab !== "export" ? true : undefined} disabled={exporting ? true : undefined}>
            {exporting === "media" ? tr("backup.mediaExporting") : text("export.confirm", "导出备份")}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
