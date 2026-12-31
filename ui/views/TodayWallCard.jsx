// Photo walls on Today (any number of instances, user 10/21: wall, wall2, wall3), converted from
// public/today-widgets.js (858ede8 today-extras wall). Each wall has its own store and prefs (suffix "", "-2", "-3").
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { readData, renderView, updateData, useViewTick } from "../data-store.js";
import { pageState } from "../page.js";
import { checkSampleUnchanged, isDemoWorkspaceActive } from "../demo.js";
import { useTw } from "./today-widget-text.js";
import { NS, readPref, savePref } from "./today-prefs.js";
import { Art } from "./TodayWidgetShells.jsx";

const MEDIA_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const view = () => document.getElementById("todayView");
const cardEl = id => document.querySelector(`#todayView > [data-card="${id}"]`);
const onScreen = id => { const c = cardEl(id); return Boolean(c) && !c.hidden && view().classList.contains("active") && !document.hidden; };
const pos = row => `${row.x ?? 50}% ${row.y ?? 50}%`;

function makeWall(id, suffix) {
  // Local edition: a tiny IndexedDB store per wall.
  const local = (() => {
    let db;
    const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open("life-ledger-wall" + suffix + NS(), 1); r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" }); r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; ok(r.result); }; r.onerror = () => no(r.error); });
    const run = (mode, fn) => open().then(d => new Promise((ok, no) => { const tx = d.transaction("photos", mode), q = fn(tx.objectStore("photos")); tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error || q.error); }));
    return { all: () => run("readonly", s => s.getAll()), put: row => run("readwrite", s => s.put(row)), delete: key => run("readwrite", s => s.delete(key)) };
  })();
  // Cloud edition (user 10/28): files in your own R2 (/api/wall/<id>), the list in the synced record (wallMedia),
  // so every device shows the same wall. The first device that opens with photos in its browser brings them up.
  const cloudOn = () => !NS() && pageState.cloudMode && pageState.cloudProvider === "cloudflare";
  const cloud = (() => {
    const blobs = new Map();
    const list = () => (Array.isArray(readData().wallMedia?.[id]) ? readData().wallMedia[id] : null);
    const writeList = rows => { updateData(data => { data.wallMedia = { ...(data.wallMedia || {}), [id]: rows.map(({ blob, ...row }) => row) }; }); };
    async function upload(row) {
      const r = await fetch(`/api/wall/${row.id}`, { method: "PUT", headers: { "content-type": row.type }, body: row.blob, credentials: "same-origin" });
      if (!r.ok) throw new Error(`upload ${r.status}`);
      blobs.set(row.id, row.blob);
    }
    async function blob(row) {
      if (blobs.has(row.id)) return blobs.get(row.id);
      const r = await fetch(`/api/wall/${row.id}`, { credentials: "same-origin" });
      if (!r.ok) throw new Error(`read ${r.status}`);
      const b = await r.blob(); blobs.set(row.id, b); return b;
    }
    return {
      list,
      async all() {
        let rows = list();
        if (!rows) {
          // Seed only after the cloud record has been read, so another device's wall is never overwritten.
          if (!globalThis.LifeLedgerCloudPulled) { w.waiting = true; return []; }
          w.waiting = false;
          const mine = (await local.all().catch(() => [])).filter(r => MEDIA_ID.test(r.id) && r.blob).sort((a, b) => a.created - b.created);
          if (!mine.length) return [];
          for (const row of mine) await upload(row);
          if (!list()) writeList(mine);
          rows = list() || [];
        }
        const out = [];
        let failed = 0;
        for (const row of rows) { try { out.push({ ...row, blob: await blob(row) }); } catch { failed += 1; /* tried again below */ } }
        out.failed = failed;
        return out;
      },
      async put(row) {
        if (!(list() || []).some(r => r.id === row.id)) await upload(row);
        // The list is read after the upload, so photos synced in meanwhile are kept (M5-8).
        const rows = list() || [], known = rows.some(r => r.id === row.id);
        writeList(known ? rows.map(r => (r.id === row.id ? row : r)) : rows.concat(row));
      },
      async delete(mediaId) {
        const r = await fetch(`/api/wall/${mediaId}`, { method: "DELETE", credentials: "same-origin" });
        if (!r.ok) throw new Error(`delete ${r.status}`);
        blobs.delete(mediaId); writeList((list() || []).filter(row => row.id !== mediaId));
      },
    };
  })();
  const store = { all: () => (cloudOn() ? cloud : local).all(), put: row => (cloudOn() ? cloud : local).put(row), delete: key => (cloudOn() ? cloud : local).delete(key) };
  const listeners = new Set();
  const PREFS = "life-ledger-wall-prefs" + suffix;
  const w = {
    id, rows: [], at: 0, loaded: false, hold: false, waiting: false, sig: "", version: 0,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    emit() { w.version += 1; listeners.forEach(fn => fn()); },
    prefs: () => ({ auto: true, fit: "cover", ...(readPref(PREFS) || {}) }),
    setPrefs(patch) { savePref(PREFS, { ...w.prefs(), ...patch }); w.emit(); },
    step(d) { if (w.rows.length < 2) return; w.at = (w.at + d + w.rows.length) % w.rows.length; w.emit(); },
    select(i) { w.at = i; w.emit(); },
    setHold(on) { w.hold = on; w.emit(); },
    load() {
      if (w.loaded || cardEl(id)?.hidden !== false) return;
      w.loaded = true; w.sig = cloudOn() ? JSON.stringify(cloud.list()) : "";
      const reading = w.reading = {}; // only the newest reading counts
      store.all().then(rows => {
        if (w.reading !== reading) return;
        w.reading = null;
        const failed = rows.failed || 0;
        w.rows = rows.sort((a, b) => a.created - b.created); w.at = Math.min(w.at, Math.max(0, w.rows.length - 1)); w.emit();
        // Some files did not download (offline, hiccup): load again a few times, and when back online (M5-36).
        if (failed && (w.retries = (w.retries || 0) + 1) <= 3) setTimeout(() => { w.loaded = false; w.load(); }, 20000);
        else if (!failed) w.retries = 0;
      }).catch(() => { if (w.reading === reading) { w.reading = null; w.loaded = false; } });
    },
    // The sample was dropped: its photos leave the screen too, and a reading that is under way starts again.
    forgetSample() {
      w.rows = w.rows.filter(row => !isSamplePhoto(row)); w.at = 0; w.emit();
      if (w.reading) { w.loaded = false; w.load(); }
    },
    async add(files) {
      try {
        if (w.rows.length + files.length > 20) throw new Error("invalid");
        const ok = f => f.size && f.size <= 50 * 1024 * 1024 && (/^image\/(jpeg|png|webp|gif)$/.test(f.type) || (/^video\//.test(f.type) && document.createElement("video").canPlayType(f.type)));
        if (!files.every(ok)) throw new Error("invalid");
        const now = Date.now();
        for (const [i, f] of files.entries()) { const row = { id: crypto.randomUUID(), name: f.name, type: f.type, blob: f, created: now + i, x: 50, y: 50 }; await store.put(row); w.rows.push(row); }
        w.at = Math.max(0, w.rows.length - files.length);
        return cloudOn() ? "wallCloud" : "wallLocal"; // says where it was really saved (M5-25)
      } catch (e) { return e.message === "invalid" ? "invalidMedia" : "storageError"; }
      finally { w.emit(); void checkSampleUnchanged(); }
    },
    commit() { const row = w.rows[w.at]; if (row) store.put(row).catch(() => {}); w.emit(); },
    async remove() {
      const row = w.rows[w.at];
      if (!row) return;
      // Kept on screen when the delete failed, so it does not come back later by surprise (M5-17).
      try { await store.delete(row.id); } catch { return "storageError"; }
      w.rows.splice(w.at, 1); w.at = Math.max(0, Math.min(w.at, w.rows.length - 1)); w.emit(); void checkSampleUnchanged();
    },
    // The sample workspace starts with a filled, visible photo wall (persona photos stored like user media).
    async seedDemo(names) {
      if ((await store.all()).length) return;
      for (const [i, name] of names.entries()) {
        try { const blob = await (await fetch(`./assets/demo-memories/${name}.jpg`)).blob(); if (!isDemoWorkspaceActive()) return; await store.put({ id: "demo-" + name, name, type: "image/jpeg", blob, created: i, x: 50, y: 50 }); } catch { /* sample photo missing */ }
      }
      w.loaded = false; globalThis.LifeLedgerTodayCards?.show(id); w.load();
    },
    // Another device changed this wall (cloud edition): load it again.
    sync() { if (cloudOn() && w.loaded && (w.waiting || JSON.stringify(cloud.list()) !== w.sig)) { w.loaded = false; w.load(); } },
  };
  return w;
}

const isSamplePhoto = row => String(row.id).startsWith("demo-");
export const walls = { wall: makeWall("wall", ""), wall2: makeWall("wall2", "-2"), wall3: makeWall("wall3", "-3") };
if (typeof window !== "undefined") window.addEventListener("online", () => Object.values(walls).forEach(w => { if (w.retries) { w.retries = 0; w.loaded = false; w.load(); } }));
const useWall = w => useSyncExternalStore(w.subscribe, () => w.version, () => w.version);

// Page code still calls these: repaint the extra cards, and reload walls after a cloud pull.
globalThis.LifeLedgerTodayWidgets = {
  render: () => renderView("todayWidgets"),
  reload: () => renderView("todayWidgets"),
  forgetSamplePhotos: () => Object.values(walls).forEach(w => w.forgetSample()),
  syncWalls: () => Object.values(walls).forEach(w => w.sync()),
};

let seeded = false;
function seedDemoWalls() {
  if (seeded) return;
  seeded = true;
  setTimeout(() => {
    if (!globalThis.LifeLedgerDemoWorkspace?.isDemoActive?.(readData()) || readPref("life-ledger-wall-demo-seeded")) return;
    savePref("life-ledger-wall-demo-seeded", 1);
    void walls.wall.seedDemo(["spree-sunset", "run-park", "meetup-talk", "weekend-hike", "analyst-desk", "dinner-friends"]);
    // a second wall shows that any card can be added more than once (user 10/21)
    void walls.wall2.seedDemo(["dashboard-screen", "team-whiteboard", "notebook-plan", "german-books"]);
  }, 1200);
}

// One object URL per blob, released when the blob changes or the element goes.
function useObjectUrl(blob) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : ""), [blob]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}
function Media({ row, fit, mediaRef }) {
  const url = useObjectUrl(row.blob);
  const style = { objectPosition: pos(row), objectFit: fit };
  return row.type.startsWith("video/")
    ? <video ref={mediaRef} src={url} muted loop playsInline style={style} />
    : <img ref={mediaRef} src={url} alt={row.name} style={style} />;
}

function WallCard({ id }) {
  const t = useTw();
  const w = walls[id];
  useWall(w);
  const tick = useViewTick("todayWidgets");
  const [visible, setVisible] = useState(0);
  const article = useRef(null), media = useRef(null), swipe = useRef({ x: null, swiped: false });
  const row = w.rows[w.at], prefs = w.prefs();
  useEffect(() => { seedDemoWalls(); }, []);
  useEffect(() => { w.load(); }, [tick, visible]);
  // Plays and auto-advances only while on screen: the page tab, the Today view and the card being shown.
  useEffect(() => {
    const bump = () => setVisible(n => n + 1);
    document.addEventListener("visibilitychange", bump);
    const mo = new MutationObserver(bump);
    mo.observe(view(), { attributes: true, attributeFilter: ["class"] });
    mo.observe(article.current.closest(".tc-card"), { attributes: true, attributeFilter: ["hidden"] });
    return () => { document.removeEventListener("visibilitychange", bump); mo.disconnect(); };
  }, []);
  // The styles read these on the grid card (as the old script set them).
  useLayoutEffect(() => {
    const card = article.current.closest(".tc-card");
    card.classList.toggle("is-empty", !row);
    card.classList.toggle("is-fit", prefs.fit === "contain");
  });
  useEffect(() => {
    const video = media.current?.tagName === "VIDEO" ? media.current : null;
    if (video) { if (!reduced() && onScreen(id)) video.play().catch(() => {}); else video.pause(); }
    if (!prefs.auto || w.rows.length < 2 || w.hold || reduced() || !onScreen(id)) return undefined;
    const timer = setTimeout(() => w.step(1), 8000);
    return () => clearTimeout(timer);
  });
  // On the card: tap the sides, swipe, or arrow keys switch; tapping an empty wall opens its settings.
  const click = e => {
    if (swipe.current.swiped) { swipe.current.swiped = false; return; }
    const a = e.target.closest("[data-wall]")?.dataset.wall;
    if (a) { w.step(a === "next" ? 1 : -1); return; }
    if (!w.rows.length) globalThis.LifeLedgerTodayCards?.openSettings(id);
  };
  const pointerUp = e => {
    const x = swipe.current.x;
    if (x !== null && Math.abs(e.clientX - x) > 40 && !view().classList.contains("tc-editing")) {
      swipe.current.swiped = true; setTimeout(() => { swipe.current.swiped = false; }, 400); w.step(e.clientX < x ? 1 : -1);
    }
    swipe.current.x = null;
  };
  return (
    <article ref={article} className="daily-goals-card tw-card tw-wall" onClick={click}
      onPointerDown={e => { swipe.current.x = e.pointerType === "mouse" ? null : e.clientX; }} onPointerUp={pointerUp} onPointerCancel={() => { swipe.current.x = null; }}>
      <div className="tw-wall-stage" tabIndex={0} role="group" aria-label={row ? `${t("wall")} · ${w.at + 1} / ${w.rows.length} · ${t("wallTip")}` : t("wall")}
        onKeyDown={e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); w.step(e.key === "ArrowRight" ? 1 : -1); } }}>
        {row ? <Media key={row.id} row={row} fit={prefs.fit} mediaRef={media} />
          : <div className="tw-empty"><Art name="empty-photos" /><strong>{t("wallAddHint")}</strong><p>{t("wallEmptyShort")}</p></div>}
      </div>
      <button type="button" className="tw-wall-nav" data-wall="prev" aria-label={t("prev")} hidden={w.rows.length < 2} />
      <button type="button" className="tw-wall-nav" data-wall="next" aria-label={t("next")} hidden={w.rows.length < 2} />
      <div className="tw-wall-dots" aria-hidden="true">{w.rows.length > 1 && w.rows.map((r, i) => <i key={r.id} className={i === w.at ? "on" : ""} />)}</div>
    </article>
  );
}

function Thumb({ row, i, selected, onPick }) {
  const url = useObjectUrl(row.blob);
  return (
    <button type="button" role="option" data-i={i} aria-selected={String(selected)} aria-label={row.name} onClick={onPick}>
      {row.type.startsWith("video/") ? <video src={url} muted /> : <img src={url} alt="" />}
    </button>
  );
}

// Settings: add / remove, auto-play, fill or fit, and a focus point per photo (tap or drag the preview).
function WallSettings({ id }) {
  const t = useTw();
  const w = walls[id];
  useWall(w);
  const [status, setStatus] = useState("");
  const [ratio, setRatio] = useState(null);
  const prev = useRef(null), files = useRef(null);
  const row = w.rows[w.at], prefs = w.prefs();
  useEffect(() => {
    w.setHold(true);
    const st = cardEl(id)?.querySelector(".tw-wall-stage")?.getBoundingClientRect();
    if (st?.width && st.height) setRatio((st.width / st.height).toFixed(3));
    return () => w.setHold(false);
  }, []);
  const setPoint = e => {
    if (!row) return;
    const r = prev.current.getBoundingClientRect();
    row.x = Math.round(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)));
    row.y = Math.round(Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)));
    w.emit();
  };
  const keys = e => {
    const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
    if (!row || !d) return;
    e.preventDefault();
    row.x = Math.min(100, Math.max(0, (row.x ?? 50) + d[0])); row.y = Math.min(100, Math.max(0, (row.y ?? 50) + d[1]));
    w.commit();
  };
  const remove = async () => { if (row && await globalThis.appConfirm(t("removeConfirm"))) { const failed = await w.remove(); if (failed) setStatus(failed); } };
  return (
    <div className="tw-wall-set">
      <div className="tw-wall-set-head">
        <span>{`${t("wallMedia")} · ${w.rows.length}/20`}</span>
        <button type="button" className="secondary-button tw-wall-add" onClick={() => files.current.click()}>{`＋ ${t("addMedia")}`}</button>
        <input ref={files} className="tw-wall-files" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" multiple hidden
          onChange={async e => { const picked = [...e.target.files]; e.target.value = ""; setStatus(await w.add(picked)); }} />
      </div>
      <div className="tw-wall-thumbs" role="listbox" aria-label={t("wallMedia")}>
        {w.rows.map((r, i) => <Thumb key={r.id} row={r} i={i} selected={i === w.at} onPick={() => w.select(i)} />)}
      </div>
      <div className="tw-wall-preview" ref={prev} tabIndex={0} aria-label={t("wallFocus")} hidden={!row} style={ratio ? { "--ar": ratio } : undefined}
        onPointerDown={e => { prev.current.setPointerCapture(e.pointerId); setPoint(e); }}
        onPointerMove={e => { if (prev.current.hasPointerCapture(e.pointerId)) setPoint(e); }}
        onPointerUp={() => w.commit()} onKeyDown={keys}>
        {row && <Media key={row.id} row={row} fit={prefs.fit} />}
        <i className="tw-wall-pin" aria-hidden="true" style={row ? { left: `${row.x ?? 50}%`, top: `${row.y ?? 50}%` } : undefined} />
      </div>
      <p className="tc-note tw-wall-hint" hidden={!row}>{t("wallFocus")}</p>
      <div className="tw-wall-opts">
        <label className="tw-check"><input type="checkbox" className="tw-wall-auto" checked={prefs.auto} onChange={e => w.setPrefs({ auto: e.target.checked })} />{` ${t("wallAuto")}`}</label>
        <span className="tw-seg" role="radiogroup" aria-label={t("wallFit")}>
          <button type="button" data-fit="cover" aria-checked={String(prefs.fit === "cover")} onClick={() => w.setPrefs({ fit: "cover" })}>{t("fill")}</button>
          <button type="button" data-fit="contain" aria-checked={String(prefs.fit === "contain")} onClick={() => w.setPrefs({ fit: "contain" })}>{t("fit")}</button>
        </span>
        <button type="button" className="text-button tw-wall-remove" hidden={!row} onClick={remove}>{t("remove")}</button>
      </div>
      <p className="tw-caption tw-wall-status" role="status">{status ? t(status) : ""}</p>
    </div>
  );
}

export const WALL_CARDS = Object.fromEntries(Object.keys(walls).map(id => [id, () => <WallCard id={id} />]));
export const WALL_PANELS = Object.fromEntries(Object.keys(walls).map(id => [id, () => <WallSettings id={id} />]));
