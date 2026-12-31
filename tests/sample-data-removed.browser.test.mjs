import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

// User 12/01: no edition may show the fictional sample by itself. A device still holding it says that it is fictional
// and keeps it until the user clears it.
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5391;
const local = `http://127.0.0.1:${port}/index.html?mode=local`;

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
    proc.on("error", reject);
    setTimeout(() => resolve(proc), 400);
  });
}

const readState = page => page.evaluate(() => JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem("life-ledger-v1") || "null"));
const wallKeys = page => page.evaluate(() => new Promise(done => {
  const r = indexedDB.open("life-ledger-wall", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" });
  r.onsuccess = () => { const db = r.result, q = db.transaction("photos").objectStore("photos").getAllKeys(); q.onsuccess = () => { db.close(); done(q.result); }; };
  r.onerror = () => done(null);
}));

test("local edition opens blank, shows a stored sample as fictional until it is cleared, and keeps it only behind the showcase link", { skip: !hasPlaywright }, async () => {
  const server = await startStaticServer();
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.addInitScript(() => localStorage.setItem("life-ledger-language", "zh"));
    // 1. A first visit is blank.
    await page.goto(local, { waitUntil: "load" });
    await page.waitForFunction(() => window.LifeLedgerDemoWorkspace && window.LifeLedgerTodayWidgets);
    await page.waitForTimeout(500);
    let state = await readState(page); // a blank first visit may not have written anything yet
    assert.equal(Boolean(state?.meta?.demo?.active), false);
    assert.equal(Object.keys(state?.logs || {}).length, 0);
    assert.equal(await page.locator("#demoWorkspaceNotice").isHidden(), true);

    // 1b. A sample the user has written into since seeding is kept with its records (P0 M2-9).
    await page.evaluate(async () => {
      const state = window.LifeLedgerDemoWorkspace.buildDemoWorkspace({ now: new Date(), lang: "zh", seedHabits: [] });
      state.logs["2020-01-01"] = { note: "mine" };
      state.meta.updatedAt = Date.parse(state.meta.demo.seededAt) + 86_400_000;
      window.LifeLedgerStateStore.setItem("life-ledger-v1", JSON.stringify(state));
      await window.LifeLedgerStateStore.flush();
    });
    await page.reload({ waitUntil: "load" });
    await page.waitForFunction(() => window.LifeLedgerDemoWorkspace && window.LifeLedgerTodayWidgets);
    await page.waitForTimeout(500);
    state = await readState(page);
    assert.equal(state.meta.demo.active, true);
    assert.equal(state.logs["2020-01-01"]?.note, "mine");

    // 2. A device that still holds the old sample (records + a sample wall photo) says so; clearing it leaves nothing.
    // The sample is taken as the app itself stores it: only that one carries the mark of an unchanged sample.
    await page.goto(`http://127.0.0.1:${port}/index.html?local-preview=demo-showcase-v1`, { waitUntil: "load" });
    await page.waitForFunction(() => window.LifeLedgerStateStore?.getItem("life-ledger-preview-demo-showcase-v1"));
    await page.evaluate(async () => {
      window.LifeLedgerStateStore.setItem("life-ledger-v1", window.LifeLedgerStateStore.getItem("life-ledger-preview-demo-showcase-v1"));
      await window.LifeLedgerStateStore.flush();
      localStorage.removeItem("life-ledger-demo-dismissed-v1");
      await new Promise(done => {
        const r = indexedDB.open("life-ledger-wall", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" });
        r.onsuccess = () => { const db = r.result, tx = db.transaction("photos", "readwrite"); tx.objectStore("photos").put({ id: "demo-run-park", name: "run-park" }); tx.oncomplete = () => { db.close(); done(); }; };
      });
    });
    assert.equal((await readState(page)).meta.demo.active, true);
    await page.goto(local, { waitUntil: "load" });
    await page.locator("#demoWorkspaceNotice").waitFor({ state: "visible" });
    assert.equal((await readState(page)).meta.demo.active, true);
    await page.locator("#clearDemoWorkspace").waitFor({ state: "visible" });
    await page.evaluate(() => { window.appConfirm = async () => true; });
    await Promise.all([page.waitForEvent("load"), page.locator("#clearDemoWorkspace").click()]);
    await page.waitForFunction(() => window.LifeLedgerStateStore && JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem("life-ledger-v1") || "{}")?.meta?.demo?.active === false);
    state = await readState(page);
    assert.equal(Object.keys(state.logs || {}).length, 0);
    assert.equal((state.longTermGoals || []).length, 0);
    assert.equal((state.focusSessions || []).length, 0);
    assert.equal((state.ledger?.transactions || []).length, 0);
    await page.waitForFunction(() => new Promise(done => {
      const r = indexedDB.open("life-ledger-wall", 1);
      r.onsuccess = () => { const db = r.result, q = db.transaction("photos").objectStore("photos").getAllKeys(); q.onsuccess = () => { db.close(); done(!q.result.some(k => String(k).startsWith("demo-"))); }; };
    }));
    assert.deepEqual(await wallKeys(page), []); // with a photo of the user's own the sample stays: clear-sample.browser.test.mjs
    assert.equal(await page.locator("#demoWorkspaceNotice").isHidden(), true);
    assert.doesNotMatch(await page.locator(".profile strong").innerText(), /于朦胧|Alan/);

    // 3. Settings offers no sample.
    await page.click("#settingsButton");
    await page.waitForSelector("#settingsDialog[open], dialog[open]");
    assert.equal(await page.locator("#settingsLoadDemo").isHidden(), true);

    // 4. The parked sample still works behind the showcase link, in its own storage key.
    await page.goto(`http://127.0.0.1:${port}/index.html?local-preview=demo-showcase-v1`, { waitUntil: "load" });
    await page.waitForFunction(() => JSON.parse((window.LifeLedgerStateStore ?? localStorage).getItem("life-ledger-preview-demo-showcase-v1") || "{}")?.meta?.demo?.active === true);
    assert.equal(Boolean((await readState(page))?.meta?.demo?.active), false);
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
