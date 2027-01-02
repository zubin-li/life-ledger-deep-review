// Regression for 12/2026: with ~4 MB already stored, a 2,200-row bank import overflowed
// localStorage (~5 MB) and "Import" silently did nothing. State now lives in IndexedDB.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5331;
const origin = `http://127.0.0.1:${port}/index.html`;

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
      cwd: join(repoRoot, "public"),
      stdio: "ignore",
    });
    proc.on("error", reject);
    setTimeout(() => resolve(proc), 400);
  });
}

async function withPage(fn) {
  const server = await startStaticServer();
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    await fn(context);
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
}

const ready = page => page.evaluate(() => window.LifeLedgerStateStore.ready.then(() => window.LifeLedgerStateStore.backend));

test("existing localStorage records move to IndexedDB intact", { skip: !hasPlaywright }, async () => {
  await withPage(async context => {
    await context.addInitScript(() => {
      if (localStorage.getItem("seeded")) return;
      localStorage.setItem("seeded", "1");
      localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
      localStorage.setItem("life-ledger-v1", JSON.stringify({ habits: [], logs: {}, meta: { updatedAt: 1 }, testPad: "y".repeat(3_000_000) }));
    });
    const page = await context.newPage();
    await page.goto(`${origin}?mode=local`, { waitUntil: "load" });
    assert.equal(await ready(page), "indexeddb");
    const moved = await page.evaluate(() => ({
      legacy: localStorage.getItem("life-ledger-v1"),
      flag: localStorage.getItem("life-ledger-store-v1"),
      pad: JSON.parse(window.LifeLedgerStateStore.getItem("life-ledger-v1")).testPad?.length,
    }));
    assert.deepEqual(moved, { legacy: null, flag: "1", pad: 3_000_000 });
    await page.reload({ waitUntil: "load" });
    await ready(page);
    assert.equal(await page.evaluate(() => JSON.parse(window.LifeLedgerStateStore.getItem("life-ledger-v1")).testPad?.length), 3_000_000);
  });
});

test("bank import far beyond the old localStorage limit is saved and survives a restart", { skip: !hasPlaywright }, async () => {
  const rows = 3000;
  const csv = ["Datum;Verwendungszweck;Betrag"];
  for (let i = 0; i < rows; i += 1) csv.push(`${String(1 + (i % 28)).padStart(2, "0")}.10.2026;Laden Nummer ${i};-${1 + (i % 90)},${String(i % 100).padStart(2, "0")}`);
  const key = "life-ledger-preview-demo-showcase-v1";
  await withPage(async context => {
    await context.addInitScript(() => {
      localStorage.setItem("life-ledger-language", "de");
      localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
    });
    const page = await context.newPage();
    await page.clock.install({ time: new Date("2026-11-26T10:00:00") });
    const url = `${origin}?mode=local&local-preview=demo-showcase-v1`;
    await page.goto(url, { waitUntil: "load" });
    await ready(page);
    // ~4.5M chars already stored, like the user's Mac before the import (WebKit cap is ~5M).
    const before = await page.evaluate(async key => {
      const store = window.LifeLedgerStateStore;
      const state = JSON.parse(store.getItem(key));
      state.testPad = "z".repeat(4_500_000);
      store.setItem(key, JSON.stringify(state));
      await store.flush();
      return state.ledger?.transactions?.length ?? 0;
    }, key);
    await page.reload({ waitUntil: "load" });
    await ready(page);
    await openView(page, "ledger");
    await page.waitForSelector("#ledgerView.active");
    await page.locator("[data-money-import]").first().click();
    await page.locator("[data-import-file]").setInputFiles({ name: "umsatz.csv", mimeType: "text/csv", buffer: Buffer.from(csv.join("\n"), "utf8") });
    await page.waitForSelector(".money-import-files li");
    await page.click("[data-import-next]");
    const dateMap = page.locator("[data-map-field=date]");
    if (await dateMap.count()) {
      await dateMap.selectOption("0");
      await page.locator("[data-map-field=amount]").selectOption("2");
      await page.click("[data-import-next]");
    }
    await page.waitForSelector("[data-import-commit]", { timeout: 30000 });
    await page.click("[data-import-commit]");
    await page.waitForSelector("#moneyImportTitle", { state: "detached", timeout: 30000 });
    assert.equal(await page.evaluate(() => window.LifeLedgerStateStore.flush()), null, "no storage error");
    await page.reload({ waitUntil: "load" });
    await ready(page);
    const after = await page.evaluate(key => {
      const raw = window.LifeLedgerStateStore.getItem(key);
      const state = JSON.parse(raw);
      return { size: raw.length, count: state.ledger?.transactions?.length ?? 0, pad: state.testPad?.length };
    }, key);
    assert.equal(after.pad, 4_500_000);
    assert.ok(after.count >= before + rows, `expected ${before + rows}+ transactions, got ${after.count}`);
    assert.ok(after.size > 5_500_000, `state should exceed the old cap, was ${after.size}`);
  });
});

test("P0 M2-4: a stale tab cannot overwrite another tab's committed records", { skip: !hasPlaywright }, async () => {
  await withPage(async context => {
    const first = await context.newPage(), second = await context.newPage();
    const url = `${origin}?mode=local`;
    await first.goto(url, { waitUntil: "load" }); await ready(first);
    await second.goto(url, { waitUntil: "load" }); await ready(second);
    const key = "life-ledger-restore-safety-v1";
    assert.equal(await first.evaluate(async key => {
      const s = window.LifeLedgerStateStore; s.setItem(key, "newer-copy"); return (await s.flush()) === null;
    }, key), true);
    assert.equal(await second.evaluate(async key => {
      const s = window.LifeLedgerStateStore; s.setItem(key, "stale-copy"); return Boolean(await s.flush());
    }, key), true);
    // Read disk directly: a stale facade still holds its own unsaved edit for recovery.
    assert.equal(await first.evaluate(key => new Promise((resolve, reject) => {
      const open = indexedDB.open("life-ledger-store", 1);
      open.onsuccess = () => { const db = open.result, read = db.transaction("kv").objectStore("kv").get(key);
        read.onsuccess = () => { resolve(read.result); db.close(); }; read.onerror = () => reject(read.error); };
    }), key), "newer-copy");
  });
});

// #139: the sample opened in a second window after this one started. Clearing here is refused with a message, not
// done halfway; after a reload nothing of either window's records is left, and the photo walls stay.
test("clearing local records leaves none behind that another window wrote", { skip: !hasPlaywright }, async () => {
  await withPage(async context => {
    await context.addInitScript(() => {
      localStorage.setItem("life-ledger-language", "en");
      localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
      localStorage.setItem("life-ledger-today-cards-onboarding-dismissed", "1");
    });
    const kv = page => page.evaluate(() => new Promise((resolve, reject) => {
      const open = indexedDB.open("life-ledger-store", 1);
      open.onsuccess = () => { const db = open.result, all = db.transaction("kv").objectStore("kv").getAllKeys();
        all.onsuccess = () => { resolve(all.result); db.close(); }; all.onerror = () => reject(all.error); };
    }));
    const started = page => page.waitForFunction(() => window.LifeLedgerData?.read() && document.querySelector("#settingsClearLocal"));
    const mine = await context.newPage(), sample = await context.newPage();
    await mine.goto(`${origin}?mode=local`, { waitUntil: "load" });
    await ready(mine); await started(mine);
    await sample.goto(`${origin}?local-preview=demo-showcase-v1`, { waitUntil: "load" });
    await ready(sample); await started(sample);
    await sample.evaluate(async () => {
      LifeLedgerData.update(data => { data.logs["2020-01-01"] = { completed: [], note: "Personal" }; });
      await LifeLedgerStateStore.flush();
    });
    assert.ok((await kv(mine)).includes("life-ledger-preview-demo-showcase-v1"));
    // A photo wall of the user's own: its own database, never part of the records.
    await mine.evaluate(() => new Promise(done => {
      const open = indexedDB.open("life-ledger-wall", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("photos", { keyPath: "id" });
      open.onsuccess = () => { const tx = open.result.transaction("photos", "readwrite"); tx.objectStore("photos").put({ id: "mine", date: "2020-01-01" }); tx.oncomplete = () => { open.result.close(); done(); }; };
    }));

    const said = await mine.evaluate(() => new Promise(done => {
      window.appConfirm = async () => true;
      window.appAlert = async text => done(text);
      document.querySelector("#settingsClearLocal").click();
    }));
    assert.match(said, /changed in another window.*Reload the page/);
    assert.ok((await kv(mine)).includes("life-ledger-preview-demo-showcase-v1"), "refused: nothing was changed");

    await mine.reload({ waitUntil: "load" });
    await ready(mine); await started(mine);
    // Two reloads: the records go first, the small settings at the start after that.
    let loads = 0;
    const twice = new Promise(done => mine.on("framenavigated", () => { if (++loads === 2) done(); }));
    await mine.evaluate(() => { window.appConfirm = async () => true; document.querySelector("#settingsClearLocal").click(); });
    await twice;
    await mine.waitForLoadState("load");
    await ready(mine); await started(mine);
    await mine.waitForFunction(() => !localStorage.getItem("life-ledger-clearing") && !LifeLedgerStateStore.getItem("life-ledger-clearing"));
    const left = await kv(mine);
    assert.ok(!left.includes("life-ledger-preview-demo-showcase-v1"), `left: ${left}`);
    assert.ok(!left.some(key => key.includes("restore-safety") || key.includes("sync-base")), `left: ${left}`);
    assert.equal(await mine.evaluate(() => new Promise(done => {
      const open = indexedDB.open("life-ledger-wall", 1);
      open.onsuccess = () => { const get = open.result.transaction("photos").objectStore("photos").get("mine"); get.onsuccess = () => { done(get.result?.id); open.result.close(); }; };
    })), "mine", "the photo wall stays");
  });
});
