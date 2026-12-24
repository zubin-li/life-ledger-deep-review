// Moved from ui/legacy/26-profile-settings.js (the old public/app.js).
let coreProfile, PROFILE_KEY, validAvatar, profileFrame, coreNavigation, macUpdater;
// Sidebar profile (restored 10/27; first shipped in 858ede8, lost in the 10/18 revert): a display name and photo.
// Local edition: this device only. Sync edition (10/27): stored in the synced records, the same on every device.
// (function declarations + var: this block sits below the boot call, and applyLanguage reads the profile at boot)
// The profile dialog itself is ui/shell/SettingsDialogs.jsx; rules in core/profile.js.

let deviceProfileCache = null;
let profileUpload = 0;
let profileFeedbackText = "";

const readDeviceProfile = raw => coreProfile.readProfile(raw);

export function getDeviceProfile() {
  if (!deviceProfileCache) deviceProfileCache = readDeviceProfile(localStorage.getItem(PROFILE_KEY));
  if (cloudMode && state?.profile) return readDeviceProfile(state.profile);
  return deviceProfileCache;
}
export function adoptCloudProfile(remote, options = {}) {
  if (!cloudMode) return;
  const remoteProfile = remote?.profile ? readDeviceProfile(remote.profile) : null;
  const localProfile = state.profile ? readDeviceProfile(state.profile) : null;
  if (coreProfile.shouldAdoptCloudProfile(remoteProfile, localProfile)) {
    state.profile = cloneData(remoteProfile);
    saveState({ ...options, skipCloud: true, preserveUpdatedAt: true });
    return;
  }
  const local = deviceProfileCache || getDeviceProfile();
  if (!state.profile && (local.name || local.avatar)) { state.profile = cloneData(local); saveState(options); coreCloud.markSeedPending(); }
}
export function renderDeviceProfile() { window.LifeLedgerShell?.notify(); }
export function setProfileFeedback(text) { profileFeedbackText = text; renderDeviceProfile(); }
export function saveDeviceProfile(next) {
  next = { name: next.name || "", avatar: next.avatar || "", frame: profileFrame(next.frame), updatedAt: Date.now() };
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); }
  catch { setProfileFeedback(languageText("无法保存，请检查设备存储空间。", "Could not save. Check device storage.", "Speichern fehlgeschlagen. Gerätespeicher prüfen.")); return; }
  deviceProfileCache = next;
  if (cloudMode) { state.profile = cloneData(next); saveState(); }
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
    saveDeviceProfile({ ...getDeviceProfile(), avatar, frame: profileFrame() });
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
  window.addEventListener("storage", event => { if (event.key === PROFILE_KEY) { deviceProfileCache = readDeviceProfile(event.newValue); renderDeviceProfile(); } });
}

// Settings → quotes (user 10/27): automatic library, or your own list (one = always, several = daily rotation).
export function saveQuoteSettings(mode, text) {
  state.quoteSettings = { mode: mode === "custom" ? "custom" : "auto", items: parseCustomQuotes(text) };
  saveState();
  applyLanguage();
}

// Settings → page order: Today, Week, Horizon, Timeline, Insights, Money, Review; Habits stays last.

export function navOrder() { return coreNavigation.navOrder(coreNavigation.readSavedOrder(localStorage), NAV_PAGES, hostedCloudMode); }
export function demoNoticeFacts() {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return { demo: false, demoPreview: false, demoMessage: "", demoClear: "", demoReset: "" };
  const copy = api.demoNoticeCopy(currentLang);
  return { demo: true, demoPreview: previewName === api.DEMO_PREVIEW_ID, demoMessage: copy.message, demoClear: copy.clear, demoReset: copy.previewReset };
}
// What the React shell (ui/shell) shows from state still owned here.

export function renderNavOrderSettings() { window.LifeLedgerShell?.notify(); }
export function moveNavPage(id, step) {
  const order = coreNavigation.move(navOrder(), id, step);
  try { localStorage.setItem(coreNavigation.NAV_ORDER_KEY, JSON.stringify(order)); } catch {}
  notePrefChange();
  window.LifeLedgerShell.notify();
}

// Settings (user 10/22): appearance + font live here instead of the top bar; local data can be wiped to start fresh.
// The dialog is ui/shell/SettingsDialogs.jsx; these are the facts it shows and the work behind its buttons.
let settingsVersionText = "";

// Mac app: in-app updates (3.0.2+). The app also checks by itself at launch and once a day. (Android build: null.)

export function checkForUpdates() { macUpdater?.(); }
export function settingsFacts() {
  const macLocal = desktopMode === "tauri-local";
  return {
    canClear: (!hostedCloudMode && !macLocal) || macLocal,
    localBackup: Boolean(stateStorage.getItem(LOCAL_BACKUP_KEY)),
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
  themeChoice = value;
  localStorage.setItem(THEME_KEY, themeChoice);
  applyTheme();
}
// Font mode (user 10/22): Apple system fonts by default; rounded and serif as calm alternatives.
export function setFontChoice(font) {
  localStorage.setItem("life-ledger-font", font);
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
  if (desktopMode === "tauri-local") { loadMacSample(); return; }
  localStorage.removeItem(demoDismissedStorageKey());
  stateStorage.removeItem(STORAGE_KEY);
  reloadAfterSave();
}
export async function restoreLocalRecords() {
  let backup;
  try { backup = JSON.parse(stateStorage.getItem(LOCAL_BACKUP_KEY) || "null"); } catch { backup = null; }
  if (!backup?.keys) return;
  if (!(await appConfirm(languageText("用之前的记录替换当前的示例数据？", "Replace the sample data with your earlier records?", "Beispieldaten durch deine früheren Einträge ersetzen?")))) return;
  if (desktopMode === "tauri-local") { removeLocalKeys(); await removeDemoWallPhotos(); } else wipeLocalRecords();
  Object.entries(backup.keys).forEach(([key, value]) => stateStorage.setItem(key, value));
  localStorage.setItem(demoDismissedStorageKey(), "1"); // never re-seed over restored records
  stateStorage.removeItem(LOCAL_BACKUP_KEY);
  reloadAfterSave();
}
export async function clearLocalRecords() {
  if (!(await appConfirm(languageText(
    "确定清除这台设备上的全部记录？此操作不能撤销。需要的话先用「导入与导出」备份。",
    "Clear every record on this device? This cannot be undone. Export a backup first if you need one.",
    "Alle Einträge auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen. Bei Bedarf vorher sichern.")))) return;
  lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).forEach(key => stateStorage.removeItem(key));
  localStorage.setItem(demoDismissedStorageKey(), "1"); // start blank: never re-seed the sample
  localStorage.setItem(LOCAL_EDITION_KEY, "wipe");      // photos are removed on the next boot, see maybeApplyDemoWorkspace
  reloadAfterSave();
}
export function initSettingsDialog() {
  const version = document.getElementById("lifeLedgerScripts")?.dataset.ui?.split("v=")[1];
  if (version) settingsVersionText = `Life Ledger ${version}`;
  // In the Mac app the line names the app's own version too (3.0 = the Mac app with the sync edition).
  void window.__TAURI__?.app?.getVersion?.().then(mac => {
    settingsVersionText = `Life Ledger for Mac ${mac} · ${languageText("页面", "page", "Seite")} ${version}`;
    window.LifeLedgerShell.notify();
  }).catch(() => {});
}

// Mac app: the sample is only ever loaded on request, never over real records (hasMeaningfulUserData guards the offer).
// Whatever this window held goes into the same restorable backup key the web edition uses.
export async function loadMacSample() {
  const api = demoWorkspaceApi();
  if (!api || api.hasMeaningfulUserData(state)) return;
  if (!(await appConfirm(languageText("载入三个月的虚构示例？之后可以在「设置」里换回现在的内容。",
    "Load the fictional three-month sample? You can switch back in Settings.",
    "Das erfundene Drei-Monats-Beispiel laden? In den Einstellungen kannst du zurückwechseln.")))) return;
  const saved = Object.fromEntries(lifeLedgerStorageKeys()
    .filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).map(key => [key, stateStorage.getItem(key)]));
  try { stateStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify({ savedAt: new Date().toISOString(), keys: saved })); }
  catch { return; }
  removeLocalKeys();
  const demoAnchor = api.demoSeedAnchor?.(new Date()) ?? new Date();
  const demoState = api.buildDemoWorkspace({ now: demoAnchor, lang: currentLang, seedHabits: cloneData(seed.habits) });
  if (window.LifeLedgerLedger?.buildDemoSample) {
    demoState.ledger = window.LifeLedgerLedger.buildDemoSample({
      now: demoAnchor,
      realToday: isoDate(new Date()),
      lang: currentLang,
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
  state = { ...cloneData(seed), ...demoState };
  saveState();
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
  localStorage.setItem(coreProfile.CLOUD_URL_KEY, url.origin + url.pathname);
  location.assign(url.href);
  return true;
}

// Cloud edition (user 10/28): the Today layout, weather city and similar view choices travel with the records,
// so the browser, the phone and the Mac app look the same. Local edition: they stay on the device as before.
// Stored as the raw localStorage strings under state.prefs; theme, font and language stay per device.
export function syncedPrefKeys() { return [...coreProfile.SYNCED_PREF_KEYS]; }
export function localPrefs({ seed = false } = {}) {
  const prefs = {};
  for (const key of syncedPrefKeys()) {
    const value = localStorage.getItem(key);
    if (value == null) continue;
    // Never share an untouched default layout as if it were a choice.
    if (seed && key === "life-ledger-web-today-cards-v4" && window.LifeLedgerTodayCards?.isDefault?.() !== false) continue;
    prefs[key] = value;
  }
  return prefs;
}
export function notePrefChange() {
  if (!cloudMode || typeof state === "undefined") return;
  state.prefs = localPrefs();
  saveState();
}
export function applyCloudPrefs(options = {}) {
  if (!cloudMode) return;
  window.LifeLedgerCloudPulled = true;
  window.LifeLedgerTodayWidgets?.syncWalls?.();
  const remote = state.prefs;
  if (!remote || typeof remote !== "object") {
    // First device after the update: share only what the user actually chose here. The browser is the reference
    // (user 10/28), so the Mac app never seeds: it waits for the browser's choices.
    if (window.__TAURI__) return;
    const seed = localPrefs({ seed: true });
    if (Object.keys(seed).length) { state.prefs = seed; saveState(options); coreCloud.markSeedPending(); }
    return;
  }
  let changed = false;
  for (const key of syncedPrefKeys()) {
    if (typeof remote[key] === "string" && localStorage.getItem(key) !== remote[key]) {
      try { localStorage.setItem(key, remote[key]); changed = true; } catch {}
    }
  }
  if (!changed) return;
  calendarViewMode = localStorage.getItem(CALENDAR_VIEW_KEY) === "heatmap" ? "heatmap" : "mood";
  window.LifeLedgerShell.reload();
  window.LifeLedgerTodayCards?.reload?.();
  window.LifeLedgerTodayWidgets?.reload?.();
  renderAll();
}

export function init() {
  coreProfile = LifeLedgerCore.profile;
  PROFILE_KEY = coreProfile.PROFILE_KEY;
  ({ validAvatar, profileFrame } = LifeLedgerCore.preferences);
  coreNavigation = LifeLedgerCore.navigation;
  window.LifeLedgerShellFacts = () => {
    const profile = getDeviceProfile(), quote = quoteFor(1), order = navOrder();
    return {
      lang: currentLang, hosted: hostedCloudMode, cloudbase: cloudProvider === "cloudbase",
      name: profile.name || (demoWorkspaceApi()?.isDemoActive(state) ? languageText("于朦胧", "Alan", "Alan") : tr("profileName")),
      hasName: Boolean(profile.name), avatar: profile.avatar, fx: profile.frame.x, fy: profile.frame.y, fz: profile.frame.zoom,
      fallbackName: demoWorkspaceApi()?.isDemoActive(state) ? languageText("于朦胧", "Alan", "Alan") : tr("profileName"), profileFeedback: profileFeedbackText,
      cloud: cloudMode, theme: themeChoice, font: currentFont(), ...settingsFacts(),
      quoteText: quote.text, quoteSource: quote.source || "", saveMode: lastSaveMode, saveText: profileSaveModeText(),
      order: order.join(), tabs: coreNavigation.phoneTabs(coreNavigation.readSavedOrder(localStorage), order).join(),
      saveBadge: lastSaveText, saveTitle: saveModeTitle(), year: cursor.getFullYear(), month: cursor.getMonth(),
      ...demoNoticeFacts(),
    };
  };
  macUpdater = !__LL_OFFLINE__ && window.__TAURI__?.core?.invoke ? () => { void window.__TAURI__.core.invoke("check_for_updates").catch(() => {}); } : null;
  window.LifeLedgerLoadMacSample = () => { if (desktopMode === "tauri-local") loadMacSample(); };
  window.LifeLedgerPrefs = { keys: syncedPrefKeys, changed: () => notePrefChange() };
}
// Bare-name access from the other page modules and classic scripts (see ui/app/index.js).
export const functions = { getDeviceProfile, adoptCloudProfile, renderDeviceProfile, setProfileFeedback, saveDeviceProfile, cancelProfileUpload, chooseProfilePhoto, openProfileDialog, initDeviceProfile, saveQuoteSettings, navOrder, demoNoticeFacts, renderNavOrderSettings, moveNavPage, checkForUpdates, settingsFacts, currentFont, setThemeChoice, setFontChoice, openSettingsDialog, loadSampleWorkspace, restoreLocalRecords, clearLocalRecords, initSettingsDialog, loadMacSample, openModeSwitch, openEdition, syncedPrefKeys, localPrefs, notePrefChange, applyCloudPrefs, readDeviceProfile };
export const variables = {
  coreProfile: [() => coreProfile, value => { coreProfile = value; }],
  PROFILE_KEY: [() => PROFILE_KEY, value => { PROFILE_KEY = value; }],
  validAvatar: [() => validAvatar, value => { validAvatar = value; }],
  profileFrame: [() => profileFrame, value => { profileFrame = value; }],
  coreNavigation: [() => coreNavigation, value => { coreNavigation = value; }],
  macUpdater: [() => macUpdater, value => { macUpdater = value; }],
  deviceProfileCache: [() => deviceProfileCache, value => { deviceProfileCache = value; }],
  profileUpload: [() => profileUpload, value => { profileUpload = value; }],
  profileFeedbackText: [() => profileFeedbackText, value => { profileFeedbackText = value; }],
  settingsVersionText: [() => settingsVersionText, value => { settingsVersionText = value; }]
};
