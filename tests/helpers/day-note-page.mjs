// The day note on Today for the input method tests: a page with one fixed day, as the web page (Chromium, with the
// browser's own input method events) and with the Mac shell (WebKit, the same events sent by hand in WebKit's order).
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test, { after, before } from "node:test";
import { hasPlaywright, playwrightRoot } from "../playwright-resolve.mjs";

const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const shell = read("desktop/mac/shell.js"), shellCss = read("desktop/mac/shell.css"), base = "http://127.0.0.1:5353/index.html?mode=local";
export const TODAY = "2026-12-27", YESTERDAY = "2026-12-26";

let server;
before(async () => {
  server = spawn("python3", ["-m", "http.server", "5353", "--bind", "127.0.0.1"], { cwd: new URL("../../public", import.meta.url), stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(base).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("test server did not start");
});
after(() => server.kill("SIGTERM"));

export const open = async page => { await page.goto(base); await page.locator("#homeDayNote").waitFor(); };
export const note = (page, day = TODAY) => page.evaluate(day => LifeLedgerData.read().logs[day]?.note, day);
// begin() leaves the word open, finish() puts the chosen characters in. A word replaces the selected text, or the given
// range, as when a phone keyboard takes over a word that is already there.
async function inputMethod(page, mac) {
  if (!mac) {
    const cdp = await page.context().newCDPSession(page);
    return {
      begin: (raw, [replacementStart, replacementEnd] = []) =>
        cdp.send("Input.imeSetComposition", { text: raw, selectionStart: raw.length, selectionEnd: raw.length, replacementStart, replacementEnd }),
      finish: text => cdp.send("Input.insertText", { text }),
    };
  }
  const send = steps => page.evaluate(steps => {
    const field = document.activeElement, put = (from, to, text) => field.setRangeText(text, from, to, "end");
    for (const [type, text = "", range] of steps) {
      if (type === "start") { [window.composedFrom, window.composedTo] = range || [field.selectionStart, field.selectionEnd]; field.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true })); }
      else if (type === "end") field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: text }));
      else {
        put(window.composedFrom, window.composedTo, text);
        window.composedTo = window.composedFrom + text.length;
        field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: type, data: text, isComposing: type === "insertCompositionText" }));
      }
    }
  }, steps);
  return {
    begin: (raw, range) => send([["start", "", range], ["insertCompositionText", raw]]),
    finish: text => send([["deleteCompositionText"], ["insertFromComposition", text], ["end", text]]),
  };
}

export function both(name, run) {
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
export async function write(ime, ...words) { for (const [raw, text] of words) { await ime.begin(raw); await ime.finish(text); } }
