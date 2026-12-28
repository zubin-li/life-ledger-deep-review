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
const stormPort = 5302;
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
    const fakecloud = spawn("bash", [join(repoRoot, "tests/fakecloud/fakecloud.sh"), String(port)], {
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
          LifeLedgerData.read().logs[day] = { ...(LifeLedgerData.read().logs[day] || {}), note: text };
          LifeLedgerData.save();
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
        const mode = await page.evaluate(() => ({ authExpired: LifeLedgerCore.cloud.authExpired, cls: document.querySelector("#saveMode")?.className }));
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

// Gemini review 12/2026: download fine, upload failing (the 12/14 pattern) must back off, not upload 3 MB every 4 s.
test(
  "uploads that keep failing back off while downloads still work",
  { skip: !hasPlaywright, timeout: 180_000 },
  async () => {
    const stormBase = `http://127.0.0.1:${stormPort}/index.html?mode=cloudflare`;
    const fakecloud = spawn("bash", [join(repoRoot, "tests/fakecloud/fakecloud.sh"), String(stormPort)], {
      cwd: repoRoot, stdio: "ignore", detached: true,
    });
    try {
      await waitForHttp(stormBase);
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
        await page.goto(stormBase, { waitUntil: "load", timeout: 60_000 });
        await page.waitForFunction(() => document.querySelector("#saveMode")?.classList.contains("cloud"), { timeout: 90_000 });

        let puts = 0;
        await page.route(url => url.pathname === "/api/state", async route => {
          if (route.request().method() === "PUT") {
            puts += 1;
            await route.fulfill({ status: 503, contentType: "text/html", body: "<html>error code: 1102</html>" });
            return;
          }
          await route.continue();
        });
        await page.evaluate(() => {
          LifeLedgerData.read().logs["2026-12-16"] = { ...(LifeLedgerData.read().logs["2026-12-16"] || {}), note: "storm" };
          LifeLedgerData.save();
        });
        await page.waitForTimeout(26_000);
        const after = await page.evaluate(() => ({ authExpired: LifeLedgerCore.cloud.authExpired, delay: LifeLedgerCore.cloud.retryDelayMs(), dirty: LifeLedgerCore.cloud.runtime.state.dirty }));
        // Backoff 4 s, 8 s, 16 s → at most 4 uploads in 26 s (the bug reset to 4 s each time: 6+).
        assert.ok(puts >= 2 && puts <= 4, `PUT count ${puts}`);
        assert.ok(after.delay >= 16_000, `retry delay ${after.delay}`);
        assert.equal(after.authExpired, false);
        assert.equal(after.dirty, true);
      } finally {
        await browser.close();
      }
    } finally {
      try { process.kill(-fakecloud.pid, "SIGTERM"); } catch { fakecloud.kill("SIGTERM"); }
    }
  },
);
