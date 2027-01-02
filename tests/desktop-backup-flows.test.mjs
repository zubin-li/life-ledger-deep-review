// The Mac and Android backup flows of ui/backup.js and ui/restore-records.js, run as they are against the real Mac
// bridge script. Only the page around them and the native commands are stood in for.
import test from "node:test";
import assert from "node:assert/strict";
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, readdirSync, readSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { crc32 } from "node:zlib";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import * as core from "../core/backup.js";
import { create as createPhotoMemories } from "../ui/photo-memories.js";
import { fakeIndexedDB } from "./helpers/fake-idb.mjs";

const KIB = 1024, MIB = 1024 * 1024;
const root = fileURLToPath(new URL("../", import.meta.url));
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// The flows with every other module of the page replaced by `__stubs`.
const flows = (await build({
  absWorkingDir: root, bundle: true, format: "iife", globalName: "flows", write: false,
  stdin: { resolveDir: root, contents: `export * as backup from "./ui/backup.js"; export * as restore from "./ui/restore-records.js";` },
  plugins: [{
    name: "stubs",
    setup(b) {
      b.onResolve({ filter: /^\.\.?\// }, args => args.importer.includes("ui") && !/\/(backup|restore-records)\.js$/.test(args.path) ? { path: "stubs", namespace: "stubs" } : undefined);
      b.onLoad({ filter: /./, namespace: "stubs" }, () => ({ contents: "module.exports = __stubs;" }));
    },
  }],
})).outputFiles[0].text;

// The native commands of backup_io.rs, as far as the page can see them.
function fakeNative(dir, { failWrite, pick, asArray } = {}) {
  const calls = [], sizes = { written: [], read: [] }, handles = new Map();
  let last = 0;
  const target = join(dir, "backup.llmedia");
  const invoke = async (command, args, options) => {
    calls.push(command);
    if (command === "backup_pick_export") {
      const temporary = join(dir, "export.tmp");
      handles.set(++last, { temporary, fd: openSync(temporary, "w"), crc: 0 });
      return { cancelled: false, uri: last };
    }
    if (command === "backup_write_chunk") {
      if (failWrite) throw failWrite; // the Mac bridge rejects with a plain string
      const file = handles.get(Number(options.headers["X-Life-Ledger-Handle"]));
      assert.ok(args instanceof Uint8Array, "raw bytes, not base64");
      sizes.written.push(args.byteLength);
      writeSync(file.fd, args);
      file.crc = crc32(args, file.crc);
      return null;
    }
    if (command === "backup_close_write") {
      const file = handles.get(args.handle);
      assert.equal(args.crc, file.crc >>> 0);
      closeSync(file.fd);
      renameSync(file.temporary, target);
      return { checksum: String(file.crc >>> 0) };
    }
    if (command === "backup_abort_write") {
      const file = handles.get(args.handle);
      closeSync(file.fd);
      rmSync(file.temporary);
      return null;
    }
    if (command === "backup_pick_import") {
      const path = pick?.() ?? target;
      if (!path) return { cancelled: true }; // pick() says false
      handles.set(++last, { fd: openSync(path, "r"), name: path.split(/[\\/]/).pop() });
      return { cancelled: false, uri: last, displayName: handles.get(last).name, length: statSync(path).size };
    }
    if (command === "backup_drop_import") {
      closeSync(handles.get(args.uri).fd);
      handles.delete(args.uri);
      return null;
    }
    if (["backup_open_read", "backup_read_chunk", "backup_close_read"].includes(command) && !handles.has(args.uri ?? args.handle)) throw "invalid-handle";
    if (command === "backup_open_read") {
      Object.assign(handles.get(args.uri), { position: 0, crc: 0 });
      return { handle: args.uri };
    }
    if (command === "backup_read_chunk") {
      const file = handles.get(args.handle), chunk = Buffer.alloc(Math.min(args.maxBytes, MIB));
      const length = readSync(file.fd, chunk, 0, chunk.length, file.position);
      file.position += length;
      const bytes = new Uint8Array(chunk.subarray(0, length));
      file.crc = crc32(bytes, file.crc);
      sizes.read.push(length);
      return asArray ? [...bytes] : bytes.buffer;
    }
    if (command === "backup_close_read") return { checksum: String(handles.get(args.handle).crc >>> 0) };
    throw new Error(`unexpected ${command}`);
  };
  const close = () => { for (const file of handles.values()) try { closeSync(file.fd); } catch { /* already closed */ } };
  const openImports = () => [...handles.values()].filter(file => file.name).map(file => file.name);
  return { invoke, calls, sizes, target, close, openImports };
}

function macBridge(invoke) {
  const window = { __TAURI__: { core: { invoke } } };
  new Function("window", source("desktop/mac/backup-bridge.js"))(window);
  return window.LifeLedgerDesktopBridge;
}

function mediaBackup() {
  const window = {};
  new Function("window", source("core/media-backup.js"))(window);
  return window.LifeLedgerMediaBackup;
}

const photoBytes = size => { const bytes = new Uint8Array(size); for (let i = 0; i < size; i++) bytes[i] = i % 251; return bytes; };
const photoResponse = bytes => async () => ({ ok: true, headers: { get: () => "image/jpeg" }, blob: async () => new Blob([bytes], { type: "image/jpeg" }) });
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const photos = count => Array.from({ length: count }, (_, i) => ({ id: `p${i}`, date: "2026-03-01", url: `blob:${i}` }));
const backupFile = (note = "A") => ({
  format: "life-ledger-backup", schemaVersion: 3, scope: "month", range: { start: "2026-03-01", end: "2026-03-31" },
  data: { habits: [], logs: { "2026-03-01": { completed: [], note } }, exportMeta: { scope: "month" } },
});

const storedPhoto = async () => (await fetch("blob:stored")).blob();

// The app's own photo library over the stand-in IndexedDB.
function library() {
  const idb = fakeIndexedDB();
  globalThis.document ||= { addEventListener() {}, getElementById: () => null };
  const memories = createPhotoMemories({ enabled: true, storage: "local", language: "en" });
  return { idb, memories, rows: () => [...idb.rows("life-ledger-photos", "photos").values()] };
}
const hashes = rows => rows.map(row => [row.backupId, sha(new Uint8Array(row.bytes))]).sort();

// Writes into the picked file where it is: the handle the app holds open reads the new bytes.
function rewrite(target, position, text) {
  const fd = openSync(target, "r+");
  writeSync(fd, Buffer.from(text), 0, Buffer.byteLength(text), position);
  closeSync(fd);
}

// One page: the flows, a Mac (or Android) bridge, and what the user would see.
function page({ mac, android, restorePhoto, memories, photoCount = 3, saveBackupJson, note, dropped = [], confirm = async () => true } = {}) {
  const seen = { alerts: [], toasts: [], notices: [], written: null };
  if (mac && saveBackupJson) mac.saveBackupJson = saveBackupJson;
  const pageState = {
    desktopBridge: mac || null, desktopNativeBackup: Boolean(mac), androidNativeBackup: Boolean(android),
    photosEnabled: true, currentLang: "en", i18n: { en: { locale: "en" } }, MAX_IMPORT_BYTES: 50 * MIB,
    stateStorage: { getItem: () => null }, RESTORE_SAFETY_KEY: "safety", STORAGE_KEY: "records",
    photoMemories: memories || {
      // Every photo is what the mocked fetch() answers.
      listEntries: async () => {
        const { size } = await storedPhoto();
        return photos(photoCount).map(({ url, ...photo }) => ({ ...photo, contentType: "image/jpeg", size }));
      },
      readPhoto: storedPhoto,
      restorePhoto: restorePhoto || (async () => {}),
    },
  };
  const window = {
    LifeLedgerViews: { render() {} }, LifeLedgerMediaBackup: mediaBackup(), LifeLedgerAndroidBackup: android,
    LifeLedgerCore: { backup: { ...core, createBackup: () => backupFile(note) }, restore: { droppedWithSample: () => dropped, restoredRecords: ({ picked }) => ({ settings: {}, undoCopy: {}, records: picked.data }) } },
    appAlert: async message => seen.alerts.push(message), appConfirm: confirm,
  };
  const stubs = {
    pageState, tr: (key, values) => (key === "backup.photosEmpty" ? [key, values.n, values.days].join(" ") : key), languageText: zh => zh, olderFiles: () => false, olderFilesText: () => "reload first", $: () => null, $$: () => [], readData: () => ({}),
    showToast: message => seen.toasts.push(message), isoDate: () => "2026-04-01",
    checkSampleUnchanged: async () => true, sampleRecordsUnchanged: () => true, isDemoWorkspaceActive: () => false, cleanStarterWorkspaceBase: () => ({}),
    orSayWhy: work => work.catch(error => seen.notices.push(error.notice)),
    replaceAndReload: async ({ prepare, build: records }) => { seen.written = records(await prepare()); },
  };
  globalThis.LifeLedgerCore = window.LifeLedgerCore;
  const loaded = new Function("window", "__stubs", "localStorage", `${flows}\nreturn flows;`)(window, stubs, {});
  loaded.backup.init();
  return { ...loaded, pageState, seen, window };
}

async function withDir(work) {
  const dir = mkdtempSync(join(tmpdir(), "ll-flows-"));
  try { await work(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const quiet = t => t.mock.method(console, "warn", () => {});
// A second mock on top of a first one would leave the first in place after the test.
const withPhotos = (t, bytes) => { globalThis.fetch.mock?.restore(); return t.mock.method(globalThis, "fetch", photoResponse(bytes)); };

test("over 160 MiB goes through the Mac bridge in small pieces and comes back unchanged", () => withDir(async dir => {
  const native = fakeNative(dir), bridge = macBridge(native.invoke).chunks, media = mediaBackup();
  const bytes = photoBytes(1_200_000), backup = { ...backupFile(), padding: "x".repeat(2 * MIB) }; // a manifest over one read
  const picked = await bridge.pickExport("a.llmedia");
  const sink = await core.androidWriteSink(bridge, picked.uri, media.STREAM_CHUNK_BYTES);
  await media.writeBundle(sink, backup, photos(150), photoResponse(bytes));
  await sink.close();
  assert.ok(statSync(native.target).size > 160 * MIB);
  const opened = await bridge.pickImport();
  const reader = await core.androidReadSource(bridge, opened.uri);
  const { manifest, entries } = await media.parseBundleStream(reader, reader.length);
  assert.equal(manifest.backup.padding.length, 2 * MIB);
  assert.equal(entries.length, 150);
  const expected = sha(bytes);
  for (const entry of entries) assert.equal(sha(new Uint8Array(await (await entry.readBlob()).arrayBuffer())), expected);
  await reader.close();
  native.close();
  assert.ok(Math.max(...native.sizes.written) <= 64 * KIB, "one write call never carries more than 64 KiB");
  assert.ok(Math.max(...native.sizes.read) <= MIB, "one read call never returns more than 1 MiB");
}));

test("one read returns one native chunk, and the postMessage fallback's array is bytes too", () => withDir(async dir => {
  writeFileSync(join(dir, "backup.llmedia"), photoBytes(3 * MIB));
  const native = fakeNative(dir, { asArray: true }), bridge = macBridge(native.invoke).chunks;
  const reader = await core.androidReadSource(bridge, (await bridge.pickImport()).uri);
  const part = await reader.read(3 * MIB);
  assert.ok(part instanceof Uint8Array);
  assert.equal(part.byteLength, MIB);
  assert.deepEqual(native.sizes.read, [MIB]);
  native.close();
}));

test("a Mac export that succeeds commits once and never aborts", t => withDir(async dir => {
  withPhotos(t, photoBytes(1000));
  writeFileSync(join(dir, "backup.llmedia"), "old");
  const native = fakeNative(dir), { backup, seen } = page({ mac: macBridge(native.invoke) });
  await backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  assert.deepEqual(seen.toasts, ["toast.exported"]);
  assert.equal(native.calls.filter(c => c === "backup_close_write").length, 1);
  assert.ok(!native.calls.includes("backup_abort_write"));
  assert.notEqual(readFileSync(native.target, "utf8"), "old");
}));

test("a Mac export that fails aborts, never commits, and says the disk is full", t => withDir(async dir => {
  quiet(t);
  withPhotos(t, photoBytes(1000));
  writeFileSync(join(dir, "backup.llmedia"), "old");
  const native = fakeNative(dir, { failWrite: "disk-full" }), { backup, seen } = page({ mac: macBridge(native.invoke) });
  await backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  assert.ok(native.calls.includes("backup_abort_write"));
  assert.ok(!native.calls.includes("backup_close_write"), "closing would rename half a file over the old one");
  assert.deepEqual(seen.alerts, ["backup.diskFull"]);
  assert.deepEqual(seen.toasts, []);
  assert.equal(readFileSync(native.target, "utf8"), "old");
  assert.deepEqual(readdirSync(dir), ["backup.llmedia"]);
}));

test("a full disk is named for the Mac JSON export too", async t => {
  quiet(t);
  const saveBackupJson = async () => { throw "disk-full"; };
  const { backup, seen } = page({ mac: macBridge(async () => {}), saveBackupJson });
  await backup.exportBackup({ scope: "all" });
  assert.deepEqual(seen.alerts, ["backup.diskFull"]);
});

test("an Android export that fails still closes the handle, once", async t => {
  quiet(t);
  withPhotos(t, photoBytes(1000));
  const calls = [];
  const android = {
    pickExport: async () => ({ uri: "content://x" }), openWrite: async () => ({ handle: 1 }),
    writeChunk: async () => { calls.push("write"); throw "provider failed"; }, closeWrite: async () => { calls.push("close"); return {}; },
  };
  const { backup, seen } = page({ android });
  await backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  assert.deepEqual(calls, ["write", "close"]);
  assert.deepEqual(seen.alerts, ["backup.mediaInvalid"]);
});

// The old backup can hold the only good copy of a photo that is damaged here, so the question comes before anything is
// written. The reader would refuse an empty photo, and with it the whole file.
for (const platform of ["mac", "android", "web"]) for (const yes of [false, true]) test(`photos without content are named before a backup is replaced: ${yes ? "without them it can be restored" : "no keeps the old one"} (${platform})`, t => withDir(async dir => {
  quiet(t);
  const { memories, rows } = library(), native = fakeNative(dir), bridge = macBridge(native.invoke), asked = [];
  let answer = true, file;
  const app = page({ memories, confirm: async text => { asked.push(text); return answer; },
    ...(platform === "mac" ? { mac: bridge } : platform === "android" ? { android: { ...bridge.chunks, abortWrite: undefined } } : {}) });
  if (platform === "web") {
    const wait = setTimeout; // the download's address is given up after a minute, which must not hold the test run
    t.mock.method(globalThis, "setTimeout", (...args) => { const timer = wait(...args); if (args[1] >= 60_000) timer.unref(); return timer; });
    const { createBundle } = app.window.LifeLedgerMediaBackup;
    let made;
    app.window.LifeLedgerMediaBackup.createBundle = async (...args) => { made = await createBundle(...args); return made; };
    const { document } = globalThis;
    globalThis.document = { createElement: () => ({ style: {}, click() { file = made; }, remove() {} }), body: { append() {} } };
    t.after(() => { globalThis.document = document; });
  }
  const exportMonth = () => app.backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  const saved = async () => (platform === "web" ? file && Buffer.from(await file.arrayBuffer()) : readFileSync(native.target));
  for (let i = 0; i < 4; i++) await memories.restorePhoto({ date: `2026-03-0${i + 1}`, backupId: `p${i}` }, new Blob([photoBytes(1000)], { type: "image/jpeg" }));
  await exportMonth();
  assert.deepEqual([asked, app.seen.toasts], [[], ["toast.exported"]], "nothing is asked when every photo is there");
  const old = await saved();
  rows()[1].bytes = new ArrayBuffer(0);
  delete rows()[3].bytes; // lost altogether, which a Blob would spell out as "undefined"
  app.pageState.photoMemories = createPhotoMemories({ enabled: true, storage: "local", language: "en" }); // the page loaded again
  answer = yes;
  native.calls.length = 0;
  await exportMonth();
  assert.deepEqual(asked, ["backup.photosEmpty 2 2026-03-02, 2026-03-04"]);
  assert.deepEqual(app.seen.alerts, []);
  if (!yes) {
    assert.ok((await saved()).equals(old), "the old backup is as it was");
    assert.deepEqual([native.calls, app.seen.toasts.length, readdirSync(dir)], [[], 1, platform === "web" ? [] : ["backup.llmedia"]]);
  } else {
    if (platform === "web") await app.backup.previewImportFile(new File([file], "march.llmedia"));
    else await (platform === "mac" ? app.backup.chooseBackupFile(null) : app.backup.previewAndroidImport());
    assert.deepEqual(app.pageState.pendingMediaImport.manifest.photos.map(photo => photo.backupId), ["p0", "p2"]);
    assert.equal(app.seen.toasts.length, 2);
  }
  native.close();
}));

// The hosted edition, in the browser and in the Mac app's cloud window. `second` answers for the second of three photos,
// `list` for the list.
function cloudPage(t, { second, list, confirm }) {
  quiet(t);
  globalThis.document ||= { addEventListener() {}, getElementById: () => null };
  const json = (status, data) => Response.json(data, { status }), files = [], asked = [];
  const rows = [1, 2, 3].map(day => ({ id: `p${day}`, backupId: `p${day}`, date: `2026-03-0${day}`, url: `/api/photos/p${day}`, contentType: "image/jpeg", createdAt: day }));
  globalThis.fetch.mock?.restore();
  t.mock.method(globalThis, "fetch", async url => {
    if (url.startsWith("/api/photos?")) return list ? list(json) : json(200, { photos: rows });
    return url.endsWith("p2") ? second(json) : new Response(photoBytes(1000), { headers: { "content-type": "image/jpeg" } });
  });
  const app = page({ memories: createPhotoMemories({ enabled: true, storage: "cloud", language: "en" }), confirm: async text => { asked.push(text); return confirm; } });
  const { createBundle } = app.window.LifeLedgerMediaBackup;
  let made;
  app.window.LifeLedgerMediaBackup.createBundle = async (...args) => { made = await createBundle(...args); return made; };
  const { document } = globalThis, wait = setTimeout;
  t.mock.method(globalThis, "setTimeout", (...args) => { const timer = wait(...args); if (args[1] >= 60_000) timer.unref(); return timer; });
  globalThis.document = { createElement: () => ({ style: {}, click() { files.push(made); }, remove() {} }), body: { append() {} } };
  t.after(() => { globalThis.document = document; });
  return { app, files, asked };
}

for (const yes of [true, false]) test(`a cloud photo whose file is gone is named, and the others are exported on ${yes ? "yes" : "no: nothing"}`, async t => {
  const { app, files, asked } = cloudPage(t, { confirm: yes, second: json => json(404, { error: "Photo file is unavailable", code: "PHOTO_OBJECT_MISSING" }) });
  await app.backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  assert.deepEqual([asked, app.seen.alerts, files.length], [["backup.photosEmpty 1 2026-03-02"], [], yes ? 1 : 0]);
  if (!yes) return;
  await app.backup.previewImportFile(new File(files, "march.llmedia"));
  assert.deepEqual(app.pageState.pendingMediaImport.manifest.photos.map(photo => photo.backupId), ["p1", "p3"]);
});

test("no other failure in the cloud counts as a photo that is gone, nor a sign-in page as a month without photos", async t => {
  const html = (status, more) => Object.defineProperties(new Response("<html>Sign in</html>", { status, headers: { "content-type": "text/html" } }), more || {});
  const fine = () => new Response(photoBytes(1000), { headers: { "content-type": "image/jpeg" } });
  for (const [what, answers] of Object.entries({
    "offline": { second: () => { throw new TypeError("fetch failed"); } },
    "signed out": { second: json => json(401, { error: "Cloudflare Access login required" }) },
    "signed out, with the other code in it": { second: json => json(401, { code: "PHOTO_OBJECT_MISSING" }) },
    "a sign-in page": { second: () => html(200) },
    "sent to a sign-in page": { second: () => html(404, { redirected: { value: true } }) },
    "a page that is not found": { second: () => html(404) },
    "deleted meanwhile": { second: json => json(404, { code: "PHOTO_NOT_FOUND" }) },
    "the allowance is used up": { second: json => json(429, { code: "PHOTO_MONTHLY_LIMIT" }) },
    "the server failed": { second: json => json(502, { code: "PHOTO_FAILED" }) },
    "a sign-in page instead of the list": { second: fine, list: () => html(200) },
    "sent somewhere else for the list": { second: fine, list: json => Object.defineProperty(json(200, { photos: [] }), "redirected", { value: true }) },
    "an answer without a list": { second: fine, list: json => json(200, {}) },
  })) {
    const { app, files, asked } = cloudPage(t, { confirm: true, ...answers });
    await app.backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
    assert.deepEqual([asked, files.length, app.seen.toasts, app.seen.alerts], [[], 0, [], ["backup.mediaInvalid"]], what);
    globalThis.setTimeout.mock.restore();
  }
});

// Right after an update a cached older page can run with the new core. It cannot ask about a photo that is missing.
test("a caller that does not ask about missing photos gets no file without them", async () => {
  const media = mediaBackup(), entry = id => ({ id, date: "2026-03-01", url: id });
  const fetcher = async id => id === "gone" ? Response.json({ code: "PHOTO_OBJECT_MISSING" }, { status: 404 })
    : new Response(photoBytes(id === "empty" ? 0 : 1000), { headers: { "content-type": "image/jpeg" } });
  for (const lost of ["gone", "empty"]) {
    const photos = [entry("good"), entry(lost)], chunks = [], missing = [];
    await assert.rejects(media.createBundle(backupFile(), photos, fetcher), lost);
    await assert.rejects(media.writeBundle({ write: async chunk => chunks.push(chunk) }, backupFile(), photos, fetcher), lost);
    assert.equal(chunks.length, 0, "nothing is written");
    const { entries } = await media.parseBundle(await media.createBundle(backupFile(), photos, fetcher, missing));
    assert.deepEqual([entries.map(({ photo }) => photo.id), missing.map(photo => photo.id)], [["good"], [lost]], "one that asks is told");
  }
});

// The other way round: this page with an older core, which takes an empty photo into a file that cannot be restored.
for (const [lost, break_] of [["missing", row => { delete row.bytes; }], ["zero bytes", row => { row.bytes = new ArrayBuffer(0); }]]) {
  test(`this page with an older cached core exports no photos and asks for a reload (${lost})`, async t => {
    quiet(t);
    const { memories, rows } = library(), old = {}, files = [];
    new Function("window", source(process.env.OLD_CORE || "tests/fixtures/media-backup-old-core.js"))(old);
    for (const i of [1, 2]) await memories.restorePhoto({ date: `2026-03-0${i}`, backupId: `p${i}` }, new Blob([photoBytes(1000)], { type: "image/jpeg" }));
    break_(rows()[1]);
    const app = page({ memories: createPhotoMemories({ enabled: true, storage: "local", language: "en" }) });
    app.window.LifeLedgerMediaBackup = old.LifeLedgerMediaBackup;
    const { document } = globalThis, wait = setTimeout;
    t.mock.method(globalThis, "setTimeout", (...args) => { const timer = wait(...args); if (args[1] >= 60_000) timer.unref(); return timer; });
    globalThis.document = { createElement: () => ({ style: {}, click() { files.push(this.download); }, remove() {} }), body: { append() {} } };
    t.after(() => { globalThis.document = document; });
    await app.backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
    assert.deepEqual([files, app.seen.toasts, app.seen.alerts], [[], [], ["reload first"]]);
  });
}

// The app stores pictures only; a backup made or changed by other means can bring such a record.
test("a stored photo that is not a picture never replaces a backup", t => withDir(async dir => {
  quiet(t);
  const { memories, rows } = library(), native = fakeNative(dir);
  const app = page({ memories, mac: macBridge(native.invoke) });
  const exportMonth = () => app.backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  for (const i of [1, 2]) await memories.restorePhoto({ date: `2026-03-0${i}`, backupId: `p${i}` }, new Blob([photoBytes(1000)], { type: "image/jpeg" }));
  for (const type of ["image/webp", "IMAGE/PNG", "application/octet-stream", ""]) { rows()[1].type = type; await exportMonth(); }
  assert.deepEqual([app.seen.toasts.length, app.seen.alerts], [4, []], "every type that is stored today goes as before");
  const old = readFileSync(native.target);
  for (const type of ["text/html", "video/mp4", "text/image/png"]) { rows()[1].type = type; await exportMonth(); }
  assert.deepEqual([app.seen.toasts.length, app.seen.alerts], [4, Array(3).fill("backup.mediaInvalid")]);
  assert.ok(readFileSync(native.target).equals(old));
  assert.deepEqual(readdirSync(dir), ["backup.llmedia"]);
  native.close();
}));

test("an export with photos never goes on without the photo library", t => withDir(async dir => {
  quiet(t);
  const target = await exported(dir, t), old = readFileSync(target), native = fakeNative(dir);
  const app = page({ mac: macBridge(native.invoke) });
  app.pageState.photoMemories = undefined;
  await app.backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  assert.deepEqual([native.calls, app.seen.toasts, app.seen.alerts], [[], [], ["backup.mediaInvalid"]]);
  assert.ok(readFileSync(target).equals(old));
}));

test("a Mac export whose last step fails removes its temporary file at once and keeps the old backup", t => withDir(async dir => {
  quiet(t);
  const target = await exported(dir, t), old = readFileSync(target);
  const native = fakeNative(dir);
  const app = page({ mac: macBridge(async (command, ...rest) => { if (command === "backup_close_write") throw "the call never arrived"; return native.invoke(command, ...rest); }) });
  await app.backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  assert.deepEqual([native.calls.at(-1), readdirSync(dir), app.seen.toasts, app.seen.alerts], ["backup_abort_write", ["backup.llmedia"], [], ["backup.mediaInvalid"]]);
  assert.ok(readFileSync(target).equals(old));
}));

test("an Android export whose last step fails is closed once", async t => {
  quiet(t);
  withPhotos(t, photoBytes(1000));
  const calls = [];
  const android = {
    pickExport: async () => ({ uri: "content://x" }), openWrite: async () => ({ handle: 1 }),
    writeChunk: async () => {}, closeWrite: async () => { calls.push("close"); throw "provider failed"; },
  };
  const { backup, seen } = page({ android });
  await backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  assert.deepEqual([calls, seen.toasts, seen.alerts], [["close"], [], ["backup.mediaInvalid"]]);
});

// Where photos are off, listing them for an export is an error, so the export must never ask for them.
test("without photos the option is hidden and never passed on", async () => {
  const dialog = source("ui/shell/BackupDialog.jsx");
  assert.match(dialog, /includePhotos: pageState\.photosEnabled && photos \}/);
  assert.match(dialog, /id="mediaBackupOption" hidden=\{!live \|\| !pageState\.photosEnabled\}/);
  assert.match(source("ui/today-actions.js"), /enabled: pageState\.photosEnabled,/);
  const android = { pickExport: async () => ({ cancelled: true }) };
  const app = page({ android, memories: { listEntries: async () => { throw new Error("unavailable"); } } });
  await app.backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: false });
  assert.deepEqual(app.seen.alerts, []);
});

async function exported(dir, t, { size = 1000, note } = {}) {
  withPhotos(t, photoBytes(size));
  const native = fakeNative(dir);
  await page({ mac: macBridge(native.invoke), note }).backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  native.close();
  assert.ok(existsSync(native.target));
  return native.target;
}

test("the Mac app previews and restores a media backup from the one file it opened", t => withDir(async dir => {
  await exported(dir, t);
  const native = fakeNative(dir), restored = [];
  const app = page({ mac: macBridge(native.invoke), restorePhoto: async (photo, blob) => restored.push([photo.id, blob.size]) });
  await app.backup.chooseBackupFile(null);
  assert.equal(app.pageState.backupImportView.badge, "MEDIA");
  await app.restore.restorePendingImport();
  assert.deepEqual(restored, [["p0", 1000], ["p1", 1000], ["p2", 1000]]);
  assert.ok(app.seen.written);
  assert.equal(native.calls.filter(c => c === "backup_pick_import").length, 1);
  native.close();
}));

test("a cut-off .llmedia is reported as a bad photo backup, not tried as JSON", t => withDir(async dir => {
  quiet(t);
  const target = await exported(dir, t);
  writeFileSync(target, readFileSync(target).subarray(0, -1));
  const native = fakeNative(dir), app = page({ mac: macBridge(native.invoke) });
  await app.backup.chooseBackupFile(null);
  assert.deepEqual(app.pageState.backupImportView, { error: "backup.mediaInvalid" });
  assert.equal(native.calls.filter(c => c === "backup_open_read").length, 1);
  native.close();
}));

test("the Mac picker's plain-string errors are understood", async t => {
  quiet(t);
  for (const [error, shown] of [["file-too-large", "backup.tooLarge"], ["unsupported-file-type", "backup.invalid"]]) {
    const app = page({ mac: macBridge(async () => { throw error; }) });
    await app.backup.chooseBackupFile(null);
    assert.deepEqual(app.pageState.backupImportView, { error: shown });
  }
});

test("an Android document without an extension still opens as JSON", async t => {
  quiet(t);
  const bytes = Buffer.from(JSON.stringify(backupFile()));
  let sent = false;
  const android = {
    pickImport: async () => ({ uri: "content://x", displayName: "12345" }), documentLength: async () => ({ length: bytes.length }),
    openRead: async () => { sent = false; return { handle: 1 }; },
    readChunk: async () => { if (sent) return { done: true, data: "" }; sent = true; return { done: false, data: bytes.toString("base64") }; },
    closeRead: async () => ({}),
  };
  const app = page({ android });
  await app.backup.chooseBackupFile(null);
  assert.equal(app.pageState.backupImportView.badge, "JSON");
});

const noteWritten = app => JSON.parse(app.seen.written.records).logs["2026-03-01"].note;

test("a file damaged after the preview is found before the first photo is written", t => withDir(async dir => {
  quiet(t);
  const target = await exported(dir, t);
  const native = fakeNative(dir), restored = [];
  const app = page({ mac: macBridge(native.invoke), restorePhoto: async photo => restored.push(photo.id) });
  await app.backup.chooseBackupFile(null);
  writeFileSync(target, readFileSync(target).subarray(0, -1)); // in place: the open file is cut off too
  await app.restore.restorePendingImport();
  assert.deepEqual([restored, app.seen.notices, app.seen.written], [[], ["backup.mediaBroken"], null]);
  native.close();
}));

test("a full photo library says the device is full on the Mac only, and no record is written", t => withDir(async dir => {
  quiet(t);
  await exported(dir, t);
  const restorePhoto = async () => { throw Object.assign(new Error("full"), { code: "PHOTO_LOCAL_FULL" }); };
  for (const [platform, shown] of [["mac", "backup.deviceFull"], ["android", "backup.mediaInvalid"]]) {
    const native = fakeNative(dir), bridge = macBridge(native.invoke);
    const app = page({ restorePhoto, ...(platform === "mac" ? { mac: bridge } : { android: bridge.chunks }) });
    await (platform === "mac" ? app.backup.chooseBackupFile(null) : app.backup.previewAndroidImport());
    await app.restore.restorePendingImport();
    assert.deepEqual([app.seen.notices, app.seen.written], [[shown], null], platform);
    native.close();
  }
}));

// Every pass over the picked file reads through the one open handle on the Mac, so two restores at once would mix.
test("a second press while the question is open or a Mac restore runs does nothing", t => withDir(async dir => {
  quiet(t);
  await exported(dir, t);
  const right = sha(photoBytes(1000));
  for (const delay of [0, 5, 20, 40, 80]) {
    const native = fakeNative(dir), got = [];
    let asked = 0;
    const app = page({
      mac: macBridge(native.invoke),
      confirm: async () => { asked += 1; await new Promise(done => setTimeout(done, 10)); return true; },
      restorePhoto: async (photo, blob) => {
        got.push([photo.id, sha(new Uint8Array(await blob.arrayBuffer())) === right]);
        await new Promise(done => setTimeout(done, 30));
      },
    });
    await app.backup.chooseBackupFile(null);
    const first = app.restore.restorePendingImport();
    await new Promise(done => setTimeout(done, delay));
    await Promise.all([first, app.restore.restorePendingImport()]);
    assert.deepEqual([asked, got, app.seen.notices], [1, [["p0", true], ["p1", true], ["p2", true]], []], `after ${delay} ms`);
    assert.equal(noteWritten(app), "A");
    native.close();
  }
}));

test("a restore that failed can be started again", t => withDir(async dir => {
  quiet(t);
  await exported(dir, t);
  const native = fakeNative(dir), restored = [];
  let full = true;
  const app = page({ mac: macBridge(native.invoke), restorePhoto: async photo => {
    if (full) throw Object.assign(new Error("full"), { code: "PHOTO_LOCAL_FULL" });
    restored.push(photo.id);
  } });
  await app.backup.chooseBackupFile(null);
  await app.restore.restorePendingImport();
  assert.equal(app.seen.written, null);
  full = false;
  await app.restore.restorePendingImport();
  assert.deepEqual([restored, noteWritten(app)], [["p0", "p1", "p2"], "A"]);
  native.close();
}));

// The other file has other records and other photos, and is opened while the confirmed one is being read.
test("choosing another file while a restore reads the confirmed one changes neither its records nor its photos", t => withDir(async dir => {
  quiet(t);
  const other = join(dir, "other.llmedia");
  renameSync(await exported(dir, t, { size: 2000, note: "B" }), other);
  await exported(dir, t);
  let choose = "", pick = null, app;
  const native = fakeNative(dir, { pick: () => pick }), restored = [];
  const invoke = async (command, ...rest) => {
    if (choose === "check" && command === "backup_read_chunk") await chooseOther();
    return native.invoke(command, ...rest);
  };
  const chooseOther = () => { choose = ""; pick = other; return app.backup.chooseBackupFile(null); };
  app = page({ mac: macBridge(invoke), restorePhoto: async (photo, blob) => {
    restored.push(blob.size);
    if (choose === "first photo written") await chooseOther();
  } });
  for (const moment of ["check", "first photo written"]) {
    pick = null; restored.length = 0; app.seen.written = null;
    await app.backup.chooseBackupFile(null);
    choose = moment;
    await app.restore.restorePendingImport();
    assert.equal(pick, other, "the other file was chosen meanwhile");
    assert.deepEqual([restored, noteWritten(app), app.seen.notices], [[1000, 1000, 1000], "A", []], moment);
    assert.equal(app.pageState.pendingImport.data.logs["2026-03-01"].note, "B");
  }
  native.close();
}));

// Both are still whole bundles of the same length, which the format checks and the native checksum accept.
test("a file changed in place after the preview restores nothing", t => withDir(async dir => {
  quiet(t);
  const target = await exported(dir, t), right = readFileSync(target);
  const photo = [right.length - 1, "!"], manifest = [right.indexOf('"note":"A"') + 8, "B"];
  // The file is opened for the preview, for the check of the whole file and for writing its photos.
  for (const [what, pass, change] of [["a photo", 2, photo], ["the manifest", 2, manifest], ["the manifest, after the check", 3, manifest]]) {
    writeFileSync(target, right);
    const native = fakeNative(dir), restored = [];
    let opened = 0;
    const app = page({
      mac: macBridge(async (command, ...rest) => {
        if (command === "backup_open_read" && ++opened === pass) rewrite(target, ...change);
        return native.invoke(command, ...rest);
      }),
      restorePhoto: async item => restored.push(item.id),
    });
    await app.backup.chooseBackupFile(null);
    await app.restore.restorePendingImport();
    assert.equal(statSync(target).size, right.length);
    assert.deepEqual([opened, restored, app.seen.notices, app.seen.written], [pass, [], ["backup.mediaBroken"], null], what);
    native.close();
  }
}));

test("a file changed while its photos are written stops before the changed one, and can be tried again", t => withDir(async dir => {
  quiet(t);
  const target = await exported(dir, t), right = readFileSync(target), photo = sha(photoBytes(1000));
  const { memories, rows } = library();
  const native = fakeNative(dir);
  let change = true;
  const app = page({ mac: macBridge(native.invoke), memories: { ...memories, restorePhoto: async (...args) => {
    await memories.restorePhoto(...args);
    if (change) rewrite(target, right.length - 1500, "!"); // in the second photo
    change = false;
  } } });
  await app.backup.chooseBackupFile(null);
  await app.restore.restorePendingImport();
  assert.deepEqual([hashes(rows()), app.seen.notices, app.seen.written], [[["p0", photo]], ["backup.mediaBroken\nbackup.mediaKept"], null]);
  writeFileSync(target, right);
  await app.backup.chooseBackupFile(null);
  await app.restore.restorePendingImport();
  assert.deepEqual(hashes(rows()), [["p0", photo], ["p1", photo], ["p2", photo]]);
  assert.equal(noteWritten(app), "A");
  native.close();
}));

test("a file that grows after the preview, or while its photos are written, is not the confirmed one any more", t => withDir(async dir => {
  quiet(t);
  const target = await exported(dir, t), right = readFileSync(target);
  for (const [pass, photosStored, notice] of [[2, 0, "backup.mediaBroken"], [3, 3, "backup.mediaBroken\nbackup.mediaKept"]]) {
    writeFileSync(target, right);
    const native = fakeNative(dir), restored = [];
    let opened = 0;
    const app = page({
      mac: macBridge(async (command, ...rest) => {
        if (command === "backup_open_read" && ++opened === pass) writeFileSync(target, "more", { flag: "a" });
        return native.invoke(command, ...rest);
      }),
      restorePhoto: async item => restored.push(item.id),
    });
    await app.backup.chooseBackupFile(null);
    await app.restore.restorePendingImport();
    assert.deepEqual([restored.length, app.seen.notices, app.seen.written], [photosStored, [notice], null]);
    native.close();
  }
}));

// Two files picked one after the other; reading the first one takes until release(). What each platform picks from.
async function slowFirst(dir, t, platform, { broken } = {}) {
  const [a, b] = [join(dir, "a.llmedia"), join(dir, "b.llmedia")];
  for (const [path, note] of [[a, "A"], [b, "B"]]) writeFileSync(path, readFileSync(await exported(dir, t, { note })));
  if (broken) writeFileSync(a, readFileSync(a).subarray(0, -1));
  let release, picked = 0;
  const gate = new Promise(done => { release = done; }), native = fakeNative(dir, { pick: () => [a, b][picked++] });
  if (platform === "web") {
    const app = page(), files = [a, b].map(path => new File([readFileSync(path)], path.split(/[\\/]/).pop()));
    const { slice } = files[0];
    files[0].slice = (...args) => { const part = slice.apply(files[0], args), read = part.arrayBuffer.bind(part); part.arrayBuffer = () => gate.then(read); return part; };
    return { app, native, release, choose: () => app.backup.previewImportFile(files[picked++]) };
  }
  const bridge = macBridge(async (command, args, ...rest) => {
    if (command === "backup_read_chunk" && args.handle === 1) await gate;
    return native.invoke(command, args, ...rest);
  });
  const app = page(platform === "mac" ? { mac: bridge } : { android: bridge.chunks });
  return { app, native, release, choose: () => (platform === "mac" ? app.backup.chooseBackupFile(null) : app.backup.previewAndroidImport()) };
}

for (const platform of ["mac", "android", "web"]) test(`the file chosen last is the one shown and restored, however long the first takes (${platform})`, t => withDir(async dir => {
  quiet(t);
  for (const broken of [false, true]) {
    const { app, native, release, choose } = await slowFirst(dir, t, platform, { broken });
    const first = choose();
    await new Promise(done => setTimeout(done, 20));
    await choose();
    assert.equal(app.pageState.backupImportView.name, "b.llmedia");
    release();
    await first;
    assert.deepEqual([app.pageState.backupImportView.name, app.pageState.backupImportView.error], ["b.llmedia", undefined], broken ? "a late error" : "a late preview");
    await app.restore.restorePendingImport();
    assert.equal(noteWritten(app), "B");
    native.close();
  }
}));

for (const platform of ["mac", "android", "web"]) test(`nothing appears after the choice was cleared or the dialog closed (${platform})`, t => withDir(async dir => {
  quiet(t);
  for (const broken of [false, true]) {
    const { app, native, release, choose } = await slowFirst(dir, t, platform, { broken });
    const first = choose();
    await new Promise(done => setTimeout(done, 20));
    app.backup.clearImportSelection(); // what closing the dialog and choosing again do
    release();
    await first;
    assert.deepEqual([app.pageState.pendingImport, app.pageState.backupImportView], [null, null]);
    native.close();
  }
}));

test("on the web, too, opening the picker again drops the file that is still being read", t => withDir(async dir => {
  quiet(t);
  const { app, native, release, choose } = await slowFirst(dir, t, "web");
  const first = choose();
  let opened = 0;
  await app.backup.chooseBackupFile({ click: () => { opened += 1; } }); // and it is cancelled
  release();
  await first;
  assert.deepEqual([opened, app.pageState.pendingImport, app.pageState.backupImportView], [1, null, null]);
  native.close();
}));

// The Mac keeps a picked file open, so that the restore reads the one that was previewed. An open file holds its disk.
test("the Mac lets go of a picked file as soon as nothing needs it", t => withDir(async dir => {
  quiet(t);
  const [a, b, bad, json] = ["a.llmedia", "b.llmedia", "bad.llmedia", "c.json"].map(name => join(dir, name));
  for (const [path, note] of [[a, "A"], [b, "B"]]) writeFileSync(path, readFileSync(await exported(dir, t, { note })));
  writeFileSync(bad, readFileSync(a).subarray(0, -1));
  writeFileSync(json, JSON.stringify(backupFile()));
  let next;
  const native = fakeNative(dir, { pick: () => next });
  const app = page({ mac: macBridge(native.invoke) });
  const choose = path => { next = path; return app.backup.chooseBackupFile(null); };
  const open = [];
  for (const [what, step] of [
    ["picked", () => choose(a)], ["another", () => choose(b)], ["the picker cancelled", () => choose(false)],
    ["damaged", () => choose(bad)], ["json", () => choose(json)], ["again", () => choose(a)], ["cleared or closed", () => app.backup.clearImportSelection()],
  ]) { await step(); open.push([what, ...native.openImports()]); }
  assert.deepEqual(open, [["picked", "a.llmedia"], ["another", "b.llmedia"], ["the picker cancelled"], ["damaged"], ["json"], ["again", "a.llmedia"], ["cleared or closed"]]);
  await choose(json);
  await app.restore.restorePendingImport();
  assert.ok(app.seen.written, "a .json needs its file no more");
  native.close();
}));

test("a preview nobody waits for stops reading, and its file is let go", t => withDir(async dir => {
  const { app, native, release, choose } = await slowFirst(dir, t, "mac");
  quiet(t);
  const first = choose();
  await new Promise(done => setTimeout(done, 20));
  app.backup.clearImportSelection();
  const reads = native.sizes.read.length;
  release();
  await first;
  assert.deepEqual([native.sizes.read.length - reads, native.openImports()], [0, []]);
  native.close();
}));

test("the file being asked about or restored stays open until that is over", t => withDir(async dir => {
  quiet(t);
  const [a, b] = ["a.llmedia", "b.llmedia"].map(name => join(dir, name));
  for (const [path, note] of [[a, "A"], [b, "B"]]) writeFileSync(path, readFileSync(await exported(dir, t, { note })));
  for (const [moment, full] of [["asking", false], ["restoring", false], ["restoring", true]]) {
    let next = a;
    const native = fakeNative(dir, { pick: () => next }), during = [], stored = [];
    const other = async () => { next = b; await app.backup.chooseBackupFile(null); during.push(...native.openImports()); };
    const app = page({
      mac: macBridge(native.invoke),
      confirm: async () => { if (moment === "asking") await other(); return true; },
      restorePhoto: async item => {
        if (moment === "restoring" && !stored.length) await other();
        stored.push(item.id);
        if (full) throw Object.assign(new Error("full"), { code: "PHOTO_LOCAL_FULL" });
      },
    });
    await app.backup.chooseBackupFile(null);
    await app.restore.restorePendingImport();
    assert.deepEqual([during, native.openImports()], [["a.llmedia", "b.llmedia"], ["b.llmedia"]], moment);
    assert.deepEqual(app.seen.notices, full ? ["backup.deviceFull"] : []);
    if (!full) assert.equal(noteWritten(app), "A");
    native.close();
  }
}));

test("after a refused question or a failed restore the same file can still be restored", t => withDir(async dir => {
  quiet(t);
  await exported(dir, t);
  const native = fakeNative(dir), answers = [false, true, true];
  let full = true;
  const app = page({ mac: macBridge(native.invoke), confirm: async () => answers.shift(), restorePhoto: async () => { if (full) throw Object.assign(new Error("full"), { code: "PHOTO_LOCAL_FULL" }); } });
  await app.backup.chooseBackupFile(null);
  await app.restore.restorePendingImport();
  await app.restore.restorePendingImport();
  assert.deepEqual([app.seen.notices, native.openImports()], [["backup.deviceFull"], ["backup.llmedia"]]);
  full = false;
  await app.restore.restorePendingImport();
  assert.equal(noteWritten(app), "A");
  native.close();
}));

test("the question names the file, and what it takes away", t => withDir(async dir => {
  await exported(dir, t);
  const native = fakeNative(dir), asked = [];
  const dropped = [];
  const app = page({ mac: macBridge(native.invoke), dropped, confirm: async text => { asked.push(text); return false; } });
  await app.backup.chooseBackupFile(null);
  await app.restore.restorePendingImport();
  dropped.push("ledger");
  await app.restore.restorePendingImport();
  assert.deepEqual(asked, ["backup.llmedia\n\nbackup.confirmPartial", "backup.llmedia\n\nbackup.confirmPartial\n\nbackup.sampleDropsLedger"]);
  native.close();
}));

// A media backup holds one month and a day three photos of at most 1.2 MB: 93 of them, about 106 MiB, is the most.
test("the largest month goes out of the photo library and back one photo at a time", t => withDir(async dir => {
  const SIZE = 1_200_000, { idb, memories, rows } = library(), bytes = photoBytes(SIZE);
  for (let i = 0; i < 93; i++) {
    bytes[0] = i;
    await memories.restorePhoto({ date: `2026-03-${String(1 + Math.floor(i / 3)).padStart(2, "0")}`, backupId: `p${i}` }, new Blob([bytes], { type: "image/jpeg" }));
  }
  const saved = hashes(rows());
  let most = 0;
  idb.handed = result => { most = Math.max(most, [result].flat().reduce((sum, row) => sum + (row?.bytes?.byteLength || 0), 0)); };
  const urls = t.mock.method(URL, "createObjectURL");
  const native = fakeNative(dir), app = page({ mac: macBridge(native.invoke), memories });
  await app.backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
  assert.deepEqual([app.seen.toasts, app.seen.alerts], [["toast.exported"], []]);
  assert.ok(statSync(native.target).size > 93 * SIZE);
  idb.clear();
  await memories.load("2026-03-02"); // the day that is open while the restore runs
  await app.backup.chooseBackupFile(null);
  await app.restore.restorePendingImport();
  assert.deepEqual(app.seen.notices, []);
  assert.deepEqual(hashes(rows()), saved);
  assert.ok(most > 0 && most <= 3 * SIZE, `${most} bytes handed out at once`);
  assert.equal(urls.mock.callCount(), 0);
  const open = memories.photos();
  assert.equal(open.length, 3);
  for (const photo of open) assert.equal((await (await fetch(photo.url)).blob()).size, SIZE);
  assert.equal(urls.mock.callCount(), 3);
  native.close();
}));

// The Mac and Android export lists without bytes and reads one photo at a time; the web page hands over URLs.
test("photos read one by one give the same file, byte for byte, as photos from URLs", async t => {
  const { idb, memories } = library(), media = mediaBackup();
  t.mock.timers.enable({ apis: ["Date"], now: 1_780_000_000_000 }); // photos of the same moment, and one file date
  for (const [i, day] of [9, 2, 2, 30, 2].entries()) {
    await memories.restorePhoto({ date: `2026-03-${String(day).padStart(2, "0")}`, backupId: `p${i}`, width: i, height: 7 }, new Blob([photoBytes(100 + i)], { type: i % 2 ? "image/webp" : "image/jpeg" }));
  }
  const fromUrls = await media.createBundle(backupFile(), await memories.listRange("2026-03-01", "2026-03-31"));
  const entries = await memories.listEntries("2026-03-01", "2026-03-31");
  assert.ok(entries.every(entry => !("url" in entry) && !("bytes" in entry)));
  const oneByOne = await media.createBundle(backupFile(), entries.map(entry => ({ ...entry, read: () => memories.readPhoto(entry.id) })));
  assert.deepEqual(new Uint8Array(await oneByOne.arrayBuffer()), new Uint8Array(await fromUrls.arrayBuffer()));
  // A photo that went, or changed its size, after it was listed stops the export.
  idb.clear();
  await assert.rejects(media.createBundle(backupFile(), entries.map(entry => ({ ...entry, read: () => memories.readPhoto(entry.id) }))), /Invalid media record/);
});
