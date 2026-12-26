// Every page × light/dark × web/Mac/phone, plus dialogs, sheets and edit modes,
// on the public demo workspace at a fixed date. Pass = the look is unchanged.
import { readFileSync } from "node:fs";
import { test, expect } from "playwright/test";

const SHELL_JS = readFileSync(new URL("../../desktop/mac/shell.js", import.meta.url), "utf8");
const SHELL_CSS = readFileSync(new URL("../../desktop/mac/shell.css", import.meta.url), "utf8");
const VIEWS = ["today", "week", "timeline", "review", "ledger", "habits", "longrange"];
const SHELLS = { web: { width: 1440, height: 900 }, mac: { width: 1280, height: 820 }, phone: { width: 390, height: 844 } };
const DIALOGS = ["settingsDialog", "habitDialog", "dayPlanDialog", "focusDialog", "profileDialog", "exportDialog", "moodReasonDialog"];

async function open(browser, { shell, scheme, view }) {
  const phone = shell === "phone";
  const context = await browser.newContext({
    viewport: SHELLS[shell], colorScheme: scheme, reducedMotion: "reduce", locale: "zh-CN", timezoneId: "Europe/Berlin",
    ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}),
  });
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
  await page.waitForFunction(() => typeof globalThis.LifeLedgerPage?.switchToView === "function" && document.querySelector("#todayHabits .habit-card"));
  await page.evaluate(v => LifeLedgerPage.switchToView(v), view);
  await page.waitForTimeout(1200); // late-rendering pages (timeline feed, charts) settle
  return { context, page };
}

for (const shell of Object.keys(SHELLS)) {
  for (const scheme of ["light", "dark"]) {
    for (const view of VIEWS) {
      test(`${shell}-${scheme}-${view}`, async ({ browser }) => {
        const { context, page } = await open(browser, { shell, scheme, view });
        await expect(page).toHaveScreenshot(`${shell}-${scheme}-${view}.png`, { fullPage: true });
        await context.close();
      });
    }
  }
}

// Overlays: viewport shots (they float over the page), web shell, light + dark.
for (const scheme of ["light", "dark"]) {
  for (const id of DIALOGS) {
    test(`web-${scheme}-dialog-${id}`, async ({ browser }) => {
      const { context, page } = await open(browser, { shell: "web", scheme, view: "today" });
      await page.evaluate(id => document.getElementById(id).showModal(), id);
      await page.waitForTimeout(400);
      await expect(page).toHaveScreenshot(`web-${scheme}-dialog-${id}.png`);
      await context.close();
    });
  }
  test(`web-${scheme}-today-edit`, async ({ browser }) => {
    const { context, page } = await open(browser, { shell: "web", scheme, view: "today" });
    await page.click("#tcEditToggle");
    await page.waitForSelector("#todayView.tc-editing");
    await page.waitForTimeout(400);
    await expect(page).toHaveScreenshot(`web-${scheme}-today-edit.png`, { fullPage: true });
    await context.close();
  });
  test(`web-${scheme}-money-entry`, async ({ browser }) => {
    const { context, page } = await open(browser, { shell: "web", scheme, view: "ledger" });
    await page.click("#ledgerView [data-money-add]");
    await page.waitForTimeout(500);
    await expect(page).toHaveScreenshot(`web-${scheme}-money-entry.png`);
    await context.close();
  });
}
