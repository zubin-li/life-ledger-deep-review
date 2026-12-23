
// Sidebar profile (restored 10/27; first shipped in 858ede8, lost in the 10/18 revert): a display name and photo.
// Local edition: this device only. Sync edition (10/27): stored in the synced records, the same on every device.
// (function declarations + var: this block sits below the boot call, and applyLanguage reads the profile at boot)
var PROFILE_KEY = "life-ledger-device-profile", deviceProfileCache = null, profileUpload = 0;
function validAvatar(value) { return typeof value === "string" && value.length <= 400000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value); }
function profileUpdatedAt(value) {
  const updatedAt = Number(value);
  return Number.isSafeInteger(updatedAt) && updatedAt >= 0 ? updatedAt : 0;
}
function shouldAdoptCloudProfile(remoteProfile, localProfile) {
  if (!remoteProfile) return false;
  const remoteUpdatedAt = profileUpdatedAt(remoteProfile.updatedAt);
  const localUpdatedAt = profileUpdatedAt(localProfile?.updatedAt);
  return !localProfile || remoteUpdatedAt > localUpdatedAt || (remoteUpdatedAt === 0 && localUpdatedAt === 0);
}
function readDeviceProfile(raw) { try { const p = JSON.parse(raw) || {}; return { name: String(p.name || "").trim().slice(0, 60), avatar: validAvatar(p.avatar) ? p.avatar : "", updatedAt: profileUpdatedAt(p.updatedAt) }; } catch { return { name: "", avatar: "", updatedAt: 0 }; } }
function profileFrame(f) { const n = (v, lo, hi, d) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d; return { x: n(f?.x, 0, 100, 50), y: n(f?.y, 0, 100, 50), zoom: n(f?.zoom, 1, 3, 1) }; }
// Online edition (user 10/27): name and photo travel with the synced records, so every device shows the same.
// Local edition: they stay on this device as before.
function getDeviceProfile() {
  if (!deviceProfileCache) { deviceProfileCache = readDeviceProfile(localStorage.getItem("life-ledger-device-profile")); try { deviceProfileCache.frame = profileFrame(JSON.parse(localStorage.getItem("life-ledger-device-profile") || "{}").frame); } catch { deviceProfileCache.frame = profileFrame(); } }
  if (cloudMode && state?.profile) { const p = readDeviceProfile(JSON.stringify(state.profile)); return { ...p, frame: profileFrame(state.profile.frame) }; }
  return deviceProfileCache;
}
function adoptCloudProfile(remote, options = {}) {
  if (!cloudMode) return;
  const remoteProfile = remote?.profile ? { ...readDeviceProfile(JSON.stringify(remote.profile)), frame: profileFrame(remote.profile.frame) } : null;
  const localProfile = state.profile ? { ...readDeviceProfile(JSON.stringify(state.profile)), frame: profileFrame(state.profile.frame) } : null;
  if (shouldAdoptCloudProfile(remoteProfile, localProfile)) {
    state.profile = cloneData(remoteProfile);
    saveState({ ...options, skipCloud: true, preserveUpdatedAt: true });
    return;
  }
  const local = deviceProfileCache || getDeviceProfile();
  if (!state.profile && (local.name || local.avatar)) { state.profile = cloneData(local); saveState(options); cloudSeedPending = true; }
}
function placeAvatar(img, frame) { const f = profileFrame(frame); img.style.objectPosition = `${f.x}% ${f.y}%`; img.style.transformOrigin = `${f.x}% ${f.y}%`; img.style.transform = f.zoom > 1 ? `scale(${f.zoom})` : ""; }
function renderDeviceProfile() {
  const deviceProfile = getDeviceProfile();
  const fallback = demoWorkspaceApi()?.isDemoActive(state) ? languageText("于朦胧", "Alan", "Alan") : tr("profileName");
  const name = deviceProfile.name || fallback;
  const fill = node => {
    if (!node) return;
    node.replaceChildren();
    if (deviceProfile.avatar) { const img = new Image(); img.src = deviceProfile.avatar; img.alt = ""; img.draggable = false; placeAvatar(img, deviceProfile.frame); node.append(img); node.classList.add("has-photo"); }
    else if (deviceProfile.name) { node.textContent = Array.from(deviceProfile.name)[0].toLocaleUpperCase(); node.classList.remove("has-photo"); }
    else { node.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 4.5h11a2 2 0 0 1 2 2v13H8a2 2 0 0 1-2-2v-13Z"/><path d="M8 4.5v15M11 9h5m-5 4h5"/></svg>'; node.classList.remove("has-photo"); }
  };
  fill($("#sidebarAvatar")); fill($("#profileDialogAvatar"));
  const edit = languageText("编辑名称和头像", "Edit name and photo", "Name und Bild bearbeiten");
  $("#profileEditButton")?.setAttribute("aria-label", `${name} · ${edit}`);
  $("#profileEditButton")?.setAttribute("title", edit);
  setText("#profileDialogTitle", languageText("你的空间", "Your space", "Dein Bereich"));
  setText("#profileChoosePhoto", languageText(deviceProfile.avatar ? "更换头像" : "选择头像", deviceProfile.avatar ? "Change photo" : "Choose photo", deviceProfile.avatar ? "Bild ändern" : "Bild auswählen"));
  setText("#profileRemovePhoto", languageText("移除", "Remove", "Entfernen"));
  setText("#profileNameLabel", languageText("显示名称", "Display name", "Anzeigename"));
  if (cloudMode) setText("#profileDeviceNote", languageText("名称和头像随云端同步，所有设备显示一样。拖动照片调整位置，滑块放大缩小。", "Name and photo sync through your cloud, so every device shows the same. Drag the photo to move it; use the slider to zoom.", "Name und Bild werden über deine Cloud synchronisiert. Ziehe das Bild zum Verschieben, der Regler zoomt."));
  else setText("#profileDeviceNote", languageText("名称和头像只保存在这台设备上，不会改动登录账户或同步的记录。拖动照片调整位置，滑块放大缩小。PNG、JPEG 或 WebP，最大 5 MB。", "Name and photo stay on this device; they do not change your sign-in or synced records. Drag the photo to move it; use the slider to zoom. PNG, JPEG or WebP, up to 5 MB.", "Name und Bild bleiben auf diesem Gerät; Anmeldung und synchronisierte Einträge bleiben unverändert. PNG, JPEG oder WebP, bis 5 MB."));
  const input = $("#profileDisplayName");
  if (input) { input.placeholder = fallback; if (document.activeElement !== input) input.value = deviceProfile.name; }
  if ($("#profileRemovePhoto")) $("#profileRemovePhoto").hidden = !deviceProfile.avatar;
  const zoom = $("#profilePhotoZoom");
  if (zoom) { zoom.closest("label").hidden = !deviceProfile.avatar; zoom.value = String(deviceProfile.frame.zoom); zoom.setAttribute("aria-label", languageText("缩放头像", "Zoom photo", "Bild zoomen")); }
  setText("#profileZoomLabel", languageText("缩放", "Zoom", "Zoom"));
}
function saveDeviceProfile(next) {
  next = { name: next.name || "", avatar: next.avatar || "", frame: profileFrame(next.frame), updatedAt: Date.now() };
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); }
  catch { setText("#profileFeedback", languageText("无法保存，请检查设备存储空间。", "Could not save. Check device storage.", "Speichern fehlgeschlagen. Gerätespeicher prüfen.")); return; }
  deviceProfileCache = next;
  if (cloudMode) { state.profile = cloneData(next); saveState(); }
  setText(".profile strong", next.name || (demoWorkspaceApi()?.isDemoActive(state) ? languageText("于朦胧", "Alan", "Alan") : tr("profileName")));
  renderDeviceProfile();
}
async function chooseProfilePhoto(file) {
  const current = ++profileUpload;
  setText("#profileFeedback", "");
  if (!file) return;
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    setText("#profileFeedback", languageText("请选择不超过 5 MB 的 PNG、JPEG 或 WebP 图片。", "Choose a PNG, JPEG or WebP image up to 5 MB.", "Bitte PNG, JPEG oder WebP bis 5 MB auswählen.")); return;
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
    if (current === profileUpload) setText("#profileFeedback", languageText("图片无法读取，原头像已保留。请换一张较小的图片。", "Could not read this image. Your previous photo is unchanged. Try a smaller image.", "Bild nicht lesbar. Das bisherige Bild bleibt. Bitte ein kleineres Bild wählen."));
  } finally { URL.revokeObjectURL(url); $("#profilePhotoFile").value = ""; }
}
function initDeviceProfile() {
  const dialog = $("#profileDialog");
  if (!dialog) return;
  $("#profileEditButton").addEventListener("click", () => { renderDeviceProfile(); setText("#profileFeedback", ""); dialog.showModal(); });
  $("#profileDisplayName").addEventListener("input", event => saveDeviceProfile({ ...getDeviceProfile(), name: event.target.value.trim().slice(0, 60) }));
  $("#profileChoosePhoto").addEventListener("click", () => $("#profilePhotoFile").click());
  $("#profilePhotoFile").addEventListener("change", event => void chooseProfilePhoto(event.target.files[0]));
  $("#profileRemovePhoto").addEventListener("click", () => { ++profileUpload; saveDeviceProfile({ ...getDeviceProfile(), avatar: "", frame: profileFrame() }); $("#profileChoosePhoto").focus(); });
  // Framing like the photo wall: drag the large preview to move, slider (or wheel / arrow keys) to zoom.
  const stage = $("#profileDialogAvatar"), live = frame => { const img = stage.querySelector("img"); if (img) placeAvatar(img, frame); const side = $("#sidebarAvatar img"); if (side) placeAvatar(side, frame); };
  let drag = null;
  stage.addEventListener("pointerdown", event => { const p = getDeviceProfile(); if (!p.avatar) return; stage.setPointerCapture(event.pointerId); drag = { x: event.clientX, y: event.clientY, frame: { ...p.frame } }; });
  stage.addEventListener("pointermove", event => {
    if (!drag || !stage.hasPointerCapture(event.pointerId)) return;
    const r = stage.getBoundingClientRect(), k = 100 / (r.width * drag.frame.zoom);
    drag.next = profileFrame({ ...drag.frame, x: drag.frame.x - (event.clientX - drag.x) * k, y: drag.frame.y - (event.clientY - drag.y) * k });
    live(drag.next);
  });
  const endDrag = () => { if (drag?.next) saveDeviceProfile({ ...getDeviceProfile(), frame: drag.next }); drag = null; };
  stage.addEventListener("pointerup", endDrag); stage.addEventListener("pointercancel", endDrag);
  stage.addEventListener("wheel", event => { const p = getDeviceProfile(); if (!p.avatar) return; event.preventDefault(); saveDeviceProfile({ ...p, frame: { ...p.frame, zoom: p.frame.zoom - event.deltaY * 0.004 } }); }, { passive: false });
  stage.addEventListener("keydown", event => {
    const p = getDeviceProfile(), d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[event.key];
    if (!p.avatar || !d) return; event.preventDefault();
    saveDeviceProfile({ ...p, frame: { ...p.frame, x: p.frame.x + d[0], y: p.frame.y + d[1] } });
  });
  $("#profilePhotoZoom").addEventListener("input", event => { const p = getDeviceProfile(); live({ ...p.frame, zoom: Number(event.target.value) }); });
  $("#profilePhotoZoom").addEventListener("change", event => { const p = getDeviceProfile(); saveDeviceProfile({ ...p, frame: { ...p.frame, zoom: Number(event.target.value) } }); });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  window.addEventListener("storage", event => { if (event.key === PROFILE_KEY) { deviceProfileCache = readDeviceProfile(event.newValue); renderDeviceProfile(); } });
  renderDeviceProfile();
}

// Settings → quotes (user 10/27): automatic library, or your own list (one = always, several = daily rotation).
function initQuoteSettings() {
  const mode = $("#quoteModeSelect"), box = $("#settingsQuotes"), text = $("#customQuotesText");
  if (!mode || !text) return;
  const sync = () => {
    const q = state.quoteSettings || { mode: "auto", items: [] };
    mode.value = q.mode === "custom" ? "custom" : "auto";
    box.hidden = mode.value !== "custom";
    if (document.activeElement !== text) text.value = (q.items || []).map(item => item.source ? `${item.text}——${item.source}` : item.text).join("\n");
  };
  const store = () => {
    state.quoteSettings = { mode: mode.value === "custom" ? "custom" : "auto", items: parseCustomQuotes(text.value) };
    box.hidden = mode.value !== "custom";
    saveState();
    applyLanguage();
  };
  mode.addEventListener("change", () => { store(); if (mode.value === "custom") text.focus(); });
  let timer = 0;
  text.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(store, 250); });
  text.addEventListener("blur", () => { clearTimeout(timer); store(); });
  $("#settingsButton").addEventListener("click", sync);
}

// Settings → page order: Today, Week, Horizon, Timeline, Insights, Money, Review; Habits stays last.
const NAV_ORDER_KEY = "life-ledger-nav-order";
const NAV_PAGES = ["today", "week", "longrange", "timeline", "insights", "ledger", "review"];
function navOrder() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(NAV_ORDER_KEY) || "[]"); } catch {}
  const pages = NAV_PAGES;
  let order = (Array.isArray(saved) ? saved : []).filter(id => pages.includes(id));
  if (!order.length) order = [...pages];
  if (!order.includes("ledger")) {
    const ti = order.indexOf("timeline");
    order.splice(ti >= 0 ? ti + 1 : order.length, 0, "ledger");
  }
  if (!order.includes("insights")) {
    const ledgerAt = order.indexOf("ledger");
    const ti = order.indexOf("timeline");
    const at = ledgerAt >= 0 ? ledgerAt : (ti >= 0 ? ti + 1 : order.length);
    order.splice(at, 0, "insights");
  }
  for (const id of pages) if (!order.includes(id)) order.push(id);
  return hostedCloudMode ? order : order.filter(id => id !== "insights");
}
function applyNavOrder() {
  const nav = $(".main-nav");
  if (!nav) return;
  const habits = nav.querySelector('[data-view="habits"]');
  navOrder().forEach(id => { const item = nav.querySelector(`.nav-item[data-view="${id}"]`); if (item) nav.insertBefore(item, habits); });
  // Phone tab bar (HIG/Material: at most 5 tabs): first 4 pages of the user's order, the rest behind "More".
  // Without a saved order the phone keeps the daily pages up front.
  let saved = []; try { saved = JSON.parse(localStorage.getItem(NAV_ORDER_KEY) || "[]"); } catch {}
  const order = navOrder(), primary = (saved.length ? order : ["today", "week", "timeline", "ledger"]).filter(id => order.includes(id)).slice(0, 4);
  nav.querySelectorAll(".nav-item[data-view]").forEach(item => item.toggleAttribute("data-nav-more", !primary.includes(item.dataset.view)));
}
function wireNavMore() {
  const more = $(".nav-more"), sheet = $(".nav-more-sheet");
  if (!more || !sheet) return;
  const close = () => { sheet.hidden = true; more.setAttribute("aria-expanded", "false"); };
  more.addEventListener("click", event => {
    event.stopPropagation();
    if (!sheet.hidden) return close();
    sheet.innerHTML = $$(".nav-item[data-nav-more]:not([hidden])").map(item =>
      `<button type="button" role="menuitem" data-go="${item.dataset.view}"${item.classList.contains("active") ? ' class="active" aria-current="page"' : ""}>${item.innerHTML}</button>`).join("");
    sheet.hidden = false;
    more.setAttribute("aria-expanded", "true");
  });
  sheet.addEventListener("click", event => {
    const go = event.target.closest("[data-go]")?.dataset.go;
    if (!go) return;
    close();
    switchToView(go);
  });
  document.addEventListener("click", event => { if (!sheet.hidden && !event.target.closest(".nav-more-sheet")) close(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !sheet.hidden) { close(); more.focus(); } });
}
function renderNavOrderSettings() {
  const list = $("#navOrderList");
  if (!list) return;
  const order = navOrder(), up = languageText("上移", "Move up", "Nach oben"), down = languageText("下移", "Move down", "Nach unten");
  list.innerHTML = order.map((id, i) => `<li data-id="${id}"><span>${escapeHtml(tr(`nav.${id}`))}</span>
    <button type="button" class="icon-button" data-move="-1" aria-label="${escapeHtml(up)} · ${escapeHtml(tr(`nav.${id}`))}" ${i === 0 ? "disabled" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg></button>
    <button type="button" class="icon-button" data-move="1" aria-label="${escapeHtml(down)} · ${escapeHtml(tr(`nav.${id}`))}" ${i === order.length - 1 ? "disabled" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></li>`).join("");
}
function initNavOrderSettings() {
  applyNavOrder();
  const list = $("#navOrderList");
  if (!list) return;
  list.addEventListener("click", event => {
    const button = event.target.closest("[data-move]");
    if (!button) return;
    const order = navOrder(), id = button.closest("li").dataset.id, from = order.indexOf(id), to = from + Number(button.dataset.move);
    if (to < 0 || to >= order.length) return;
    order.splice(to, 0, order.splice(from, 1)[0]);
    try { localStorage.setItem(NAV_ORDER_KEY, JSON.stringify(order)); } catch {}
    notePrefChange();
    applyNavOrder();
    renderNavOrderSettings();
    list.querySelector(`li[data-id="${id}"] [data-move="${button.dataset.move}"]:not(:disabled)`)?.focus();
  });
  $("#settingsButton").addEventListener("click", renderNavOrderSettings);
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
    setText("#journalPopoutTitle", tr("journal.title"));
    setText("#journalPopoutKicker", languageText("每日复盘", "JOURNAL", "TAGEBUCH"));
    setText("#journalPopoutDone", languageText("完成", "Done", "Fertig"));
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
function initSettingsDialog() {
  const dialog = $("#settingsDialog");
  if (!dialog) return;
  const localOnly = !hostedCloudMode && desktopMode !== "tauri-local";
  const macLocal = desktopMode === "tauri-local";
  const label = () => {
    setText("#settingsTitle", languageText("设置", "Settings", "Einstellungen"));
    setText("#settingsAppearanceTitle", languageText("外观", "Appearance", "Darstellung"));
    setText("#settingsThemeLabel", languageText("颜色模式", "Colour mode", "Farbmodus"));
    setText("#settingsFontLabel", languageText("字体", "Font", "Schrift"));
    setText("#settingsDataTitle", languageText("数据", "Data", "Daten"));
    setText("#settingsQuotesTitle", languageText("名言", "Quotes", "Zitate"));
    setText("#settingsQuoteModeLabel", languageText("名言来源", "Quote source", "Zitatquelle"));
    const qm = $("#quoteModeSelect");
    if (qm) { qm.options[0].text = languageText("自动", "Automatic", "Automatisch"); qm.options[1].text = languageText("自定义", "My own", "Eigene"); }
    $("#customQuotesText")?.setAttribute("placeholder", languageText("每行一条。出处写在 —— 后面，例如：\n慎终如始，则无败事。——《道德经》", "One per line. Put the source after —, e.g.\nWell begun is half done. — Aristotle", "Eins pro Zeile. Quelle nach —, z. B.\nAller Anfang ist schwer. — Sprichwort"));
    setText("#customQuotesHelp", languageText("写一条就一直显示它；写几条就每天轮换。", "One quote stays put; several rotate day by day.", "Ein Zitat bleibt stehen; mehrere wechseln täglich."));
    setText("#settingsNavTitle", languageText("页面顺序", "Page order", "Seitenreihenfolge"));
    setText("#settingsBackupLabel", languageText("导入与导出", "Import & export", "Import & Export"));
    setText("#settingsBackupHelp", languageText("备份到文件，或从备份恢复", "Back up to a file or restore one", "In Datei sichern oder wiederherstellen"));
    setText("#settingsHealthLabel", languageText("导入 Apple 健康睡眠", "Import Apple Health sleep", "Apple-Health-Schlaf importieren"));
    setText("#settingsHealthHelp", languageText("选 iPhone“健康”导出的 export.zip，只读取睡眠", "Pick the export.zip from iPhone Health; only sleep is read", "export.zip aus iPhone Health wählen; nur Schlaf wird gelesen"));
    setText("#settingsLoadDemoLabel", languageText("载入示例数据", "Load sample data", "Beispieldaten laden"));
    setText("#settingsLoadDemoHelp", languageText("看看用了三个月之后的样子", "See what three months of use look like", "So sieht es nach drei Monaten aus"));
    setText("#settingsRestoreLabel", languageText("恢复之前的本机记录", "Restore earlier records", "Frühere Einträge wiederherstellen"));
    setText("#settingsRestoreHelp", languageText("换回示例数据出现之前你在这台设备上的记录", "Bring back what you recorded on this device before the sample", "Holt zurück, was du vor den Beispieldaten auf diesem Gerät erfasst hast"));
    setText("#settingsClearLabel", languageText("清除本机数据，从空白开始", "Clear this device and start fresh", "Gerät leeren und neu beginnen"));
    setText("#settingsClearHelp", languageText("删除这台设备上的记录、照片和示例数据；外观设置保留", "Removes records, photos and sample data on this device; appearance stays", "Löscht Einträge, Fotos und Beispieldaten auf diesem Gerät; Darstellung bleibt"));
    setAria("#settingsButton", languageText("设置", "Settings", "Einstellungen"));
    $("#settingsButton")?.setAttribute("title", languageText("设置", "Settings", "Einstellungen"));
  };
  $("#settingsButton").addEventListener("click", () => {
    label();
    $("#settingsClearLocal").hidden = !localOnly;
    $("#settingsRestoreLocal").hidden = !localOnly || !stateStorage.getItem(LOCAL_BACKUP_KEY);
    $("#settingsLoadDemo").hidden = true; // sample entry parked (user 12/01); loadMacSample + showcase URL kept for a future "try it" button
    $("#settingsRestoreLocal").hidden = !(localOnly || macLocal) || !stateStorage.getItem(LOCAL_BACKUP_KEY);
    $("#settingsClearLocal").hidden = !(localOnly || macLocal);
    pulseModalDialog(dialog);
    dialog.showModal();
  });
  $("#settingsBackup").addEventListener("click", () => { dialog.close(); openBackupDialog(); });
  $("#settingsHealthImport")?.addEventListener("click", () => { dialog.close(); window.LifeLedgerHealth?.pickAndImport(text => { if (text) showToast(text); }); });
  const version = document.querySelector('script[src*="app.js?v="]')?.getAttribute("src").split("v=")[1];
  if (version) setText("#settingsVersion", `Life Ledger ${version}`);
  // In the Mac app the line names the app's own version too (3.0 = the Mac app with the sync edition).
  void window.__TAURI__?.app?.getVersion?.().then(mac => setText("#settingsVersion", `Life Ledger for Mac ${mac} · ${languageText("页面", "page", "Seite")} ${version}`)).catch(() => {});
  // Mac app: in-app updates (3.0.2+). The app also checks by itself at launch and once a day.
  const checkUpdates = $("#settingsCheckUpdates");
  if (checkUpdates && window.__TAURI__?.core?.invoke) {
    checkUpdates.hidden = false;
    const label = () => setText("#settingsCheckUpdates", languageText("检查更新", "Check for updates", "Nach Updates suchen"));
    label(); dialog.addEventListener("toggle", label);
    checkUpdates.addEventListener("click", () => { void window.__TAURI__.core.invoke("check_for_updates").catch(() => {}); });
  }
  initModeSwitch(dialog);
  $("#settingsInstallApp").addEventListener("click", () => dialog.close(), true);
  $("#settingsLoadDemo").addEventListener("click", () => {
    if (macLocal) { loadMacSample(); return; }
    localStorage.removeItem(demoDismissedStorageKey());
    stateStorage.removeItem(STORAGE_KEY);
    reloadAfterSave();
  });
  $("#settingsRestoreLocal").addEventListener("click", async () => {
    let backup;
    try { backup = JSON.parse(stateStorage.getItem(LOCAL_BACKUP_KEY) || "null"); } catch { backup = null; }
    if (!backup?.keys) return;
    if (!(await appConfirm(languageText("用之前的记录替换当前的示例数据？", "Replace the sample data with your earlier records?", "Beispieldaten durch deine früheren Einträge ersetzen?")))) return;
    if (macLocal) { removeLocalKeys(); await removeDemoWallPhotos(); } else wipeLocalRecords();
    Object.entries(backup.keys).forEach(([key, value]) => stateStorage.setItem(key, value));
    localStorage.setItem(demoDismissedStorageKey(), "1"); // never re-seed over restored records
    stateStorage.removeItem(LOCAL_BACKUP_KEY);
    reloadAfterSave();
  });
  $("#settingsClearLocal").addEventListener("click", async () => {
    if (!(await appConfirm(languageText(
      "确定清除这台设备上的全部记录？此操作不能撤销。需要的话先用「导入与导出」备份。",
      "Clear every record on this device? This cannot be undone. Export a backup first if you need one.",
      "Alle Einträge auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen. Bei Bedarf vorher sichern.")))) return;
    lifeLedgerStorageKeys().filter(key => key.startsWith("life-ledger") && !KEEP_ON_CLEAR.has(key)).forEach(key => stateStorage.removeItem(key));
    localStorage.setItem(demoDismissedStorageKey(), "1"); // start blank: never re-seed the sample
    localStorage.setItem(LOCAL_EDITION_KEY, "wipe");      // photos are removed on the next boot, see maybeApplyDemoWorkspace
    reloadAfterSave();
  });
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
var CLOUD_URL_KEY = "life-ledger-cloud-url";
function initModeSwitch(settings) {
  const dialog = $("#modeDialog"), button = $("#settingsSwitchMode");
  if (!dialog || !button) return;
  const mac = Boolean(window.__TAURI__?.core?.invoke) && document.documentElement.classList.contains("ll-mac");
  const toCloud = () => !cloudMode;
  const label = () => {
    setText("#settingsSwitchLabel", toCloud() ? languageText("切换到同步模式", "Switch to sync mode", "Zum Sync-Modus wechseln") : languageText("切换到本机模式", "Switch to local mode", "Zum lokalen Modus wechseln"));
    setText("#settingsSwitchHelp", mac ? languageText("回到启动窗口，选择本机或你自己的云端", "Back to the start window: this Mac or your own cloud", "Zurück zum Startfenster: dieser Mac oder deine eigene Cloud")
      : toCloud() ? languageText("连接你自己部署的云端，所有设备同步", "Connect your own deployment and sync every device", "Mit deiner eigenen Bereitstellung verbinden, alle Geräte synchron")
      : languageText("只在这台设备上使用，不连接云端", "Use it on this device only, without the cloud", "Nur auf diesem Gerät nutzen, ohne Cloud"));
  };
  label();
  settings.addEventListener("close", label);
  settings.addEventListener("toggle", label);
  button.addEventListener("click", () => {
    settings.close();
    if (mac) { void window.__TAURI__.core.invoke("switch_workspace").catch(() => {}); return; }
    const cloud = toCloud(), guide = currentLang === "zh" ? "self-hosting.zh-CN.md" : "self-hosting.md";
    setText("#modeDialogTitle", cloud ? languageText("切换到同步模式", "Switch to sync mode", "Zum Sync-Modus wechseln") : languageText("切换到本机模式", "Switch to local mode", "Zum lokalen Modus wechseln"));
    setText("#modeIntro", cloud
      ? languageText("同步模式打开你自己部署的 Life Ledger：用邮箱验证码登录，手机、电脑和 Mac 应用看到同一份记录。", "Sync mode opens your own Life Ledger deployment: sign in with an email code and your phone, computer and Mac app share the same records.", "Der Sync-Modus öffnet deine eigene Life-Ledger-Bereitstellung: mit E-Mail-Code anmelden, Handy, Computer und Mac-App teilen dieselben Einträge.")
      : languageText("本机模式不连接云端，记录只保存在这台设备的浏览器里。", "Local mode does not use the cloud; records stay in this device's browser.", "Der lokale Modus nutzt keine Cloud; Einträge bleiben im Browser dieses Geräts."));
    setText("#modeNote", cloud
      ? languageText("记录不会自动带过去：先导出备份，打开同步版后在 设置 → 导入与导出 里导入。", "Records do not move by themselves: export a backup first, then import it in the sync edition under Settings → Import & export.", "Einträge wandern nicht von selbst: zuerst ein Backup exportieren, dann in der Sync-Version unter Einstellungen → Import & Export importieren.")
      : languageText("云端记录不会被删除。想在本机版继续用：先导出备份，打开本机版后导入。", "Your cloud records are not deleted. To continue locally: export a backup first, then import it in the local edition.", "Deine Cloud-Einträge bleiben erhalten. Lokal weitermachen: zuerst ein Backup exportieren, dann in der lokalen Version importieren."));
    const note = $("#modeNote");
    if (cloud) { const a = document.createElement("a"); a.href = `https://github.com/zubin-li/life-ledger-deep-review/blob/main/docs/${guide}`; a.target = "_blank"; a.rel = "noopener"; a.textContent = languageText(" 还没有云端？看部署教程", " No cloud yet? Read the setup guide", " Noch keine Cloud? Zur Anleitung"); note.append(a); }
    $("#modeUrlField").hidden = !cloud;
    setText("#modeUrlLabel", languageText("你的云端地址", "Your cloud address", "Deine Cloud-Adresse"));
    $("#modeUrl").value = localStorage.getItem(CLOUD_URL_KEY) || "";
    setText("#modeFeedback", "");
    setText("#modeBackup", languageText("先导出备份", "Export a backup first", "Zuerst Backup exportieren"));
    setText("#modeGo", cloud ? languageText("打开同步版", "Open sync edition", "Sync-Version öffnen") : languageText("打开本机版", "Open local edition", "Lokale Version öffnen"));
    dialog.showModal();
  });
  $("#modeBackup").addEventListener("click", () => { dialog.close(); openBackupDialog(); });
  $("#modeGo").addEventListener("click", () => {
    if (!toCloud()) { location.assign("https://zubin-li.github.io/life-ledger-deep-review/?mode=local"); return; }
    let url;
    try { url = new URL($("#modeUrl").value.trim()); } catch { url = null; }
    const local = url && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    if (!url || !(url.protocol === "https:" || local) || url.username || url.password) {
      setText("#modeFeedback", languageText("请输入以 https:// 开头的完整地址。", "Enter a full address starting with https://.", "Bitte eine vollständige Adresse mit https:// eingeben.")); return;
    }
    localStorage.setItem(CLOUD_URL_KEY, url.origin + url.pathname);
    location.assign(url.href);
  });
}

// Cloud edition (user 10/28): the Today layout, weather city and similar view choices travel with the records,
// so the browser, the phone and the Mac app look the same. Local edition: they stay on the device as before.
// Stored as the raw localStorage strings under state.prefs; theme, font and language stay per device.
function syncedPrefKeys() {
  return ["life-ledger-web-today-cards-v4", "life-ledger-weather-city", "life-ledger-heatmap-palette", "life-ledger-freq-habit", "life-ledger-nav-order", "life-ledger-calendar-view",
    "life-ledger-wall-prefs", "life-ledger-wall-prefs-2", "life-ledger-wall-prefs-3", "life-ledger-photo-frames"];
}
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
    if (Object.keys(seed).length) { state.prefs = seed; saveState(options); cloudSeedPending = true; }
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
  applyNavOrder();
  window.LifeLedgerTodayCards?.reload?.();
  window.LifeLedgerTodayWidgets?.reload?.();
  renderAll();
}
window.LifeLedgerPrefs = { keys: syncedPrefKeys, changed: () => notePrefChange() };
