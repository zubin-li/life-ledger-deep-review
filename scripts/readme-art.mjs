// Regenerates every README / SHOWCASE product image from the fictional demo workspace.
// One run = same data, same date, same layout for en / zh / de:
//   1. capture each scene at 2x (single cards at 3x so they can be enlarged) (desktop 1440x900, phone 412x884) with the demo notice hidden
//   2. compose it on one shared 1600x1000 stage (window + phone, or one floating card)
// Output: docs/images/gallery/<lang>-<NN-scene>.jpg
// Usage: node scripts/readme-art.mjs [scene-id ...]   (no args = all scenes)
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openView, playwrightRoot } from "../tests/playwright-resolve.mjs";

const { chromium } = await import(join(playwrightRoot, "index.mjs"));
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "docs/images/gallery");
const rawDir = join(process.env.TMPDIR || "/tmp", "ll-gallery-raw");
mkdirSync(outDir, { recursive: true });
mkdirSync(rawDir, { recursive: true });

const LANGS = ["en", "zh", "de"];
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 412, height: 884 };
const PORT = 56200 + Math.floor(Math.random() * 500);

// Stage tints follow the cover (sage #ecf2e7 / ink #143e37 / clay #bb4629), one per chapter.
const THEMES = {
  today: ["#ecf2e7", "#d5e6d2"],
  life: ["#f3eee4", "#e6dac4"],
  money: ["#e9eff4", "#d2e0ec"],
  insight: ["#efecf5", "#ddd5ec"],
  review: ["#f5ece7", "#ead3c8"],
  data: ["#eceff0", "#d7dfe2"],
};

// layout "duo" = desktop window + phone; "card" = one cropped element (desktop capture only).
const SCENES = [
  { id: "01-today", theme: "today", layout: "duo", run: async () => {} },
  { id: "06-card-library", theme: "today", layout: "duo", run: async (p) => { await click(p, "#tcEditToggle"); } },
  { id: "05-habits", theme: "today", layout: "duo", run: async (p) => openView(p, "habits") },
  { id: "07-timeline", theme: "life", layout: "duo", run: async (p) => openView(p, "timeline") },
  { id: "20-walk", theme: "life", layout: "card", run: async (p) => { await openView(p, "timeline"); return p.locator(".journal-feed-entry").filter({ hasText: /施普雷|Spree/ }).first(); } },
  { id: "14-photos", theme: "life", layout: "duo", run: async (p) => { await openView(p, "timeline"); await click(p, "#journalModePhotos"); } },
  { id: "02-week", theme: "life", layout: "duo", run: async (p) => openView(p, "week") },
  { id: "03-horizon", theme: "life", layout: "duo", run: async (p) => openView(p, "longrange") },
  { id: "08-ledger", theme: "money", layout: "duo", run: async (p) => openView(p, "ledger") },
  { id: "09-import", theme: "money", layout: "duo", run: importPreview },
  { id: "16-expense", theme: "money", layout: "card", run: async (p) => { await openView(p, "ledger"); return p.locator("[data-module=money-categories]").first(); } },
  { id: "11-transactions", theme: "money", layout: "duo", run: async (p) => { await openView(p, "ledger"); await scrollTo(p, "#moneyListCard"); } },
  { id: "10-fixed", theme: "money", layout: "card", run: async (p) => { await openView(p, "ledger"); return p.locator("[data-module=money-fixed]").first(); } },
  { id: "22-subscriptions", theme: "money", layout: "card", run: async (p) => { await openView(p, "ledger"); return p.locator("[data-module=money-subscriptions]").first(); } },
  { id: "13-insights", theme: "insight", layout: "duo", mode: "cloudflare", run: insights },
  { id: "19-detail", theme: "insight", layout: "card", mode: "cloudflare", run: async (p, lang) => { await insights(p, lang); return p.locator('[data-id="2026-W48:c2"]').first(); } },
  { id: "04-monthly-review", theme: "review", layout: "duo", run: async (p) => openView(p, "review") },
  { id: "12-history", theme: "review", layout: "duo", run: async (p) => { await openView(p, "review"); await scrollTo(p, ".money-review-analysis"); } },
  { id: "21-reflection", theme: "review", layout: "duo", run: async (p) => { await openView(p, "review"); await scrollTo(p, ".monthly-reflection-panel"); } },
  { id: "15-backup", theme: "data", layout: "duo", run: backup },
  { id: "17-account", theme: "money", layout: "duo", run: account },
  { id: "18-ai", theme: "money", layout: "card", run: aiPreview },
];

const INSIGHTS = {
  zh: [["阅读技巧", "读完一章后，合上书", "不看原文，写下明天还想记住的三句话。", "用自己的话复述，比反复划线更能暴露遗漏。"], ["生活", "把手机留在另一个房间", "写作时不看通知。", "要区分少了干扰，还是单纯任务更轻。"], ["消费技巧", "年付一定更划算吗？", "先看过去三个月用了几次。", "折扣没有把闲置的月份算进去。"]],
  en: [["Reading tips", "Close the book after a chapter", "Write down three ideas you want to remember tomorrow.", "Retelling a passage can reveal gaps that highlighting misses."], ["Life", "Leave the phone in another room", "Try one writing session without notifications.", "Was the work easier, or were there fewer interruptions?"], ["Money tips", "Is annual billing always cheaper?", "Look at the last three months of use.", "A discount ignores the months you never use."]],
  de: [["Lesetipps", "Nach dem Kapitel das Buch zuklappen", "Drei Gedanken aus dem Gedächtnis aufschreiben.", "Beim Nacherzählen fallen Lücken auf, die beim Markieren verborgen bleiben."], ["Leben", "Das Handy im Nebenzimmer lassen", "Eine Stunde ohne Nachrichten schreiben.", "War die Aufgabe leichter oder gab es weniger Ablenkung?"], ["Spartipps", "Lohnt sich ein Jahresabo immer?", "Wie oft habe ich es in den letzten drei Monaten genutzt?", "Der Rabatt allein sagt nichts über die Nutzung aus."]],
};

const STORE = "life-ledger-preview-demo-showcase-v1";
function click(p, sel) { return p.locator(sel).first().click(); }
async function scrollTo(p, sel) {
  await p.locator(sel).first().evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  await p.waitForTimeout(400);
}
async function insights(p, lang) {
  await openView(p, "insights");
  const items = INSIGHTS[lang].map(([category, title, core, meaning], j) => ({ id: "c" + j, title, category, core, top: j === 2, capturedAt: "2026-11-" + (24 - j), review: { meaning } }));
  await p.locator(".ins-import input").first().setInputFiles({ name: "cards.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ format: "life-ledger-insights", version: 1, week: "2026-W48", items })) });
  await p.waitForSelector(".insight-card");
  await p.waitForTimeout(1800);
}
async function importPreview(p) {
  await openView(p, "ledger");
  await click(p, "[data-money-import]");
  await p.locator("[data-import-file]").setInputFiles({ name: "November.csv", mimeType: "text/csv", buffer: Buffer.from("Datum;Verwendungszweck;Betrag\n21.11.2026;Cafe Linden;-3,50\n22.11.2026;Buchladen;-12,00\n23.11.2026;REWE;-27,81") });
  await p.waitForSelector(".money-import-files li");
  await click(p, "[data-import-next]");
  if (await p.locator("[data-map-field=date]").count()) {
    await p.selectOption("[data-map-field=date]", "0");
    await p.selectOption("[data-map-field=amount]", "2");
    await click(p, "[data-import-next]");
  }
  await p.waitForSelector("[data-import-commit]");
}
async function backup(p) {
  if (!(await p.locator("#settingsButton").isVisible())) {
    if (await p.locator("#mobileToolbarToggle").isVisible()) await click(p, "#mobileToolbarToggle");
    else await click(p, ".nav-more");
  }
  await click(p, "#settingsButton");
  await click(p, "#settingsBackup");
}
async function account(p) {
  await p.evaluate((key) => {
    const store = window.LifeLedgerStateStore ?? localStorage, s = JSON.parse(store.getItem(key)), l = s.ledger;
    const bank = l.accounts.find((a) => !a.archived);
    bank.name = "Giro";
    l.accounts.push({ ...bank, id: "demo-switch", name: "Visa", kind: "credit" });
    l.transactions.forEach((t, j) => { t.accountId = j % 3 === 0 && t.amountMinor < 0 ? "demo-switch" : bank.id; });
    store.setItem(key, JSON.stringify(s));
  }, STORE);
  await p.reload();
  await settle(p);
  await openView(p, "ledger");
  await p.waitForTimeout(800);
  await p.locator('[data-money-account]:not([data-money-account=""])').first().click();
  await p.waitForTimeout(500);
  await p.evaluate(() => window.scrollTo(0, 0));
}
// Simulated DeepSeek answer: nothing leaves the machine.
async function aiPreview(p) {
  await p.addInitScript(() => {
    const nativeFetch = window.fetch;
    window.fetch = async (url, init) => {
      if (url !== "https://api.deepseek.com/chat/completions") return nativeFetch(url, init);
      const sent = JSON.parse(JSON.parse(init.body).messages[1].content);
      const items = sent.items.map((item) => ({ id: item.id, name: "Café Linden", category: "dining" }));
      return { ok: true, json: async () => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ items }) } }] }) };
    };
  });
  await p.reload();
  await settle(p);
  await p.evaluate((key) => {
    const store = window.LifeLedgerStateStore ?? localStorage, state = JSON.parse(store.getItem(key)), L = window.LifeLedgerLedger;
    const ledger = L.normalize(null), categoryId = ledger.categories.find((c) => c.defaultSlug === "other").id;
    ledger.transactions = ["a", "b"].map((id) => ({ id, note: id === "a" ? "PAYPAL *Cafe Linden — ref 0000" : "Cafe Linden Mitte — ref 0000", amountMinor: -1500, date: "2026-11-20", currency: "EUR", accountId: ledger.accounts[0].id, categoryId, source: "import", categoryReason: "fallback: no matching category rule" }));
    state.ledger = ledger;
    store.setItem(key, JSON.stringify(state));
  }, STORE);
  await p.reload();
  await settle(p);
  await openView(p, "ledger");
  await click(p, "[data-money-settings]");
  await p.locator("[data-ai-key]").fill("synthetic-device-key");
  await click(p, "[data-ai-key-form] button[type=submit]");
  await click(p, "[data-ai-tidy]");
  await p.waitForSelector("[data-ai-apply]");
  await p.locator('[data-ai-selected="1"]').uncheck();
  return p.locator("#moneySheetRoot .money-review-sheet").first();
}

async function settle(p) {
  await p.addStyleTag({ content: "#demoWorkspaceNotice{display:none!important}"
 });
  await p.waitForTimeout(700);
  const tip = p.locator(".tc-onboard-actions .text-button");
  if (await tip.isVisible()) await tip.click();
}

async function capture(browser, lang, device, scene) {
  const phone = device === "phone";
  const page = await browser.newPage({ viewport: phone ? PHONE : DESKTOP, deviceScaleFactor: scene.layout === "card" ? 3 : 2, locale: lang === "zh" ? "zh-CN" : lang, reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  await page.clock.setFixedTime(new Date("2026-11-24T13:00:00+01:00"));
  await page.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
  try {
    await page.goto(`http://127.0.0.1:${PORT}/?local-preview=demo-showcase-v1&lang=${lang}&mode=${scene.mode || "local"}`);
    await settle(page);
    const target = await scene.run(page, lang);
    await page.waitForTimeout(600);
    await page.mouse.move(1, 1);
    const path = join(rawDir, `${lang}-${device}-${scene.id}.png`);
    if (target) await target.scrollIntoViewIfNeeded();
    // The frozen clock stops ECharts' intro animation at frame 0: redraw every chart without it.
    await page.evaluate(() => document.querySelectorAll("[_echarts_instance_]").forEach((el) => window.echarts.getInstanceByDom(el)?.setOption({ animation: false })));
    await page.waitForTimeout(400);
    if (target) {
      await target.screenshot({ path, animations: "disabled" });
    } else await page.screenshot({ path, animations: "disabled" });
    return path;
  } finally {
    await page.close();
  }
}

function stageHtml(scene, desktop, phone) {
  const [bg, ring] = THEMES[scene.theme];
  const img = (path) => pathToFileURL(path).href;
  const body = scene.layout === "duo"
    ? `<div class="win"><div class="bar"><i></i><i></i><i></i></div><img src="${img(desktop)}"></div>
       <div class="phone"><img src="${img(phone)}"></div>`
    : `<div class="card"><img id="c" src="${img(desktop)}"></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  html,body{width:1600px;height:1000px;overflow:hidden}
  body{position:relative;background:radial-gradient(120% 90% at 0% 0%,#fff8 0,#fff0 55%),${bg}}
  .ring{position:absolute;width:1180px;height:1180px;border-radius:50%;right:-330px;bottom:-560px;background:${ring}}
  .ring2{position:absolute;width:1420px;height:1420px;border-radius:50%;right:-450px;bottom:-680px;border:1.5px solid ${ring}}
  .dots{position:absolute;left:64px;bottom:48px;width:132px;height:84px;background:radial-gradient(#143e3740 2px,transparent 2.6px) 0 0/22px 22px}
  .win{position:absolute;left:72px;top:84px;width:1250px;border-radius:16px;overflow:hidden;background:#fff;
       box-shadow:0 0 0 1px #143e3714,0 40px 90px -20px #143e3740,0 12px 30px -12px #143e3730}
  .bar{height:34px;background:#f6f7f6;border-bottom:1px solid #143e3712;display:flex;gap:8px;align-items:center;padding-left:16px}
  .bar i{width:12px;height:12px;border-radius:50%;background:#ff5f57}.bar i+i{background:#febc2e}.bar i+i+i{background:#28c840}
  .win img{display:block;width:100%}
  .phone{position:absolute;right:64px;top:207px;width:322px;padding:11px;border-radius:50px;background:#16201c;
         box-shadow:0 0 0 1.5px #3a4a43 inset,0 50px 90px -24px #143e3770,0 16px 34px -14px #143e3760}
  .phone img{display:block;width:100%;border-radius:39px}
  .card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:22px;overflow:hidden;background:#fff;
        box-shadow:0 0 0 1px #143e3714,0 40px 90px -20px #143e3740,0 12px 30px -12px #143e3730}
  .card img{display:block}
  </style></head><body><div class="ring2"></div><div class="ring"></div><div class="dots"></div>${body}
  <script>const c=document.getElementById('c');if(c){const fit=()=>{const w=c.naturalWidth/3,h=c.naturalHeight/3,s=Math.min(1280/w,820/h,2.4);c.style.width=w*s+'px'};c.complete?fit():c.onload=fit}</script>
  </body></html>`;
}

const only = new Set(process.argv.slice(2));
const scenes = SCENES.filter((s) => !only.size || only.has(s.id));
const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], { cwd: join(root, "public"), stdio: "ignore" });
let browser;
const failures = [];
try {
  await new Promise((r) => setTimeout(r, 800));
  browser = await chromium.launch({ headless: true });
  await Promise.all(LANGS.map(async (lang) => {
    for (const scene of scenes) {
      try {
        const desktop = await capture(browser, lang, "desktop", scene);
        const phone = scene.layout === "duo" ? await capture(browser, lang, "phone", scene) : null;
        const html = join(rawDir, `${lang}-${scene.id}.html`);
        writeFileSync(html, stageHtml(scene, desktop, phone));
        const stage = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.25 });
        await stage.goto(pathToFileURL(html).href);
        await stage.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth));
        await stage.waitForTimeout(150);
        await stage.screenshot({ path: join(outDir, `${lang}-${scene.id}.jpg`), type: "jpeg", quality: 88 });
        await stage.close();
        console.log("ok", lang, scene.id);
      } catch (error) {
        failures.push(`${lang} ${scene.id}: ${error.message.split("\n")[0]}`);
      }
    }
  }));
} finally {
  await browser?.close();
  server.kill();
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
