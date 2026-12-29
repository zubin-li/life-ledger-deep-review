import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5297;
const page = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")).version;

// The version line in Settings: each platform names itself, so the three are checked together.
const PLATFORMS = [
  { name: "web", version: null, android: false, expected: `Life Ledger ${page}` },
  { name: "Mac", version: "3.1.0", android: false, expected: `Life Ledger for Mac 3.1.0 · page ${page}` },
  { name: "Android", version: "1.0.0", android: true, expected: "Android 1.0 (android-v1.0.0)" },
];

test("the Settings version line names the right platform", { skip: !hasPlaywright, timeout: 120_000 }, async t => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  t.after(() => server.kill());
  await new Promise((resolve, reject) => { server.on("error", reject); setTimeout(resolve, 600); });
  const { webkit } = await import(pathToFileURL(join(playwrightRoot, "index.mjs")));
  const browser = await webkit.launch({ headless: true });
  try {
    for (const { name, version, android, expected } of PLATFORMS) {
      await t.test(name, async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
        await context.addInitScript(({ version, android }) => {
          if (version) window.__TAURI__ = {
            core: { invoke: async () => null },
            event: { listen: async () => () => {} },
            window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) },
            app: { getVersion: async () => version },
          };
          if (android) window.LifeLedgerAndroidBackup = { pickImport: async () => ({}), pickExport: async () => ({}) };
        }, { version, android });
        const tab = await context.newPage();
        await tab.goto(`http://127.0.0.1:${port}/index.html?mode=local&lang=en`, { waitUntil: "domcontentloaded" });
        const line = tab.locator("#settingsVersion");
        await line.waitFor({ state: "attached", timeout: 45_000 });
        await tab.waitForFunction(want => document.querySelector("#settingsVersion").textContent === want, expected, { timeout: 8_000 }).catch(() => {});
        assert.equal(await line.textContent(), expected);
        await context.close();
      });
    }
  } finally {
    await browser.close();
  }
});
