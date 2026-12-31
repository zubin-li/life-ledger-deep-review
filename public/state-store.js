// Big state blobs live in IndexedDB: localStorage is capped at ~5 MB per origin (WebKit counts
// UTF-16), and a 2,200-row bank import overflowed it so "Import" silently did nothing (12/2026).
// The facade below stays synchronous and localStorage-shaped so app.js keeps its synchronous
// state model: boot preloads every IndexedDB entry into memory, then loads the app scripts.
// Writes update memory at once and reach IndexedDB in the background (latest value per key wins).
(function (root) {
  "use strict";
  const scriptLoads = new Map();
  root.LifeLedgerLoadScript = function loadScript(src) {
    if (!scriptLoads.has(src)) {
      const promise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.onload = () => resolve();
        script.onerror = () => { script.remove(); reject(new Error(`Unable to load ${src}`)); };
        document.head.appendChild(script);
      });
      scriptLoads.set(src, promise);
      // A failed offline/cache read may be retried on the next explicit use.
      void promise.catch(() => scriptLoads.delete(src));
    }
    return scriptLoads.get(src);
  };
  root.LifeLedgerLoadMoney = () => Promise.all([
    "./vendor/echarts.lite.js?v=2.3.6", "./brand-logos.js?v=2.3.6", "./bank-import.js?v=2.3.6",
  ].map(root.LifeLedgerLoadScript));
  // Startup stays light; Money's scripts are parsed once the app is idle, so the first visit is not slow either.
  if (typeof root.addEventListener === "function") {
    root.addEventListener("load", () => {
      const idle = root.requestIdleCallback || (fn => setTimeout(fn, 1500)); // WKWebView has no requestIdleCallback
      idle(() => root.LifeLedgerLoadMoney().catch(() => {}), { timeout: 4000 });
    }, { once: true });
  }

  const DB_NAME = "life-ledger-store";
  const STORE = "kv";
  const MOVED_KEY = "life-ledger-store-v1"; // set once the big keys live in IndexedDB
  // Keys that hold a whole copy of the user's records; everything else stays in localStorage.
  const BIG_KEYS = new Set([
    "life-ledger-v1", "life-ledger-preview-demo-showcase-v1", "life-ledger-sync-conflict-v1",
    "life-ledger-restore-safety-v1", "life-ledger-earlier-records", "life-ledger-sync-base-v1",
    "life-ledger-restore-safety-v1-demo-showcase-v1", "life-ledger-sync-base-v1-local",
    "life-ledger-restore-safety-v1-history", "life-ledger-restore-safety-v1-demo-showcase-v1-history",
    "life-ledger-clearing", "life-ledger-clearing-demo-showcase-v1",
  ]);
  const memory = new Map();
  const pending = new Map();
  const persisted = new Map();
  const flushWaiters = [];
  let db = null;
  let writing = false, sealed = false;
  let lastError = null;
  let errorHandler = null;

  const request = r => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  const done = tx => new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error || new Error("IndexedDB write aborted"));
  });

  function openDb() {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("IndexedDB did not open")), 5000);
      const open = root.indexedDB.open(DB_NAME, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onsuccess = () => { clearTimeout(timer); resolve(open.result); };
      open.onerror = () => { clearTimeout(timer); reject(open.error); };
    });
  }

  const updatedAt = raw => { try { return Number(JSON.parse(raw)?.meta?.updatedAt) || 0; } catch { return 0; } };

  // Moves big keys out of localStorage. A localStorage copy normally exists only before the first
  // run (or after an older app version wrote it); when both copies exist the newer state wins and
  // the other is kept as "<key>-superseded", so no differing copy is ever dropped.
  async function moveFromLocalStorage(database) {
    for (const key of BIG_KEYS) {
      const legacy = root.localStorage.getItem(key);
      if (legacy == null) continue;
      const current = memory.get(key);
      const keepCurrent = current != null && current !== legacy && updatedAt(current) > updatedAt(legacy);
      const tx = database.transaction(STORE, "readwrite");
      if (current != null && current !== legacy) tx.objectStore(STORE).put(keepCurrent ? legacy : current, `${key}-superseded`);
      if (!keepCurrent) tx.objectStore(STORE).put(legacy, key);
      await done(tx);
      const check = await request(database.transaction(STORE).objectStore(STORE).get(key));
      if (check !== (keepCurrent ? current : legacy)) throw new Error(`IndexedDB copy of ${key} did not verify`);
      memory.set(key, check);
      // Marked before the first original goes: a failure on a later key must not fall back to a localStorage
      // that no longer holds this one and show an empty app (M2-12).
      root.localStorage.setItem(MOVED_KEY, "1");
      root.localStorage.removeItem(key);
    }
  }

  async function boot() {
    try {
      if (!root.indexedDB) throw new Error("IndexedDB unavailable");
      const database = await openDb();
      const store = database.transaction(STORE).objectStore(STORE);
      const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())]);
      keys.forEach((key, i) => memory.set(key, values[i]));
      await moveFromLocalStorage(database);
      root.localStorage.setItem(MOVED_KEY, "1");
      for (const [key, value] of memory) persisted.set(key, value);
      db = database;
    } catch (error) {
      memory.clear();
      // Once the records live in IndexedDB, starting on the empty localStorage path would show an
      // empty app whose first save could later overwrite them. Stop and offer a reload instead.
      if (root.localStorage.getItem(MOVED_KEY) === "1") { showStorageError(error); throw error; }
      // Never migrated: localStorage still holds everything (nothing is removed before its
      // IndexedDB copy verified). Saves that overflow it now report visibly.
      console.warn("Life Ledger storage: using localStorage", error);
    }
  }

  function showStorageError(error) {
    console.error("Life Ledger storage: IndexedDB unavailable", error);
    const lang = (root.localStorage.getItem("life-ledger-language") || navigator.language || "").slice(0, 2);
    const text = lang === "de" ? ["Deine Einträge konnten gerade nicht geöffnet werden. Sie sind nicht verloren.", "Neu laden"]
      : lang === "zh" ? ["暂时打不开本机记录，记录没有丢失。", "重新打开"]
      : ["Your records could not be opened just now. They are not lost.", "Reload"];
    const box = document.createElement("div");
    box.setAttribute("role", "alert");
    box.style.cssText = "position:fixed;inset:0;display:grid;place-content:center;gap:16px;padding:24px;text-align:center;font:16px system-ui;background:Canvas;color:CanvasText;z-index:2147483647";
    const message = document.createElement("p");
    message.textContent = text[0];
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text[1];
    button.addEventListener("click", () => location.reload());
    box.append(message, button);
    document.body.append(box);
  }

  async function put(batch, options) {
    const tx = db.transaction(STORE, "readwrite", options);
    const store = tx.objectStore(STORE);
    // Compare and write in the same IDB transaction: another tab's newer full copy must
    // never be overwritten by this tab's stale in-memory copy. Reload to reconcile.
    for (const [key, value] of batch) {
      const check = store.get(key);
      check.onsuccess = () => {
        if ((check.result ?? null) !== (persisted.get(key) ?? null)) {
          lastError = new Error("Records changed in another window. Reload before saving.");
          tx.abort();
          return;
        }
        value === null ? store.delete(key) : store.put(value, key);
      };
    }
    await done(tx);
    for (const [key, value] of batch) value === null ? persisted.delete(key) : persisted.set(key, value);
  }

  async function drain() {
    writing = true;
    let reopened = false;
    while (pending.size && db) {
      const batch = [...pending];
      pending.clear();
      try {
        await put(batch);
        lastError = null;
      } catch (error) {
        // Keep the unsaved values (unless a newer one is queued) so the next save retries them.
        for (const [key, value] of batch) if (!pending.has(key)) pending.set(key, value);
        // A connection the browser closed (storage pressure, another tab upgrading) is opened again once (M2-24).
        if (error?.name === "InvalidStateError" && !reopened) {
          reopened = true;
          try { db = await openDb(); continue; } catch {}
        }
        lastError = error;
        errorHandler?.(error);
        break;
      }
    }
    writing = false;
    flushWaiters.splice(0).forEach(resolve => resolve(lastError));
  }

  // Replaces whole records: everything build() returns ({ key: text, or null to delete }) in one write, or nothing.
  // build() runs when no other write is out, so it sees every save made before. After that this page writes nothing
  // more, whatever still runs in it: the caller reloads. False when build() returned nothing; throws when the write
  // failed, and then the page goes on as before.
  async function replaceAll(build) {
    while (writing) await new Promise(resolve => flushWaiters.push(resolve));
    if (sealed) throw new Error("Already replaced");
    const values = build();
    if (!values) return false;
    const entries = Object.entries(values);
    if (!db) { replaceInLocalStorage(entries); return sealed = true; }
    for (const [key] of entries) if (!BIG_KEYS.has(key) && !memory.has(key)) throw new Error(`Not a record key: ${key}`);
    writing = true;
    const write = () => put(new Map([...pending, ...entries]), { durability: "strict" });
    try {
      await write().catch(async error => {
        if (error?.name !== "InvalidStateError") throw error;
        db = await openDb();
        return write();
      });
      sealed = true;
      pending.clear();
    } finally {
      writing = false;
      if (pending.size) void drain();
      else flushWaiters.splice(0).forEach(resolve => resolve(lastError));
    }
    return true;
  }

  // Without IndexedDB: one by one, deletions last, so that a whole copy exists at every moment.
  function replaceInLocalStorage(entries) {
    const before = entries.map(([key]) => [key, root.localStorage.getItem(key)]);
    const put = ([key, value]) => value === null ? root.localStorage.removeItem(key) : root.localStorage.setItem(key, value);
    try { [...entries].sort((a, b) => (a[1] === null) - (b[1] === null)).forEach(put); }
    catch (error) { before.forEach(put); throw error; }
  }

  function queue(key, value) {
    pending.set(key, value);
    if (!writing) void drain();
  }

  const store = {
    getItem(key) {
      if (!db || !BIG_KEYS.has(key)) return root.localStorage.getItem(key);
      return memory.has(key) ? memory.get(key) : null;
    },
    replaceAll,
    setItem(key, value) {
      if (sealed) return;
      if (!db || !BIG_KEYS.has(key)) return root.localStorage.setItem(key, value);
      memory.set(key, String(value));
      queue(key, String(value));
    },
    removeItem(key) {
      if (sealed) return;
      if (!db || !(BIG_KEYS.has(key) || memory.has(key))) return root.localStorage.removeItem(key);
      memory.delete(key);
      queue(key, null);
    },
    keys() { return db ? [...memory.keys()] : []; },
    // Resolves with the last write error (null when everything reached disk).
    flush() {
      // Waiting for a save retries what an earlier failure left queued, instead of answering with the old error (M2-24).
      if (!writing && pending.size && db) void drain();
      if (!writing) return Promise.resolve(lastError);
      return new Promise(resolve => flushWaiters.push(resolve));
    },
    onError(handler) {
      errorHandler = handler;
      if (lastError) handler(lastError);
    },
    get backend() { return db ? "indexeddb" : "localStorage"; },
  };

  // The app scripts sit in an inert <template> and run only after the state is in memory.
  // They were written for parser-time loading (they wait for DOMContentLoaded when readyState is
  // "loading"), so readyState reads "loading" until the last one ran, then DOMContentLoaded (and
  // load, if it already passed) is replayed. Same boot order as before, no per-script changes.
  function loadScripts() {
    const template = document.getElementById("lifeLedgerScripts");
    if (!template) return Promise.resolve();
    const tags = [...template.content.querySelectorAll("script")];
    const loaded = new Promise(resolve => root.addEventListener("load", resolve, { once: true }));
    let loadFired = document.readyState === "complete";
    void loaded.then(() => { loadFired = true; });
    Object.defineProperty(document, "readyState", { configurable: true, get: () => "loading" });
    const add = tag => new Promise((resolve, reject) => {
      const script = document.createElement("script");
      if (tag.type) script.type = tag.type;
      script.src = tag.getAttribute("src");
      script.async = false;
      script.onload = () => resolve();
      // A page script that fails to load stops the start with a visible message instead of a half-working page (ARCH-18).
      script.onerror = () => reject(new Error(`Script load failed: ${script.src}`));
      document.body.appendChild(script);
    });
    // React renders the whole document first (ui/app.jsx), so every page script finds its elements; then
    // classic scripts run in document order, then modules, then React starts the parts that read data.
    // The <script data-ui-runtime> placeholder marks where the page runtime (ui/app/) starts: after the data
    // core, before the classic scripts that use its functions.
    const classic = tags.filter(tag => tag.type !== "module");
    const modules = tags.filter(tag => tag.type === "module");
    const at = classic.findIndex(tag => tag.hasAttribute("data-ui-runtime"));
    const before = at < 0 ? classic : classic.slice(0, at), after = at < 0 ? [] : classic.slice(at + 1);
    let ui = null;
    return import(new URL(template.dataset.ui, document.baseURI).href)
      .then(module => { ui = module; ui.mount(); })
      .then(() => Promise.all(before.map(add)))
      .then(() => at >= 0 && ui.runtime())
      .then(() => Promise.all(after.map(add)))
      .then(() => Promise.all(modules.map(add)))
      .then(() => ui.start())
      .then(() => {
        delete document.readyState;
        document.dispatchEvent(new Event("DOMContentLoaded"));
        if (loadFired) root.dispatchEvent(new Event("load"));
      })
      .catch(error => {
        delete document.readyState;
        console.error("Life Ledger failed to start", error);
        const note = document.createElement("div");
        note.setAttribute("role", "alert");
        note.style.cssText = "position:fixed;inset:auto 16px 16px;z-index:99999;padding:12px 16px;border-radius:10px;background:#7f1d1d;color:#fff;font:14px system-ui";
        note.textContent = "Life Ledger could not finish loading. Please reload the page. / 加载未完成，请刷新页面。";
        document.body.appendChild(note);
        throw error;
      });
  }

  const domReady = document.readyState === "loading"
    ? new Promise(resolve => document.addEventListener("DOMContentLoaded", resolve, { once: true }))
    : Promise.resolve();
  store.ready = Promise.all([boot(), domReady]).then(loadScripts);
  root.LifeLedgerStateStore = store;
})(window);
