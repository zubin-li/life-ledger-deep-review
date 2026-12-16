import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

// 12/2026: Cloudflare answered one upload with a 503 HTML page (error 1102). The app read it as "sign-in
// expired" and stopped syncing until restart. The edit must reach the cloud after the temporary error.
const execFileAsync = promisify(execFile);
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5301;
const base = `http://127.0.0.1:${port}/index.html?mode=cloudflare`;

async function waitForHttp(url, attempts = 120) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      await execFileAsync("curl", ["-sf", "-o", "/dev/null", url]);
      return;
    } catch {
      await new Promise(r => setTimeout(r, 500));
    }
  }
  throw new Error(`Server did not respond: ${url}`);
}

test(
  "a temporary 503 on upload is retried and the edit reaches the cloud",
  { skip: !hasPlaywright, timeout: 180_000 },
  async () => {
    const fakecloud = spawn("bash", [join(repoRoot, ".overnight/fakecloud.sh"), String(port)], {
      cwd: repoRoot, stdio: "ignore", detached: true,
    });
    try {
      await waitForHttp(base);
      const { webkit } = await import(join(playwrightRoot, "index.mjs"));
      const browser = await webkit.launch({ headless: true });
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
      const page = await context.newPage();
      try {
        await page.addInitScript(() => {
          localStorage.clear();
          localStorage.setItem("life-ledger-demo-workspace-dismissed", "1");
          localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
        });
        await page.goto(base, { waitUntil: "load", timeout: 60_000 });
        await page.waitForFunction(() => document.querySelector("#saveMode")?.classList.contains("cloud"), { timeout: 90_000 });

        let failedPuts = 0;
        const methods = [];
        page.on("request", r => { if (r.url().includes("/api/")) methods.push(`${r.method()} ${r.url()}`); });
        await page.route(url => url.pathname === "/api/state", async route => {
          if (route.request().method() === "PUT" && failedPuts === 0) {
            failedPuts += 1;
            await route.fulfill({ status: 503, contentType: "text/html", body: "<html>error code: 1102</html>" });
            return;
          }
          await route.continue();
        });

        const marker = `sync-503-${Date.now()}`;
        await page.evaluate(text => {
          const day = "2026-12-16";
          state.logs[day] = { ...(state.logs[day] || {}), note: text };
          saveState();
        }, marker);

        let inCloud = false;
        for (let i = 0; i < 60 && !inCloud; i += 1) {
          await page.waitForTimeout(1000);
          inCloud = await page.evaluate(async text => {
            const res = await fetch("/api/state", { headers: { accept: "application/json" } });
            return res.ok && JSON.stringify(await res.json()).includes(text);
          }, marker);
        }
        assert.equal(inCloud, true, "edit never reached the cloud");
        assert.equal(failedPuts, 1, methods.join("\n"));
        const mode = await page.evaluate(() => ({ authExpired, cls: document.querySelector("#saveMode")?.className }));
        assert.equal(mode.authExpired, false);
        assert.doesNotMatch(mode.cls, /auth/);
      } finally {
        await browser.close();
      }
    } finally {
      try { process.kill(-fakecloud.pid, "SIGTERM"); } catch { fakecloud.kill("SIGTERM"); }
    }
  },
);
