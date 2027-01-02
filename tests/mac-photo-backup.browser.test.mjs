// A month of photos through the backup dialog of the Mac app (WebKit): saved to a file, restored into an empty
// profile, and refused when the file was rewritten after the preview. The native commands of backup_io.rs are stood in
// for on the node side; the bridge script, the page and IndexedDB are real. All data is made up.
import { spawn } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, readSync, renameSync, rmSync, statSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const source = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const scripts = { bridge: source("desktop/mac/backup-bridge.js"), shell: source("desktop/mac/shell.js"), css: source("desktop/mac/shell.css") };
const base = "http://127.0.0.1:5357/index.html";

let server;
before(async () => {
  server = spawn("python3", ["-m", "http.server", "5357", "--bind", "127.0.0.1"], { cwd: fileURLToPath(new URL("../public", import.meta.url)), stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(base).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("test server did not start");
});
after(() => server.kill("SIGTERM"));

// One picked file. Bytes cross to the page as base64.
function nativeFile(target) {
  const handles = new Map();
  let last = 0;
  const open = (path, flags) => { handles.set(++last, { fd: openSync(path, flags), position: 0 }); return last; };
  return (command, args) => {
    if (command === "backup_pick_export") return { cancelled: false, uri: open(`${target}.tmp`, "w") };
    if (command === "backup_write_chunk") { writeSync(handles.get(args.handle).fd, Buffer.from(args.bytes, "base64")); return null; }
    if (command === "backup_close_write") { closeSync(handles.get(args.handle).fd); renameSync(`${target}.tmp`, target); return {}; }
    if (command === "backup_pick_import") return { cancelled: false, uri: open(target, "r"), displayName: "march.llmedia", length: statSync(target).size };
    if (command === "backup_open_read") { handles.get(args.uri).position = 0; return { handle: args.uri }; }
    if (command === "backup_read_chunk") {
      const file = handles.get(args.handle), chunk = Buffer.alloc(Math.min(args.maxBytes, 1024 * 1024));
      const length = readSync(file.fd, chunk, 0, chunk.length, file.position);
      file.position += length;
      return chunk.subarray(0, length).toString("base64");
    }
    if (command === "backup_close_read") return {};
    throw new Error(`unexpected ${command}`);
  };
}

async function macApp(browser, native) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.exposeFunction("nativeBackup", native);
  await page.addInitScript(({ bridge, shell, css }) => {
    localStorage.setItem("life-ledger-language", "en");
    localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
    localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
    localStorage.setItem("life-ledger-today-cards-onboarding-dismissed", "1");
    window.__alerts = [];
    const invoke = async (command, args, options) => {
      if (command === "ask_confirm") return true;
      if (command === "show_alert") { window.__alerts.push(args.message); return null; }
      if (!command.startsWith("backup_")) return null;
      if (command === "backup_write_chunk") {
        let binary = "";
        for (let i = 0; i < args.length; i += 0x8000) binary += String.fromCharCode(...args.subarray(i, i + 0x8000));
        args = { handle: Number(options.headers["X-Life-Ledger-Handle"]), bytes: btoa(binary) };
      }
      const answer = await window.nativeBackup(command, args);
      if (command !== "backup_read_chunk") return answer;
      const binary = atob(answer), bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes.buffer;
    };
    window.__TAURI__ = { core: { invoke }, event: { listen: async () => () => {} }, app: { getVersion: async () => "3.3.10" }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
    new Function(bridge)();
    new Function(shell)();
    document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = css; document.head.append(s); });
  }, scripts);
  await page.goto(`${base}?mode=local&desktop=tauri-local`);
  await ready(page);
  return page;
}
const ready = async page => {
  await page.waitForFunction(() => window.LifeLedgerData?.read() && window.LifeLedgerPage);
  await page.waitForTimeout(200);
};

// The photo library as the app keeps it. With `count`, made-up photos are put in first: three a day of March.
const photoLibrary = (page, count = 0) => page.evaluate(async count => {
  const done = request => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  const opening = indexedDB.open("life-ledger-photos", 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore("photos", { keyPath: "id" }).createIndex("date", "date");
  const db = await done(opening);
  const store = mode => db.transaction("photos", mode).objectStore("photos");
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(300 * 1024).map((_, at) => (at + i * 7) % 251);
    await done(store("readwrite").add({ id: `example-${i}`, backupId: `example-${i}`, date: `2026-03-${String(1 + Math.floor(i / 3)).padStart(2, "0")}`, bytes: bytes.buffer, type: "image/jpeg", width: 40, height: 30, createdAt: 1000 + i }));
  }
  const rows = await done(store("readonly").getAll());
  db.close();
  const hash = async bytes => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(b => b.toString(16).padStart(2, "0")).join("");
  return (await Promise.all(rows.map(async row => `${row.backupId} ${row.date} ${await hash(row.bytes)}`))).sort();
}, count);

// Up to the preview of the picked file.
async function pickBackup(page) {
  await page.evaluate(() => LifeLedgerPage.openBackupDialog("import"));
  await page.click("#chooseImportFile");
  await page.locator("#importPreview").waitFor({ state: "visible" });
}

test("a month of photos goes to a file and back, and a file rewritten after the preview is refused (Mac shell)", { skip: !hasPlaywright, timeout: 60000 }, async () => {
  const pw = await import(join(playwrightRoot, "index.mjs"));
  const dir = mkdtempSync(join(tmpdir(), "ll-mac-photos-"));
  const target = join(dir, "march.llmedia"), native = nativeFile(target);
  const browser = await pw.webkit.launch({ headless: true });
  try {
    const first = await macApp(browser, native);
    const saved = await photoLibrary(first, 30);
    await first.evaluate(() => LifeLedgerPage.openBackupDialog());
    await first.click('#exportDialog label:has(input[value="month"])');
    await first.fill("#exportMonth", "2026-03");
    await first.check("#includePhotos");
    await first.click("#exportConfirm");
    await first.getByText("Backup exported").first().waitFor();
    assert.ok(statSync(target).size > 30 * 300 * 1024);

    const second = await macApp(browser, native);
    assert.deepEqual(await photoLibrary(second), []);
    await pickBackup(second);
    await second.keyboard.press("Escape");
    await second.waitForFunction(() => !document.querySelector("#exportDialog").open && !LifeLedgerPage.page.pendingImport && !LifeLedgerPage.page.backupImportView);
    // Closed and opened again at once, as the Mac menu does: the late close event leaves the new choice alone.
    await second.evaluate(() => { LifeLedgerPage.openBackupDialog("import"); document.querySelector("#exportDialog").close(); });
    await pickBackup(second);
    await second.waitForTimeout(200);
    assert.ok(await second.locator("#importPreview").isVisible());
    const reloaded = second.waitForEvent("load");
    await second.click("#restoreImport");
    await reloaded;
    await ready(second);
    assert.deepEqual(await photoLibrary(second), saved);

    const third = await macApp(browser, native);
    await pickBackup(third);
    const fd = openSync(target, "r+"); // the same file, same length: its last photo changes
    writeSync(fd, Buffer.from("!"), 0, 1, statSync(target).size - 1);
    closeSync(fd);
    await third.click("#restoreImport");
    await third.waitForFunction(() => window.__alerts.length);
    assert.match((await third.evaluate(() => window.__alerts))[0], /changed after you confirmed/);
    assert.deepEqual(await photoLibrary(third), []);
  } finally {
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
