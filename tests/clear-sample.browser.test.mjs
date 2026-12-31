// "Clear demo" and the clean-up at start may only ever remove an unchanged sample, on web and with the Mac shell.
// Everything here is fictional.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const port = 5349;
const base = `http://127.0.0.1:${port}/index.html`;
const showcase = `${base}?local-preview=demo-showcase-v1`;
const shell = readFileSync(new URL("../desktop/mac/shell.js", import.meta.url), "utf8");
const shellCss = readFileSync(new URL("../desktop/mac/shell.css", import.meta.url), "utf8");
const PHOTO = { name: "example.jpg", mimeType: "image/jpeg", buffer: readFileSync(new URL("../public/assets/demo-memories/run-park.jpg", import.meta.url)) };

let server;
before(async () => {
  server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: new URL("../public", import.meta.url), stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(base).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("test server did not start");
});
after(() => server.kill("SIGTERM"));

function both(name, run) {
  for (const mac of [false, true]) test(`${name} (${mac ? "Mac shell" : "web"})`, { skip: !hasPlaywright, timeout: 90000 }, async () => {
    const pw = await import(join(playwrightRoot, "index.mjs"));
    const browser = await pw[mac ? "webkit" : "chromium"].launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.addInitScript(() => { if (!localStorage.getItem("life-ledger-language")) localStorage.setItem("life-ledger-language", "en"); localStorage.setItem("life-ledger-today-cards-onboarding-dismissed", "1"); });
      if (mac) await page.addInitScript(({ shell, shellCss }) => {
        window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async () => () => {} }, app: { getVersion: async () => "3.1.2" }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
        new Function(shell)();
        document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = shellCss; document.head.append(s); });
      }, { shell, shellCss });
      await open(page, showcase);
      await run(page, mac);
    } finally { await browser.close(); }
  });
}

async function open(page, url) {
  await page.goto(url);
  await page.locator(".main-nav > .nav-item").first().waitFor({ state: "attached" });
  await page.waitForTimeout(500);
}
const clear = page => page.locator("#clearDemoWorkspace");
const notice = page => page.locator("#demoWorkspaceNoticeText");
const update = (page, change) => page.evaluate(source => LifeLedgerData.update(new Function("data", source)), change);
const read = page => page.evaluate(() => { const data = LifeLedgerData.read(); return { active: Boolean(data.meta?.demo?.active), logs: Object.keys(data.logs).length, mine: data.logs["2020-01-01"]?.note }; });
const WRITE = 'data.logs["2020-01-01"] = { completed: [], note: "My own example" };';
const putPhoto = (page, name) => page.evaluate(name => new Promise((resolve, reject) => {
  const request = indexedDB.open(name, 1);
  request.onupgradeneeded = () => request.result.createObjectStore("photos", { keyPath: "id" }).createIndex("date", "date");
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const tx = request.result.transaction("photos", "readwrite");
    tx.objectStore("photos").put({ id: "example", date: "2020-01-01", bytes: new ArrayBuffer(1), type: "image/jpeg", created: 99 });
    tx.oncomplete = () => { request.result.close(); resolve(); };
  };
}), name);
async function assertKept(page) {
  await clear(page).waitFor({ state: "hidden", timeout: 5000 });
  assert.equal(await page.locator("#demoPreviewReset").isHidden(), true);
  assert.match(await notice(page).textContent(), /your own changes.*back up.*Settings/i);
}
// The sample as stored behind the showcase link, put where an ordinary local edition keeps its records.
async function moveToLocalEdition(page, change = "") {
  await page.evaluate(async source => {
    const state = JSON.parse(LifeLedgerStateStore.getItem("life-ledger-preview-demo-showcase-v1"));
    new Function("data", source)(state);
    LifeLedgerStateStore.setItem("life-ledger-v1", JSON.stringify(state));
    await LifeLedgerStateStore.flush();
  }, change);
}

both("unchanged sample: the button stays through visits and language changes, and clears", async page => {
  for (const lang of ["zh", "de", "en"]) {
    await page.evaluate(next => LifeLedgerPage.changeLanguage(next), lang);
    for (const view of ["week", "longrange", "timeline", "ledger", "review", "today"]) await openView(page, view);
    await page.waitForTimeout(300);
    assert.equal(await clear(page).isVisible(), true, lang);
  }
  await page.reload();
  await clear(page).waitFor({ state: "visible" });
  await page.evaluate(() => { window.appConfirm = async () => true; });
  await clear(page).click();
  await page.waitForFunction(() => !LifeLedgerData.read().meta.demo.active);
  assert.equal((await read(page)).logs, 0);
  assert.equal(await page.locator("#demoWorkspaceNotice").isHidden(), true);
});

both("one entry within a minute of loading: no button, and the entry survives restarts", async page => {
  await update(page, WRITE);
  await assertKept(page);
  await page.reload();
  await assertKept(page);
  assert.equal((await read(page)).mine, "My own example");
  await moveToLocalEdition(page);
  await open(page, `${base}?mode=local`);
  await assertKept(page);
  assert.equal((await read(page)).mine, "My own example");
});

// The old check compared the last save with noon of the sample's day, so an edit made around noon looked like none.
both("an entry made within a minute of the sample's own time survives the clean-up at start", async page => {
  await page.clock.setFixedTime(new Date("2026-12-20T12:00:20"));
  await open(page, `${showcase}&demo-reset=1`);
  await update(page, WRITE);
  await moveToLocalEdition(page);
  await open(page, `${base}?mode=local`);
  assert.deepEqual({ ...await read(page), logs: 0 }, { active: true, logs: 0, mine: "My own example" });
});

both("any other part of the records counts as a change", async page => {
  for (const [part, change] of Object.entries({
    habits: 'data.habits[0].name = "Example";', reviews: 'data.reviews["2020-01"] = "Example";', dailyGoals: 'data.dailyGoals["2020-01-01"] = [{ id: "g", text: "Example" }];',
    weeklyGoals: 'data.weeklyGoals["2020-W01"] = [{ id: "g", text: "Example" }];', longTermGoals: 'data.longTermGoals.push({ id: "g", title: "Example" });',
    planning: 'data.planning = { ...data.planning, example: 1 };', weeklyOutputs: 'data.weeklyOutputs["2020-W01"] = "Example";', focusSessions: "data.focusSessions.pop();",
    focusSettings: "data.focusSettings.focusMinutes = 26;", quoteSettings: 'data.quoteSettings = { mode: "custom", items: ["Example"] };', profile: 'data.profile = { name: "Example" };',
    health: 'data.health = { steps: { "2020-01-01": 1 } };', ledgerSettings: "data.ledger.settings.monthlyBudgetMinor = 12345;", partAddedLater: "data.example = 1;",
  })) {
    const before = await page.evaluate(() => JSON.stringify(LifeLedgerData.read()));
    await clear(page).waitFor({ state: "visible" });
    await update(page, change);
    assert.equal(await clear(page).isHidden(), true, part);
    await update(page, `const old = ${before}; for (const key of Object.keys(data)) delete data[key]; Object.assign(data, old);`);
  }
});

both("only a wall photo added: no button, at once and after a restart", async (page, mac) => {
  await clear(page).waitFor({ state: "visible" });
  await page.locator('#todayView > [data-card="wall"]').waitFor({ state: "visible" });
  if (mac) await putPhoto(page, "life-ledger-wall-preview-demo-showcase-v1"); // test WebKit stores no files
  else {
    await page.locator("#tcEditToggle").click();
    await page.locator('#todayView > [data-card="wall"] [data-tc="settings"]').click();
    await page.locator(".tw-wall-files").first().setInputFiles(PHOTO);
    await assertKept(page);
  }
  await page.reload();
  await page.waitForTimeout(500);
  await assertKept(page);
});

both("only a day photo added: no button, and the sample is not dropped at start", async page => {
  await page.evaluate(() => { const [date, log] = Object.entries(LifeLedgerData.read().logs).at(-1); openMoodReasonDialog(date, log.mood); });
  await page.locator("#moodPhotoInput").setInputFiles(PHOTO);
  await assertKept(page);
  await page.reload();
  await page.waitForTimeout(500);
  await assertKept(page);
  await moveToLocalEdition(page);
  await putPhoto(page, "life-ledger-photos");
  await open(page, `${base}?mode=local`);
  assert.equal((await read(page)).active, true);
  await assertKept(page);
});

both("records changed while the question is open: nothing is cleared", async page => {
  for (const button of ["#clearDemoWorkspace", "#demoPreviewReset"]) {
    await page.goto(`${showcase}&demo-reset=1`);
    await page.locator(button).waitFor({ state: "visible" });
    await page.evaluate(change => { window.appConfirm = async () => { LifeLedgerData.update(new Function("data", change)); return true; }; }, WRITE);
    const { logs } = await read(page);
    await page.locator(button).click();
    await page.getByText("Nothing was cleared", { exact: false }).waitFor({ timeout: 5000 });
    assert.deepEqual(await read(page), { active: true, logs: logs + 1, mine: "My own example" }, button);
    await assertKept(page);
  }
});

both("an unchanged sample is dropped at start; one without a mark is kept", async page => {
  await moveToLocalEdition(page);
  await open(page, `${base}?mode=local`);
  await page.waitForFunction(() => !LifeLedgerData.read().meta.demo?.active);
  assert.equal((await read(page)).logs, 0);
  await moveToLocalEdition(page, "delete data.meta.demo.mark; data.meta.updatedAt = Date.parse(data.meta.demo.seededAt);");
  await open(page, `${base}?mode=local`);
  assert.equal((await read(page)).active, true);
  await assertKept(page);
});

// A sample written by an earlier release, as this version finds it: with an older persona number.
const makeOlder = (page, change = "") => page.evaluate(async source => {
  const key = "life-ledger-preview-demo-showcase-v1", state = JSON.parse(LifeLedgerStateStore.getItem(key));
  state.meta.demo.persona -= 1;
  new Function("data", source)(state);
  LifeLedgerStateStore.setItem(key, JSON.stringify(state));
  await LifeLedgerStateStore.flush();
}, change);
const persona = page => page.evaluate(() => LifeLedgerData.read().meta.demo.persona);

both("a newer version of the sample replaces an unchanged older one, never one with the user's changes", async page => {
  const current = await persona(page);
  await makeOlder(page);
  await page.reload();
  await page.waitForFunction(version => LifeLedgerData.read().meta.demo.persona === version, current);
  await clear(page).waitFor({ state: "visible" });
  await update(page, WRITE);
  await makeOlder(page);
  await page.reload();
  await page.waitForTimeout(800);
  assert.deepEqual([(await read(page)).mine, await persona(page)], ["My own example", current - 1]);
  await assertKept(page);
});

both("an older sample without a mark, or with a photo of the user's own, is not replaced either", async page => {
  const current = await persona(page);
  await makeOlder(page, "delete data.meta.demo.mark;");
  await page.reload();
  await page.waitForTimeout(800);
  assert.equal(await persona(page), current - 1);
  await page.goto(`${showcase}&demo-reset=1`);
  await clear(page).waitFor({ state: "visible" });
  await makeOlder(page);
  await putPhoto(page, "life-ledger-photos-preview-demo-showcase-v1");
  await page.reload();
  await page.waitForTimeout(800);
  assert.equal(await persona(page), current - 1);
});

both("Clear this device in Settings asks first behind the sample link too", async page => {
  await update(page, WRITE);
  await page.evaluate(() => { window.asked = []; window.appConfirm = async text => { asked.push(text); return false; }; });
  await page.locator("#settingsButton").click();
  await page.locator("#settingsClearLocal").click();
  await page.waitForTimeout(800);
  assert.equal((await read(page)).mine, "My own example");
  assert.match(await page.evaluate(() => asked.join()), /^Clear local records\?.*cannot be undone/);
  await page.evaluate(() => { window.appConfirm = async () => true; });
  await Promise.all([page.waitForEvent("load"), page.locator("#settingsClearLocal").click()]);
  await clear(page).waitFor({ state: "visible" });
  assert.equal((await read(page)).mine, undefined);
});

// Every other step that rewrites or drops the sample's records while it is active asks the same question first.
const ledgerNotes = page => page.evaluate(() => LifeLedgerData.read().ledger.transactions.filter(tx => tx.id.startsWith("mine")).map(tx => tx.note));
const ADD_ENTRY = (id, note, day) => `const tx = structuredClone(data.ledger.transactions[0]); const d = new Date(); d.setDate(d.getDate() + ${day}); data.ledger.transactions.push({ ...tx, id: "${id}", note: "${note}", date: LifeLedgerPage.isoDate(d) });`;

both("starting again never clips or rewrites a changed or unmarked sample", async page => {
  for (const strip of ["", "delete data.meta.demo.mark;"]) {
    await page.goto(`${showcase}&demo-reset=1`);
    await clear(page).waitFor({ state: "visible" });
    // An entry dated tomorrow, as after a flight west, and moods and check-ins from before the sample's last realignment.
    await update(page, `${ADD_ENTRY("mine-1", "My own entry", 1)} delete data.meta.demo.insightAlign; for (const log of Object.values(data.logs)) { log.mood = "My mood"; log.completed = []; } ${strip}`);
    const before = await page.evaluate(() => JSON.stringify([LifeLedgerData.read().logs, LifeLedgerData.read().focusSessions]));
    await page.reload();
    await page.waitForTimeout(800);
    assert.deepEqual(await ledgerNotes(page), ["My own entry"], strip);
    assert.equal(await page.evaluate(() => JSON.stringify([LifeLedgerData.read().logs, LifeLedgerData.read().focusSessions])), before, strip);
    await assertKept(page);
  }
});

both("switching the language leaves a changed sample as it is", async page => {
  // "Salary" is also a word of the sample, which the language switch translates.
  await update(page, ADD_ENTRY("mine-1", "Salary", 0));
  const before = await page.evaluate(() => JSON.stringify({ ...LifeLedgerData.read(), meta: 0 }));
  await page.evaluate(() => LifeLedgerPage.changeLanguage("de"));
  await page.waitForTimeout(500);
  assert.deepEqual(await ledgerNotes(page), ["Salary"]);
  assert.equal(await page.evaluate(() => JSON.stringify({ ...LifeLedgerData.read(), meta: 0 })), before);
});

async function restoreFile(page, file) {
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ format: "life-ledger-backup", schemaVersion: 4, exportedAt: "2026-12-30T12:00:00.000Z", ...file })) });
  await page.locator("#restoreImport").click();
  await page.waitForFunction(() => !document.querySelector("#exportDialog").open);
}
const DAY_FILE = { scope: "day", data: { habits: [], logs: { "2020-02-02": { completed: [], note: "From the backup" } } } };
const noteOn = (page, date) => page.evaluate(day => LifeLedgerData.read().logs[day]?.note, date);

both("restoring one day keeps what was added to the sample; an unchanged sample gives way", async page => {
  await update(page, WRITE);
  const { logs } = await read(page);
  await restoreFile(page, DAY_FILE);
  assert.deepEqual([await noteOn(page, "2020-01-01"), await noteOn(page, "2020-02-02"), (await read(page)).logs], ["My own example", "From the backup", logs + 1]);
  await assertKept(page);
  await page.reload();
  await assertKept(page);
  assert.equal(await noteOn(page, "2020-01-01"), "My own example");
  await page.evaluate(() => LifeLedgerStateStore.keys().filter(key => key.includes("restore-safety")).forEach(key => LifeLedgerStateStore.removeItem(key)));
  await page.goto(`${showcase}&demo-reset=1`);
  await clear(page).waitFor({ state: "visible" });
  await restoreFile(page, DAY_FILE);
  assert.deepEqual([(await read(page)).logs, (await read(page)).active], [1, false]);
});

both("a complete restore replaces a changed sample entirely, and undoing it brings back the entry and the notice", async page => {
  await update(page, ADD_ENTRY("mine-1", "My own entry", 0));
  // Neither plans nor a ledger in the file: nothing of the sample may slip into the restored records.
  await restoreFile(page, { ...DAY_FILE, scope: "all" });
  assert.deepEqual(await page.evaluate(() => { const data = LifeLedgerData.read(); return [Object.keys(data.logs), data.ledger?.transactions?.length || 0, data.planning?.phases?.length || 0]; }), [["2020-02-02"], 0, 0]);
  assert.equal((await read(page)).active, false);
  assert.equal(await page.locator("#demoWorkspaceNotice").isHidden(), true);
  await page.evaluate(() => LifeLedgerPage.openBackupDialog("import"));
  await page.locator("#undoRestore").click();
  await page.waitForFunction(() => LifeLedgerData.read().meta?.demo?.active);
  await page.evaluate(() => document.querySelector("#exportDialog").close());
  assert.deepEqual(await ledgerNotes(page), ["My own entry"]);
  await assertKept(page);
  await page.reload();
  await assertKept(page);
});

both("undoing a restore over an unchanged sample offers to clear it again, until something is changed", async page => {
  await clear(page).waitFor({ state: "visible" });
  await restoreFile(page, { ...DAY_FILE, scope: "all" });
  await page.reload();
  await page.locator(".main-nav > .nav-item").first().waitFor({ state: "attached" });
  await page.evaluate(() => LifeLedgerPage.openBackupDialog("import"));
  await page.locator("#undoRestore").click();
  await page.waitForFunction(() => LifeLedgerData.read().meta?.demo?.active);
  await page.evaluate(() => document.querySelector("#exportDialog").close());
  await clear(page).waitFor({ state: "visible", timeout: 5000 });
  await update(page, WRITE);
  await assertKept(page);
});

both("a synced workspace is never cleared, with either cloud provider", async page => {
  for (const [cloudMode, hostedCloudMode] of [[true, false], [true, true]]) {
    await clear(page).waitFor({ state: "visible" });
    const before = await read(page);
    // CloudBase syncs with hostedCloudMode off (core/config.js).
    await page.evaluate(modes => { Object.assign(LifeLedgerPage.page, modes); window.asked = 0; window.appConfirm = async () => { window.asked++; return true; }; }, { cloudMode, hostedCloudMode });
    await clear(page).click();
    await page.getByText("Nothing was cleared", { exact: false }).waitFor({ timeout: 5000 });
    assert.deepEqual([await read(page), await page.evaluate(() => window.asked)], [before, 0]);
    await page.reload();
  }
});
