// #112, #113 and #114 in the running app, as the web page and with the Mac shell. All records are fictional.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const port = 5347;
const shell = readFileSync(new URL("../desktop/mac/shell.js", import.meta.url), "utf8");
const shellCss = readFileSync(new URL("../desktop/mac/shell.css", import.meta.url), "utf8");

let server;
before(async () => {
  server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: new URL("../public", import.meta.url), stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`http://127.0.0.1:${port}/index.html`).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("test server did not start");
});
after(() => server.kill("SIGTERM"));

function both(name, time, run, query = "mode=local") {
  for (const mac of [false, true]) test(`${name} (${mac ? "Mac shell" : "web"})`, { skip: !hasPlaywright, timeout: 90000 }, async () => {
    const pw = await import(join(playwrightRoot, "index.mjs"));
    let browser;
    try {
      browser = await pw[mac ? "webkit" : "chromium"].launch({ headless: true });
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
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
      await page.goto(`http://127.0.0.1:${port}/index.html?${query}`);
      await page.locator(".main-nav > .nav-item").first().waitFor({ state: "attached" });
      await run(page);
    } finally { await browser?.close(); }
  });
}

const habit = id => ({ id, name: `Example ${id}`, icon: "book", color: "blue", active: true, versions: [{ trackingMode: "check", target: 1, unit: "", frequency: "daily", countsTowardDaily: true, effectiveDate: "2026-01-01" }] });
const LEGACY = ["wake", "move", "protein", "example-custom"];
const habitIds = page => page.evaluate(() => LifeLedgerData.read().habits.map(item => item.id));

async function restore(page, habits, logs) {
  await page.evaluate(() => { window.appConfirm = async () => true; LifeLedgerPage.openBackupDialog("import"); });
  await page.locator("#importFile").setInputFiles({
    name: "backup.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ format: "life-ledger-backup", schemaVersion: 4, scope: "all", exportedAt: "2026-01-10T09:00:00.000Z", data: { habits: habits.map(habit), logs } })),
  });
  await page.locator("#restoreImport").click();
  await page.waitForFunction(() => !document.querySelector("#exportDialog").open);
}

both("restored starter habits survive a reload", null, async page => {
  const logs = { "2026-01-08": { completed: ["wake", "move", "protein", "example-custom"] } };
  await restore(page, LEGACY, logs);
  assert.deepEqual(await habitIds(page), LEGACY);
  await page.reload();
  assert.deepEqual(await habitIds(page), LEGACY);
  assert.deepEqual(await page.evaluate(() => LifeLedgerData.read().logs), logs);
});

both("starter habits put back by undoing a restore survive a reload", null, async page => {
  await page.evaluate(habits => LifeLedgerData.update(data => { data.habits = habits; data.logs = {}; }), LEGACY.map(habit));
  await restore(page, ["example-other"], {});
  assert.deepEqual(await habitIds(page), ["example-other"]);
  await page.evaluate(() => LifeLedgerPage.openBackupDialog("import"));
  await page.locator("#undoRestore").click();
  await page.waitForFunction(() => LifeLedgerData.read().habits.length === 4);
  await page.reload();
  assert.deepEqual(await habitIds(page), LEGACY);
});

const SUNDAY_NIGHT = "2026-12-27T23:50:00"; // 2026-W52; Monday 28 December starts 2026-W53
const outputs = page => page.evaluate(() => ({ ...LifeLedgerData.read().weeklyOutputs }));
const goals = page => page.evaluate(() => Object.fromEntries(Object.entries(LifeLedgerData.read().weeklyGoals).map(([week, list]) => [week, list.map(goal => goal.text)])));
const shownWeek = page => page.evaluate(() => LifeLedgerFoundation.week.read().key);
async function write(page, text) {
  const start = page.locator("#weekEmptyStartReview");
  if (await start.isVisible()) await start.click();
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type(text);
}

for (const view of ["week", "today"]) both(`a reflection written on Monday goes to the new week, app left open on ${view}`, SUNDAY_NIGHT, async page => {
  await openView(page, view);
  await page.clock.fastForward("15:00");
  await openView(page, "week");
  await write(page, "Plan for the new week");
  assert.deepEqual(await outputs(page), { "2026-W53": "Plan for the new week" });
  await page.reload();
  await openView(page, "week");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "Plan for the new week");
});

both("another week opened on purpose stays open past midnight", SUNDAY_NIGHT, async page => {
  await openView(page, "week");
  await page.locator("#previousWorkspaceWeek").click();
  await page.clock.fastForward("15:00");
  assert.equal(await shownWeek(page), "2026-W51");
});

both("a reflection written straight through midnight stays in its week, then the page follows", "2026-12-27T23:58:00", async page => {
  await openView(page, "week");
  await write(page, "One");
  for (const word of [" long", " example", " sentence"]) {
    await page.clock.fastForward("04:00");
    await page.keyboard.type(word);
  }
  assert.deepEqual(await outputs(page), { "2026-W52": "One long example sentence" });
  await page.locator("#weekPageTitle").click(); // leaves the field: the edit is over
  await page.clock.fastForward("01:01");
  assert.equal(await shownWeek(page), "2026-W53");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "");
  assert.deepEqual(await outputs(page), { "2026-W52": "One long example sentence" });
});

both("a goal submitted before midnight does not hold back the reflection after it", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await page.locator("#weeklyGoalInput").fill("Example goal");
  await page.locator("#weeklyGoalInput").press("Enter");
  await page.clock.fastForward("02:00");
  await write(page, "Monday");
  assert.deepEqual(await outputs(page), { "2026-W53": "Monday" });
  assert.deepEqual(await goals(page), { "2026-W52": ["Example goal"] });
});

both("a goal typed across midnight belongs to the week it was started in, the next one to the new week", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await page.locator("#weeklyGoalInput").click();
  await page.keyboard.type("First");
  await page.clock.fastForward("02:00");
  await page.keyboard.type(" goal");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second goal");
  await page.keyboard.press("Enter");
  assert.deepEqual(await goals(page), { "2026-W52": ["First goal"], "2026-W53": ["Second goal"] });
});

for (const [how, end] of Object.entries({
  "left the field": page => page.locator("#weekPageTitle").click(),
  "cleared the text": page => page.locator("#weeklyOutputText").press("ControlOrMeta+a").then(() => page.keyboard.press("Backspace")),
})) both(`writing again after midnight, having ${how}, goes to the new week`, "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await page.clock.fastForward("02:00");
  await end(page);
  await write(page, "Monday");
  const { "2026-W52": sunday = "", ...rest } = await outputs(page);
  assert.equal(sunday, how === "left the field" ? "Sunday" : "");
  assert.deepEqual(rest, { "2026-W53": "Monday" });
});

both("a text left open overnight is still that text; leaving the window ends it", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await page.clock.fastForward("08:00:00");
  await page.keyboard.type(" evening");
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday evening" });
  await page.evaluate(() => { document.activeElement.blur(); window.dispatchEvent(new Event("focus")); });
  assert.equal(await shownWeek(page), "2026-W53");
});

const openEditor = async page => { const start = page.locator("#weekEmptyStartReview"); if (await start.isVisible()) await start.click(); };

both("dictation started before midnight is written to that week, also when its first words come later", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await openEditor(page);
  await page.locator(".week-review-content .field-voice-button").click();
  await page.clock.fastForward("02:00");
  await page.evaluate(() => speech.say("First words"));
  await page.locator("#nextWorkspaceWeek").click();
  await page.evaluate(() => { speech.say("Last words"); speech.end(); });
  assert.deepEqual(await outputs(page), { "2026-W52": "First words\nLast words" });
  await page.locator("#currentWorkspaceWeek").click();
  await write(page, "Monday");
  assert.deepEqual(await outputs(page), { "2026-W52": "First words\nLast words", "2026-W53": "Monday" });
});

both("dictation started after midnight goes to the new week, even right after typing", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await write(page, "Sunday");
  await page.clock.fastForward("02:00");
  await page.locator(".week-review-content .field-voice-button").click();
  await page.evaluate(() => { speech.say("Monday"); speech.end(); });
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday", "2026-W53": "Monday" });
});

const dictate = page => page.locator(".week-review-content .field-voice-button");
both("while the browser listens, the editor and its stop button stay in sight, also in a new empty week", "2026-12-27T23:58:30", async page => {
  const visible = async label => {
    assert.equal(await page.locator("#weeklyOutputText").isVisible(), true, `${label}: editor`);
    assert.match(await dictate(page).innerText(), /Listening/, label);
  };
  await openView(page, "week");
  await openEditor(page);
  await dictate(page).click();
  await page.clock.fastForward("02:00");
  assert.equal(await shownWeek(page), "2026-W53", "dictation does not hold the page back");
  await visible("across midnight");
  await dictate(page).click();
  assert.equal(await dictate(page).isVisible(), false, "nothing to stop: the new week is empty again");
  await page.clock.fastForward(((6 * 24 + 23) * 60 + 57) * 60000); // Sunday 3 January, 23:57:30
  await openEditor(page);
  await page.locator("#weeklyOutputText").click(); // the editor with the cursor in it moves along to the empty week
  await page.clock.fastForward("02:50");
  await dictate(page).click();
  await visible("started after midnight");
  await page.evaluate(() => { window.stopped = 0; const { stop } = SpeechRecognition.prototype; SpeechRecognition.prototype.stop = function () { stopped++; stop.call(this); }; });
  await openView(page, "today");
  assert.equal(await page.evaluate(() => stopped), 1, "the microphone goes off with the page");
  await openView(page, "week");
  await openEditor(page);
  await dictate(page).click();
  await page.locator('[data-module="review"] .module-collapse-toggle').click();
  assert.equal(await page.evaluate(() => stopped), 2, "and with the collapsed card");
});

both("an unsubmitted goal stays with its week", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await page.locator("#weeklyGoalInput").fill("Sunday goal");
  await page.locator("#weekPageTitle").click();
  await page.clock.fastForward("08:00:00");
  await page.locator("#weeklyGoalInput").click();
  assert.equal(await page.locator("#weeklyGoalInput").inputValue(), "");
  await page.keyboard.type("Monday goal");
  await page.keyboard.press("Enter");
  await page.locator("#previousWorkspaceWeek").click();
  assert.equal(await page.locator("#weeklyGoalInput").inputValue(), "Sunday goal");
  await page.locator("#weeklyGoalInput").press("Enter");
  assert.deepEqual(await goals(page), { "2026-W52": ["Sunday goal"], "2026-W53": ["Monday goal"] });
});

both("dictation going on since Sunday does not hold back a goal or a text started on Monday", "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await openEditor(page);
  await dictate(page).click();
  await page.clock.fastForward("02:00");
  await page.locator("#weeklyGoalInput").fill("Monday goal");
  await page.locator("#weeklyGoalInput").press("Enter");
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type("Monday text");
  await page.evaluate(() => { speech.say("Sunday words"); speech.end(); });
  await page.keyboard.type(" goes on");
  assert.deepEqual(await goals(page), { "2026-W53": ["Monday goal"] });
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday words", "2026-W53": "Monday text goes on" });
});

// The hosted edition's recorder with a fake microphone; the requests it sends are kept.
async function fakeRecorder(page) {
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
const part = (body, name) => body.split(`name="${name}"`)[1].split("\r\n\r\n")[1].split("\r\n")[0];
async function startDialog(page) {
  await dictate(page).click();
  await page.locator("#voiceReflectionDialog").waitFor({ state: "visible" });
  await page.locator("#voicePrimary").click();
  await page.locator("#voicePause").waitFor({ state: "visible" });
}
async function finishDialog(page) {
  await page.locator("#voicePrimary").click();
  await page.locator("#voiceSave").click();
  await page.locator("#voiceReflectionDialog").waitFor({ state: "hidden" });
}
const seedPrivate = page => page.evaluate(() => LifeLedgerData.update(data => {
  data.habits[0].name = "Private habit"; data.focusSettings = { ...data.focusSettings, defaultTopic: "Private topic" };
  data.weeklyGoals = { "2026-W52": [{ id: "a", text: "Private goal", done: false }], "2026-W53": [{ id: "b", text: "Private goal", done: false }] };
  data.longTermGoals = [{ id: "c", name: "Private plan", status: "active" }];
}));

for (const [label, start, late] of [["opened before midnight", "2026-12-27T23:58:30", true], ["opened after midnight", "2026-12-27T23:59:40", false]])
both(`the voice dialog ${label} writes to its week and sends nothing of the day's context`, start, async page => {
  const sent = await fakeRecorder(page);
  await seedPrivate(page);
  await openView(page, "week");
  await openEditor(page);
  if (!late) await page.clock.fastForward("00:30"); // Monday, before the next check
  await startDialog(page);
  if (late) await page.clock.fastForward("02:00");
  await finishDialog(page);
  assert.deepEqual(await outputs(page), { [late ? "2026-W52" : "2026-W53"]: "Spoken example" });
  assert.equal(sent.length, 1);
  assert.equal(part(sent[0], "contextTerms"), "[]");
  assert.equal(part(sent[0], "date"), late ? "2026-12-27" : "2026-12-28");
  assert.doesNotMatch(sent[0], /Private/);
}, "mode=cloudflare");

both("the day's own recording keeps its day and its context when midnight passes", "2026-12-27T23:58:30", async page => {
  const sent = await fakeRecorder(page);
  await page.route("**/api/state*", route => route.fulfill({ json: { ok: true, revision: 1 } }));
  await seedPrivate(page);
  await openView(page, "today");
  await page.locator("#voiceReflectionButton").click();
  await page.locator("#voicePrimary").click();
  await page.locator("#voicePause").waitFor({ state: "visible" });
  await page.clock.fastForward("02:00");
  assert.equal(await page.evaluate(() => LifeLedgerPage.page.selectedPlanningDate), "2026-12-28", "Today itself moves on");
  await page.locator("#voicePrimary").click();
  await page.locator("#voiceSave").click();
  await page.waitForFunction(() => Object.values(LifeLedgerData.read().logs).some(log => /Spoken example/.test(log.note || "")));
  assert.equal(part(sent[0], "date"), "2026-12-27");
  assert.match(part(sent[0], "contextTerms"), /Private habit/);
  assert.deepEqual(await page.evaluate(() => Object.entries(LifeLedgerData.read().logs).filter(([, log]) => /Spoken/.test(log.note || "")).map(([date]) => date)), ["2026-12-27"]);
}, "mode=cloudflare");

both("leaving Today or its journal tab, or opening the larger window, ends the dictation into the day note", "2026-12-27T10:00:00", async page => {
  for (const leave of [() => page.evaluate(() => LifeLedgerPage.setDailyToolPage("focus")), () => page.locator("#journalPopoutButton").click(), () => openView(page, "week")]) {
    await page.locator("#journalDictate").click();
    await page.locator("#journalDictate.is-listening").waitFor();
    await leave();
    assert.equal(await page.locator("#journalDictate.is-listening").count(), 0);
    await page.evaluate(() => { document.querySelector("#journalPopout").close(); LifeLedgerPage.setDailyToolPage("journal", { smooth: false }); });
  }
});

both("a voice dialog closed from outside stops recording and sends nothing", "2026-12-27T10:00:00", async page => {
  const sent = await fakeRecorder(page);
  await openView(page, "week");
  await openEditor(page);
  await startDialog(page);
  await page.evaluate(() => { window.recorderStops = 0; const { stop } = MediaRecorder.prototype; MediaRecorder.prototype.stop = function () { window.recorderStops++; stop.call(this); }; });
  await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close())); // as the Mac menu does
  await page.waitForFunction(() => window.recorderStops === 1, null, { timeout: 5000 });
  await openView(page, "today");
  await page.clock.fastForward("11:00"); // past the ten minutes after which a recording is sent by itself
  assert.equal(sent.length, 0);
}, "mode=cloudflare");

// What the cards themselves show and write to, not only the page header.
const cardWeeks = page => page.evaluate(() => ["weeklyOutputText", "weeklyGoalInput"].map(id => document.getElementById(id).dataset.week));
for (const [field, week] of [["#weeklyGoalInput", "goal"], ["#weeklyOutputText", "reflection"]]) both(`"This week" brings a ${week} card held over midnight along`, "2026-12-27T23:58:30", async page => {
  await openView(page, "week");
  await openEditor(page);
  await page.locator(field).click();
  await page.keyboard.type("Sunday");
  await page.clock.fastForward("02:00");
  assert.equal(await shownWeek(page), "2026-W53");
  await page.locator("#currentWorkspaceWeek").click();
  assert.deepEqual(await cardWeeks(page), ["2026-W53", "2026-W53"]);
  if (week === "reflection") {
    await write(page, "Monday");
    assert.deepEqual(await outputs(page), { "2026-W52": "Sunday", "2026-W53": "Monday" });
  } else {
    await page.locator(field).click();
    await page.keyboard.type("Monday");
    await page.keyboard.press("Enter");
    assert.deepEqual(await goals(page), { "2026-W53": ["Monday"] });
  }
});

both("opening Week right after midnight shows the new week at once", "2026-12-27T23:59:50", async page => {
  await openView(page, "today");
  await page.clock.pauseAt(new Date("2026-12-28T00:00:05"));
  await openView(page, "week");
  assert.deepEqual([await shownWeek(page), ...await cardWeeks(page)], ["2026-W53", "2026-W53", "2026-W53"]);
});

both("the voice dialog opens after midnight although Today shows a future day", "2026-12-27T23:59:40", async page => {
  await fakeRecorder(page);
  await page.evaluate(() => LifeLedgerPage.selectPlanningDate("2027-01-09"));
  await openView(page, "week");
  await openEditor(page);
  await page.clock.fastForward("00:30");
  await startDialog(page);
  await finishDialog(page);
  assert.deepEqual(await outputs(page), { "2026-W53": "Spoken example" });
}, "mode=cloudflare");

both("a goal, a text, browser dictation and the voice dialog, all open across midnight, each keep their own week", "2026-12-27T23:58:30", async page => {
  await fakeRecorder(page);
  await openView(page, "week");
  await page.locator("#weeklyGoalInput").fill("Sunday goal");
  await openEditor(page);
  // An edition offers one kind of dictation; here both run, to show that neither depends on the other.
  await page.evaluate(() => { window.dialogVoice = LifeLedgerPage.page.voiceReflection; LifeLedgerPage.page.voiceReflection = null; });
  await dictate(page).click();
  await page.evaluate(() => { LifeLedgerPage.page.voiceReflection = window.dialogVoice; });
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type("Sunday text");
  await startDialog(page);
  await page.clock.fastForward("02:00");
  assert.equal(await shownWeek(page), "2026-W53");
  await page.evaluate(() => speech.say("Sunday words"));
  await finishDialog(page);
  await page.locator("#weeklyOutputText").click();
  await page.keyboard.type("Monday text");
  await page.evaluate(() => { speech.say("More words"); speech.end(); });
  await page.locator("#weeklyGoalInput").fill("Monday goal");
  await page.locator("#weeklyGoalInput").press("Enter");
  await page.locator("#previousWorkspaceWeek").click();
  await page.locator("#weeklyGoalInput").press("Enter");
  assert.deepEqual(await goals(page), { "2026-W52": ["Sunday goal"], "2026-W53": ["Monday goal"] });
  assert.deepEqual(await outputs(page), { "2026-W52": "Sunday text\nSunday words\nSpoken example\nMore words", "2026-W53": "Monday text" });
}, "mode=cloudflare");

both("text started just after midnight, before the first check, goes to the new week", "2026-12-27T23:59:40", async page => {
  await openView(page, "week");
  await page.locator("#weekEmptyStartReview").click();
  await page.locator("#weeklyOutputText").click();
  await page.clock.fastForward("00:30");
  await page.keyboard.type("Plan for the new week");
  assert.deepEqual(await outputs(page), { "2026-W53": "Plan for the new week" });
  await page.reload();
  await openView(page, "week");
  assert.equal(await page.locator("#weeklyOutputText").inputValue(), "Plan for the new week");
});

both("last week opened on purpose after midnight stays open", "2026-12-27T23:58:00", async page => {
  await openView(page, "week");
  await write(page, "Example");
  await page.clock.fastForward("03:00");
  await page.locator("#currentWorkspaceWeek").click();
  assert.equal(await shownWeek(page), "2026-W53");
  await page.locator("#previousWorkspaceWeek").click();
  await page.clock.fastForward("08:00");
  assert.equal(await shownWeek(page), "2026-W52");
});

// One fixed item, monthly or weekly, and what is there for it: an import still in its old category, or nothing.
const seedOldImport = (page, { cadence = "monthly", paid = true, replace = false } = {}) => page.evaluate(({ cadence, paid, replace }) => {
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
async function openMoney(page) {
  await openView(page, "ledger");
  await page.locator("#ledgerView .money-page").waitFor();
  return page.evaluate(() => {
    const { transactions, categories } = LifeLedgerData.read().ledger;
    return transactions.map(tx => [tx.id, categories.find(item => item.id === tx.categoryId).defaultSlug]);
  });
}

const FIRST_WEDNESDAY = "2026-12-02T12:00:00"; // the first one of the month, so a weekly item is due once
for (const cadence of ["monthly", "weekly"]) both(`an old import that pays a ${cadence} fixed item is not posted again`, FIRST_WEDNESDAY, async page => {
  await seedOldImport(page, { cadence });
  await page.reload();
  assert.deepEqual(await openMoney(page), [["imported", "education"]]);
});

both("a fixed item that nothing has paid is still posted when Money opens", FIRST_WEDNESDAY, async page => {
  await seedOldImport(page, { paid: false });
  await page.reload();
  assert.deepEqual(await openMoney(page), [["auto-rec-lessons-2026-12", "education"]]);
});

both("records replaced after Money was already open get today's categories, also when nothing is due", FIRST_WEDNESDAY, async page => {
  await openMoney(page);
  await openView(page, "today");
  await seedOldImport(page, { replace: true });
  await page.evaluate(() => { LifeLedgerData.read().ledger.recurring = []; });
  assert.deepEqual(await openMoney(page), [["imported", "education"]]);
});

both("the same holds for records replaced after Money was already open", null, async page => {
  await openMoney(page);
  await openView(page, "today");
  await seedOldImport(page, { replace: true });
  assert.deepEqual(await openMoney(page), [["imported", "education"]]);
});
