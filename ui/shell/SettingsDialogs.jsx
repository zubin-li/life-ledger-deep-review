// Settings, profile and edition-switch dialogs. They show facts the page scripts still own (theme, font,
// quotes, page order, profile, edition) through the shell store, and call the page routines for the work:
// setThemeChoice, setFontChoice, saveQuoteSettings, moveNavPage, saveDeviceProfile, chooseProfilePhoto,
// restoreLocalRecords, clearLocalRecords, openModeSwitch, openEdition, openBackupDialog.
// openSettingsDialog / openProfileDialog / openModeSwitch repaint "settingsOpen" / "profileOpen" / "modeOpen".
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { shell, shellActions } from "../shell-store.js";
import { dataReady, readData, useViewTick } from "../data-store.js";
import { L, T } from "../kit/T.jsx";
import { installApp, openBackupDialog } from "../backup.js";
import { cancelProfileUpload, checkForUpdates, chooseProfilePhoto, clearLocalRecords, getDeviceProfile, loadSampleWorkspace, moveNavPage, openEdition, openModeSwitch, saveDeviceProfile, saveQuoteSettings, setFontChoice, setThemeChoice } from "../profile-settings.js";
import { restoreLocalRecords } from "../restore-records.js";
import { showToast } from "../toast-store.js";

const pick = (lang, zh, en, de) => (lang === "zh" ? zh : lang === "de" ? de : en);
const useShell = () => useSyncExternalStore(shell.subscribe, shell.getSnapshot, shell.getSnapshot);
const BOOK = <svg viewBox="0 0 24 24"><path d="M6 4.5h11a2 2 0 0 1 2 2v13H8a2 2 0 0 1-2-2v-13Z" /><path d="M8 4.5v15M11 9h5m-5 4h5" /></svg>;
const clampFrame = f => globalThis.LifeLedgerCore?.preferences.profileFrame(f) ?? f;

function quotesText(settings) {
  return (settings?.items || []).map(item => (item.source ? `${item.text}——${item.source}` : item.text)).join("\n");
}

function NavOrder({ s }) {
  const list = useRef(null);
  const order = s.order.split(",").filter(Boolean);
  const up = pick(s.lang, "上移", "Move up", "Nach oben"), down = pick(s.lang, "下移", "Move down", "Nach unten");
  const move = (id, step) => {
    moveNavPage(id, step);
    requestAnimationFrame(() => list.current?.querySelector(`li[data-id="${id}"] [data-move="${step}"]:not(:disabled)`)?.focus());
  };
  return (
    <ol className="settings-nav-order" id="navOrderList" ref={list}>
      {s.live && order.map((id, i) => {
        const name = shellActions.t(`nav.${id}`);
        return (
          <li key={id} data-id={id}>
            <span>{name}</span>
            <button type="button" className="icon-button" data-move="-1" aria-label={`${up} · ${name}`} disabled={i === 0} onClick={() => move(id, -1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
            </button>
            <button type="button" className="icon-button" data-move="1" aria-label={`${down} · ${name}`} disabled={i === order.length - 1} onClick={() => move(id, 1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Quotes({ s }) {
  const opened = useViewTick("settingsOpen");
  const [mode, setMode] = useState("auto");
  const [text, setText] = useState("");
  const timer = useRef(0);
  const field = useRef(null);
  useLayoutEffect(() => {
    if (!opened || !dataReady()) return;
    const q = readData().quoteSettings || { mode: "auto", items: [] };
    setMode(q.mode === "custom" ? "custom" : "auto");
    setText(quotesText(q));
  }, [opened]);
  const store = (nextMode, nextText) => { clearTimeout(timer.current); saveQuoteSettings(nextMode, nextText); };
  return (
    <>
      <div className="settings-row">
        <span id="settingsQuoteModeLabel"><L zh="名言来源" en="Quote source" de="Zitatquelle">{"名言来源"}</L></span>
        {" "}
        <label className="settings-select" htmlFor="quoteModeSelect">
          <select id="quoteModeSelect" value={mode} onChange={event => {
            const next = event.target.value;
            setMode(next);
            store(next, text);
            if (next === "custom") requestAnimationFrame(() => field.current?.focus());
          }}>
            <option value="auto">{s.live ? pick(s.lang, "自动", "Automatic", "Automatisch") : "自动"}</option>
            <option value="custom">{s.live ? pick(s.lang, "自定义", "My own", "Eigene") : "自定义"}</option>
          </select>
        </label>
      </div>
      <div className="settings-quotes" id="settingsQuotes" hidden={mode !== "custom"}>
        <textarea id="customQuotesText" rows="4" ref={field} value={text}
          placeholder={s.live ? pick(s.lang, "每行一条。出处写在 —— 后面，例如：\n慎终如始，则无败事。——《道德经》", "One per line. Put the source after —, e.g.\nWell begun is half done. — Aristotle", "Eins pro Zeile. Quelle nach —, z. B.\nAller Anfang ist schwer. — Sprichwort") : "每行一条。出处写在 —— 后面，例如：\n慎终如始，则无败事。——《道德经》"}
          onChange={event => {
            const next = event.target.value;
            setText(next);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => store(mode, next), 250);
          }}
          onBlur={() => store(mode, text)} />
        {" "}
        <small id="customQuotesHelp"><L zh="写一条就一直显示它；写几条就每天轮换。" en="One quote stays put; several rotate day by day." de="Ein Zitat bleibt stehen; mehrere wechseln täglich.">{"写一条就一直显示它；写几条就每天轮换。"}</L></small>
      </div>
    </>
  );
}

export function SettingsDialog() {
  const s = { ...useShell(), live: dataReady() };
  useViewTick("settingsOpen");
  const close = () => document.querySelector("#settingsDialog")?.close();
  const t = (key, fallback) => (s.live ? shellActions.t(key) : fallback);
  const toCloud = !s.cloud;
  return (
    <dialog id="settingsDialog" className="settings-dialog" aria-labelledby="settingsTitle">
      <form method="dialog" className="settings-form">
        <header>
          <h2 id="settingsTitle"><L zh="设置" en="Settings" de="Einstellungen">{"设置"}</L></h2>
          <button className="icon-button close-settings" type="submit" aria-label={s.live ? pick(s.lang, "关闭", "Close", "Schließen") : "关闭"}>{"×"}</button>
        </header>
        <section className="settings-group">
          <h3 id="settingsAppearanceTitle"><L zh="外观" en="Appearance" de="Darstellung">{"外观"}</L></h3>
          <div className="settings-row">
            <span id="settingsThemeLabel"><L zh="颜色模式" en="Colour mode" de="Farbmodus">{"颜色模式"}</L></span>
            {" "}
            <label className="settings-select" id="themeControl" htmlFor="themeSelect" aria-label={s.live ? t("theme.label") : undefined}>
              <span className="theme-current-icon" id="themeCurrentIcon" hidden aria-hidden="true">{{ system: "◐", light: "☀", dark: "☾" }[s.theme] || "◐"}</span>
              {" "}
              <select id="themeSelect" aria-label={t("theme.label", "外观")} value={s.theme || "system"} onChange={event => setThemeChoice(event.target.value)}>
                <option value="system">{t("theme.system", "跟随系统")}</option>
                <option value="light">{t("theme.light", "浅色模式")}</option>
                <option value="dark">{t("theme.dark", "深色模式")}</option>
              </select>
            </label>
          </div>
          <div className="settings-row">
            <span id="settingsFontLabel"><L zh="字体" en="Font" de="Schrift">{"字体"}</L></span>
            {" "}
            <label className="settings-select" id="fontControl" htmlFor="fontSelect">
              <select id="fontSelect" aria-label={s.live ? pick(s.lang, "字体", "Font", "Schrift") : "字体"} value={s.font || "system"} onChange={event => setFontChoice(event.target.value)}>
                <option value="system">{s.live ? pick(s.lang, "苹方 / SF", "SF Pro", "SF Pro") : "苹方 / SF"}</option>
                <option value="rounded">{s.live ? pick(s.lang, "圆体", "SF Rounded", "SF Rounded") : "圆体"}</option>
                <option value="serif">{s.live ? pick(s.lang, "宋体 / New York", "New York", "New York") : "宋体 / New York"}</option>
              </select>
            </label>
          </div>
          <p className="settings-font-preview" id="settingsFontPreview"><L zh="不积跬步，无以至千里。 Aa 123" en="Small steady steps. Aa 123" de="Kleine, stetige Schritte. Aa 123">{"不积跬步，无以至千里。 Aa 123"}</L></p>
        </section>
        <section className="settings-group">
          <h3 id="settingsQuotesTitle"><L zh="名言" en="Quotes" de="Zitate">{"名言"}</L></h3>
          <Quotes s={s} />
        </section>
        <section className="settings-group">
          <h3 id="settingsNavTitle"><L zh="页面顺序" en="Page order" de="Seitenreihenfolge">{"页面顺序"}</L></h3>
          <NavOrder s={s} />
        </section>
        <section className="settings-group">
          <h3 id="settingsDataTitle"><L zh="数据" en="Data" de="Daten">{"数据"}</L></h3>
          {" "}
          <button type="button" className="settings-action" id="settingsBackup" onClick={() => { close(); openBackupDialog(); }}>
            <span id="settingsBackupLabel"><L zh="导入与导出" en="Import & export" de="Import & Export">{"导入与导出"}</L></span>
            <small id="settingsBackupHelp"><L zh="备份到文件，或从备份恢复" en="Back up to a file or restore one" de="In Datei sichern oder wiederherstellen">{"备份到文件，或从备份恢复"}</L></small>
          </button>
          {" "}
          <button type="button" className="settings-action" id="settingsHealthImport" onClick={() => {
            close();
            globalThis.LifeLedgerHealth?.pickAndImport(text => { if (text) showToast(text); });
          }}>
            <span id="settingsHealthLabel"><L zh="导入 Apple 健康睡眠" en="Import Apple Health sleep" de="Apple-Health-Schlaf importieren">{"导入 Apple 健康睡眠"}</L></span>
            <small id="settingsHealthHelp"><L zh="选 iPhone“健康”导出的 export.zip；读取睡眠、步数、静息心率、HRV、最大摄氧量和来源设备名，按天汇总后随同步保存" en="Pick the export.zip from iPhone Health; reads sleep, steps, resting heart rate, HRV, VO₂ max and the source device name, saved as daily summaries that sync" de="export.zip aus iPhone Health wählen; liest Schlaf, Schritte, Ruhepuls, HRV, VO₂max und den Gerätenamen, gespeichert als Tageswerte, die synchronisiert werden">{"选 iPhone“健康”导出的 export.zip；读取睡眠、步数、静息心率、HRV、最大摄氧量和来源设备名，按天汇总后随同步保存"}</L></small>
          </button>
          {" "}
          <button type="button" className="settings-action" id="settingsSwitchMode" onClick={() => openModeSwitch()}>
            <span id="settingsSwitchLabel">{toCloud ? pick(s.lang, "切换到同步模式", "Switch to sync mode", "Zum Sync-Modus wechseln") : pick(s.lang, "切换到本机模式", "Switch to local mode", "Zum lokalen Modus wechseln")}</span>
            <small id="settingsSwitchHelp">{s.mac ? pick(s.lang, "回到启动窗口，选择本机或你自己的云端", "Back to the start window: this Mac or your own cloud", "Zurück zum Startfenster: dieser Mac oder deine eigene Cloud")
              : toCloud ? pick(s.lang, "连接你自己部署的云端，所有设备同步", "Connect your own deployment and sync every device", "Mit deiner eigenen Bereitstellung verbinden, alle Geräte synchron")
              : pick(s.lang, "只在这台设备上使用，不连接云端", "Use it on this device only, without the cloud", "Nur auf diesem Gerät nutzen, ohne Cloud")}</small>
          </button>
          {" "}
          <button type="button" className="settings-action" id="settingsInstallApp" data-install-app="" onClickCapture={close} onClick={() => installApp()}>
            <span id="settingsInstallLabel"><T k="pwa.install">{"安装为应用"}</T></span>
            <small id="settingsInstallHelp"><L zh="放到桌面或主屏幕，像应用一样打开" en="Add it to your desktop or home screen and open it like an app" de="Auf Desktop oder Home-Bildschirm legen und wie eine App öffnen">{"放到桌面或主屏幕，像应用一样打开"}</L></small>
          </button>
          {" "}
          {/* sample entry parked (user 12/01); loadMacSample + showcase URL kept for a future "try it" button */}
          <button type="button" className="settings-action" id="settingsLoadDemo" hidden onClick={() => loadSampleWorkspace()}>
            <span id="settingsLoadDemoLabel"><L zh="载入示例数据" en="Load sample data" de="Beispieldaten laden">{"载入示例数据"}</L></span>
            <small id="settingsLoadDemoHelp"><L zh="看看用了三个月之后的样子" en="See what three months of use look like" de="So sieht es nach drei Monaten aus">{"看看用了三个月后的样子"}</L></small>
          </button>
          {" "}
          <button type="button" className="settings-action" id="settingsRestoreLocal" hidden={!s.canClear || !s.localBackup} onClick={() => restoreLocalRecords()}>
            <span id="settingsRestoreLabel"><L zh="恢复之前的本机记录" en="Restore earlier records" de="Frühere Einträge wiederherstellen">{"恢复之前的本机记录"}</L></span>
            <small id="settingsRestoreHelp"><L zh="换回示例数据出现之前你在这台设备上的记录" en="Bring back what you recorded on this device before the sample" de="Holt zurück, was du vor den Beispieldaten auf diesem Gerät erfasst hast">{"换回示例数据出现之前你在这台设备上的记录"}</L></small>
          </button>
          {" "}
          <button type="button" className="settings-action danger" id="settingsClearLocal" hidden={s.live ? !s.canClear : undefined} onClick={() => clearLocalRecords()}>
            <span id="settingsClearLabel"><L zh="清除本机数据，从空白开始" en="Clear this device and start fresh" de="Gerät leeren und neu beginnen">{"清除本机数据，从空白开始"}</L></span>
            <small id="settingsClearHelp">{s.sampleLink ? <L zh="删除示例数据和你在示例里写的内容；名字头像、日期照片、照片墙、洞察原图和外观设置保留" en="Removes the sample data and what you wrote in it; name and picture, day photos, photo walls, insight originals and appearance stay" de="Löscht die Beispieldaten und was du darin erfasst hast; Name und Bild, Tagesfotos, Fotowände, Originale der Einblicke und Darstellung bleiben" />
              : <L zh="删除这台设备上的记录、名字头像和示例数据；日期照片、照片墙、洞察原图和外观设置保留" en="Removes records, name and picture, and sample data on this device; day photos, photo walls, insight originals and appearance stay" de="Löscht Einträge, Name und Bild sowie Beispieldaten auf diesem Gerät; Tagesfotos, Fotowände, Originale der Einblicke und Darstellung bleiben">{"删除这台设备上的记录、名字头像和示例数据；日期照片、照片墙、洞察原图和外观设置保留"}</L>}</small>
          </button>
        </section>
        <p className="settings-version" id="settingsVersion">{s.version || ""}</p>
        <p className="settings-version">
          <button type="button" className="text-button" id="settingsCheckUpdates" hidden={!s.canUpdate}
            onClick={() => checkForUpdates()}>
            {s.canUpdate ? pick(s.lang, "检查更新", "Check for updates", "Nach Updates suchen") : "检查更新"}
          </button>
        </p>
      </form>
    </dialog>
  );
}

// Large avatar: drag to move the photo, wheel / slider / arrow keys to zoom and nudge (like the photo wall).
function ProfileStage({ s, onPreview }) {
  const stage = useRef(null);
  const drag = useRef(null);
  const [preview, setPreview] = useState(null);
  const frame = preview || { x: s.fx, y: s.fy, zoom: s.fz };
  const show = next => { setPreview(next); onPreview(next); };
  const save = next => saveDeviceProfile({ ...getDeviceProfile(), frame: next });
  useEffect(() => {
    const node = stage.current;
    const wheel = event => {
      const p = getDeviceProfile();
      if (!p?.avatar) return;
      event.preventDefault();
      saveDeviceProfile({ ...p, frame: { ...p.frame, zoom: p.frame.zoom - event.deltaY * 0.004 } });
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, []);
  const end = () => {
    if (drag.current?.next) save(drag.current.next);
    drag.current = null;
    show(null);
  };
  const style = { objectPosition: `${frame.x}% ${frame.y}%`, transformOrigin: `${frame.x}% ${frame.y}%`, transform: frame.zoom > 1 ? `scale(${frame.zoom})` : "" };
  return (
    <span className={s.avatar ? "avatar profile-dialog-avatar has-photo" : "avatar profile-dialog-avatar"} id="profileDialogAvatar" tabIndex="0" ref={stage}
      onPointerDown={event => {
        const p = getDeviceProfile();
        if (!p?.avatar) return;
        stage.current.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, frame: { ...p.frame } };
      }}
      onPointerMove={event => {
        const d = drag.current;
        if (!d || !stage.current.hasPointerCapture(event.pointerId)) return;
        const r = stage.current.getBoundingClientRect(), k = 100 / (r.width * d.frame.zoom);
        d.next = clampFrame({ ...d.frame, x: d.frame.x - (event.clientX - d.x) * k, y: d.frame.y - (event.clientY - d.y) * k });
        show(d.next);
      }}
      onPointerUp={end} onPointerCancel={end}
      onKeyDown={event => {
        const p = getDeviceProfile(), step = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[event.key];
        if (!p?.avatar || !step) return;
        event.preventDefault();
        saveDeviceProfile({ ...p, frame: { ...p.frame, x: p.frame.x + step[0], y: p.frame.y + step[1] } });
      }}>
      {s.avatar ? <img src={s.avatar} alt="" draggable={false} style={style} /> : s.hasName ? Array.from(s.name)[0].toLocaleUpperCase() : s.live ? BOOK : null}
    </span>
  );
}

function ZoomSlider({ s, onPreview }) {
  const input = useRef(null);
  useEffect(() => {
    const node = input.current;
    const commit = () => { const p = getDeviceProfile(); onPreview(null); saveDeviceProfile({ ...p, frame: { ...p.frame, zoom: Number(node.value) } }); };
    node.addEventListener("change", commit);
    return () => node.removeEventListener("change", commit);
  }, [onPreview]);
  useLayoutEffect(() => { if (input.current) input.current.value = String(s.fz); }, [s.fz]);
  return (
    <label className="profile-zoom-field" hidden={!s.avatar}>
      <span id="profileZoomLabel"><L zh="缩放" en="Zoom" de="Zoom">{"缩放"}</L></span>
      <input id="profilePhotoZoom" type="range" min="1" max="3" step="0.01" defaultValue="1" ref={input}
        aria-label={s.live ? pick(s.lang, "缩放头像", "Zoom photo", "Bild zoomen") : undefined}
        onInput={event => onPreview({ x: s.fx, y: s.fy, zoom: Number(event.target.value) })} />
    </label>
  );
}

export function ProfileDialog() {
  const s = { ...useShell(), live: dataReady() };
  const [draft, setDraft] = useState(null);
  const [zoomPreview, setZoomPreview] = useState(null);
  const choose = useRef(null), file = useRef(null);
  const preview = React.useCallback(frame => { setZoomPreview(frame); shellActions.previewAvatar(frame); }, []);
  const shown = zoomPreview ? { ...s, fx: zoomPreview.x, fy: zoomPreview.y, fz: zoomPreview.zoom } : s;
  const save = patch => saveDeviceProfile({ ...getDeviceProfile(), ...patch });
  const note = !s.live ? "" : s.cloud
    ? pick(s.lang, "名称和头像随云端同步，所有设备显示一样。拖动照片调整位置，滑块放大缩小。", "Name and photo sync through your cloud, so every device shows the same. Drag the photo to move it; use the slider to zoom.", "Name und Bild werden über deine Cloud synchronisiert. Ziehe das Bild zum Verschieben, der Regler zoomt.")
    : pick(s.lang, "名称和头像只保存在这台设备上，不会改动登录账户或同步的记录。拖动照片调整位置，滑块放大缩小。PNG、JPEG 或 WebP，最大 5 MB。", "Name and photo stay on this device; they do not change your sign-in or synced records. Drag the photo to move it; use the slider to zoom. PNG, JPEG or WebP, up to 5 MB.", "Name und Bild bleiben auf diesem Gerät; Anmeldung und synchronisierte Einträge bleiben unverändert. PNG, JPEG oder WebP, bis 5 MB.");
  return (
    <dialog id="profileDialog" className="settings-dialog profile-dialog" aria-labelledby="profileDialogTitle"
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <form method="dialog" className="settings-form">
        <header>
          <h2 id="profileDialogTitle"><L zh="你的空间" en="Your space" de="Dein Bereich">{"你的空间"}</L></h2>
          <button className="icon-button close-settings" type="submit" aria-label="关闭">{"×"}</button>
        </header>
        <div className="profile-editor-row">
          <ProfileStage s={shown} onPreview={preview} />
          {" "}
          <div className="profile-editor-actions">
            <button type="button" className="secondary-button" id="profileChoosePhoto" ref={choose} onClick={() => file.current.click()}>
              {s.live ? (s.avatar ? pick(s.lang, "更换头像", "Change photo", "Bild ändern") : pick(s.lang, "选择头像", "Choose photo", "Bild auswählen")) : "选择头像"}
            </button>
            {" "}
            <button type="button" className="text-button" id="profileRemovePhoto" hidden={s.live ? !s.avatar : undefined} onClick={() => {
              cancelProfileUpload();
              save({ avatar: "", frame: clampFrame() });
              choose.current.focus();
            }}>{s.live ? pick(s.lang, "移除", "Remove", "Entfernen") : "移除"}</button>
          </div>
        </div>
        {" "}
        <input id="profilePhotoFile" type="file" accept="image/png,image/jpeg,image/webp" hidden ref={file}
          onChange={event => void chooseProfilePhoto(event.target.files[0])} />
        {" "}
        <ZoomSlider s={s} onPreview={preview} />
        {" "}
        <label className="profile-name-field">
          <span id="profileNameLabel"><L zh="显示名称" en="Display name" de="Anzeigename">{"显示名称"}</L></span>
          <input id="profileDisplayName" type="text" maxLength="60" autoComplete="nickname"
            placeholder={s.live ? s.fallbackName : undefined}
            value={draft ?? (s.hasName ? s.name : "")}
            onChange={event => { setDraft(event.target.value); save({ name: event.target.value.trim().slice(0, 60) }); }}
            onBlur={() => setDraft(null)} />
        </label>
        {" "}
        <p className="profile-note" id="profileDeviceNote">{note}</p>
        <p className="profile-feedback" id="profileFeedback" role="status">{s.profileFeedback || ""}</p>
      </form>
    </dialog>
  );
}

export function ModeDialog() {
  const s = { ...useShell(), live: dataReady() };
  const opened = useViewTick("modeOpen");
  const [url, setUrl] = useState("");
  const [feedback, setFeedback] = useState("");
  const cloud = !s.cloud;
  useLayoutEffect(() => {
    if (!opened) return;
    try { setUrl(localStorage.getItem("life-ledger-cloud-url") || ""); } catch { setUrl(""); }
    setFeedback("");
  }, [opened]);
  const p = (zh, en, de) => (opened ? pick(s.lang, zh, en, de) : "");
  const guide = s.lang === "zh" ? "self-hosting.zh-CN.md" : "self-hosting.md";
  return (
    <dialog id="modeDialog" className="settings-dialog profile-dialog mode-dialog" aria-labelledby="modeDialogTitle">
      {/* Enter in the address field opens the edition instead of closing the dialog (M5-37). */}
      <form method="dialog" className="settings-form" id="modeForm" onSubmit={event => { if (event.nativeEvent.submitter?.value === "cancel") return; event.preventDefault(); document.querySelector("#modeGo")?.click(); }}>
        <header>
          <h2 id="modeDialogTitle">{opened ? (cloud ? pick(s.lang, "切换到同步模式", "Switch to sync mode", "Zum Sync-Modus wechseln") : pick(s.lang, "切换到本机模式", "Switch to local mode", "Zum lokalen Modus wechseln")) : "切换到同步模式"}</h2>
          <button className="icon-button close-settings" type="button" value="cancel" aria-label="关闭" onClick={() => document.querySelector("#modeDialog")?.close()}>{"×"}</button>
        </header>
        <p className="mode-intro" id="modeIntro">{cloud
          ? p("同步模式打开你自己部署的 Life Ledger：用邮箱验证码登录，手机、电脑和 Mac 应用看到同一份记录。", "Sync mode opens your own Life Ledger deployment: sign in with an email code and your phone, computer and Mac app share the same records.", "Der Sync-Modus öffnet deine eigene Life-Ledger-Bereitstellung: mit E-Mail-Code anmelden, Handy, Computer und Mac-App teilen dieselben Einträge.")
          : p("本机模式不连接云端，记录只保存在这台设备的浏览器里。", "Local mode does not use the cloud; records stay in this device's browser.", "Der lokale Modus nutzt keine Cloud; Einträge bleiben im Browser dieses Geräts.")}</p>
        {" "}
        <label className="profile-name-field" id="modeUrlField" hidden={opened ? !cloud : undefined}>
          <span id="modeUrlLabel"><L zh="你的云端地址" en="Your cloud address" de="Deine Cloud-Adresse">{"你的云端地址"}</L></span>
          <input id="modeUrl" type="url" inputMode="url" autoComplete="url" spellCheck="false" placeholder="https://your-life-ledger.pages.dev"
            value={url} onChange={event => setUrl(event.target.value)} />
        </label>
        {" "}
        <p className="profile-feedback" id="modeFeedback" role="status">{feedback}</p>
        <p className="mode-note" id="modeNote">{cloud
          ? p("记录不会自动带过去：先导出备份，打开同步版后在 设置 → 导入与导出 里导入。", "Records do not move by themselves: export a backup first, then import it in the sync edition under Settings → Import & export.", "Einträge wandern nicht von selbst: zuerst ein Backup exportieren, dann in der Sync-Version unter Einstellungen → Import & Export importieren.")
          : p("云端记录不会被删除。想在本机版继续用：先导出备份，打开本机版后导入。", "Your cloud records are not deleted. To continue locally: export a backup first, then import it in the local edition.", "Deine Cloud-Einträge bleiben erhalten. Lokal weitermachen: zuerst ein Backup exportieren, dann in der lokalen Version importieren.")}
          {opened && cloud ? <a href={`https://github.com/zubin-li/life-ledger-deep-review/blob/main/docs/${guide}`} target="_blank" rel="noopener">{pick(s.lang, " 还没有云端？看部署教程", " No cloud yet? Read the setup guide", " Noch keine Cloud? Zur Anleitung")}</a> : null}
        </p>
        <footer className="mode-actions">
          <button type="button" className="secondary-button" id="modeBackup" onClick={() => { document.querySelector("#modeDialog").close(); openBackupDialog(); }}>
            {opened ? pick(s.lang, "先导出备份", "Export a backup first", "Zuerst Backup exportieren") : "先导出备份"}
          </button>
          {" "}
          <button type="button" className="primary-button" id="modeGo" onClick={() => {
            if (openEdition(cloud, url) === false) setFeedback(pick(s.lang, "请输入以 https:// 开头的完整地址。", "Enter a full address starting with https://.", "Bitte eine vollständige Adresse mit https:// eingeben."));
          }}>
            {opened ? (cloud ? pick(s.lang, "打开同步版", "Open sync edition", "Sync-Version öffnen") : pick(s.lang, "打开本机版", "Open local edition", "Lokale Version öffnen")) : "打开同步版"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
