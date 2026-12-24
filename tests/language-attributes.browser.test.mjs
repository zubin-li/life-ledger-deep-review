// Translated attributes and texts in the real page: correct on an English start (the page mounts before the
// translation core; the fallback JSX text is partly Chinese) and after switching to German; no page errors.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot } from "./playwright-resolve.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = 5344;
const base = `http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`;

const pick = page => page.evaluate(() => {
  const a = (sel, attr = "aria-label") => document.querySelector(sel)?.getAttribute(attr);
  const text = sel => document.querySelector(sel)?.textContent;
  return {
    feed: a("#journalFeedPane"), prev: a("#journalPrevMonth"), carousel: a("#todayHabitCarousel"), nextPage: a("#nextHabitPage"),
    week: a("#previousWorkspaceWeek"), horizon: a("#goalHorizonSwitch"), tabLong: text('[data-goal-horizon="long"]'),
    goalInput: a("#weeklyGoalInput"), win7: text('[data-analytics-window="7"]'),
    period: a("#analyticsPeriod"), table: a(".habit-settings-table"), dayPlanClose: a(".close-day-plan"),
    cloudSend: text("#cloudbaseSendCode"), reminderSave: text("#saveReminderButton"),
  };
});

test("translated attributes follow the language from the first paint", { skip: !hasPlaywright }, async () => {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: join(repoRoot, "public"), stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 400));
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      localStorage.setItem("life-ledger-language", "en");
      localStorage.setItem("life-ledger-demo-dismissed-v1", "1");
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => globalThis.LifeLedgerData?.read && typeof globalThis.LifeLedgerPage?.changeLanguage === "function");
    const expected = lang => page.evaluate(code => {
      const t = key => LifeLedgerCore.i18n.translate(code, key);
      const L = (zh, en, de) => (code === "zh" ? zh : code === "de" ? de : en);
      return {
        feed: L("时间轴", "Timeline", "Zeitleiste"), prev: t("calendar.prev"), carousel: t("foundations.carousel"), nextPage: t("foundations.nextPage"),
        week: t("week.previous"), horizon: L("目标周期", "Goal horizon", "Zielhorizont"), tabLong: t("longTerm.tabLong"),
        goalInput: L("添加本周目标", "Add weekly goal", "Wochenziel hinzufügen"), win7: t("review.window7"),
        period: t("review.windowAria"), table: L("习惯列表", "Habits", "Gewohnheiten"), dayPlanClose: t("dayPlan.close"),
        cloudSend: t("cloudbase.send"), reminderSave: t("reminder.save"),
      };
    }, lang);
    await page.waitForFunction(() => document.querySelector("#journalPrevMonth")?.getAttribute("aria-label") !== "上个月");
    assert.deepEqual(await pick(page), await expected("en"));
    await page.evaluate(() => LifeLedgerPage.changeLanguage("de"));
    await page.waitForFunction(() => document.querySelector("#journalFeedPane")?.getAttribute("aria-label") === "Zeitleiste");
    assert.deepEqual(await pick(page), await expected("de"));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
});
