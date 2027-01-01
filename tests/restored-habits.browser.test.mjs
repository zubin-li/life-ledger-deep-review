// #112: habits restored by an earlier version survive the next start, as the web page (Chromium) and with the Mac shell (WebKit).
// All records are fictional.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const shell = readFileSync(new URL("../desktop/mac/shell.js", import.meta.url), "utf8");
const shellCss = readFileSync(new URL("../desktop/mac/shell.css", import.meta.url), "utf8");
const base = "http://127.0.0.1:5347/index.html";

let server;
before(async () => {
  server = spawn("python3", ["-m", "http.server", "5347", "--bind", "127.0.0.1"], { cwd: fileURLToPath(new URL("../public", import.meta.url)), stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    if (await fetch(base).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("test server did not start");
});
after(() => server.kill("SIGTERM"));

const ready = page => page.waitForFunction(() => window.LifeLedgerData?.read() && window.LifeLedgerPage);

function both(name, run) {
  for (const mac of [false, true]) test(`${name} (${mac ? "Mac shell" : "web"})`, { skip: !hasPlaywright, timeout: 60000 }, async () => {
    const pw = await import(join(playwrightRoot, "index.mjs"));
    const browser = await pw[mac ? "webkit" : "chromium"].launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.addInitScript(() => {
        localStorage.setItem("life-ledger-language", "en");
        localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
        localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
      });
      if (mac) await page.addInitScript(({ shell, shellCss }) => {
        window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async () => () => {} }, app: { getVersion: async () => "3.1.2" }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
        new Function(shell)();
        document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = shellCss; document.head.append(s); });
      }, { shell, shellCss });
      await page.goto(`${base}?mode=local`);
      await ready(page);
      await run(page);
    } finally { await browser.close(); }
  });
}

const habit = id => ({ id, name: `Example ${id}`, icon: "book", color: "blue", active: true, versions: [{ trackingMode: "check", target: 1, unit: "", frequency: "daily", countsTowardDaily: true, effectiveDate: "2026-01-01" }] });
const LEGACY = ["wake", "move", "protein", "example-custom"];
const records = page => page.evaluate(() => { const { habits, logs } = LifeLedgerData.read(); return { habits: habits.map(item => item.id), logs }; });

// 2.3.10 stored restored records without a version. Written here as it left them, then the app starts.
both("habits restored by an earlier version are still there at the first start of this one", async page => {
  const logs = { "2026-01-08": { completed: LEGACY } };
  await page.evaluate(async text => {
    LifeLedgerStateStore.setItem("life-ledger-v1", text);
    await LifeLedgerStateStore.flush();
  }, JSON.stringify({ habits: LEGACY.map(habit), logs, meta: { updatedAt: 1 } }));
  await page.reload();
  await ready(page);
  assert.deepEqual(await records(page), { habits: LEGACY, logs });
});
