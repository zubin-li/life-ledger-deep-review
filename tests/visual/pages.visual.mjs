// Every page × light/dark × web/Mac shell, on the public demo workspace at a fixed date.
import { readFileSync } from "node:fs";
import { test, expect } from "playwright/test";

const SHELL_JS = readFileSync(new URL("../../desktop/mac/shell.js", import.meta.url), "utf8");
const SHELL_CSS = readFileSync(new URL("../../desktop/mac/shell.css", import.meta.url), "utf8");
const VIEWS = ["today", "week", "timeline", "review", "ledger", "habits", "longrange"];
const SHELLS = { web: { width: 1440, height: 900 }, mac: { width: 1280, height: 820 } };

for (const [shell, viewport] of Object.entries(SHELLS)) {
  for (const scheme of ["light", "dark"]) {
    for (const view of VIEWS) {
      test(`${shell}-${scheme}-${view}`, async ({ browser }) => {
        const context = await browser.newContext({ viewport, colorScheme: scheme, reducedMotion: "reduce", locale: "zh-CN", timezoneId: "Europe/Berlin" });
        const page = await context.newPage();
        await page.clock.setFixedTime(new Date("2026-12-11T10:00:00+01:00"));
        await page.route(/\/api\/|open-meteo|googleapis/, route => route.fulfill({ status: 404, body: "" }));
        await context.addInitScript(() => {
          localStorage.setItem("life-ledger-demo-workspace-dismissed", "1");
          localStorage.setItem("life-ledger-ledger-onboarding-dismissed", "1");
        });
        if (shell === "mac") {
          await context.addInitScript(({ js, css }) => {
            window.__TAURI__ = {
              core: { invoke: async () => null }, event: { listen: async () => () => {} },
              window: { getCurrentWindow: () => ({ show: async () => {}, isFullscreen: async () => false }) },
              app: { getVersion: async () => "3.1.0" },
            };
            new Function(js)();
            document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = css; document.head.append(s); });
          }, { js: SHELL_JS, css: SHELL_CSS });
        }
        await page.goto("/index.html?mode=local&local-preview=demo-showcase-v1");
        await page.waitForFunction(() => typeof switchToView === "function" && document.querySelector("#todayHabits .habit-card"));
        await page.evaluate(v => switchToView(v), view);
        await page.waitForTimeout(1200); // late-rendering pages (timeline feed, charts) settle
        await expect(page).toHaveScreenshot(`${shell}-${scheme}-${view}.png`, { fullPage: true });
        await context.close();
      });
    }
  }
}
