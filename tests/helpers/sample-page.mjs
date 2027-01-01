// The fictional sample workspace in a real browser, as the web page (Chromium) and with the Mac shell (WebKit), for
// the clear-sample tests. One browser per engine and file, a fresh context per test: a file must stay well below the
// two minutes CI allows it.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "../playwright-resolve.mjs";

const read_ = file => readFileSync(new URL(`../../${file}`, import.meta.url));
const shell = String(read_("desktop/mac/shell.js")), shellCss = String(read_("desktop/mac/shell.css"));
export const PHOTO = { name: "example.jpg", mimeType: "image/jpeg", buffer: read_("public/assets/demo-memories/run-park.jpg") };
export const base = "http://127.0.0.1:5349/index.html";
export const showcase = `${base}?local-preview=demo-showcase-v1`;
export { openView };

let server;
const browsers = {};
before(async () => {
  server = spawn("python3", ["-m", "http.server", "5349", "--bind", "127.0.0.1"], { cwd: new URL("../../public", import.meta.url), stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(base).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("test server did not start");
});
after(async () => {
  await Promise.all(Object.values(browsers).map(browser => browser.close()));
  server.kill("SIGTERM");
});

// `prepare` runs before the first page is opened.
export function both(name, run, prepare) {
  for (const mac of [false, true]) test(`${name} (${mac ? "Mac shell" : "web"})`, { skip: !hasPlaywright, timeout: 60000 }, async () => {
    const engine = mac ? "webkit" : "chromium", pw = await import(join(playwrightRoot, "index.mjs"));
    const browser = browsers[engine] ??= await pw[engine].launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await page.addInitScript(() => { if (!localStorage.getItem("life-ledger-language")) localStorage.setItem("life-ledger-language", "en"); localStorage.setItem("life-ledger-today-cards-onboarding-dismissed", "1"); });
      if (mac) await page.addInitScript(({ shell, shellCss }) => {
        window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async () => () => {} }, app: { getVersion: async () => "3.1.2" }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
        new Function(shell)();
        document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = shellCss; document.head.append(s); });
      }, { shell, shellCss });
      await prepare?.(page, mac);
      await open(page, showcase);
      await run(page, mac);
    } finally { await page.context().close(); }
  });
}

export const started = page => page.locator(".main-nav > .nav-item").first().waitFor({ state: "attached" });
export async function open(page, url) {
  await page.goto(url);
  await started(page);
  await page.waitForTimeout(200); // the steps after the photo check
}
export async function reload(page) {
  await page.reload();
  await started(page);
  await page.waitForTimeout(200);
}
// A new sample: only its records and the "dismissed" flag go; copies for Undo, settings and photos stay. They are
// removed from a page of the same origin without the app, so that no late save of the app can bring the records back.
export async function freshSample(page) {
  await page.evaluate(() => LifeLedgerStateStore.flush());
  await page.goto(new URL("assets/demo-memories/run-park.jpg", base).href);
  await page.evaluate(async key => {
    localStorage.removeItem(key);
    localStorage.removeItem(`${key}-dismissed`);
    await new Promise((resolve, reject) => {
      const request = indexedDB.open("life-ledger-store");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const tx = request.result.transaction("kv", "readwrite");
        tx.objectStore("kv").delete(key);
        tx.oncomplete = () => { request.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    });
  }, "life-ledger-preview-demo-showcase-v1");
  await open(page, showcase);
}
export const clear = page => page.locator("#clearDemoWorkspace");
export const notice = page => page.locator("#demoWorkspaceNoticeText");
export const update = (page, change) => page.evaluate(source => LifeLedgerData.update(new Function("data", source)), change);
export const read = page => page.evaluate(() => { const data = LifeLedgerData.read(); return { active: Boolean(data.meta?.demo?.active), logs: Object.keys(data.logs).length, mine: data.logs["2020-01-01"]?.note }; });
export const WRITE = 'data.logs["2020-01-01"] = { completed: [], note: "My own example" };';
export const putPhoto = (page, name) => page.evaluate(name => new Promise((resolve, reject) => {
  const request = indexedDB.open(name, 1);
  request.onupgradeneeded = () => request.result.createObjectStore("photos", { keyPath: "id" }).createIndex("date", "date");
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const tx = request.result.transaction("photos", "readwrite");
    tx.objectStore("photos").put({ id: "example", date: "2020-01-01", bytes: new ArrayBuffer(1), type: "image/jpeg", created: 99 });
    tx.oncomplete = () => { request.result.close(); resolve(); };
  };
}), name);
export async function assertKept(page) {
  await clear(page).waitFor({ state: "hidden", timeout: 5000 });
  assert.equal(await page.locator("#demoPreviewReset").isHidden(), true);
  assert.match(await notice(page).textContent(), /your own changes.*back up.*Settings/i);
}
// The sample as stored behind the showcase link, put where an ordinary local edition keeps its records.
export async function moveToLocalEdition(page, change = "") {
  await page.evaluate(async source => {
    const state = JSON.parse(LifeLedgerStateStore.getItem("life-ledger-preview-demo-showcase-v1"));
    new Function("data", source)(state);
    LifeLedgerStateStore.setItem("life-ledger-v1", JSON.stringify(state));
    await LifeLedgerStateStore.flush();
  }, change);
}

// Something that replaces the whole records: the page is loaded again.
export async function replaces(page, act) {
  await Promise.all([page.waitForEvent("load"), act()]);
  await page.waitForFunction(() => window.LifeLedgerData?.read());
  await started(page);
  await page.waitForTimeout(200);
}
// A backup file restored through the dialog, every question answered with yes.
export async function restoreFile(page, file) {
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ format: "life-ledger-backup", schemaVersion: 4, exportedAt: "2026-12-30T12:00:00.000Z", ...file })) });
  await replaces(page, () => page.locator("#restoreImport").click());
}
export const DAY_FILE = { scope: "day", data: { habits: [], logs: { "2020-02-02": { completed: [], note: "From the backup" } } } };
export const noteOn = (page, date) => page.evaluate(day => LifeLedgerData.read().logs[day]?.note, date);
export const ledgerNotes = page => page.evaluate(() => LifeLedgerData.read().ledger.transactions.filter(tx => tx.id.startsWith("mine")).map(tx => tx.note));
export const ADD_ENTRY = (id, note, day) => `const tx = structuredClone(data.ledger.transactions[0]); const d = new Date(); d.setDate(d.getDate() + ${day}); data.ledger.transactions.push({ ...tx, id: "${id}", note: "${note}", date: LifeLedgerPage.isoDate(d) });`;
export const records = page => page.evaluate(() => JSON.stringify({ ...LifeLedgerData.read(), meta: 0 }));
// Photo storage that cannot be read, from now on and after a reload.
export async function refusePhotos(page) {
  const refuse = () => {
    const { open } = IDBFactory.prototype;
    IDBFactory.prototype.open = function (name, ...rest) { if (String(name).startsWith("life-ledger-photos")) throw new Error("storage refused"); return open.call(this, name, ...rest); };
  };
  await page.addInitScript(refuse);
  await page.evaluate(refuse);
}
// The answers of photo checks from now on wait for releaseChecks(): `checks` of them, or all and every later one. Each
// check reads five stores. A check opens them without a version, unlike everything else that uses them.
export async function holdChecks(page, alsoAfterReload = false) {
  const hold = () => {
    const { open } = IDBFactory.prototype, waiting = window.heldChecks = [];
    window.holding = true;
    IDBFactory.prototype.open = function (...args) {
      const real = open.apply(this, args);
      if (!window.holding || args.length > 1) return real;
      const held = {};
      real.onupgradeneeded = event => { held.transaction = real.transaction; held.onupgradeneeded(event); };
      real.onerror = event => { event.preventDefault(); waiting.push(() => held.onerror(event)); };
      // The photos are read now, the answer comes when it is released.
      real.onsuccess = event => {
        const db = real.result, name = db.objectStoreNames[0], keys = db.transaction(name).objectStore(name).getAllKeys();
        const getAllKeys = () => { const answer = { result: keys.result }; queueMicrotask(() => answer.onsuccess()); return answer; };
        held.result = { objectStoreNames: [name], close: () => db.close(), transaction: () => ({ objectStore: () => ({ getAllKeys }) }) };
        keys.onsuccess = () => waiting.push(() => held.onsuccess(event));
      };
      return held;
    };
  };
  if (alsoAfterReload) await page.addInitScript(hold); else await page.evaluate(hold);
}
export const checksWaiting = (page, checks) => page.waitForFunction(count => window.heldChecks.length >= count, checks * 5);
export const releaseChecks = (page, from = 0, checks = 0) => page.evaluate(([from, count]) => {
  if (!count) window.holding = false;
  window.heldChecks.splice(from * 5, count || Infinity).forEach(answer => answer());
}, [from, checks * 5]);
export async function undoRestore(page) {
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await replaces(page, () => page.locator("#undoRestore").click());
}
// Drops the safety copy, so that another file can be restored.
export const forgetUndo = page => page.evaluate(() => LifeLedgerStateStore.keys().filter(key => key.includes("restore-safety")).forEach(key => LifeLedgerStateStore.removeItem(key)));
// The test's WebKit stores no files in IndexedDB: there the picture is added to a wall's rows when they are read.
export const picturesInWebKit = page => page.addInitScript(base64 => {
  const { getAll } = IDBObjectStore.prototype, blob = new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], { type: "image/jpeg" });
  IDBObjectStore.prototype.getAll = function (...args) {
    const real = getAll.apply(this, args);
    return this.transaction.db.name.startsWith("life-ledger-wall") ? { get result() { return real.result.map(photo => ({ ...photo, blob })); } } : real;
  };
}, PHOTO.buffer.toString("base64"));
