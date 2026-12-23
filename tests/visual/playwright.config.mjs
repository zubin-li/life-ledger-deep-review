// Look-freeze gate for the foundation rebuild: every page must still look like the frozen baseline.
// Local Mac only (fonts differ on Linux CI): baselines live in .hermes/visual-baseline (gitignored).
//   npx playwright test -c tests/visual                      # compare against the baseline
//   npx playwright test -c tests/visual --update-snapshots   # (re)take the baseline — only on the frozen version
import { defineConfig } from "playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.visual\.mjs$/,
  snapshotPathTemplate: "../../.hermes/visual-baseline/{arg}{ext}",
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: "disabled", caret: "hide" } },
  use: { browserName: "chromium", headless: true, baseURL: "http://127.0.0.1:5290" },
  webServer: { command: "python3 -m http.server 5290 --bind 127.0.0.1", cwd: "../../public", url: "http://127.0.0.1:5290/index.html", reuseExistingServer: false },
});
