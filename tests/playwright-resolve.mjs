import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const candidates = [
  join(repoRoot, "node_modules/playwright"),
  "/Users/ashan/Documents/Codex/ll-web-cards/node_modules/playwright",
];

export function resolvePlaywrightRoot() {
  for (const root of candidates) {
    if (existsSync(join(root, "index.mjs"))) return root;
  }
  return null;
}

export const playwrightRoot = resolvePlaywrightRoot();
// Inside the Codex seatbelt sandbox, WebKit/Chromium abort on WindowServer registration and
// macOS pops a crash dialog per launch. Skip there; Hermes runs browser tests outside the sandbox.
export const hasPlaywright = Boolean(playwrightRoot) && !process.env.CODEX_SANDBOX;
// In CI a missing browser must fail loudly, not turn every browser test into a silent skip (M8-12).
if (process.env.CI && !hasPlaywright) throw new Error("Browser tests unavailable in CI: Playwright not found");

// Playwright's WebKit (Playwright.app) can also abort at launch when started from a background agent
// process on the owner's Mac, and each abort pops a crash dialog on his screen. Every browser test
// imports this file, so locally run "webkit" tests on Chromium. CI or LL_WEBKIT=1 keep real WebKit.
if (playwrightRoot && process.platform === "darwin" && !process.env.CI && process.env.LL_WEBKIT !== "1") {
  const pw = await import(join(playwrightRoot, "index.mjs"));
  pw.webkit.launch = options => pw.chromium.launch(options);
}

// The app scripts start only once state-store.js has the saved records from IndexedDB, which can
// be after DOMContentLoaded and load. Let page.goto/reload also wait for that, like a user would.
if (playwrightRoot) {
  const pw = await import(join(playwrightRoot, "index.mjs"));
  const patchPage = page => {
    const proto = Object.getPrototypeOf(page);
    if (proto.llAppReady) return page;
    proto.llAppReady = true;
    for (const name of ["goto", "reload"]) {
      const original = proto[name];
      proto[name] = async function (...args) {
        await this.evaluate(() => window.LifeLedgerStateStore?.flush()).catch(() => {});
        const response = await original.apply(this, args);
        await this.evaluate(() => window.LifeLedgerStateStore?.ready).catch(() => {});
        return response;
      };
    }
    return page;
  };
  const patchContext = context => {
    const newPage = context.newPage.bind(context);
    context.newPage = async (...args) => patchPage(await newPage(...args));
    return context;
  };
  for (const type of [pw.chromium, pw.webkit]) {
    const launch = type.launch.bind(type);
    type.launch = async options => {
      const browser = await launch(options);
      const newContext = browser.newContext.bind(browser);
      const newPage = browser.newPage.bind(browser);
      browser.newContext = async (...args) => patchContext(await newContext(...args));
      browser.newPage = async (...args) => patchPage(await newPage(...args));
      return browser;
    };
  }
}

/** Open a view like a user would: tab bar first, phone "More" sheet when the tab lives there. */
export async function openView(page, view) {
  const tab = page.locator(`.main-nav > .nav-item[data-view="${view}"]`);
  // The tab bar is rendered by React after the document loads; decide tab vs "More" only once it exists.
  await tab.waitFor({ state: "attached" });
  if (await tab.isVisible()) await tab.click();
  else {
    await page.click(".main-nav > .nav-more");
    await page.click(`.nav-more-sheet [data-go="${view}"]`);
  }
}
