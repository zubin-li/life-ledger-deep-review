// Acceptance check for style refactors: loads two builds with the same demo data and fixed clock, and compares the
// computed style of every rendered element (and its ::before/::after) on every page, at desktop and phone width,
// in light and dark. A refactor that keeps the look reports 0 differences.
// Usage: node scripts/style-compare.mjs <oldPublicDir> <newPublicDir>   (serves both on local ports)
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { playwrightRoot } from "../tests/playwright-resolve.mjs";

const { chromium } = await import(`${playwrightRoot}/index.mjs`);
const [oldDir, newDir] = process.argv.slice(2).map(dir => resolve(dir));
if (!oldDir || !newDir) { console.error("usage: node scripts/style-compare.mjs <oldPublicDir> <newPublicDir>"); process.exit(2); }

const PROPS = [
  "display", "position", "top", "right", "bottom", "left", "z-index", "float", "box-sizing", "width", "height",
  "min-width", "min-height", "max-width", "max-height", "margin-top", "margin-right", "margin-bottom", "margin-left",
  "padding-top", "padding-right", "padding-bottom", "padding-left", "border-top-width", "border-right-width",
  "border-bottom-width", "border-left-width", "border-top-style", "border-right-style", "border-bottom-style",
  "border-left-style", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color",
  "border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius",
  "outline-style", "outline-width", "outline-color", "outline-offset", "color", "background-color", "background-image",
  "background-size", "background-position", "background-repeat", "box-shadow", "opacity", "visibility", "overflow-x",
  "overflow-y", "transform", "filter", "backdrop-filter", "mix-blend-mode", "clip-path", "mask-image", "font-family",
  "font-size", "font-weight", "font-style", "font-variant-numeric", "line-height", "letter-spacing", "text-align",
  "text-transform", "text-decoration-line", "text-overflow", "white-space", "word-break", "flex-direction", "flex-wrap",
  "flex-grow", "flex-shrink", "flex-basis", "justify-content", "align-items", "align-self", "align-content", "order",
  "gap", "row-gap", "column-gap", "grid-template-columns", "grid-template-rows", "grid-column-start", "grid-column-end",
  "grid-row-start", "grid-row-end", "grid-auto-flow", "aspect-ratio", "object-fit", "cursor", "pointer-events",
  "user-select", "content", "fill", "stroke", "stroke-width", "transition-property", "transition-duration",
  "animation-name", "animation-duration", "scroll-snap-type", "contain", "isolation", "inset",
];
const VARIANTS = [
  { name: "desktop-light", viewport: { width: 1440, height: 900 }, colorScheme: "light" },
  { name: "desktop-dark", viewport: { width: 1440, height: 900 }, colorScheme: "dark" },
  { name: "phone-light", viewport: { width: 390, height: 844 }, colorScheme: "light", isMobile: true, hasTouch: true },
  { name: "phone-dark", viewport: { width: 390, height: 844 }, colorScheme: "dark", isMobile: true, hasTouch: true },
];

function serve(dir, port) {
  return spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: dir, stdio: "ignore" });
}
const servers = [serve(oldDir, 5411), serve(newDir, 5412)];
await new Promise(r => setTimeout(r, 600));
const browser = await chromium.launch();

// Let timers, image decoding and IndexedDB reads (photo wall) finish so both builds are compared at rest.
async function settle(page) {
  for (let i = 0; i < 3; i++) {
    await page.clock.runFor(1500);
    await page.waitForTimeout(300); // real time for IndexedDB and image decoding, which the fake clock does not drive
    // page timers are faked, so the decode timeout runs on the Node side
    await Promise.race([page.evaluate(() => Promise.all([...document.images].map(img => img.decode().catch(() => {})))), page.waitForTimeout(2000)]);
  }
}

async function snapshot(port, variant) {
  const context = await browser.newContext({ viewport: variant.viewport, colorScheme: variant.colorScheme, reducedMotion: "reduce",
    isMobile: variant.isMobile, hasTouch: variant.hasTouch, deviceScaleFactor: 1, locale: "en-US", timezoneId: "Europe/Berlin" });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-11-26T10:00:00") });
  await page.route(/open-meteo|api\.|googleapis|cloudbase|tcloudbase/, route => route.abort());
  await page.addInitScript(() => localStorage.setItem("life-ledger-language", "en"));
  await page.goto(`http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`, { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelector("#todayView")?.classList.contains("active") && window.LifeLedgerPage, null, { timeout: 30000 });
  await settle(page);
  const views = await page.evaluate(() => [...new Set([...document.querySelectorAll(".nav-item[data-view]")].map(b => b.dataset.view))]);
  const result = {};
  for (const view of views) {
    await page.evaluate(v => window.LifeLedgerPage.switchToView(v), view);
    await settle(page);
    result[view] = await page.evaluate(props => {
      const out = {};
      const path = el => {
        const parts = [];
        for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
          // non-rendering tags (script, template, link, style) do not count, so adding or removing a script tag shifts nothing
          const index = e.parentElement ? [...e.parentElement.children].filter(c => !/^(SCRIPT|TEMPLATE|LINK|STYLE|META)$/.test(c.tagName)).indexOf(e) : 0;
          parts.unshift(`${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}:${index}`);
        }
        return parts.join(">");
      };
      const read = style => props.map(p => style.getPropertyValue(p)).join("|");
      for (const el of document.body.querySelectorAll("*")) {
        // Only what is rendered: elements of hidden pages and closed dialogs have no boxes.
        if (el.closest("script, template, style") || !el.getClientRects().length && getComputedStyle(el).display !== "contents") continue;
        const key = path(el);
        out[key] = read(getComputedStyle(el));
        for (const pseudo of ["::before", "::after"]) {
          const style = getComputedStyle(el, pseudo);
          if (style.content && style.content !== "none" && style.content !== "normal") out[`${key}${pseudo}`] = read(style);
        }
      }
      return out;
    }, PROPS);
  }
  await context.close();
  return result;
}

let total = 0;
const byProp = {};
const samples = [];
for (const variant of VARIANTS) {
  const [a, b] = [await snapshot(5411, variant), await snapshot(5412, variant)];
  for (const view of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const [x, y] = [a[view] || {}, b[view] || {}];
    for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
      if (x[key] === y[key]) continue;
      total++;
      if (!(key in x) || !(key in y)) { (byProp["(element only in one build)"] ||= 0); byProp["(element only in one build)"]++; if (samples.length < 40) samples.push(`${variant.name} ${view} ${key} only in ${key in x ? "old" : "new"}`); continue; }
      const [vx, vy] = [x[key].split("|"), y[key].split("|")];
      PROPS.forEach((p, i) => {
        if (vx[i] === vy[i]) return;
        byProp[p] = (byProp[p] || 0) + 1;
        if (samples.length < 40) samples.push(`${variant.name} ${view} ${key.split(">").slice(-3).join(">")} ${p}: ${vx[i]} -> ${vy[i]}`);
      });
    }
  }
}
await browser.close();
servers.forEach(s => s.kill());
console.log(samples.join("\n"));
console.log(byProp);
console.log(`${total} element styles differ`);
process.exitCode = total ? 1 : 0;
