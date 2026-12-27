// Insight screenshots: content-addressed ids (re-importing a week stores nothing twice), shrinking of photo-sized
// files, and storage where the photo wall keeps media: the cloud edition → private R2 (/api/wall/<id>), local web
// and the Mac app → this device's IndexedDB.
import { pageState } from "./page.js";

const BIG = 1024 * 1024; // screenshots are tens to hundreds of KB; bigger files are likely photos
const str = (v, max) => typeof v === "string" ? v.slice(0, max) : "";
const cloud = () => !globalThis.LifeLedgerStorageSuffix && pageState.cloudMode && pageState.cloudProvider === "cloudflare";
const ns = () => globalThis.LifeLedgerStorageSuffix || "";

async function mediaId(blob) {
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

async function shrink(blob) {
  const bmp = await createImageBitmap(blob), size = { w: bmp.width, h: bmp.height };
  // Camera formats can carry location and device data: always redrawn, so only pixels are stored (M6-10).
  const camera = /jpe?g|heic|heif/i.test(blob.type);
  if (blob.size <= BIG && !camera) { bmp.close?.(); return { blob, ...size, shrunk: false }; }
  // Keep full resolution (text must stay sharp on a computer screen); only cap huge photos at 4000px.
  // WebP q.9 keeps text crisp at ~1/3 of a PNG; browsers that can't encode WebP fall back to JPEG.
  const scale = Math.min(1, 4000 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  let out = null;
  for (const q of [.9, .85, .8]) { out = await new Promise(ok => c.toBlob(ok, "image/webp", q)); if (!out || out.type !== "image/webp") break; if (out.size <= BIG) break; }
  if (!out || out.type !== "image/webp") out = await new Promise(ok => c.toBlob(ok, "image/jpeg", .9));
  if (!out || (out.size >= blob.size && !camera)) return { blob, ...size, shrunk: false }; // re-encoding didn't help: keep the original
  return { blob: out, w: c.width, h: c.height, shrunk: true };
}

let db;
const open = space => db ||= new Promise((ok, no) => {
  const r = indexedDB.open("life-ledger-insights" + space, 1);
  r.onupgradeneeded = () => r.result.createObjectStore("images", { keyPath: "id" });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const run = (space, mode, fn) => open(space).then(d => new Promise((ok, no) => {
  const tx = d.transaction("images", mode), q = fn(tx.objectStore("images"));
  tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error);
}));

async function put(id, blob) {
  if (!cloud()) return run(ns(), "readwrite", s => s.put({ id, blob }));
  const r = await fetch(`/api/wall/${id}`, { method: "PUT", headers: { "content-type": blob.type || "image/jpeg" }, body: blob, credentials: "same-origin" });
  if (!r.ok) throw new Error("upload " + r.status);
}
async function get(id) {
  if (!cloud()) return run(ns(), "readonly", s => s.get(id)).then(r => r?.blob || null);
  const r = await fetch(`/api/wall/${id}`, { credentials: "same-origin" });
  return r.ok ? r.blob() : null;
}

export async function storeImages(json) {
  const out = {}; let big = 0, failed = 0;
  for (const raw of Array.isArray(json?.items) ? json.items : []) {
    const key = `${str(json.week, 10)}:${str(raw?.id, 80)}`, list = [];
    for (const img of (Array.isArray(raw?.images) ? raw.images : []).slice(0, 12)) {
      try {
        if (!/^data:image\/(jpeg|png|webp|heic|heif);base64,/.test(img?.data || "")) continue;
        const src = await (await fetch(img.data)).blob(), s = await shrink(src), id = await mediaId(s.blob);
        await put(id, s.blob); if (s.shrunk) big++;
        list.push({ id, type: s.blob.type, size: s.blob.size, w: s.w, h: s.h, shrunk: s.shrunk, original: src.size });
      } catch { failed++; }
    }
    out[key] = list;
  }
  return { images: out, big, failed };
}

// Screenshots of insights deleted over 30 days ago are removed from storage unless a kept insight
// still shows the same image (ids are content hashes and can be shared) (M6-22).
export async function purgeDeletedImages(d, now = Date.now()) {
  const ids = item => (item.images || []).flatMap(m => [m.id, m.thumb]).filter(Boolean);
  const items = Object.values(d?.weeks || {}).flatMap(w => w.items || []);
  const keep = new Set(items.filter(i => !d.deleted?.[i.id]).flatMap(ids));
  const drop = new Set(items.filter(i => d.deleted?.[i.id] && now - d.deleted[i.id] > 30 * 864e5).flatMap(ids).filter(id => !keep.has(id)));
  // ponytail: on-device copies only. In the cloud edition this device's copy of the data may be older than the
  // server's (a restore not pulled yet could still use an image), and the server deletes without checking, so cloud
  // images stay; a server-side sweep that checks references is the upgrade if their space ever matters.
  if (cloud()) return 0;
  for (const id of drop) {
    try { await run(ns(), "readwrite", s => s.delete(id)); } catch { /* tried again next time */ }
  }
  return drop.size;
}

const urls = new Map();
export function imageUrl(id) {
  if (!urls.has(id)) urls.set(id, get(id).then(b => b ? URL.createObjectURL(b) : "").catch(() => ""));
  return urls.get(id);
}
