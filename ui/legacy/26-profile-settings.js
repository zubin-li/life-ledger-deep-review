
// Sidebar profile (restored 10/27; first shipped in 858ede8, lost in the 10/18 revert): a display name and photo.
// Local edition: this device only. Sync edition (10/27): stored in the synced records, the same on every device.
// (function declarations + var: this block sits below the boot call, and applyLanguage reads the profile at boot)
// The profile dialog itself is ui/shell/SettingsDialogs.jsx; rules in core/profile.js.
const coreProfile = LifeLedgerCore.profile;
var PROFILE_KEY = coreProfile.PROFILE_KEY, deviceProfileCache = null, profileUpload = 0, profileFeedbackText = "";
const { validAvatar, profileFrame } = LifeLedgerCore.preferences;
const readDeviceProfile = raw => coreProfile.readProfile(raw);
function getDeviceProfile() {
  if (!deviceProfileCache) deviceProfileCache = readDeviceProfile(localStorage.getItem(PROFILE_KEY));
  if (cloudMode && state?.profile) return readDeviceProfile(state.profile);
  return deviceProfileCache;
}
function adoptCloudProfile(remote, options = {}) {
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
function renderDeviceProfile() { window.LifeLedgerShell?.notify(); }
function setProfileFeedback(text) { profileFeedbackText = text; renderDeviceProfile(); }
function saveDeviceProfile(next) {
  next = { name: next.name || "", avatar: next.avatar || "", frame: profileFrame(next.frame), updatedAt: Date.now() };
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); }
  catch { setProfileFeedback(languageText("无法保存，请检查设备存储空间。", "Could not save. Check device storage.", "Speichern fehlgeschlagen. Gerätespeicher prüfen.")); return; }
  deviceProfileCache = next;
  if (cloudMode) { state.profile = cloneData(next); saveState(); }
  renderDeviceProfile();
}
function cancelProfileUpload() { ++profileUpload; }
async function chooseProfilePhoto(file) {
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
function openProfileDialog() {
  profileFeedbackText = "";
  renderDeviceProfile();
  $("#profileDialog").showModal();
}
function initDeviceProfile() {
  window.addEventListener("storage", event => { if (event.key === PROFILE_KEY) { deviceProfileCache = readDeviceProfile(event.newValue); renderDeviceProfile(); } });
}

// Settings → quotes (user 10/27): automatic library, or your own list (one = always, several = daily rotation).
function saveQuoteSettings(mode, text) {
  state.quoteSettings = { mode: mode === "custom" ? "custom" : "auto", items: parseCustomQuotes(text) };
  saveState();
  applyLanguage();
}

// Settings → page order: Today, Week, Horizon, Timeline, Insights, Money, Review; Habits stays last.
const coreNavigation = LifeLedgerCore.navigation;
function navOrder() { return coreNavigation.navOrder(coreNavigation.readSavedOrder(localStorage), NAV_PAGES, hostedCloudMode); }
function demoNoticeFacts() {
  const api = demoWorkspaceApi();
  if (!api?.isDemoActive(state)) return { demo: false, demoPreview: false, demoMessage: "", demoClear: "", demoReset: "" };
  const copy = api.demoNoticeCopy(currentLang);
  return { demo: true, demoPreview: previewName === api.DEMO_PREVIEW_ID, demoMessage: copy.message, demoClear: copy.clear, demoReset: copy.previewReset };
}
// What the React shell (ui/shell) shows from state still owned here.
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
function renderNavOrderSettings() { window.LifeLedgerShell?.notify(); }
function moveNavPage(id, step) {
  const order = coreNavigation.move(navOrder(), id, step);
  try { localStorage.setItem(coreNavigation.NAV_ORDER_KEY, JSON.stringify(order)); } catch {}
  notePrefChange();
  window.LifeLedgerShell.notify();
}

// Daily review (user 10/27): dictation in every edition, and a larger pop-out to read and write the whole entry.
function dictateInto(field, button) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!field || field.disabled) return;
  if (voiceReflection) { voiceReflection.setContext({ date: isoDate(new Date()), isToday: true, disabled: false }); voiceReflection.open(); voiceTarget = text => appendToField(field, text); return; }
  if (!Speech) { showToast(languageText("这个浏览器不支持语音输入，可用 Safari 或 Chrome", "This browser has no dictation — try Safari or Chrome", "Dieser Browser kann nicht diktieren — Safari oder Chrome versuchen")); return; }
  if (button.recognition) { button.recognition.stop(); return; }
  const recognition = new Speech();
  recognition.lang = { zh: "zh-CN", de: "de-DE" }[currentLang] || "en-US";
  recognition.interimResults = false;
  recognition.continuous = true;
  recognition.onresult = event => { const text = [...event.results].slice(event.resultIndex).filter(r => r.isFinal).map(r => r[0].transcript).join(""); if (text.trim()) appendToField(field, text); };
  recognition.onerror = event => { if (event.error !== "aborted") showToast(languageText("没有听清，请再试一次", "Didn't catch that — try again", "Nicht verstanden — bitte noch einmal")); };
  recognition.onend = () => { button.recognition = null; button.classList.remove("is-listening"); };
  button.recognition = recognition;
  recognition.start();
  button.classList.add("is-listening");
}
function initJournalTools() {
  const note = $("#homeDayNote"), dialog = $("#journalPopout"), big = $("#journalPopoutText");
  const dictate = $("#journalDictate");
  if (!note || !dialog) return;
  const label = () => {
    const d = languageText("语音记录", "Dictate", "Diktieren"), o = languageText("展开查看全文", "Open larger", "Größer öffnen");
    [dictate, $("#journalPopoutDictate")].forEach(b => { b?.setAttribute("aria-label", d); b?.setAttribute("title", d); });
    $("#journalPopoutButton")?.setAttribute("aria-label", o); $("#journalPopoutButton")?.setAttribute("title", o);
  };
  label();
  // the hosted voice button (transcribe + refine) stays; the plain mic covers local and offline use
  if (!$("#voiceReflectionButton")?.hidden) dictate.hidden = true;
  dictate.addEventListener("click", () => dictateInto(note, dictate));
  $("#journalPopoutDictate").addEventListener("click", event => dictateInto(big, event.currentTarget));
  $("#journalPopoutButton").addEventListener("click", () => {
    label();
    big.value = note.value; big.disabled = note.disabled; big.placeholder = note.placeholder;
    setText("#journalPopoutDate", formatDateChip(parseDate(selectedPlanningDate)));
    dialog.showModal();
    if (!big.disabled) { big.focus(); big.setSelectionRange(big.value.length, big.value.length); }
  });
  const overflow = () => {
    const over = note.scrollHeight > note.clientHeight + 2;
    note.classList.toggle("is-overflowing", over);
    $("#journalPopoutButton").classList.toggle("is-hinting", over);
  };
  note.addEventListener("input", overflow);
  note.addEventListener("blur", () => { note.scrollTop = 0; overflow(); });
  new ResizeObserver(overflow).observe(note);
  window.addEventListener("life-ledger-rendered", overflow);
  big.addEventListener("input", () => { note.value = big.value; note.dispatchEvent(new Event("input", { bubbles: true })); });
  dialog.addEventListener("close", () => { $("#journalPopoutDictate").recognition?.stop(); renderHomeJournal(); });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
}

// Settings (user 10/22): appearance + font live here instead of the top bar; local data can be wiped to start fresh.
// The dialog is ui/shell/SettingsDialogs.jsx; these are the facts it shows and the work behind its buttons.
var settingsVersionText = "";
// Mac app: in-app updates (3.0.2+). The app also checks by itself at launch and once a day. (Android build: null.)
const macUpdater = window.__TAURI__?.core?.invoke ? () => { void window.__TAURI__.core.invoke("check_for_updates").catch(() => {}); } : null;
function checkForUpdates() { macUpdater?.(); }
function settingsFacts() {
  const macLocal = desktopMode === "tauri-local";
  return {
    canClear: (!hostedCloudMode && !macLocal) || macLocal,
    localBackup: Boolean(stateStorage.getItem(LOCAL_BACKUP_KEY)),
    version: settingsVersionText,
    canUpdate: Boolean(macUpdater),
    mac: Boolean(window.__TAURI__?.core?.invoke) && document.documentElement.classList.contains("ll-mac"),
  };
}
function currentFont() {
  const font = localStorage.getItem("life-ledger-font");
  return ["rounded", "serif"].includes(font) ? font : "system";
}
function setThemeChoice(value) {
  themeChoice = value;
  localStorage.setItem(THEME_KEY, themeChoice);
  applyTheme();
}
// Font mode (user 10/22): Apple system fonts by default; rounded and serif as calm alternatives.
function setFontChoice(font) {
  localStorage.setItem("life-ledger-font", font);
  applyFont();
  showToast(languageText("字体已切换", "Font changed", "Schrift geändert"));
}
function openSettingsDialog() {
  const dialog = $("#settingsDialog");
  window.LifeLedgerViews.render("settingsOpen");
  window.LifeLedgerShell.notify();
  pulseModalDialog(dialog);
  dialog.showModal();
}
function loadSampleWorkspace() {
  if (desktopMode === "tauri-local") { loadMacSample(); return; }
  localStorage.removeItem(demoDismissedStorageKey());
  stateStorage.removeItem(STORAGE_KEY);
  reloadAfterSave();
}
async function restoreLocalRecords() {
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
async function clearLocalRecords() {
  if (!(await appConfirm(languageText(
    "确定清除这台设备上的全部记录？此操作不能撤销。需要的话先用「导入与导出」备份。",
    "Clear every record on this device? This cannot be undone. Export a backup first if you need one.",
    "Alle Einträge auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen. Bei Bedarf vorher sichern.")))) return;
  lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).forEach(key => stateStorage.removeItem(key));
  localStorage.setItem(demoDismissedStorageKey(), "1"); // start blank: never re-seed the sample
  localStorage.setItem(LOCAL_EDITION_KEY, "wipe");      // photos are removed on the next boot, see maybeApplyDemoWorkspace
  reloadAfterSave();
}
function initSettingsDialog() {
  const version = document.querySelector('script[src*="app.js?v="]')?.getAttribute("src").split("v=")[1];
  if (version) settingsVersionText = `Life Ledger ${version}`;
  // In the Mac app the line names the app's own version too (3.0 = the Mac app with the sync edition).
  void window.__TAURI__?.app?.getVersion?.().then(mac => {
    settingsVersionText = `Life Ledger for Mac ${mac} · ${languageText("页面", "page", "Seite")} ${version}`;
    window.LifeLedgerShell.notify();
  }).catch(() => {});
}

// Mac app: the sample is only ever loaded on request, never over real records (hasMeaningfulUserData guards the offer).
// Whatever this window held goes into the same restorable backup key the web edition uses.
async function loadMacSample() {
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
window.LifeLedgerLoadMacSample = () => { if (desktopMode === "tauri-local") loadMacSample(); };

// Settings → switch between the local edition and the sync edition (user 10/28: easy for people upgrading).
// Mac app: back to its launcher (local or your own cloud). Browser: open the other edition; records do not move
// by themselves, so the dialog offers a backup first and says how to bring them over.
// Mac app: back to its launcher. Browser: the dialog (ui/shell/SettingsDialogs.jsx) explains and asks for the address.
function openModeSwitch() {
  $("#settingsDialog").close();
  if (settingsFacts().mac) { void window.__TAURI__.core.invoke("switch_workspace").catch(() => {}); return; }
  window.LifeLedgerViews.render("modeOpen");
  $("#modeDialog").showModal();
}
// Opens the other edition; false when the typed cloud address is not usable.
function openEdition(toCloud, address) {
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
function syncedPrefKeys() { return [...coreProfile.SYNCED_PREF_KEYS]; }
function localPrefs({ seed = false } = {}) {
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
function notePrefChange() {
  if (!cloudMode || typeof state === "undefined") return;
  state.prefs = localPrefs();
  saveState();
}
function applyCloudPrefs(options = {}) {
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
window.LifeLedgerPrefs = { keys: syncedPrefKeys, changed: () => notePrefChange() };
