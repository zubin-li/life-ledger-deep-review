import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5297;
const base = `http://127.0.0.1:${port}/index.html?mode=local`;

const pad = n => String(n).padStart(2, "0");
const stamp = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00 +0100`;
const rec = (value, a, b, source) => `  <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="${source}" sourceVersion="11" startDate="${stamp(a)}" endDate="${stamp(b)}" value="HKCategoryValueSleepAnalysis${value}"/>\n`;

// 14 nights ending this morning, Watch stages + iPhone estimate, buried in unrelated heart-rate rows.
function exportXml() {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<HealthData locale="zh_CN">\n';
  const noise = '  <Record type="HKQuantityTypeIdentifierHeartRate" sourceName="Watch" unit="count/min" startDate="2026-12-01 10:00:00 +0100" endDate="2026-12-01 10:00:00 +0100" value="61"/>\n';
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    xml += noise.repeat(2000);
    const bed = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i - 1, 23, 30);
    const at = m => new Date(bed.getTime() + m * 60000);
    xml += rec("InBed", at(-10), at(480), "iPhone");
    xml += rec("AsleepUnspecified", at(0), at(470), "iPhone");
    xml += rec("AsleepCore", at(0), at(90), "Watch") + rec("AsleepDeep", at(90), at(150), "Watch") + rec("AsleepREM", at(150), at(240), "Watch");
    xml += rec("Awake", at(240), at(250), "Watch") + rec("AsleepCore", at(250), at(450), "Watch");
    const noon = at(13 * 60), walk = at(13 * 60 + 20);
    xml += `  <Record type="HKQuantityTypeIdentifierStepCount" sourceName="Watch" unit="count" startDate="${stamp(noon)}" endDate="${stamp(walk)}" value="5000"/>\n`;
    xml += `  <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="${stamp(noon)}" endDate="${stamp(walk)}" value="4800"/>\n`;
    xml += `  <Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Watch" unit="count/min" startDate="${stamp(noon)}" endDate="${stamp(noon)}" value="62"/>\n`;
  }
  return xml + "</HealthData>\n";
}
function zip(name, text) {
  const raw = Buffer.from(text), data = deflateRawSync(raw), n = Buffer.from(name);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(n.length, 26);
  const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(n.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + n.length, 12); end.writeUInt32LE(30 + n.length + data.length, 16);
  return Buffer.concat([lh, n, data, ch, n, end]);
}

for (const mac of [false, true]) test(`Apple Health import → cards → Health Review (${mac ? "Mac shell" : "Web"})`, { skip: !hasPlaywright }, async () => {
  const file = join(mkdtempSync(join(tmpdir(), "ll-health-")), "export.zip");
  writeFileSync(file, zip("apple_health_export/导出.xml", exportXml()));
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(r => setTimeout(r, 400));
  const { chromium, webkit } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await (mac ? webkit : chromium).launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, timezoneId: "Europe/Berlin" });
  try {
    if (mac) await page.addInitScript(({js,css}) => {
      window.__TAURI__ = { core: {invoke:async()=>null}, event:{listen:async()=>()=>{}}, window:{getCurrentWindow:()=>({show:async()=>{},isFullscreen:async()=>false})},app:{getVersion:async()=>"2.2.0"} };
      new Function(js)();
      document.addEventListener("DOMContentLoaded",()=>{const style=document.createElement("style");style.textContent=css;document.head.append(style);});
    }, {js:readFileSync(join(repoRoot,"desktop/mac/shell.js"),"utf8"),css:readFileSync(join(repoRoot,"desktop/mac/shell.css"),"utf8")});
    await page.addInitScript(() => {
      localStorage.setItem("life-ledger-language", "zh");
      localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
      localStorage.setItem("life-ledger-today-cards-onboarding-dismissed", "1");
      localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await openView(page, "today");
    assert.equal(await page.locator(".tw-sleep").isVisible(), false, "sleep card waits for the first import");
    await page.locator("#settingsButton").click();
    const chooser = page.waitForEvent("filechooser");
    await page.locator("#settingsHealthImport").click();
    await (await chooser).setFiles(file);
    await page.waitForFunction(() => Object.keys(LifeLedgerData.read().health?.sleep || {}).length === 14, null, { timeout: 15000 });
    await page.locator(".tw-sleep").waitFor({ state: "visible", timeout: 5000 });
    assert.equal(await page.locator(".tw-sleep .tw-sleep-total").textContent(), "7h 20m"); // Watch stages win; 450 − 10 awake
    assert.equal(await page.locator(".tw-sleep .tw-sleep-span").textContent(), "23:30 → 07:00");
    assert.equal(await page.locator(".tw-sleep .tw-sleep-bar i").count(), 4);
    assert.match(await page.locator(".tw-sleep .tw-sleep-note").textContent(), /近 7 晚平均 7h 20m/);
    assert.equal(await page.locator(".tw-sleep .tw-sleep-import").textContent(), "更新");
    // Steps (Watch + iPhone, same walk → counted once) and vitals cards appear with the import.
    await page.locator(".tw-steps").waitFor({ state: "visible", timeout: 5000 });
    await page.locator(".tw-vitals").waitFor({ state: "visible", timeout: 5000 });
    assert.equal(Object.values(await page.evaluate(() => LifeLedgerData.read().health.steps)).every(n => n === 5000), true);
    assert.match(await page.locator(".tw-sleep .tw-sleep-note").textContent(), /平均起床 07:00/);
    assert.match(await page.locator(".tw-steps-delta").textContent(), /昨天 5,000/);
    assert.match(await page.locator(".tw-steps-baseline").textContent(), /虚线 = 前30天日均 5,000/);
    assert.equal(await page.locator(".tw-steps-week .tw-hchart[style*=\"--base\"]").count(), 1);
    for (const card of ["sleep","steps","vitals"]) {
      // Real content only: the card's decorative ::after blob sits off the edge by design.
      const over=await page.locator(`.tw-${card}`).evaluate(el=>{ const r=el.getBoundingClientRect(); return [...el.querySelectorAll("*")].filter(x=>x.getClientRects().length&&x.getBoundingClientRect().bottom>r.bottom+2).map(x=>x.className); });
      assert.deepEqual(over, [], `${card} content fits the card`);
    }
    await page.locator(".tw-steps .tc-card-hit").click();
    assert.equal(await page.locator("#reviewHealth").isVisible(), true);
    if (!await page.locator("#reviewHealth .health-daily").evaluate(el=>el.open)) await page.locator("#reviewHealth .health-daily summary").click();
    const yesterday = await page.evaluate(() => LifeLedgerCore.healthStats.shift(LifeLedgerCore.healthStats.iso(new Date()), -1));
    const row = page.locator(`[data-health-date="${yesterday}"]`);
    assert.equal(await row.isVisible(),true);
    assert.match(await row.textContent(), /5,000/);
    const yesterdayBar = page.locator(`[data-health-bar-day="${yesterday}"]`);
    await yesterdayBar.focus();
    await yesterdayBar.press("Enter");
    assert.match(await page.locator("#reviewHealth-steps .health-headline").textContent(), /5,000/);
    await page.locator('[data-health-window="7"]').click();
    assert.equal(await page.locator("#reviewHealth tbody tr").count(),7);
    await page.locator('[data-health-window="90"]').click();
    assert.equal(await page.locator("#reviewHealth tbody tr").count(),90);
    assert.equal(await page.locator("#reviewHealth-sleep .health-chart").count(),1);
    assert.equal(await page.locator("#reviewHealth-vitals circle").count()>0,true);
    const saved = await page.evaluate(() => JSON.parse(LifeLedgerPage.page.stateStorage.getItem(LifeLedgerPage.page.STORAGE_KEY) || "{}").health?.sleep);
    assert.equal(Object.keys(saved || {}).length, 14, "persisted with the rest of the state");
    if (process.env.LL_SHOT) { await page.waitForTimeout(2500); await page.locator(".tw-sleep").scrollIntoViewIfNeeded(); await page.waitForTimeout(800); await page.screenshot({ path: process.env.LL_SHOT, fullPage: true }); }
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
