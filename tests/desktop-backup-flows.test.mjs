// The Mac and Android backup flows of ui/backup.js, run as they are against the real Mac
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

const KIB = 1024, MIB = 1024 * 1024;
const root = fileURLToPath(new URL("../", import.meta.url));
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// The flows with every other module of the page replaced by `__stubs`.
const flows = (await build({
  absWorkingDir: root, bundle: true, format: "iife", globalName: "flows", write: false,
  stdin: { resolveDir: root, contents: `export * as backup from "./ui/backup.js";` },
  plugins: [{
    name: "stubs",
    setup(b) {
      b.onResolve({ filter: /^\.\.?\// }, args => args.importer.includes("ui") && !/\/backup\.js$/.test(args.path) ? { path: "stubs", namespace: "stubs" } : undefined);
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
      const path = pick || target;
      handles.set(++last, { fd: openSync(path, "r"), name: path.split(/[\\/]/).pop() });
      return { cancelled: false, uri: last, displayName: handles.get(last).name, length: statSync(path).size };
    }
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
  return { invoke, calls, sizes, target, close };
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
const backupFile = () => ({
  format: "life-ledger-backup", schemaVersion: 3, scope: "month", range: { start: "2026-03-01", end: "2026-03-31" },
  data: { habits: [], logs: {}, exportMeta: { scope: "month" } },
});

// One page: the flows, a Mac (or Android) bridge, and what the user would see.
function page({ mac, android, restorePhoto, photoCount = 3, saveBackupJson } = {}) {
  const seen = { alerts: [], toasts: [], written: null };
  if (mac && saveBackupJson) mac.saveBackupJson = saveBackupJson;
  const records = { habits: [], logs: {} }, stored = new Map();
  const pageState = {
    desktopBridge: mac || null, desktopNativeBackup: Boolean(mac), androidNativeBackup: Boolean(android),
    photosEnabled: true, currentLang: "en", i18n: { en: { locale: "en" } }, MAX_IMPORT_BYTES: 50 * MIB,
    stateStorage: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) },
    RESTORE_SAFETY_KEY: "safety", cloneData: structuredClone,
    coreStore: { replaceState: next => seen.written = next, writeLocal() {}, save() {}, removeRestoreSafety: key => stored.delete(key) },
    photoMemories: { listRange: async () => photos(photoCount), restorePhoto: restorePhoto || (async () => {}) },
  };
  const window = {
    LifeLedgerViews: { render() {} }, LifeLedgerMediaBackup: mediaBackup(), LifeLedgerAndroidBackup: android,
    LifeLedgerCore: { backup: { ...core, createBackup: () => backupFile() }, preferences: { createRestoreSafetySnapshot: () => ({}) } },
    appAlert: async message => seen.alerts.push(message), appConfirm: async () => true,
  };
  const stubs = {
    pageState, tr: key => key, languageText: zh => zh, $: () => null, $$: () => [], readData: () => records,
    showToast: message => seen.toasts.push(message), isoDate: () => "2026-04-01",
    isDemoWorkspaceActive: () => false, cleanStarterWorkspaceBase: () => records, renderAll() {},
  };
  const loaded = new Function("window", "__stubs", "localStorage", `${flows}\nreturn flows;`)(window, stubs, {});
  loaded.backup.init();
  return { ...loaded, pageState, seen, stored };
}

async function withDir(work) {
  const dir = mkdtempSync(join(tmpdir(), "ll-flows-"));
  try { await work(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const quiet = t => t.mock.method(console, "warn", () => {});
const withPhotos = (t, bytes) => t.mock.method(globalThis, "fetch", photoResponse(bytes));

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

async function exported(dir, t) {
  withPhotos(t, photoBytes(1000));
  const native = fakeNative(dir);
  await page({ mac: macBridge(native.invoke) }).backup.exportBackup({ scope: "month", month: "2026-03", includePhotos: true });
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
  await app.backup.restorePendingImport();
  assert.deepEqual(restored, [["p0", 1000], ["p1", 1000], ["p2", 1000]]);
  assert.ok(app.seen.written);
  assert.deepEqual(app.seen.toasts, ["toast.restored"]);
  assert.deepEqual(app.seen.alerts, []);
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

test("a file damaged after the preview is found before the first photo is written", t => withDir(async dir => {
  quiet(t);
  const target = await exported(dir, t);
  const native = fakeNative(dir), restored = [];
  const app = page({ mac: macBridge(native.invoke), restorePhoto: async photo => restored.push(photo.id) });
  await app.backup.chooseBackupFile(null);
  writeFileSync(target, readFileSync(target).subarray(0, -1)); // in place: the open file is cut off too
  await app.backup.restorePendingImport();
  assert.deepEqual(restored, []);
  assert.deepEqual(app.seen.alerts, ["backup.mediaInvalid"]);
  assert.equal(app.seen.written, null);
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
    await app.backup.restorePendingImport();
    assert.deepEqual(app.seen.alerts, [shown]);
    assert.equal(app.seen.written, null);
    assert.equal(app.stored.has("safety"), false, "no undo copy of a restore that did not happen");
    native.close();
  }
}));

// Every pass over the picked file reads through the one open handle on the Mac, so two restores at once would mix.
test("a second press while a Mac restore runs does nothing", t => withDir(async dir => {
  quiet(t);
  await exported(dir, t);
  const right = sha(photoBytes(1000));
  for (const delay of [0, 5, 20, 40, 80]) {
    const native = fakeNative(dir), got = [];
    const slow = async (photo, blob) => {
      got.push([photo.id, sha(new Uint8Array(await blob.arrayBuffer())) === right]);
      await new Promise(done => setTimeout(done, 30));
    };
    const app = page({ mac: macBridge(native.invoke), restorePhoto: slow });
    await app.backup.chooseBackupFile(null);
    const first = app.backup.restorePendingImport();
    await new Promise(done => setTimeout(done, delay));
    await Promise.all([first, app.backup.restorePendingImport()]);
    assert.deepEqual(got, [["p0", true], ["p1", true], ["p2", true]], `after ${delay} ms`);
    assert.deepEqual(app.seen.alerts, [], `after ${delay} ms`);
    assert.deepEqual(app.seen.toasts, ["toast.restored"], `after ${delay} ms`);
    assert.ok(app.seen.written);
    native.close();
  }
}));

test("a restore that failed can be started again", t => withDir(async dir => {
  quiet(t);
  await exported(dir, t);
  const native = fakeNative(dir), app = page({ mac: macBridge(native.invoke) });
  await app.backup.chooseBackupFile(null);
  app.pageState.stateStorage.flush = async () => new Error("storage failed");
  await assert.rejects(app.backup.restorePendingImport(), /storage failed/);
  app.pageState.stateStorage.flush = undefined;
  app.stored.clear();
  await app.backup.restorePendingImport();
  assert.deepEqual(app.seen.toasts, ["toast.restored"]);
  native.close();
}));

test("choosing another file while a restore checks the first one leaves that restore alone", t => withDir(async dir => {
  quiet(t);
  await exported(dir, t);
  const native = fakeNative(dir), restored = [];
  let app, reselect = false;
  const invoke = (command, ...rest) => {
    if (reselect && command === "backup_read_chunk") { reselect = false; app.backup.clearImportSelection(); } // what choosing does first
    return native.invoke(command, ...rest);
  };
  app = page({ mac: macBridge(invoke), restorePhoto: async photo => restored.push(photo.id) });
  await app.backup.chooseBackupFile(null);
  reselect = true;
  await app.backup.restorePendingImport();
  assert.deepEqual(restored, ["p0", "p1", "p2"]);
  assert.deepEqual(app.seen.toasts, ["toast.restored"]);
  assert.ok(app.seen.written);
  native.close();
}));
