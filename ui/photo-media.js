// Photo processing and storage for photo memories: decode (HEIC via the vendored converter), shrink and encode
// in the browser, then keep the result on this device (IndexedDB) or in the private cloud store (/api/photos).
// No page state: the mood-dialog controller lives in photo-memories.js.
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
export const MAX_OUTPUT_BYTES = 1_200_000;
export const MAX_EDGE = 1600;
export const MAX_PER_DAY = 3;
const HEIC_CONVERTER_URL = "./vendor/heic2any.min.js?v=0.0.4";
let heicConverterPromise = null;

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    try { canvas.toBlob(resolve, type, quality); }
    catch (error) { reject(error); }
  });
}

function smallerCanvas(source) {
  const scale = 0.78;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw Object.assign(new Error("Photo canvas unavailable"), { code: "PHOTO_PROCESSING_FAILED" });
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function encodePhoto(canvas, type, quality) {
  if (type) return canvasBlob(canvas, type, quality);
  const webp = await canvasBlob(canvas, "image/webp", quality);
  if (webp?.type === "image/webp") return webp;
  return canvasBlob(canvas, "image/jpeg", quality);
}

export function isHeicFile(file) {
  const type = String(file?.type || "").toLowerCase();
  const name = String(file?.name || "").toLowerCase();
  return type === "image/heic" || type === "image/heif" || type === "image/heic-sequence" || type === "image/heif-sequence"
    || /\.(heic|heif)$/i.test(name);
}

export function isPhotoFile(file) {
  return String(file?.type || "").startsWith("image/") || /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(String(file?.name || ""));
}

function inferredPhotoType(file) {
  const type = String(file?.type || "").toLowerCase();
  if (type.startsWith("image/")) return type;
  const name = String(file?.name || "").toLowerCase();
  if (/\.png$/i.test(name)) return "image/png";
  if (/\.webp$/i.test(name)) return "image/webp";
  if (/\.hei[cf]$/i.test(name)) return name.endsWith(".heif") ? "image/heif" : "image/heic";
  return "image/jpeg";
}

async function materializePhoto(file) {
  if (!file.size) throw Object.assign(new Error("Photo source unavailable"), { code: "PHOTO_SOURCE_UNAVAILABLE" });
  try {
    const bytes = await file.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength !== file.size) throw new Error("Incomplete photo source");
    return new File([bytes], file.name || "photo", {
      type: inferredPhotoType(file),
      lastModified: file.lastModified || Date.now(),
    });
  } catch (error) {
    throw Object.assign(new Error("Photo source unavailable"), { code: "PHOTO_SOURCE_UNAVAILABLE", cause: error });
  }
}

function loadHeicConverter() {
  if (typeof globalThis.heic2any === "function") return Promise.resolve(globalThis.heic2any);
  if (heicConverterPromise) return heicConverterPromise;
  heicConverterPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = HEIC_CONVERTER_URL;
    script.async = true;
    script.onload = () => typeof globalThis.heic2any === "function" ? resolve(globalThis.heic2any) : reject(new Error("HEIC converter unavailable"));
    script.onerror = () => reject(new Error("HEIC converter unavailable"));
    document.head.append(script);
  }).catch(error => {
    heicConverterPromise = null;
    throw error;
  });
  return heicConverterPromise;
}

async function decodeBrowserImage(file) {
  if (globalThis.createImageBitmap) {
    try { return await globalThis.createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch { /* Fall through to the image element for broader Safari compatibility. */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decodeImage(file) {
  try {
    return await decodeBrowserImage(file);
  } catch (nativeError) {
    if (!isHeicFile(file)) throw nativeError;
    try {
      const convert = await loadHeicConverter();
      const result = await convert({ blob: file, toType: "image/jpeg", quality: .9, multiple: false });
      const converted = Array.isArray(result) ? result[0] : result;
      if (!(converted instanceof Blob)) throw new Error("HEIC conversion failed");
      return await decodeBrowserImage(converted);
    } catch {
      throw Object.assign(new Error("HEIC photo could not be decoded"), { code: "PHOTO_HEIC_UNSUPPORTED" });
    }
  }
}

export async function compressPhoto(file) {
  if (!(file instanceof File)) throw Object.assign(new Error("Photo required"), { code: "PHOTO_FORMAT_UNSUPPORTED" });
  if (file.size > MAX_SOURCE_BYTES) throw Object.assign(new Error("Source photo too large"), { code: "PHOTO_SOURCE_TOO_LARGE" });
  if (!isPhotoFile(file)) throw Object.assign(new Error("Unsupported photo"), { code: "PHOTO_FORMAT_UNSUPPORTED" });
  const sourceFile = await materializePhoto(file);
  let image;
  try { image = await decodeImage(sourceFile); }
  catch (error) {
    if (error?.code === "PHOTO_HEIC_UNSUPPORTED") throw error;
    throw Object.assign(new Error("Unreadable photo"), { code: "PHOTO_FORMAT_UNSUPPORTED" });
  }
  const sourceWidth = image.width || image.naturalWidth;
  const sourceHeight = image.height || image.naturalHeight;
  if (!sourceWidth || !sourceHeight) throw Object.assign(new Error("Unreadable photo"), { code: "PHOTO_FORMAT_UNSUPPORTED" });
  const scale = Math.min(1, MAX_EDGE / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  let canvas = document.createElement("canvas");
  try {
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Photo canvas unavailable");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
  } catch (error) {
    throw Object.assign(new Error("Photo processing failed"), { code: "PHOTO_PROCESSING_FAILED", cause: error });
  } finally {
    image.close?.();
  }

  let blob = null;
  let outputType = "";
  try {
    for (let resizePass = 0; resizePass < 5; resizePass += 1) {
      for (const quality of [.84, .74, .64, .54, .44]) {
        blob = await encodePhoto(canvas, outputType, quality);
        if (!blob) continue;
        outputType = blob.type === "image/webp" ? "image/webp" : "image/jpeg";
        if (blob.size <= MAX_OUTPUT_BYTES) break;
      }
      if (blob?.size <= MAX_OUTPUT_BYTES || Math.max(canvas.width, canvas.height) <= 720) break;
      canvas = smallerCanvas(canvas);
    }
  } catch (error) {
    throw Object.assign(new Error("Photo processing failed"), { code: "PHOTO_PROCESSING_FAILED", cause: error });
  }
  if (!blob || blob.size > MAX_OUTPUT_BYTES) throw Object.assign(new Error("Compressed photo too large"), { code: "PHOTO_TOO_LARGE" });
  return { blob, width: canvas.width, height: canvas.height };
}

async function responseJson(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || "Photo request failed"), { status: response.status, code: data.code });
  return data;
}

const byDayThenTime = (a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt;

// Local editions (web local + Mac app): photos live in this browser's IndexedDB, never on a server.
// Same shape as the cloud API rows ({ id, date, url, width, height, contentType, createdAt }); url is an object URL.
export const LOCAL_DB = "life-ledger-photos";
export function localStore() {
  const name = LOCAL_DB + (globalThis.LifeLedgerStorageSuffix || "");
  const objectUrls = new Map();
  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("photos", { keyPath: "id" }).createIndex("date", "date");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const run = async (mode, work) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("photos", mode);
      const request = work(tx.objectStore("photos"));
      tx.oncomplete = () => { db.close(); resolve(request?.result); };
      tx.onerror = tx.onabort = event => {
        db.close();
        const error = event.target.error || tx.error || new Error("Local photo storage failed");
        reject(error?.name === "QuotaExceededError" ? Object.assign(new Error("Device storage full"), { code: "PHOTO_LOCAL_FULL" }) : error);
      };
    });
  };
  // Bytes, not Blobs: WebKit refuses Blobs in IndexedDB in some modes (private windows), ArrayBuffers always work.
  // The URL is made when first read: a URL keeps its bytes until the page goes, and a restore saves many photos that
  // nobody looks at (copying a row with a spread would read it).
  const row = ({ id, backupId, date, bytes, width, height, type, createdAt }) => ({
    id, backupId, date, width, height, contentType: type, createdAt,
    get url() {
      if (!objectUrls.has(id)) objectUrls.set(id, URL.createObjectURL(new Blob(bytes ? [bytes] : [], { type })));
      bytes = null; // the URL holds them now
      return objectUrls.get(id);
    },
  });
  return {
    async list(from, to) {
      const records = await run("readonly", store => store.index("date").getAll(IDBKeyRange.bound(from, to)));
      return (records || []).sort(byDayThenTime).map(row);
    },
    // The photos of a range without their bytes: one record at a time, only its size is kept.
    async entries(from, to) {
      const found = [];
      await run("readonly", store => {
        const request = store.index("date").openCursor(IDBKeyRange.bound(from, to));
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          const { id, backupId, date, width, height, type, createdAt, bytes } = cursor.value;
          found.push({ id, backupId, date, width, height, contentType: type, size: bytes?.byteLength, createdAt });
          cursor.continue();
        };
        return request;
      });
      return found.sort(byDayThenTime);
    },
    // A Blob, or null when there is no such photo; any other failure throws.
    async read(id) {
      const record = await run("readonly", store => store.get(id));
      return record?.bytes ? new Blob([record.bytes], { type: record.type }) : null;
    },
    async save(date, blob, width, height, backupId = "") {
      const record = { id: `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, backupId: backupId || "", date, bytes: await blob.arrayBuffer(), type: blob.type || "image/jpeg", width: width || 0, height: height || 0, createdAt: Date.now() };
      record.backupId ||= record.id;
      // Check and add in one transaction, so two tabs cannot both pass the day limit or store one backup twice (M6-21).
      let outcome = null;
      await run("readwrite", store => {
        const same = store.index("date").getAll(IDBKeyRange.only(date));
        same.onsuccess = () => {
          const rows = same.result || [];
          const existing = backupId && rows.find(r => r.backupId === backupId);
          if (existing) outcome = existing;
          else if (rows.length >= MAX_PER_DAY) outcome = "limit";
          else { store.add(record); outcome = record; }
        };
        return same;
      });
      if (outcome === "limit") throw Object.assign(new Error("Day limit"), { code: "PHOTO_DAY_LIMIT" });
      return row(outcome);
    },
    async remove(id) {
      await run("readwrite", store => store.delete(id));
      if (objectUrls.has(id)) { URL.revokeObjectURL(objectUrls.get(id)); objectUrls.delete(id); }
    },
  };
}

async function contentId(date, blob) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", await new Blob([date, blob]).arrayBuffer()));
  const hex = [...bytes.slice(0, 16)].map(b => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function cloudStore() {
  return {
    async list(from, to) {
      const photos = [];
      for (let page = 0; page < 50; page++) {
        const response = await fetch(`/api/photos?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&offset=${photos.length}`, { credentials: "same-origin" }), data = await responseJson(response);
        // A sign-in page can answer with 200: that is no month without photos.
        if (response.redirected || !Array.isArray(data.photos)) throw new Error("Not a photo list");
        photos.push(...data.photos);
        if (!data.more) break; // the library has more than one page: keep reading (M1-13)
      }
      return photos;
    },
    async save(date, blob, width, height, backupId = "") {
      const form = new FormData();
      form.set("photo", blob, `life-ledger-${date}.${blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg"}`);
      form.set("date", date);
      form.set("width", String(width || 1));
      form.set("height", String(height || 1));
      // A retried upload of the same picture for the same day carries the same id, so it is stored once (M1-8).
      form.set("sourceId", backupId || await contentId(date, blob));
      const data = await responseJson(await fetch("/api/photos", { method: "POST", body: form, credentials: "same-origin" }));
      return data.photo;
    },
    async remove(id) {
      await responseJson(await fetch(`/api/photos/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "same-origin" }));
    },
  };
}
