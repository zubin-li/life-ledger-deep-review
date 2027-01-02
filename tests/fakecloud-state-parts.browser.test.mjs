import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

// 12/2026: every check-in uploaded the whole 3 MB state (ledger 1.8 MB, insights 1.25 MB) and the
// Worker ran out of memory. The ledger changes once a month: a daily edit must send only the small rest,
// and a second device must still end up with the whole ledger.
const execFileAsync = promisify(execFile);
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5303;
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

async function openDevice(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("life-ledger-demo-workspace-dismissed", "1");
    localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
  });
  const puts = [];
  page.on("request", r => {
    if (r.method() === "PUT" && new URL(r.url()).pathname === "/api/state") puts.push((r.postData() || "").length);
  });
  const log = [];
  page.on("console", m => log.push(`${m.type()}: ${m.text()}`.slice(0, 300)));
  page.on("pageerror", e => log.push(`pageerror: ${e.message}`));
  page.on("response", r => { if (r.url().includes("/api/")) log.push(`${r.request().method()} ${r.url().slice(0, 200)} ${r.status()}`); });
  await page.goto(base, { waitUntil: "load", timeout: 60_000 });
  try {
    await page.waitForFunction(() => document.querySelector("#saveMode")?.classList.contains("cloud"), null, { timeout: 90_000 });
  } catch (error) {
    const cls = await page.evaluate(() => document.querySelector("#saveMode")?.className);
    throw new Error(`device never synced (${cls}):\n${log.join("\n")}`);
  }
  return { page, puts };
}

async function cloudHas(page, text) {
  for (let i = 0; i < 60; i += 1) {
    const found = await page.evaluate(async needle => {
      const res = await fetch("/api/state", { headers: { accept: "application/json" } });
      return res.ok && (await res.text()).includes(needle);
    }, text);
    if (found) return true;
    await page.waitForTimeout(1000);
  }
  return false;
}

test(
  "a daily edit uploads only the small part, and another device still gets the whole ledger",
  { skip: !hasPlaywright, timeout: 240_000 },
  async () => {
    const fakecloud = spawn("bash", [join(repoRoot, "tests/fakecloud/fakecloud.sh"), String(port)], {
      cwd: repoRoot, stdio: "ignore", detached: true,
    });
    try {
      await waitForHttp(base);
      const { webkit } = await import(join(playwrightRoot, "index.mjs"));
      const browser = await webkit.launch({ headless: true });
      try {
        const mac = await openDevice(browser);
        const ledgerMarker = `ledger-${Date.now()}`;
        // Monthly import: a big ledger.
        const ledgerText = await mac.page.evaluate(marker => {
          const transactions = Array.from({ length: 3000 }, (_, i) => ({
            id: `${marker}-${i}`, accountId: "a1", categoryId: "c1", amountMinor: -(i + 1), currency: "EUR",
            date: "2026-11-02", note: `REWE Markt Kontoauszug Zeile ${i}`, createdAt: Date.now(), updatedAt: Date.now(),
          }));
          LifeLedgerData.read().ledger = window.LifeLedgerLedger.normalize({ ...(LifeLedgerData.read().ledger || {}), transactions });
          LifeLedgerData.save();
          return JSON.stringify(LifeLedgerData.read().ledger);
        }, ledgerMarker);
        assert.ok(ledgerText.length > 400_000, `ledger ${ledgerText.length} chars`);
        assert.ok(await cloudHas(mac.page, ledgerMarker), "ledger never reached the cloud");
        const bigPut = Math.max(...mac.puts);
        assert.ok(bigPut > 400_000, `first upload ${bigPut} chars`);

        // Daily check-in: the ledger is already in the cloud.
        await mac.page.waitForTimeout(1500);
        const before = mac.puts.length;
        const noteMarker = `note-${Date.now()}`;
        await mac.page.evaluate(text => {
          LifeLedgerData.read().logs["2026-12-16"] = { ...LifeLedgerPage.getLog("2026-12-16"), note: text };
          LifeLedgerData.save();
        }, noteMarker);
        assert.ok(await cloudHas(mac.page, noteMarker), "note never reached the cloud");
        const dailyPuts = mac.puts.slice(before);
        assert.ok(dailyPuts.length >= 1);
        const sizes = await mac.page.evaluate(() => Object.fromEntries(Object.entries(LifeLedgerData.read()).map(([k, v]) => [k, JSON.stringify(v ?? null).length]).filter(([, n]) => n > 2000)));
        const known = await mac.page.evaluate(() => JSON.stringify(LifeLedgerCore.cloud.parts.known));
        assert.ok(Math.max(...dailyPuts) < 50_000, `daily upload ${Math.max(...dailyPuts)} chars; ${JSON.stringify(sizes)} known ${known}`);

        // A second device starts empty and must get everything.
        console.log(`upload sizes: ledger import ${bigPut} chars, daily edit ${Math.max(...dailyPuts)} chars`);
        const phone = await openDevice(browser);
        const got = await phone.page.evaluate(() => ({ ledger: JSON.stringify(LifeLedgerData.read().ledger), note: LifeLedgerData.read().logs?.["2026-12-16"]?.note }));
        // Same transactions (normalize may add default account fields on the receiving side).
        assert.deepEqual(JSON.parse(got.ledger).transactions, JSON.parse(ledgerText).transactions);
        assert.equal(got.note, noteMarker);
        // Having pulled the ledger, the phone must not send it back, and the Mac must not download it again.
        // The phone edits after pulling: its copy of the ledger (normalized on arrival) is still known to the cloud.
        const phoneNote = `phone-${Date.now()}`;
        await phone.page.evaluate(text => {
          LifeLedgerData.read().logs["2026-12-15"] = { ...LifeLedgerPage.getLog("2026-12-15"), note: text };
          LifeLedgerData.save();
        }, phoneNote);
        assert.ok(await cloudHas(phone.page, phoneNote), "phone note never reached the cloud");
        assert.ok(phone.puts.length > 0 && Math.max(...phone.puts) < 50_000, `phone uploads ${JSON.stringify(phone.puts)}`);
      } finally {
        await browser.close();
      }
    } finally {
      try { process.kill(-fakecloud.pid, "SIGTERM"); } catch { fakecloud.kill("SIGTERM"); }
    }
  },
);
