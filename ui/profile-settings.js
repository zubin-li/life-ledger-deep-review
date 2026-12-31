// Moved from ui/legacy/26-profile-settings.js (the old public/app.js). Records are read with readData() and
// written with updateData() (the data API); device choices with the data core's device prefs.
import { pageState } from "./page.js";
import { readData, updateData } from "./data-store.js";
import { saveModeTitle, saveStatus, profileSaveModeText } from "./data-bridge.js";
import { tr, languageText } from "./i18n.js";
import { demoWorkspaceApi, demoDismissedStorageKey, endSample, isDemoWorkspaceActive, markSample, sampleLooksUnchanged } from "./demo.js";
import { quoteFor, applyFont, applyTheme, applyLanguage, parseCustomQuotes } from "./page-language.js";
import { renderAll, pulseModalDialog } from "./page-render.js";
import { $, reloadAfterSave, removeLocalKeys, lifeLedgerStorageKeys, wipeLocalRecords, removeDemoWallPhotos } from "./runtime.js";
import { isoDate } from "../core/model.js";
import { showToast } from "./toast-store.js";
const setPref = (key, value) => window.LifeLedgerCore.devicePrefs.setPref(key, value);
let coreProfile, validAvatar, coreNavigation, macUpdater;
// Sidebar profile (restored 10/27; first shipped in 858ede8, lost in the 10/18 revert): a display name and photo.
// Local edition: this device only. Sync edition (10/27): stored in the synced records, the same on every device.
// (function declarations + var: this block sits below the boot call, and applyLanguage reads the profile at boot)
// The profile dialog itself is ui/shell/SettingsDialogs.jsx; rules in core/profile.js.

pageState.deviceProfileCache = null;
let profileUpload = 0;
let profileFeedbackText = "";

export const readDeviceProfile = raw => coreProfile.readProfile(raw);

export function getDeviceProfile() {
  if (!pageState.deviceProfileCache) pageState.deviceProfileCache = readDeviceProfile(localStorage.getItem(pageState.PROFILE_KEY));
  if (pageState.cloudMode && readData()?.profile) return readDeviceProfile(readData().profile);
  return pageState.deviceProfileCache;
}
export function adoptCloudProfile(remote, options = {}) {
  if (!pageState.cloudMode) return;
  const remoteProfile = remote?.profile ? readDeviceProfile(remote.profile) : null;
  const localProfile = readData().profile ? readDeviceProfile(readData().profile) : null;
  if (coreProfile.shouldAdoptCloudProfile(remoteProfile, localProfile)) {
    updateData(records => { records.profile = pageState.cloneData(remoteProfile); }, { ...options, skipCloud: true, preserveUpdatedAt: true });
    return;
  }
  const local = pageState.deviceProfileCache || getDeviceProfile();
  if (!readData().profile && (local.name || local.avatar)) { updateData(records => { records.profile = pageState.cloneData(local); }, options); pageState.coreCloud.markSeedPending(); }
}
export function renderDeviceProfile() { window.LifeLedgerShell?.notify(); }
export function setProfileFeedback(text) { profileFeedbackText = text; renderDeviceProfile(); }
export function saveDeviceProfile(next) {
  next = { name: next.name || "", avatar: next.avatar || "", frame: pageState.profileFrame(next.frame), updatedAt: Date.now() };
  if (!setPref(pageState.PROFILE_KEY, JSON.stringify(next))) {
    setProfileFeedback(languageText("无法保存，请检查设备存储空间。", "Could not save. Check device storage.", "Speichern fehlgeschlagen. Gerätespeicher prüfen."));
    return;
  }
  pageState.deviceProfileCache = next;
  if (pageState.cloudMode) updateData(records => { records.profile = pageState.cloneData(next); });
  renderDeviceProfile();
}
export function cancelProfileUpload() { ++profileUpload; }
export async function chooseProfilePhoto(file) {
  const current = ++profileUpload;
  setProfileFeedback("");
  if (!file) return;
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    setProfileFeedback(languageText("请选择不超过 5 MB 的 PNG、JPEG 或 WebP 图片。", "Choose a PNG, JPEG or WebP image up to 5 MB.", "Bitte PNG, JPEG oder WebP bis 5 MB auswählen.")); return;
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    if (current !== profileUpload) return;
    if (img.naturalWidth * img.naturalHeight > 25000000) throw new Error("image too large");
    const scale = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas"); canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d"); ctx.fillStyle = "#e4edf4"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let avatar = canvas.toDataURL("image/jpeg", 0.82);
    if (!validAvatar(avatar)) avatar = canvas.toDataURL("image/jpeg", 0.6);
    if (!validAvatar(avatar)) throw new Error("invalid image");
    saveDeviceProfile({ ...getDeviceProfile(), avatar, frame: pageState.profileFrame() });
  } catch {
    if (current === profileUpload) setProfileFeedback(languageText("图片无法读取，原头像已保留。请换一张较小的图片。", "Could not read this image. Your previous photo is unchanged. Try a smaller image.", "Bild nicht lesbar. Das bisherige Bild bleibt. Bitte ein kleineres Bild wählen."));
  } finally { URL.revokeObjectURL(url); if ($("#profilePhotoFile")) $("#profilePhotoFile").value = ""; }
}
export function openProfileDialog() {
  profileFeedbackText = "";
  renderDeviceProfile();
  $("#profileDialog").showModal();
}
export function initDeviceProfile() {
  window.addEventListener("storage", event => { if (event.key === pageState.PROFILE_KEY) { pageState.deviceProfileCache = readDeviceProfile(event.newValue); renderDeviceProfile(); } });
}

// Settings → quotes (user 10/27): automatic library, or your own list (one = always, several = daily rotation).
export function saveQuoteSettings(mode, text) {
  updateData(records => { records.quoteSettings = { mode: mode === "custom" ? "custom" : "auto", items: parseCustomQuotes(text) }; });
  applyLanguage();
}

// Settings → page order: Today, Week, Horizon, Timeline, Insights, Money, Review; Habits stays last.

export function navOrder() { return coreNavigation.navOrder(coreNavigation.readSavedOrder(localStorage), pageState.NAV_PAGES, pageState.hostedCloudMode); }
export function demoNoticeFacts() {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(readData())) return { demo: false, demoUnchanged: false, demoPreview: false, demoMessage: "", demoClear: "", demoReset: "" };
  const copy = api.demoNoticeCopy(pageState.currentLang);
  const unchanged = sampleLooksUnchanged();
  return { demo: true, demoUnchanged: unchanged, demoPreview: pageState.previewName === api.DEMO_PREVIEW_ID, demoMessage: unchanged ? copy.message : copy.changed, demoClear: copy.clear, demoReset: copy.previewReset };
}
// What the React shell (ui/shell) shows from state still owned here.

export function renderNavOrderSettings() { window.LifeLedgerShell?.notify(); }
export function moveNavPage(id, step) {
  const order = coreNavigation.move(navOrder(), id, step);
  setPref(coreNavigation.NAV_ORDER_KEY, JSON.stringify(order));
  window.LifeLedgerShell.notify();
}

// Settings (user 10/22): appearance + font live here instead of the top bar; local data can be wiped to start fresh.
// The dialog is ui/shell/SettingsDialogs.jsx; these are the facts it shows and the work behind its buttons.
let settingsVersionText = "";

// Mac app: in-app updates (3.0.2+). The app also checks by itself at launch and once a day. (Android build: null.)

export function checkForUpdates() { macUpdater?.(); }
export function settingsFacts() {
  const macLocal = pageState.desktopMode === "tauri-local";
  return {
    canClear: (!pageState.hostedCloudMode && !macLocal) || macLocal,
    localBackup: Boolean(pageState.stateStorage.getItem(pageState.LOCAL_BACKUP_KEY)),
    version: settingsVersionText,
    canUpdate: Boolean(macUpdater),
    mac: Boolean(window.__TAURI__?.core?.invoke) && document.documentElement.classList.contains("ll-mac"),
  };
}
export function currentFont() {
  const font = localStorage.getItem("life-ledger-font");
  return ["rounded", "serif"].includes(font) ? font : "system";
}
export function setThemeChoice(value) {
  pageState.themeChoice = value;
  setPref(pageState.THEME_KEY, pageState.themeChoice);
  applyTheme();
}
// Font mode (user 10/22): Apple system fonts by default; rounded and serif as calm alternatives.
export function setFontChoice(font) {
  setPref("life-ledger-font", font);
  applyFont();
  showToast(languageText("字体已切换", "Font changed", "Schrift geändert"));
}
export function openSettingsDialog() {
  const dialog = $("#settingsDialog");
  window.LifeLedgerViews.render("settingsOpen");
  window.LifeLedgerShell.notify();
  pulseModalDialog(dialog);
  dialog.showModal();
}
export function loadSampleWorkspace() {
  if (pageState.desktopMode === "tauri-local" && pageState.previewName !== "demo-showcase-v1") { loadMacSample(); return; }
  localStorage.removeItem(demoDismissedStorageKey());
  pageState.stateStorage.removeItem(pageState.STORAGE_KEY);
  reloadAfterSave();
}
export async function restoreLocalRecords() {
  if (pageState.previewName === "demo-showcase-v1") return;
  let backup;
  try { backup = JSON.parse(pageState.stateStorage.getItem(pageState.LOCAL_BACKUP_KEY) || "null"); } catch { backup = null; }
  if (!backup?.keys) return;
  if (!(await window.appConfirm(languageText("用之前的记录替换当前记录？当前记录会保留为本机恢复副本，照片不会删除。", "Replace current records with earlier records? A local recovery copy will be kept; photos will be preserved.", "Aktuelle Einträge durch frühere ersetzen? Eine lokale Wiederherstellungskopie bleibt erhalten; Fotos bleiben bestehen.")))) return;
  await pageState.coreStore.restoreEarlierRecords({ backupKey: pageState.LOCAL_BACKUP_KEY, safetyKey: pageState.RESTORE_SAFETY_KEY, keys: backup.keys });
  void endSample(); // no waiting: a save before the restart would write the old records back
  reloadAfterSave();
}
export async function clearLocalRecords() {
  const sample = isDemoWorkspaceActive() ? languageText("示例自带的照片会一并删除。", "The sample's own pictures are removed too. ", "Die Bilder des Beispiels werden mit entfernt. ") : "";
  if (!(await window.appConfirm(languageText(
    `清除本机记录？照片墙媒体不在备份中，将保留在本机；${sample}其它记录请先备份。此操作不能撤销。`,
    `Clear local records? Wall media is not included in backups and will stay on this device. ${sample}Back up other records first. This cannot be undone.`,
    `Lokale Einträge löschen? Wandmedien sind nicht in Backups enthalten und bleiben auf diesem Gerät. ${sample}Andere Einträge vorher sichern. Nicht rückgängig zu machen.`)))) return;
  await endSample({ undoable: false });
  if (pageState.previewName === "demo-showcase-v1") {
    pageState.stateStorage.removeItem(pageState.STORAGE_KEY);
    pageState.stateStorage.removeItem(pageState.RESTORE_SAFETY_KEY);
    localStorage.removeItem("life-ledger-focus-active-demo-showcase-v1");
    reloadAfterSave();
    return;
  }
  // An explicit clear also takes the earlier-records copy and the name/photo with it; nothing personal stays (M2-26).
  // The AI service key, address, model and auto-tidy consent on this device go too (M4-17).
  [...lifeLedgerStorageKeys().filter(key => (key.startsWith("life-ledger") || key.startsWith("ll-device-")) && !pageState.KEEP_ON_CLEAR.has(key)), pageState.LOCAL_BACKUP_KEY, pageState.PROFILE_KEY]
    .filter(Boolean).forEach(key => pageState.stateStorage.removeItem(key));
  setPref(demoDismissedStorageKey(), "1"); // start blank: never re-seed the sample
  setPref(pageState.LOCAL_EDITION_KEY, "records-cleared");      // photos are removed on the next boot, see maybeApplyDemoWorkspace
  reloadAfterSave();
}
export function initSettingsDialog() {
  const version = document.getElementById("lifeLedgerScripts")?.dataset.ui?.split("v=")[1];
  if (version) settingsVersionText = `Life Ledger ${version}`;
  // In the Mac app the line names the app's own version too (3.0 = the Mac app with the sync edition).
  // Android has its own version line; the wording is the owner's (#86).
  void window.__TAURI__?.app?.getVersion?.().then(app => {
    settingsVersionText = pageState.androidNativeBackup
      ? `Android ${app.split(".", 2).join(".")} (android-v${app})`
      : `Life Ledger for Mac ${app} · ${languageText("页面", "page", "Seite")} ${version}`;
    window.LifeLedgerShell.notify();
  }).catch(() => {});
}

// Mac app: the sample is only ever loaded on request, never over real records (hasMeaningfulUserData guards the offer).
// Whatever this window held goes into the same restorable backup key the web edition uses.
export async function loadMacSample() {
  const api = demoWorkspaceApi();
  if (!api || api.hasMeaningfulUserData(readData())) return;
  if (!(await window.appConfirm(languageText("载入三个月的虚构示例？之后可以在「设置」里换回现在的内容。",
    "Load the fictional three-month sample? You can switch back in Settings.",
    "Das erfundene Drei-Monats-Beispiel laden? In den Einstellungen kannst du zurückwechseln.")))) return;
  const saved = Object.fromEntries(lifeLedgerStorageKeys()
    .filter(key => key.startsWith("life-ledger") && !pageState.KEEP_ON_CLEAR.has(key)).map(key => [key, pageState.stateStorage.getItem(key)]));
  try { pageState.stateStorage.setItem(pageState.LOCAL_BACKUP_KEY, JSON.stringify({ savedAt: new Date().toISOString(), keys: saved })); }
  catch { return; }
  removeLocalKeys();
  const demoAnchor = api.demoSeedAnchor?.(new Date()) ?? new Date();
  const demoState = api.buildDemoWorkspace({ now: demoAnchor, lang: pageState.currentLang, seedHabits: pageState.cloneData(pageState.seed.habits) });
  if (window.LifeLedgerLedger?.buildDemoSample) {
    demoState.ledger = window.LifeLedgerLedger.buildDemoSample({
      now: demoAnchor,
      realToday: isoDate(new Date()),
      lang: pageState.currentLang,
      contentSeed: demoState.meta?.demo?.contentSeed,
    });
    const habitIds = (demoState.habits || []).map(h => h.id);
    window.LifeLedgerLedger.alignDemoMoodWithSpend?.(demoState.logs, demoState.ledger, demoAnchor);
    window.LifeLedgerLedger.alignDemoMoodWithBudgetOverspend?.(demoState.logs, demoState.ledger, demoAnchor);
    window.LifeLedgerLedger.alignDemoHabitCompletionWithSpend?.(demoState.logs, demoState.ledger, habitIds, demoAnchor);
    demoState.focusSessions = window.LifeLedgerLedger.alignDemoFocusWithSpend?.(
      demoState.focusSessions,
      demoState.ledger,
      demoAnchor,
    ) ?? demoState.focusSessions;
  }
  pageState.coreStore.replaceState(markSample({ ...pageState.cloneData(pageState.seed), ...demoState }));
  pageState.coreStore.save();
  reloadAfterSave();
}

// Settings → switch between the local edition and the sync edition (user 10/28: easy for people upgrading).
// Mac app: back to its launcher (local or your own cloud). Browser: open the other edition; records do not move
// by themselves, so the dialog offers a backup first and says how to bring them over.
// Mac app: back to its launcher. Browser: the dialog (ui/shell/SettingsDialogs.jsx) explains and asks for the address.
export function openModeSwitch() {
  $("#settingsDialog").close();
  if (settingsFacts().mac) { void window.__TAURI__.core.invoke("switch_workspace").catch(() => {}); return; }
  window.LifeLedgerViews.render("modeOpen");
  $("#modeDialog").showModal();
}
// Opens the other edition; false when the typed cloud address is not usable.
export function openEdition(toCloud, address) {
  if (!toCloud) { location.assign("https://zubin-li.github.io/life-ledger-deep-review/?mode=local"); return true; }
  const url = coreProfile.cloudEditionUrl(address);
  if (!url) return false;
  setPref(coreProfile.CLOUD_URL_KEY, url.origin + url.pathname);
  location.assign(url.href);
  return true;
}

// Cloud edition (user 10/28): the Today layout, weather city and similar view choices travel with the records,
// so the browser, the phone and the Mac app look the same. Local edition: they stay on the device as before.
// Stored as the raw localStorage strings in the records' prefs; theme, font and language stay per device.
export function syncedPrefKeys() { return [...coreProfile.SYNCED_PREF_KEYS]; }
export function localPrefs({ seed = false } = {}) {
  return window.LifeLedgerCore.devicePrefs.sharedPrefs({ seed, defaultLayout: window.LifeLedgerTodayCards?.isDefault?.() !== false });
}
export function notePrefChange() { window.LifeLedgerCore.devicePrefs.notePrefChange(); }
export function applyCloudPrefs(options = {}) {
  if (!pageState.cloudMode) return;
  window.LifeLedgerCloudPulled = true;
  window.LifeLedgerTodayWidgets?.syncWalls?.();
  const remote = readData().prefs;
  if (!remote || typeof remote !== "object") {
    // First device after the update: share only what the user actually chose here. The browser is the reference
    // (user 10/28), so the Mac app never seeds: it waits for the browser's choices.
    if (window.__TAURI__) return;
    const seed = localPrefs({ seed: true });
    if (Object.keys(seed).length) { updateData(records => { records.prefs = seed; }, options); pageState.coreCloud.markSeedPending(); }
    return;
  }
  if (!window.LifeLedgerCore.devicePrefs.adoptRemotePrefs(remote)) return;
  pageState.calendarViewMode = localStorage.getItem(pageState.CALENDAR_VIEW_KEY) === "heatmap" ? "heatmap" : "mood";
  window.LifeLedgerShell.reload();
  window.LifeLedgerTodayCards?.reload?.();
  window.LifeLedgerTodayWidgets?.reload?.();
  renderAll();
}

export function init() {
  coreProfile = window.LifeLedgerCore.profile;
  pageState.PROFILE_KEY = coreProfile.PROFILE_KEY;
  ({ validAvatar, profileFrame: pageState.profileFrame } = window.LifeLedgerCore.preferences);
  coreNavigation = window.LifeLedgerCore.navigation;
  window.LifeLedgerShellFacts = () => {
    const profile = getDeviceProfile(), quote = quoteFor(1), order = navOrder();
    return {
      lang: pageState.currentLang, hosted: pageState.hostedCloudMode, cloudbase: pageState.cloudProvider === "cloudbase",
      name: profile.name || (demoWorkspaceApi()?.isDemoActive(readData()) ? languageText("于朦胧", "Alan", "Alan") : tr("profileName")),
      hasName: Boolean(profile.name), avatar: profile.avatar, fx: profile.frame.x, fy: profile.frame.y, fz: profile.frame.zoom,
      fallbackName: demoWorkspaceApi()?.isDemoActive(readData()) ? languageText("于朦胧", "Alan", "Alan") : tr("profileName"), profileFeedback: profileFeedbackText,
      cloud: pageState.cloudMode, theme: pageState.themeChoice, font: currentFont(), ...settingsFacts(),
      quoteText: quote.text, quoteSource: quote.source || "", saveMode: saveStatus().mode, saveText: profileSaveModeText(),
      order: order.join(), tabs: coreNavigation.phoneTabs(coreNavigation.readSavedOrder(localStorage), order).join(),
      saveBadge: saveStatus().text, saveTitle: saveModeTitle(), year: pageState.cursor.getFullYear(), month: pageState.cursor.getMonth(),
      ...demoNoticeFacts(),
    };
  };
  macUpdater = !__LL_OFFLINE__ && window.__TAURI__?.core?.invoke ? () => { void window.__TAURI__.core.invoke("check_for_updates").catch(() => {}); } : null;
  window.LifeLedgerLoadMacSample = () => { if (pageState.desktopMode === "tauri-local") loadMacSample(); };
  window.LifeLedgerPrefs = { keys: syncedPrefKeys, changed: () => notePrefChange() };
}
