// #112: restored habits survive the next start, as the web page (Chromium) and with the Mac shell (WebKit).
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
      page.on("dialog", dialog => dialog.accept()); // the web page confirms with window.confirm
      await page.addInitScript(() => {
        localStorage.setItem("life-ledger-language", "en");
        localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
        localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
      });
      // The Mac shell asks through a native sheet instead; here it always answers "OK".
      if (mac) await page.addInitScript(({ shell, shellCss }) => {
        window.__TAURI__ = { core: { invoke: async command => command === "ask_confirm" ? true : null }, event: { listen: async () => () => {} }, app: { getVersion: async () => "3.1.2" }, window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) } };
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
const openImport = page => page.evaluate(() => LifeLedgerPage.openBackupDialog("import"));
async function restore(page, ids, logs) {
  await openImport(page);
  await page.locator("#importFile").setInputFiles({
    name: "backup.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ format: "life-ledger-backup", schemaVersion: 4, scope: "all", exportedAt: "2026-01-10T09:00:00.000Z", data: { habits: ids.map(habit), logs } })),
  });
  await page.locator("#restoreImport").click();
  // The message comes after the records are saved; the dialog closes with it.
  await page.locator("#toast", { hasText: "Backup restored" }).waitFor();
  await page.locator("#exportDialog").waitFor({ state: "hidden" });
}
async function reload(page) {
  await page.reload();
  await ready(page);
}

for (const [label, logs] of [["with check-ins", { "2026-01-08": { completed: LEGACY } }], ["without check-ins", {}]]) both(`restored starter habits ${label} survive a reload`, async page => {
  await restore(page, LEGACY, logs);
  assert.deepEqual(await records(page), { habits: LEGACY, logs });
  await reload(page);
  assert.deepEqual(await records(page), { habits: LEGACY, logs });
});

// No check-ins here: only the version keeps this set, so this does not lean on the check-in rule.
both("starter habits put back by undoing a restore survive a reload", async page => {
  await page.evaluate(habits => LifeLedgerData.update(data => { data.habits = habits; data.logs = {}; }), LEGACY.map(habit));
  await restore(page, ["example-other"], {});
  assert.deepEqual(await records(page), { habits: ["example-other"], logs: {} });
  await openImport(page);
  await page.locator("#undoRestore").click();
  await page.locator("#toast", { hasText: "Last restore undone" }).waitFor();
  assert.deepEqual(await records(page), { habits: LEGACY, logs: {} });
  await reload(page);
  assert.deepEqual(await records(page), { habits: LEGACY, logs: {} });
});
