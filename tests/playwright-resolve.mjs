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

/** Open a view like a user would: tab bar first, phone "More" sheet when the tab lives there. */
export async function openView(page, view) {
  const tab = page.locator(`.main-nav > .nav-item[data-view="${view}"]`);
  if (await tab.isVisible()) await tab.click();
  else {
    await page.click(".main-nav > .nav-more");
    await page.click(`.nav-more-sheet [data-go="${view}"]`);
  }
}
