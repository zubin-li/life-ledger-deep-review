// Page-switch smoothness in real WebKit (the Mac app's engine), run only by .github/workflows/perf-webkit.yml.
// For each app root and each page, clicks the sidebar and records every animation frame for 1 s:
// time to the first frame, long frames (> 25 ms) and the worst frame. Two extra diagnostics:
//  - async JS: every rAF / timer / idle / observer callback is timed, so long frames can be split into
//    "our script" vs "the engine's style/layout/paint";
//  - bisect: each direct child section of the slow pages is hidden in turn to find the costly part.
// usage: node scripts/perf-webkit-probe.mjs label=dir [label=dir ...]   (one JSON line per measurement)
import { spawn } from "node:child_process";
import { webkit, chromium } from "playwright";

const VIEWS = ["week", "review", "ledger", "timeline", "today"];
const BISECT = { review: "#reviewView", timeline: "#timelineView", today: "#todayView" };
const ROUNDS = 3;
// Motion variants (current build only): which kind of motion makes the frames long.
const NO_ANIM = "*, *::before, *::after { animation: none !important; }";
const VARIANTS = {
  no_animations: { css: NO_ANIM },
  // Candidate fix: keep the page's card entrance (the .view.is-entering rules), drop the per-bar/row/dot ones.
  cards_only: { css: NO_ANIM, js: "cards-only" },
  cards_only_no_rerender: { css: NO_ANIM, js: ["cards-only", "no-rerender"] },
  /* earlier rounds:
  // Candidate fix shape: one entrance animation on the page itself instead of one per card/bar/row.
  page_anim_only: { css: ".view.active * { animation: none !important; } .view.active { animation: pageCardIn .32s cubic-bezier(.2,.8,.2,1) both; }" },
  // Is it :has() selector invalidation? Remove every rule that uses it.
  no_has: { js: "strip-has" },
  no_anim_no_has: { css: NO_ANIM, js: "strip-has" },
  // Is it rebuilding the page on every visit? Keep the review/timeline DOM after the first render.
  no_rerender: { js: "no-rerender" },
  no_anim_no_rerender: { css: NO_ANIM, js: "no-rerender" },
  // Inactive pages keep their layout (content-visibility: hidden) instead of display: none.
  keep_rendered: { css: ".view:not(.active) { display: block !important; content-visibility: hidden !important; position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; pointer-events: none !important; }" },
  */
  no_anim_no_rerender: { css: NO_ANIM, js: "no-rerender" },
};
async function applyVariant(page, { css, js }) {
  if (css) await page.addStyleTag({ content: css });
  for (const step of [js].flat().filter(Boolean).slice(1)) await applyVariant(page, { js: step });
  if (Array.isArray(js)) js = js[0];
  if (js === "cards-only") await page.evaluate(() => {
    const lift = list => { for (const rule of list.cssRules) { if (rule.cssRules) lift(rule); else if ((rule.selectorText || "").includes(".view.is-entering")) for (const prop of [...rule.style]) if (prop.startsWith("animation")) rule.style.setProperty(prop, rule.style.getPropertyValue(prop), "important"); } };
    for (const sheet of document.styleSheets) { try { lift(sheet); } catch {} }
  });
  if (js === "strip-has") await page.evaluate(() => {
    const strip = list => { for (let i = list.cssRules.length - 1; i >= 0; i--) { const rule = list.cssRules[i]; if (rule.cssRules) strip(rule); else if ((rule.selectorText || "").includes(":has(")) list.deleteRule(i); } };
    for (const sheet of document.styleSheets) { try { strip(sheet); } catch {} }
  });
  if (js === "no-rerender") await page.evaluate(async () => {
    for (const view of ["review", "timeline"]) { document.querySelector(`.nav-item[data-view="${view}"]`).click(); await new Promise(r => setTimeout(r, 800)); }
    for (const name of ["renderReview", "renderTimeline", "renderJournal", "renderJournalFeed"]) if (typeof window[name] === "function") window[name] = () => {};
  });
}

async function serve(dir, port) {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: dir, stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 600));
  return server;
}

// Installed before the app's own scripts so every async callback it schedules is timed.
function instrument() {
  const log = window.__cb = [];
  const timed = (kind, fn) => typeof fn !== "function" ? fn : function (...args) {
    const start = performance.now();
    try { return fn.apply(this, args); } finally {
      const ms = performance.now() - start;
      if (ms > 2) log.push({ kind, name: fn.name || "(anon)", src: String(fn).slice(0, 60), start, ms });
    }
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = fn => raf(timed("raf", fn));
  const st = window.setTimeout.bind(window);
  window.setTimeout = (fn, ...rest) => st(timed("timeout", fn), ...rest);
  if (window.requestIdleCallback) { const ric = window.requestIdleCallback.bind(window); window.requestIdleCallback = (fn, o) => ric(timed("idle", fn), o); }
  for (const name of ["ResizeObserver", "IntersectionObserver", "MutationObserver"]) {
    const Base = window[name];
    if (Base) window[name] = class extends Base { constructor(fn, o) { super(timed(name, fn), o); } };
  }
}

async function measure(page, view) {
  return page.evaluate(async view => {
    const stamps = [];
    let running = true;
    const tick = t => { stamps.push(t); if (running) requestAnimationFrame(tick); };
    await new Promise(resolve => requestAnimationFrame(t => { stamps.push(t); resolve(); }));
    requestAnimationFrame(tick);
    window.__cb.length = 0;
    const click = performance.now();
    if (view) document.querySelector(`.nav-item[data-view="${view}"]`).click();
    const syncMs = performance.now() - click;
    // What the engine animates right after the switch (each running animation can cost a repaint per frame).
    await new Promise(resolve => setTimeout(resolve, 120));
    const anims = document.getAnimations().filter(a => a.playState === "running");
    const census = {};
    for (const a of anims) {
      const props = [...new Set((a.effect?.getKeyframes?.() || []).flatMap(k => Object.keys(k).filter(p => !["offset", "easing", "composite", "computedOffset"].includes(p))))].join("+");
      const key = `${a.constructor.name.replace("CSS", "")}:${a.animationName || a.transitionProperty || ""}:${props}`;
      census[key] = (census[key] || 0) + 1;
    }
    const animations = Object.entries(census).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, n]) => `${n}x ${k}`);
    await new Promise(resolve => setTimeout(resolve, 880));
    running = false;
    const after = stamps.filter(t => t >= click);
    const gaps = after.slice(1).map((t, i) => t - after[i]);
    const cbs = window.__cb.filter(c => c.start >= click && c.name !== "tick" && c.name !== "resolve");
    const top = Object.values(cbs.reduce((acc, c) => {
      const key = `${c.kind}:${c.name}:${c.src}`;
      (acc[key] ||= { key, n: 0, ms: 0 }).n++; acc[key].ms += c.ms; return acc;
    }, {})).sort((a, b) => b.ms - a.ms).slice(0, 4).map(c => `${Math.round(c.ms)}ms x${c.n} ${c.key}`);
    return {
      syncMs: Math.round(syncMs),
      asyncJsMs: Math.round(cbs.reduce((sum, c) => sum + c.ms, 0)),
      firstFrame: Math.round((after[0] ?? click + 1000) - click),
      frames: after.length,
      longFrames: gaps.filter(gap => gap > 25).length,
      worstFrame: Math.round(Math.max(0, ...gaps)),
      jankMs: Math.round(gaps.filter(gap => gap > 25).reduce((sum, gap) => sum + gap - 16.7, 0)),
      top,
      running: anims.length,
      elements: document.querySelector(".view.active")?.getElementsByTagName("*").length,
      animations,
    };
  }, view);
}

async function open(browser, port) {
  const page = await browser.newPage({ viewport: { width: 1512, height: 945 }, deviceScaleFactor: 2 });
  await page.addInitScript(() => localStorage.setItem("life-ledger-demo-dismissed-v1", "1"));
  await page.addInitScript(instrument);
  await page.goto(`http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);
  return page;
}

// PROBE_BROWSER=chromium only for a local dry run; WebKit must not be launched on the owner's Mac.
const browser = await (process.env.PROBE_BROWSER === "chromium" ? chromium : webkit).launch();
let port = 5400;
for (const arg of process.argv.slice(2)) {
  const [label, dir] = arg.split("=");
  const server = await serve(dir, ++port);
  try {
    let page = await open(browser, port);
    console.log(JSON.stringify({ label, variant: "as_is", round: 0, view: "idle", ...(await measure(page, null)) }));
    for (let round = 0; round <= ROUNDS; round++) {
      for (const view of VIEWS) {
        console.log(JSON.stringify({ label, variant: "as_is", round, view, ...(await measure(page, view)) }));
        await page.waitForTimeout(300);
      }
    }
    // The app's own switch log (ui/page-switch.js): did revisits take the unchanged path?
    const log = await page.evaluate(() => JSON.parse(localStorage.getItem("life-ledger-perf-switch-v1") || "[]"));
    if (log.length) console.log(JSON.stringify({ label, variant: "app_log", unchanged: log.filter(e => e.unchanged).length, of: log.length }));
    await page.close();
    if (label !== "new" || process.env.PROBE_VARIANTS !== "1") continue;
    for (const [variant, css] of Object.entries(VARIANTS)) {
      page = await open(browser, port);
      await applyVariant(page, css);
      for (let round = 0; round <= 2; round++) {
        for (const view of VIEWS) {
          const result = await measure(page, view);
          if (round) console.log(JSON.stringify({ label, variant, round, view, ...result }));
          await page.waitForTimeout(300);
        }
      }
      await page.close();
    }
    if (process.env.PROBE_BISECT !== "1") continue;
    for (const [view, selector] of Object.entries(BISECT)) {
      page = await open(browser, port);
      const children = await page.$$eval(`${selector} > *`, els => els.map((el, i) => `${i}:${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}`));
      await page.close();
      for (const child of children) {
        const index = Number(child.split(":")[0]);
        page = await open(browser, port);
        await page.addStyleTag({ content: `${selector} > :nth-child(${index + 1}) { display: none !important; }` });
        for (let round = 0; round <= 2; round++) {
          await measure(page, view === "today" ? "week" : "today");
          await page.waitForTimeout(300);
          const result = await measure(page, view);
          if (round) console.log(JSON.stringify({ label, variant: `hide ${child}`, round, view, ...result }));
          await page.waitForTimeout(300);
        }
        await page.close();
      }
    }
  } finally {
    server.kill();
  }
}
await browser.close();
