// The app in a real browser across a simulated midnight, as the web page (Chromium) and with the Mac shell (WebKit),
// for the tests of #112, #113 and #114. One browser per engine and file, a fresh context per test: a file must stay
// well below the two minutes CI allows it. All records are fictional.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test, { after, before } from "node:test";
import { hasPlaywright, playwrightRoot, openView } from "../playwright-resolve.mjs";

const shell = readFileSync(new URL("../../desktop/mac/shell.js", import.meta.url), "utf8");
const shellCss = readFileSync(new URL("../../desktop/mac/shell.css", import.meta.url), "utf8");
const base = "http://127.0.0.1:5347/index.html";
export { openView };

let server;
const browsers = {};
before(async () => {
  server = spawn("python3", ["-m", "http.server", "5347", "--bind", "127.0.0.1"], { cwd: new URL("../../public", import.meta.url), stdio: "ignore" });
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

export function both(name, time, run, query = "mode=local") {
  for (const mac of [false, true]) test(`${name} (${mac ? "Mac shell" : "web"})`, { skip: !hasPlaywright, timeout: 60000 }, async () => {
    const engine = mac ? "webkit" : "chromium", pw = await import(join(playwrightRoot, "index.mjs"));
    const browser = browsers[engine] ??= await pw[engine].launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      if (time) await page.clock.install({ time: new Date(time) });
      await page.addInitScript(() => {
        localStorage.setItem("life-ledger-language", "en");
        localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
        localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
        // The browser's own dictation, driven by hand: say() delivers a final phrase, end() is the browser stopping.
        window.SpeechRecognition = window.webkitSpeechRecognition = class {
          start() { window.speech = { say: text => this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] }), end: () => this.onend() }; }
          stop() { this.onend(); }
        };
      });
      if (mac) await page.addInitScript(({ shell, shellCss }) => {
        window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async () => () => {} }, app: { getVersion: async () => "3.1.2" }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
        new Function(shell)();
        document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = shellCss; document.head.append(s); });
      }, { shell, shellCss });
      await page.goto(`${base}?${query}`);
      await page.locator(".main-nav > .nav-item").first().waitFor({ state: "attached" });
      await run(page);
    } finally { await page.context().close(); }
  });
}

export const habit = id => ({ id, name: `Example ${id}`, icon: "book", color: "blue", active: true, versions: [{ trackingMode: "check", target: 1, unit: "", frequency: "daily", countsTowardDaily: true, effectiveDate: "2026-01-01" }] });
export const LEGACY = ["wake", "move", "protein", "example-custom"];
export const habitIds = page => page.evaluate(() => LifeLedgerData.read().habits.map(item => item.id));
// A restore and its undo load the page again.
export async function replaces(page, button) {
  await Promise.all([page.waitForEvent("load"), page.locator(button).click()]);
  await page.waitForFunction(() => window.LifeLedgerData?.read() && window.LifeLedgerPage);
}
export async function restore(page, habits, logs) {
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles({
    name: "backup.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ format: "life-ledger-backup", schemaVersion: 4, scope: "all", exportedAt: "2026-01-10T09:00:00.000Z", data: { habits: habits.map(habit), logs } })),
  });
  await replaces(page, "#restoreImport");
}
export const SUNDAY_NIGHT = "2026-12-27T23:50:00"; // 2026-W52; Monday 28 December starts 2026-W53
export const outputs = page => page.evaluate(() => ({ ...LifeLedgerData.read().weeklyOutputs }));
export const goals = page => page.evaluate(() => Object.fromEntries(Object.entries(LifeLedgerData.read().weeklyGoals).map(([week, list]) => [week, list.map(goal => goal.text)])));
export const shownWeek = page => page.evaluate(() => LifeLedgerFoundation.week.read().key);
export async function write(page, text) {
  const start = page.locator("#weekEmptyStartReview");
  if (await start.isVisible()) await start.click();
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type(text);
}
export const openEditor = async page => { const start = page.locator("#weekEmptyStartReview"); if (await start.isVisible()) await start.click(); };
export const dictate = page => page.locator(".week-review-content .field-voice-button");
// The hosted edition's recorder with a fake microphone; the requests it sends are kept.
export async function fakeRecorder(page) {
  const sent = [];
  await page.route("**/api/voice-review", route => { sent.push(route.request().postDataBuffer().toString("latin1")); return route.fulfill({ json: { reflection: "Spoken example", transcript: "Spoken example" } }); });
  await page.evaluate(() => {
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => ({ getTracks: () => [] }) } });
    window.AudioContext = window.webkitAudioContext = undefined;
    window.MediaRecorder = class extends EventTarget {
      state = "inactive"; mimeType = "audio/webm";
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; this.dispatchEvent(Object.assign(new Event("dataavailable"), { data: new Blob(["x"]) })); this.dispatchEvent(new Event("stop")); }
    };
  });
  return sent;
}
export const part = (body, name) => body.split(`name="${name}"`)[1].split("\r\n\r\n")[1].split("\r\n")[0];
export async function startDialog(page) {
  await dictate(page).click();
  await page.locator("#voiceReflectionDialog").waitFor({ state: "visible" });
  await page.locator("#voicePrimary").click();
  await page.locator("#voicePause").waitFor({ state: "visible" });
}
export async function finishDialog(page) {
  await page.locator("#voicePrimary").click();
  await page.locator("#voiceSave").click();
  await page.locator("#voiceReflectionDialog").waitFor({ state: "hidden" });
}
export const seedPrivate = page => page.evaluate(() => LifeLedgerData.update(data => {
  data.habits[0].name = "Private habit"; data.focusSettings = { ...data.focusSettings, defaultTopic: "Private topic" };
  data.weeklyGoals = { "2026-W52": [{ id: "a", text: "Private goal", done: false }], "2026-W53": [{ id: "b", text: "Private goal", done: false }] };
  data.longTermGoals = [{ id: "c", name: "Private plan", status: "active" }];
}));
// What the cards themselves show and write to, not only the page header.
export const cardWeeks = page => page.evaluate(() => ["weeklyOutputText", "weeklyGoalInput"].map(id => document.getElementById(id).dataset.week));
// One fixed item, monthly or weekly, and what is there for it: an import still in its old category, or nothing.
export const seedOldImport = (page, { cadence = "monthly", paid = true, replace = false } = {}) => page.evaluate(({ cadence, paid, replace }) => {
  const L = LifeLedgerLedger, ledger = L.normalize(L.emptyLedger(), { lang: "en" });
  const category = slug => ledger.categories.find(item => item.defaultSlug === slug).id;
  const now = new Date(), date = LifeLedgerPage.isoDate(cadence === "weekly" ? now : new Date(now.getFullYear(), now.getMonth(), 1));
  const shared = { accountId: ledger.accounts[0].id, amountMinor: -2500, currency: "EUR", note: "Example Fahrschule" };
  ledger.recurring = [{ ...shared, id: "rec-lessons", label: "Example Fahrschule", categoryId: category("education"), dayOfMonth: 1, weekday: now.getDay(), cadence }];
  ledger.transactions = paid ? [{ ...shared, id: "imported", categoryId: category("other"), date, source: "import" }] : [];
  if (!replace) { LifeLedgerData.update(data => { data.ledger = ledger; }); return; }
  // As a restore or a sync does it: the whole state is another object from now on.
  LifeLedgerCore.store.replaceState({ ...structuredClone(LifeLedgerData.read()), ledger });
  LifeLedgerCore.store.save();
}, { cadence, paid, replace });
export async function openMoney(page) {
  await openView(page, "ledger");
  await page.locator("#ledgerView .money-page").waitFor();
  return page.evaluate(() => {
    const { transactions, categories } = LifeLedgerData.read().ledger;
    return transactions.map(tx => [tx.id, categories.find(item => item.id === tx.categoryId).defaultSlug]);
  });
}
export const FIRST_WEDNESDAY = "2026-12-02T12:00:00"; // the first one of the month, so a weekly item is due once

// execCommand gives real input events in both engines; the events of the input method itself are sent by hand.
export const compose = (page, selector, steps) => page.evaluate(([selector, steps]) => {
  const field = document.querySelector(selector);
  for (const [step, text] of steps) {
    if (step === "start" || step === "end") field.dispatchEvent(new CompositionEvent(`composition${step}`, { bubbles: true, data: text }));
    else {
      field.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, inputType: step === "delete" ? "deleteCompositionText" : "insertFromComposition", data: text }));
      if (step === "delete") { field.select(); document.execCommand("delete"); } else document.execCommand("insertText", false, text);
    }
  }
}, [selector, steps]);
// What every engine sends then: blur, and focus on the way back. The field stays document.activeElement.
export const leaveWindow = page => page.evaluate(() => { document.activeElement.dispatchEvent(new FocusEvent("blur")); window.dispatchEvent(new FocusEvent("blur")); });
export const comeBack = page => page.evaluate(() => { document.activeElement.dispatchEvent(new FocusEvent("focus")); window.dispatchEvent(new FocusEvent("focus")); });
