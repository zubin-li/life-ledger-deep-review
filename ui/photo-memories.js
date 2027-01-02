// Photo memories: up to three photos per day, compressed in the browser and kept on this device (IndexedDB)
// or in the private cloud store. Was public/photo-memories.js; the mood dialog draws it with MoodPhotos.
import { useSyncExternalStore } from "react";
import { MAX_PER_DAY, compressPhoto, localStore, cloudStore } from "./photo-media.js";

// Per-photo framing (user 11/15): focus point x/y (%) and fit (cover = fill, contain = whole photo).
// One small map keyed by photo id; app.js syncs it with the other view prefs in the cloud edition.
const FRAMES_KEY = "life-ledger-photo-frames";
const readFrames = () => { try { const v = JSON.parse(localStorage.getItem(FRAMES_KEY)); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; } };
export function frameOf(photo) {
  const f = readFrames()[photo?.backupId || photo?.id] || {};
  const clamp = n => (Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 50);
  return { x: clamp(f.x), y: clamp(f.y), fit: f.fit === "contain" ? "contain" : "cover" };
}
function saveFrame(photo, frame) {
  const frames = readFrames();
  const f = { ...frameOf(photo), ...frame };
  if (f.x === 50 && f.y === 50 && f.fit === "cover") delete frames[photo.backupId || photo.id];
  else frames[photo.backupId || photo.id] = f;
  globalThis.LifeLedgerCore.devicePrefs.setPref(FRAMES_KEY, JSON.stringify(frames));
}
export const frameStyle = photo => { const f = frameOf(photo); return `object-position:${f.x}% ${f.y}%;object-fit:${f.fit}`; };

const copy = {
  en: {
    title: "Photo memories", help: "Up to three private photos for this day.", helpLocal: "Up to three photos for this day, kept only on this device.", localFull: "This device is out of storage space, so the photo was not saved.", fitWhole: "Show whole photo", fitFill: "Fill the frame", frameHint: "Drag a photo to choose what it shows. Paste with ⌘V.", add: "Add photo", count: "{count} of 3",
    processing: "Preparing photo…", uploading: "Saving privately…", saved: "Photo saved", delete: "Remove photo", deleting: "Removing…",
    confirmDelete: "Remove this photo from the day?", unavailable: "Photo memories are available in the deployed Cloudflare app.",
    format: "Choose a supported photo, including JPEG, PNG, WebP, HEIC, or HEIF.", heic: "This HEIC photo could not be decoded. Try the original file again.", sourceLarge: "This original photo is too large to process.", outputLarge: "The photo could not be compressed enough.",
    sourceUnavailable: "macOS did not finish making this photo available. Wait for any iCloud download, then select it again.", processingFailed: "This browser could not prepare the photo. Try the original or export it as JPEG.", session: "Your session has expired. Refresh the page and sign in again.", service: "Private photo storage is temporarily unavailable. Try again shortly.", network: "The photo could not reach private storage. Check your connection and try again.",
    dayLimit: "This day already has three photos.", libraryFull: "The private photo library has reached its storage limit.", monthlyLimit: "The private photo allowance is paused until next month.", generic: "The photo could not be saved. Try again.",
  },
  zh: {
    title: "照片记忆", help: "为这一天留下最多三张私人照片。", helpLocal: "为这一天留下最多三张照片，只保存在这台设备上。", localFull: "这台设备的存储空间不足，照片没有保存。", fitWhole: "显示完整照片", fitFill: "填满画框", frameHint: "拖动照片调整显示位置；也可以直接 ⌘V 粘贴。", add: "添加照片", count: "{count} / 3",
    processing: "正在处理照片……", uploading: "正在私密保存……", saved: "照片已保存", delete: "删除照片", deleting: "正在删除……",
    confirmDelete: "从这一天删除这张照片吗？", unavailable: "照片记忆仅在已部署的 Cloudflare 版本中开放。",
    format: "请选择支持的照片，包括 JPEG、PNG、WebP、HEIC 或 HEIF。", heic: "这张 HEIC 照片未能解码，请重新选择原始照片。", sourceLarge: "原始照片过大，无法安全处理。", outputLarge: "照片压缩后仍然过大。",
    sourceUnavailable: "macOS 尚未完成照片准备；请等待 iCloud 下载完成后重新选择。", processingFailed: "当前浏览器未能处理这张照片，请尝试原图或先导出为 JPEG。", session: "登录状态已过期，请刷新页面并重新登录。", service: "私人照片存储暂时不可用，请稍后重试。", network: "照片未能连接到私人存储，请检查网络后重试。",
    dayLimit: "这一天已经保存了三张照片。", libraryFull: "私人照片库已达到存储上限。", monthlyLimit: "本月私人照片额度已暂停，下月自动恢复。", generic: "照片未能保存，请重试。",
  },
  de: {
    title: "Fotoerinnerungen", help: "Bis zu drei private Fotos für diesen Tag.", helpLocal: "Bis zu drei Fotos für diesen Tag, nur auf diesem Gerät gespeichert.", localFull: "Auf diesem Gerät ist kein Speicherplatz mehr frei. Das Foto wurde nicht gespeichert.", fitWhole: "Ganzes Foto zeigen", fitFill: "Rahmen füllen", frameHint: "Foto ziehen, um den Ausschnitt zu wählen. Mit ⌘V einfügen.", add: "Foto hinzufügen", count: "{count} von 3",
    processing: "Foto wird vorbereitet …", uploading: "Wird privat gespeichert …", saved: "Foto gespeichert", delete: "Foto entfernen", deleting: "Wird entfernt …",
    confirmDelete: "Dieses Foto aus dem Tag entfernen?", unavailable: "Fotoerinnerungen sind in der bereitgestellten Cloudflare-App verfügbar.",
    format: "Wähle ein unterstütztes Foto, einschließlich JPEG, PNG, WebP, HEIC oder HEIF.", heic: "Dieses HEIC-Foto konnte nicht dekodiert werden. Wähle die Originaldatei erneut.", sourceLarge: "Das Originalfoto ist zu groß für die Verarbeitung.", outputLarge: "Das Foto konnte nicht ausreichend komprimiert werden.",
    sourceUnavailable: "macOS hat das Foto noch nicht bereitgestellt. Warte auf den iCloud-Download und wähle es erneut aus.", processingFailed: "Der Browser konnte das Foto nicht vorbereiten. Versuche das Original oder exportiere es als JPEG.", session: "Deine Sitzung ist abgelaufen. Lade die Seite neu und melde dich erneut an.", service: "Der private Fotospeicher ist vorübergehend nicht verfügbar. Versuche es später erneut.", network: "Das Foto konnte den privaten Speicher nicht erreichen. Prüfe deine Verbindung und versuche es erneut.",
    dayLimit: "Für diesen Tag sind bereits drei Fotos gespeichert.", libraryFull: "Der private Fotospeicher ist voll.", monthlyLimit: "Das private Fotokontingent ist bis zum nächsten Monat pausiert.", generic: "Das Foto konnte nicht gespeichert werden. Versuche es erneut.",
  },
};

// The day's photos in the mood dialog. One controller (create) owns the list and the upload/remove flow; the
// MoodPhotos component draws it from this snapshot (usePhotoView).
let view = { enabled: false, local: true, language: "en", photos: [], busy: false, status: "", error: false };
const viewListeners = new Set();
const setView = patch => { view = { ...view, ...patch }; viewListeners.forEach(listener => listener()); };
const subscribeView = listener => { viewListeners.add(listener); return () => viewListeners.delete(listener); };
export const usePhotoView = () => useSyncExternalStore(subscribeView, () => view, () => view);
export const photoText = (key, values = {}) => (copy[view.language]?.[key] || copy.en[key] || key)
  .replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
let actions = null;
export const photoActions = () => actions;

export function create(options) {
  const local = options.storage === "local";
  const store = local ? localStore() : cloudStore();
  let date = "";
  let requestVersion = 0;
  const t = photoText;
  const photos = () => view.photos;
  const setStatus = (status = "", error = false) => setView({ status, error });
  setView({ enabled: Boolean(options.enabled), local, language: copy[options.language] ? options.language : (options.language || "en"), photos: [], busy: false, status: "", error: false });

  function errorText(error) {
    if (error?.code === "PHOTO_FORMAT_UNSUPPORTED" || error?.code === "PHOTO_SIGNATURE_INVALID") return t("format");
    if (error?.code === "PHOTO_HEIC_UNSUPPORTED") return t("heic");
    if (error?.code === "PHOTO_SOURCE_UNAVAILABLE") return t("sourceUnavailable");
    if (error?.code === "PHOTO_PROCESSING_FAILED") return t("processingFailed");
    if (error?.code === "PHOTO_SOURCE_TOO_LARGE") return t("sourceLarge");
    if (error?.code === "PHOTO_TOO_LARGE") return t("outputLarge");
    if (error?.code === "PHOTO_DAY_LIMIT") return t("dayLimit");
    if (error?.code === "PHOTO_LIBRARY_FULL") return t("libraryFull");
    if (error?.code === "PHOTO_MONTHLY_LIMIT") return t("monthlyLimit");
    if (error?.code === "PHOTO_LOCAL_FULL") return t("localFull");
    if (error?.status === 401 || error?.status === 403) return t("session");
    if (error?.code === "PHOTO_STORAGE_UNAVAILABLE" || error?.code === "PHOTO_FAILED" || error?.status >= 500) return t("service");
    if (error instanceof TypeError) return t("network");
    return t("generic");
  }

  async function load(nextDate) {
    date = nextDate;
    const version = ++requestVersion;
    setView({ photos: [], status: "", error: false });
    if (!view.enabled || !date) return [];
    try {
      const rows = await store.list(date, date);
      if (version !== requestVersion) return photos();
      setView({ photos: rows });
      return rows;
    } catch (error) {
      if (version === requestVersion) setStatus(errorText(error), true);
      return [];
    }
  }

  async function upload(file) {
    if (!view.enabled || view.busy || !date || photos().length >= MAX_PER_DAY) return;
    // The day is fixed when the photo is picked; switching days while it compresses does not move it (M6-2).
    const uploadDate = date;
    setView({ busy: true, status: t("processing"), error: false });
    try {
      const compressed = await compressPhoto(file);
      setStatus(t("uploading"));
      const saved = await store.save(uploadDate, compressed.blob, compressed.width, compressed.height);
      if (date === uploadDate) setView({ photos: [...photos(), saved], status: t("saved"), error: false });
      else setView({ status: t("saved"), error: false });
      options.onChange?.({ date: uploadDate, photos: date === uploadDate ? [...photos()] : undefined });
      options.onToast?.(t("saved"));
    } catch (error) {
      console.warn("Photo save failed", error);
      setStatus(errorText(error), true);
    } finally {
      setView({ busy: false });
    }
  }

  async function removePhoto(id) {
    if (view.busy || !(await (globalThis.appConfirm || (m => Promise.resolve(globalThis.confirm(m))))(t("confirmDelete")))) return;
    setView({ busy: true, status: t("deleting"), error: false });
    try {
      await store.remove(id);
      setView({ photos: photos().filter(photo => photo.id !== id), status: "", error: false });
      options.onChange?.({ date, photos: [...photos()] });
    } catch (error) {
      setStatus(errorText(error), true);
    } finally {
      setView({ busy: false });
    }
  }

  // Framing changes are kept in the frames pref; a new photos array makes the thumbnails redraw.
  function reframe(photo, frame) {
    saveFrame(photo, frame);
    setView({ photos: [...photos()] });
    options.onChange?.({ date, photos: [...photos()] });
  }

  async function listRange(from, to) {
    if (!view.enabled) return [];
    return store.list(from, to);
  }

  // For export: the photos without their bytes, then one file at a time.
  async function listEntries(from, to) {
    if (!view.enabled) throw new Error(t("unavailable"));
    return store.entries(from, to);
  }

  async function readPhoto(id) {
    if (!view.enabled) throw new Error(t("unavailable"));
    return store.read(id);
  }

  async function restorePhoto(photo, blob) {
    if (!view.enabled) throw new Error(t("unavailable"));
    const saved = await store.save(photo.date, blob, photo.width, photo.height, photo.backupId || photo.id);
    if (date === photo.date && !photos().some(item => item.id === saved.id)) setView({ photos: [...photos(), saved] });
    return saved;
  }

  actions = { upload, removePhoto, reframe };
  // ⌘V / Ctrl+V a copied photo while the day's mood panel is open (user 11/15). Text pastes are left alone.
  const section = () => document.getElementById("moodPhotoSection");
  if (!create.pasteBound) {
    create.pasteBound = true;
    document.addEventListener("paste", event => {
      const host = section();
      if (!host || host.hidden || !host.offsetParent || !view.enabled || view.busy) return;
      const file = [...(event.clipboardData?.items || [])].find(item => item.kind === "file" && item.type.startsWith("image/"))?.getAsFile();
      if (!file) return;
      // Text copied together with an image (Word, web pages) goes into the box being typed in (M6-27).
      if (event.clipboardData?.getData("text/plain") && event.target?.closest?.("textarea, input, [contenteditable]")) return;
      event.preventDefault();
      actions.upload(file);
    });
  }
  return {
    load,
    listRange,
    listEntries,
    readPhoto,
    restorePhoto,
    setLanguage(next) { setView({ language: copy[next] ? next : "en" }); },
    setEnabled(next) { setView({ enabled: Boolean(next) }); },
    photos() { return [...photos()]; },
  };
}
