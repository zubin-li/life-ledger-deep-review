// Page-switch smoothness in real WebKit (the Mac app's engine), run only by .github/workflows/perf-webkit.yml.
// For each app root (old release vs current) and variant, clicks through the sidebar and records every
// animation frame for 1 s after the click: time to first painted frame and frames longer than 1.5 vsyncs.
// usage: node scripts/perf-webkit-probe.mjs label=dir [label=dir ...]   (prints one JSON line per run)
import { spawn } from "node:child_process";
import { webkit, chromium } from "playwright";


const VIEWS = ["week", "review", "ledger", "timeline", "today"];
const VARIANTS = {
  as_is: "",
  no_entrance: "html .view.is-entering * { animation: none !important; }",
  no_backdrop: "* { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }",
  neither: "html .view.is-entering * { animation: none !important; } * { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }",
};
const ROUNDS = 3;

async function serve(dir, port) {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: dir, stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 600));
  return server;
}

async function measure(page, view) {
  return page.evaluate(async view => {
    const stamps = [];
    let running = true;
    const tick = t => { stamps.push(t); if (running) requestAnimationFrame(tick); };
    await new Promise(resolve => requestAnimationFrame(t => { stamps.push(t); resolve(); }));
    requestAnimationFrame(tick);
    const click = performance.now();
    if (view) document.querySelector(`.nav-item[data-view="${view}"]`).click();
    const syncMs = performance.now() - click;
    await new Promise(resolve => setTimeout(resolve, 1000));
    running = false;
    const after = stamps.filter(t => t >= click);
    const gaps = after.slice(1).map((t, i) => t - after[i]);
    return {
      syncMs: Math.round(syncMs),
      firstFrame: Math.round((after[0] ?? click + 1000) - click),
      frames: after.length,
      longFrames: gaps.filter(gap => gap > 25).length,
      worstFrame: Math.round(Math.max(0, ...gaps)),
      jankMs: Math.round(gaps.filter(gap => gap > 25).reduce((sum, gap) => sum + gap - 16.7, 0)),
    };
  }, view);
}

// PROBE_BROWSER=chromium only for a local dry run; WebKit must not be launched on the owner's Mac.
const browser = await (process.env.PROBE_BROWSER === "chromium" ? chromium : webkit).launch();
let port = 5400;
for (const arg of process.argv.slice(2)) {
  const [label, dir] = arg.split("=");
  const server = await serve(dir, ++port);
  try {
    for (const [variant, css] of Object.entries(VARIANTS)) {
      const page = await browser.newPage({ viewport: { width: 1512, height: 945 }, deviceScaleFactor: 2 });
      await page.addInitScript(() => localStorage.setItem("life-ledger-demo-dismissed-v1", "1"));
      await page.goto(`http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`, { waitUntil: "networkidle" });
      await page.waitForTimeout(3000);
      if (css) await page.addStyleTag({ content: css });
      // Idle second first: the frame rate this machine reaches with nothing happening.
      console.log(JSON.stringify({ label, variant, round: 0, view: "idle", ...(await measure(page, null)) }));
      for (let round = 0; round <= ROUNDS; round++) {
        for (const view of VIEWS) {
          const result = await measure(page, view);
          console.log(JSON.stringify({ label, variant, round, view, ...result }));
          await page.waitForTimeout(300);
        }
      }
      await page.close();
    }
  } finally {
    server.kill();
  }
}
await browser.close();
