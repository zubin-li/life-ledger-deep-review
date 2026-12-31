// The day note on Today, written with an input method only, as the web page (Chromium, with the browser's own input
// method events) and with the Mac shell (WebKit, the same events sent by hand in WebKit's order). All text is fictional.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test, { after, before } from "node:test";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const shell = read("desktop/mac/shell.js"), shellCss = read("desktop/mac/shell.css"), base = "http://127.0.0.1:5353/index.html?mode=local";
const TODAY = "2026-12-27", YESTERDAY = "2026-12-26";

let server;
before(async () => {
  server = spawn("python3", ["-m", "http.server", "5353", "--bind", "127.0.0.1"], { cwd: new URL("../public", import.meta.url), stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(base).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("test server did not start");
});
after(() => server.kill("SIGTERM"));

const open = async page => { await page.goto(base); await page.locator("#homeDayNote").waitFor(); };
const note = (page, day = TODAY) => page.evaluate(day => LifeLedgerData.read().logs[day]?.note, day);
// begin() leaves the word open, finish() puts the chosen characters in.
async function inputMethod(page, mac) {
  if (!mac) {
    const cdp = await page.context().newCDPSession(page);
    return {
      begin: raw => cdp.send("Input.imeSetComposition", { text: raw, selectionStart: raw.length, selectionEnd: raw.length }),
      finish: text => cdp.send("Input.insertText", { text }),
    };
  }
  const send = steps => page.evaluate(steps => {
    const field = document.activeElement, put = (from, to, text) => field.setRangeText(text, from, to, "end");
    for (const [type, text = ""] of steps) {
      if (type === "start") { window.composedFrom = window.composedTo = field.selectionStart; field.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true })); }
      else if (type === "end") field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: text }));
      else {
        put(window.composedFrom, window.composedTo, text);
        window.composedTo = window.composedFrom + text.length;
        field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: type, data: text, isComposing: type === "insertCompositionText" }));
      }
    }
  }, steps);
  return {
    begin: raw => send([["start"], ["insertCompositionText", raw]]),
    finish: text => send([["deleteCompositionText"], ["insertFromComposition", text], ["end", text]]),
  };
}

function both(name, run) {
  for (const mac of [false, true]) test(`${name} (${mac ? "Mac shell" : "web"})`, { skip: !hasPlaywright, timeout: 60000 }, async () => {
    const pw = await import(join(playwrightRoot, "index.mjs")), browser = await pw[mac ? "webkit" : "chromium"].launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00`));
      await page.addInitScript(() => {
        for (const key of ["life-ledger-demo-dismissed-v1", "life-ledger-ledger-onboarding-dismissed", "life-ledger-today-cards-onboarding-dismissed"]) localStorage.setItem(key, "1");
        localStorage.setItem("life-ledger-language", "zh");
        window.SpeechRecognition = window.webkitSpeechRecognition = class { // the browser's dictation, driven by hand
          start() { window.speech = this; }
          say(text) { this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] }); }
          stop() { this.onend(); }
        };
      });
      if (mac) await page.addInitScript(({ shell, shellCss }) => {
        window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async () => () => {} }, app: { getVersion: async () => "3.1.2" }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
        new Function(shell)();
        document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = shellCss; document.head.append(s); });
      }, { shell, shellCss });
      await open(page);
      await page.locator("#homeDayNote").click();
      await run(page, await inputMethod(page, mac), mac);
    } finally { await browser.close(); }
  });
}
async function write(ime, ...words) { for (const [raw, text] of words) { await ime.begin(raw); await ime.finish(text); } }

both("it is saved word by word and there after a reload", async (page, ime) => {
  await write(ime, ["jin tian", "今天"]);
  assert.equal(await note(page), "今天");
  await write(ime, ["hen hao", "很好"]);
  assert.equal(await note(page), "今天很好");
  await page.evaluate(() => LifeLedgerStateStore.flush());
  await open(page);
  assert.deepEqual([await note(page), await page.locator("#homeDayNote").inputValue()], ["今天很好", "今天很好"]);
});

both("leaving the field keeps it", async (page, ime) => {
  await write(ime, ["jin tian", "今天"], ["hen hao", "很好"]);
  await page.locator("#homeDayNote").blur();
  assert.deepEqual([await note(page), await page.locator("#homeDayNote").inputValue()], ["今天很好", "今天很好"]);
});

both("a redraw does not cut off the word being written", async (page, ime) => {
  await write(ime, ["jin tian", "今天"]);
  await ime.begin("hen hao");
  await page.evaluate(() => { LifeLedgerData.update(data => { data.reviews["2026-12"] = "Example"; }); LifeLedgerPage.renderAll(); });
  await page.waitForTimeout(100);
  assert.equal(await page.locator("#homeDayNote").inputValue(), "今天hen hao");
  await ime.finish("很好");
  assert.deepEqual([await note(page), await page.locator("#homeDayNote").inputValue()], ["今天很好", "今天很好"]);
});

for (const [name, day] of Object.entries({ "the end of the word": 0, "another day": -1 })) {
  both(`a newer note that a sync brings in the middle of a word is kept beside the text, at ${name}`, async (page, ime) => {
    await write(ime, ["jin tian", "今天"]);
    await ime.begin("hen hao");
    await page.evaluate(day => {
      LifeLedgerData.update(data => { data.logs[day] = { ...data.logs[day], note: "手机上写的\n今天" }; });
      LifeLedgerPage.renderAll();
    }, TODAY);
    await page.waitForTimeout(100);
    if (day) await page.evaluate(day => LifeLedgerPage.shiftPlanningDay(day), day);
    else await ime.finish("很好");
    await page.waitForTimeout(100);
    // Both texts, as the other fields for this note do when they cannot be joined.
    assert.equal(await note(page), `手机上写的\n今天\n\n今天${day ? "hen hao" : "很好"}`);
  });
}

both("another day in the middle of a word: what was written stays with its day, and writing goes on in the new one", async (page, ime, mac) => {
  await page.evaluate(day => LifeLedgerData.update(data => { data.logs[day] = { completed: [], note: "昨天" }; }), YESTERDAY);
  await write(ime, ["jin tian", "今天"]);
  await ime.begin("hen hao");
  await page.evaluate(() => LifeLedgerPage.shiftPlanningDay(-1)); // from code, as the Mac menu and midnight do
  await page.waitForTimeout(100);
  assert.deepEqual([await note(page), await note(page, YESTERDAY)], ["今天hen hao", "昨天"]);
  // WebKit finishes the old word all the same: it is not for this day. Chromium has given it up: a word now is a new one.
  await ime.finish("很好");
  await page.waitForTimeout(100);
  const now = mac ? "昨天" : "昨天很好";
  assert.deepEqual([await note(page, YESTERDAY), await page.locator("#homeDayNote").inputValue()], [now, now]);
  await page.keyboard.type(" ok");
  await write(ime, ["hao", "好"]);
  assert.deepEqual([await note(page), await note(page, YESTERDAY)], ["今天hen hao", `${now} ok好`]);
});

both("text goes to the day the field shows, also when another day was selected without a redraw", async (page, ime) => {
  await write(ime, ["jin tian", "今天"]);
  await page.evaluate(day => { LifeLedgerData.update(data => { data.logs[day] = { completed: [], note: "昨天" }; }); LifeLedgerPage.page.selectedPlanningDate = day; }, YESTERDAY);
  await write(ime, ["hen hao", "很好"]);
  assert.deepEqual([await note(page), await note(page, YESTERDAY)], ["今天很好", "昨天"]);
});

// As before the first drawing with data.
const undrawn = page => page.evaluate(() => { const field = document.querySelector("#homeDayNote"); delete field.dataset.date; delete field.dataset.baseline; });
both("a word begun before the first drawing goes to the selected day", async (page, ime) => {
  await undrawn(page);
  await ime.begin("jin tian");
  await page.evaluate(() => LifeLedgerPage.renderAll());
  await page.waitForTimeout(100);
  await ime.finish("今天");
  assert.deepEqual(await page.evaluate(() => Object.entries(LifeLedgerData.read().logs).map(([day, log]) => [day, log.note])), [[TODAY, "今天"]]);
});

both("so do words and letters finished before it, beside a note that is there", async (page, ime) => {
  await page.evaluate(day => LifeLedgerData.update(data => { data.logs[day] = { completed: [], note: "早上" }; }), TODAY);
  await undrawn(page);
  await page.keyboard.type("ok");
  await write(ime, ["jin tian", "今天"]);
  assert.deepEqual(await page.evaluate(() => Object.entries(LifeLedgerData.read().logs).map(([day, log]) => [day, log.note])), [[TODAY, "早上\n\nok今天"]]);
});

both("dictated text in the middle of a word: all of it is saved, and a newer note is not replaced from the larger window", async (page, ime, mac) => {
  await page.locator("#journalDictate").click();
  await page.locator("#homeDayNote").click();
  await write(ime, ["jin tian", "今天"]);
  await ime.begin("hen hao");
  await page.evaluate(() => window.speech.say("Spoken"));
  assert.equal(await note(page), "今天hen hao\nSpoken");
  await page.keyboard.type(" typed");
  assert.equal(await note(page), "今天hen hao\nSpoken typed");
  await page.evaluate(day => { LifeLedgerData.update(data => { data.logs[day] = { ...data.logs[day], note: "手机上写的" }; }); LifeLedgerPage.renderAll(); }, TODAY);
  await page.waitForTimeout(100);
  assert.equal(await page.locator("#homeDayNote").inputValue(), "手机上写的", "the card shows the newer note");
  await page.locator("#journalPopoutButton").click();
  await write(ime, ["xie xie", "谢谢"]);
  assert.equal(await note(page), "手机上写的谢谢");
});

both("dictated text and then another day in the middle of a word: its end does not get into the new day", async (page, ime, mac) => {
  await page.evaluate(day => LifeLedgerData.update(data => { data.logs[day] = { completed: [], note: "昨天" }; }), YESTERDAY);
  await page.locator("#journalDictate").click();
  await page.locator("#homeDayNote").click();
  await ime.begin("jin tian");
  await page.evaluate(() => { window.speech.say("Spoken"); LifeLedgerPage.shiftPlanningDay(-1); });
  await page.waitForTimeout(100);
  await ime.finish("今天"); // in Chromium a new word by now, see above
  assert.deepEqual([await note(page), await note(page, YESTERDAY)], ["jin tian\nSpoken", mac ? "昨天" : "昨天今天"]);
});
