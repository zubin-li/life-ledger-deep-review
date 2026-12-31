// Restoring and undoing in the synced edition: the page is loaded again and pulls first, and the cloud ends with what was
// restored. Against the local stand-in for the cloud. Everything is fictional.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), port = 5304, base = `http://127.0.0.1:${port}/index.html?mode=cloudflare`;
let cloud, browser;
before(async () => {
  if (!hasPlaywright) return;
  cloud = spawn("bash", [join(root, "tests/fakecloud/fakecloud.sh"), String(port)], { cwd: root, stdio: "ignore", detached: true });
  for (let i = 0; i < 120 && !await fetch(base).then(r => r.ok, () => false); i++) await new Promise(done => setTimeout(done, 500));
  browser = await (await import(join(playwrightRoot, "index.mjs"))).chromium.launch({ headless: true });
}, { timeout: 90000 });
after(async () => { await browser?.close(); if (cloud) try { process.kill(-cloud.pid, "SIGTERM"); } catch { cloud.kill("SIGTERM"); } });

const FILE = logs => ({ format: "life-ledger-backup", schemaVersion: 4, scope: "all", exportedAt: "2026-12-30T12:00:00.000Z", data: { habits: [], logs } });
const PHOTO = readFileSync(new URL("../public/assets/demo-memories/run-park.jpg", import.meta.url));
const day = note => ({ completed: [], note });
const WALL = { wall2: [{ id: "11111111-1111-4111-8111-111111111111", x: 30, y: 60 }] };
const synced = page => page.waitForFunction(() => LifeLedgerCore.cloud.syncReady() && !LifeLedgerCore.cloud.runtime.state.dirty && !Boolean(LifeLedgerCore.cloud.push.inflight), null, { timeout: 20000 });
const inCloud = page => page.evaluate(() => fetch("/api/state").then(r => r.json()).then(({ payload }) => ({ logs: Object.fromEntries(Object.entries(payload.logs).map(([date, log]) => [date, log.note])), wall: payload.wallMedia })));
const here = page => page.evaluate(() => Object.fromEntries(Object.entries(LifeLedgerData.read().logs).map(([date, log]) => [date, log.note])));
const loaded = async page => { await page.waitForFunction(() => window.LifeLedgerData?.read() && document.querySelector(".main-nav > .nav-item")); };

async function start(logs) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.addInitScript(() => { localStorage.setItem("life-ledger-language", "en"); localStorage.setItem("life-ledger-today-cards-onboarding-dismissed", "1"); });
  await page.goto(base);
  await loaded(page);
  await synced(page);
  await page.evaluate(([logs, wall]) => LifeLedgerData.update(data => { data.logs = logs; data.wallMedia = wall; }), [logs, WALL]);
  await page.waitForTimeout(600);
  await synced(page);
  assert.deepEqual((await inCloud(page)).logs, Object.fromEntries(Object.entries(logs).map(([date, log]) => [date, log.note])));
  return page;
}
async function pick(page, file) {
  await page.evaluate(() => { window.appConfirm = async () => true; window.appAlert = async text => { window.said = text; }; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
}
const replaced = async (page, button) => {
  await Promise.all([page.waitForEvent("load"), page.locator(button).click()]);
  await loaded(page);
  await synced(page);
};
const addToWall = async page => {
  await page.evaluate(() => LifeLedgerTodayCards.show("wall"));
  await page.locator("#tcEditToggle").click();
  await page.locator('#todayView > [data-card="wall"] [data-tc="settings"]').click();
  await page.locator(".tw-wall-files").first().setInputFiles({ name: "example.jpg", mimeType: "image/jpeg", buffer: PHOTO });
};
const cloudTest = (name, run) => test(name, { skip: !hasPlaywright, timeout: 60000 }, run);

cloudTest("a complete restore reaches the cloud as it is, and so does its undo; the photo walls stay", async () => {
  const page = await start({ "2020-01-01": day("one"), "2020-01-02": day("two") });
  await pick(page, FILE({ "2020-02-02": day("restored") }));
  await replaced(page, "#restoreImport");
  const restored = { logs: { "2020-02-02": "restored" }, wall: WALL };
  assert.deepEqual([await here(page), await inCloud(page)], [restored.logs, restored]);
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await replaced(page, "#undoRestore");
  const before = { logs: { "2020-01-01": "one", "2020-01-02": "two" }, wall: WALL };
  assert.deepEqual([await here(page), await inCloud(page)], [before.logs, before]);
  await page.context().close();
});

cloudTest("clearing this device leaves the cloud as it is, and the records come back from there", async () => {
  const page = await start({ "2020-01-01": day("one") });
  await page.evaluate(() => { window.appConfirm = async () => true; });
  // The button is only shown with CloudBase; what it does is the same.
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => document.querySelector("#settingsClearLocal").click())]);
  await loaded(page);
  await synced(page);
  const before = { logs: { "2020-01-01": "one" }, wall: WALL };
  assert.deepEqual([await here(page), await inCloud(page)], [before.logs, before]);
  await page.context().close();
});

cloudTest("an upload still on its way is waited for: it does not delete again what the file brings back", async () => {
  const page = await start({ "2020-01-01": day("one"), "2020-01-02": day("two") });
  // The cloud has it at once, only its answer takes a while: until then this device does not know that it arrived.
  await page.route("**/api/state**", async route => {
    if (route.request().method() !== "PUT") return route.continue();
    const response = await route.fetch();
    await new Promise(done => setTimeout(done, 2500));
    await route.fulfill({ response }).catch(() => {}); // the page may be gone
  });
  await page.evaluate(() => LifeLedgerData.update(data => { delete data.logs["2020-01-01"]; }));
  await pick(page, FILE({ "2020-01-01": day("one") }));
  await page.waitForFunction(() => Boolean(LifeLedgerCore.cloud.push.inflight));
  await replaced(page, "#restoreImport");
  assert.deepEqual([await here(page), (await inCloud(page)).logs], [{ "2020-01-01": "one" }, { "2020-01-01": "one" }]);
  await page.context().close();
});

cloudTest("a wall photo still being uploaded: the restore is refused, and the photo gets its place in the list", async () => {
  const page = await start({ "2020-01-01": day("one") });
  let release;
  const held = new Promise(done => { release = done; });
  await page.route("**/api/wall/**", async route => { if (route.request().method() === "PUT") { await held; return route.fulfill({ status: 200, json: {} }); } return route.continue(); });
  await addToWall(page);
  await pick(page, FILE({ "2020-02-02": day("restored") }));
  await page.locator("#restoreImport").click();
  await page.waitForFunction(() => window.said);
  assert.match(await page.evaluate(() => window.said), /photo wall is still saving/);
  release();
  await page.waitForFunction(() => LifeLedgerData.read().wallMedia.wall?.length === 1);
  await synced(page);
  assert.deepEqual(await here(page), { "2020-01-01": "one" });
  await page.evaluate(() => LifeLedgerPage.openBackupDialog("import"));
  await pick(page, FILE({ "2020-02-02": day("restored") }));
  await replaced(page, "#restoreImport");
  assert.deepEqual([await here(page), (await inCloud(page)).wall.wall.length], [{ "2020-02-02": "restored" }, 1]);
  await page.context().close();
});

cloudTest("a wall photo whose upload never ends does not block restoring for good: a reload is enough", async () => {
  const page = await start({ "2020-01-01": day("one") });
  await page.route("**/api/wall/**", route => { if (route.request().method() !== "PUT") return route.continue(); }); // never answered
  await addToWall(page);
  await pick(page, FILE({ "2020-02-02": day("restored") }));
  await page.locator("#restoreImport").click();
  await page.waitForFunction(() => window.said);
  assert.match(await page.evaluate(() => window.said), /reload the page and try again/);
  await page.reload();
  await loaded(page);
  await synced(page);
  await pick(page, FILE({ "2020-02-02": day("restored") }));
  await replaced(page, "#restoreImport");
  assert.deepEqual(await here(page), { "2020-02-02": "restored" });
  await page.context().close();
});

cloudTest("a sync that does not end: nothing is replaced, it is said, and syncing goes on", async () => {
  const page = await start({ "2020-01-01": day("one") });
  let release;
  const held = new Promise(done => { release = done; });
  await page.route("**/api/state**", async route => { if (route.request().method() === "PUT") await held; await route.continue(); });
  await page.evaluate(() => LifeLedgerData.update(data => { data.logs["2020-01-02"] = { completed: [], note: "two" }; }));
  await pick(page, FILE({ "2020-02-02": day("restored") }));
  await page.waitForFunction(() => Boolean(LifeLedgerCore.cloud.push.inflight));
  await page.locator("#restoreImport").click();
  await page.waitForFunction(() => window.said, null, { timeout: 20000 });
  assert.match(await page.evaluate(() => window.said), /Still syncing; nothing was changed/);
  release();
  await synced(page);
  const both = { "2020-01-01": "one", "2020-01-02": "two" };
  assert.deepEqual([await here(page), (await inCloud(page)).logs], [both, both]);
  await page.context().close();
});
