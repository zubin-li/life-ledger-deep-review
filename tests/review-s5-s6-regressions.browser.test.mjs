// Regressions found by the Gemini review of S5/S6 (2026-12-22). Each case failed before the fix.
import { spawn } from "node:child_process";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const port = 5313;

async function withPage(run) {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: new URL("../public", import.meta.url), stdio: "ignore" });
  const { chromium } = await import(join(playwrightRoot, "index.mjs"));
  let browser;
  try {
    await new Promise(resolve => setTimeout(resolve, 400));
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`http://127.0.0.1:${port}/index.html?mode=local`);
    await run(page);
  } finally { await browser?.close(); server.kill("SIGTERM"); }
}

test("clearing an existing week reflection keeps the editor and focus", { skip: !hasPlaywright, timeout: 60000 }, () => withPage(async page => {
  await openView(page, "week");
  await page.evaluate(() => { LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek] = "Old fictional text"; LifeLedgerData.save(); });
  await page.reload();
  await openView(page, "week");
  const box = page.locator("#weeklyOutputText");
  await box.click();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+A" : "Control+A");
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(300);
  assert.equal(await box.isVisible(), true, "editor hidden after clearing the text");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "weeklyOutputText", "focus lost after clearing");
  await page.keyboard.type("New");
  assert.equal(await page.evaluate(() => LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek]), "New");
}));

test("a sync landing while typing does not replace the text being typed", { skip: !hasPlaywright, timeout: 60000 }, () => withPage(async page => {
  await openView(page, "week");
  if (await page.locator("#weekEmptyStartReview").isVisible()) await page.locator("#weekEmptyStartReview").click();
  const box = page.locator("#weeklyOutputText");
  await box.click();
  await page.keyboard.type("Typing now");
  await page.evaluate(() => { LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek] = "Remote copy"; LifeLedgerPage.renderWeeklyWorkspace(); });
  await page.waitForTimeout(200);
  assert.equal(await box.inputValue(), "Typing now");
  await page.keyboard.type("!");
  // P0 M6-23: the typed text is never replaced, and the other device's text is kept too (it used to vanish).
  assert.equal(await page.evaluate(() => LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek]), "Remote copy\n\nTyping now!");
  assert.equal(await box.inputValue(), "Remote copy\n\nTyping now!");
}));


test("IME saves only committed text and survives an external snapshot", { skip: !hasPlaywright, timeout: 60000 }, () => withPage(async page => {
  await openView(page, "week");
  if (await page.locator("#weekEmptyStartReview").isVisible()) await page.locator("#weekEmptyStartReview").click();
  const box = page.locator("#weeklyOutputText");
  await box.focus();
  await box.fill("Base");
  await box.evaluate(el => {
    el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, 'Base拼');
    el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
  });
  assert.equal(await page.evaluate(() => LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek]), 'Base');
  await page.evaluate(() => { LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek] = 'Remote'; LifeLedgerPage.renderWeeklyWorkspace(); });
  await page.waitForTimeout(100);
  assert.equal(await box.inputValue(), 'Base拼');
  await box.evaluate(el => el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '拼' })));
  // P0 M6-23: committed IME text is saved whole and the snapshot that landed meanwhile is kept, not overwritten.
  assert.equal(await page.evaluate(() => LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek]), 'Remote\n\nBase拼');
}));

test("long reflection grows after mounting on a hidden view", { skip: !hasPlaywright, timeout: 60000 }, () => withPage(async page => {
  await page.evaluate(() => { LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek] = 'Fictional reflection\n'.repeat(60); LifeLedgerData.save(); });
  await page.reload();
  await openView(page, "week");
  await page.waitForTimeout(100);
  const box = await page.locator('#weeklyOutputText').evaluate(el => ({ grown: parseFloat(el.style.height) > 240, fits: el.clientHeight >= el.scrollHeight - 2, scrolls: getComputedStyle(el).overflowY === 'auto' }));
  assert.equal(box.grown, true, "auto-grow ran after mounting hidden");
  // Desktop workspace caps the card height; long text must then scroll, never be clipped.
  assert.equal(box.fits || box.scrolls, true, "long reflection clipped without scrolling");
}));

test("typing works and the empty CTA still opens the editor after repeated week renders", { skip: !hasPlaywright, timeout: 60000 }, () => withPage(async page => {
  await openView(page, "week");
  if (await page.locator("#weekEmptyStartReview").isVisible()) await page.locator("#weekEmptyStartReview").click();
  await page.locator('#weeklyOutputText').fill('Several fictional keystrokes');
  // The empty card's button is a React onClick now (no wiring to repeat); renders must leave one working button.
  await page.locator("#nextWorkspaceWeek").click();
  await page.evaluate(() => { LifeLedgerPage.renderWeeklyWorkspace(); LifeLedgerPage.renderWeeklyWorkspace(); });
  assert.equal(await page.locator("#weekEmptyStartReview").count(), 1);
  await page.locator("#weekEmptyStartReview").click();
  await page.waitForTimeout(150);
  assert.equal(await page.locator("#weeklyOutputText").isVisible(), true);
  assert.equal(await page.locator("#weekEmptyStartReview").isVisible(), false);
}));

// ChatGPT review of S7/S8 (2026-12-22): a sync landing while typing must show up once editing ends,
// and a sync that fills an empty week must reveal the editor.
test("sync that landed while typing is shown after blur; sync filling an empty week shows the editor", { skip: !hasPlaywright, timeout: 60000 }, () => withPage(async page => {
  await openView(page, "week");
  if (await page.locator("#weekEmptyStartReview").isVisible()) await page.locator("#weekEmptyStartReview").click();
  const box = page.locator("#weeklyOutputText");
  await box.click();
  await page.keyboard.type("Local");
  await page.evaluate(() => { LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek] = "Remote newer"; LifeLedgerPage.renderWeeklyWorkspace(); });
  assert.equal(await box.inputValue(), "Local", "typing is not replaced");
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForTimeout(100);
  assert.equal(await box.inputValue(), "Remote newer", "after blur the field shows what is saved");

  await page.locator("#nextWorkspaceWeek").click();
  await page.locator("#nextWorkspaceWeek").click();
  await page.waitForTimeout(150);
  assert.equal(await box.isVisible(), false, "an empty week shows the empty card");
  await page.evaluate(() => { LifeLedgerData.read().weeklyOutputs[LifeLedgerPage.page.selectedWorkspaceWeek] = "Synced from phone"; LifeLedgerPage.renderWeeklyWorkspace(); });
  await page.waitForTimeout(150);
  assert.equal(await box.isVisible(), true, "synced text reveals the editor");
  assert.equal(await box.inputValue(), "Synced from phone");
}));

// Gemini review of S7/S8 (2026-12-22): on an empty week, focus leaving the field must not hide the card,
// or the Dictate / Timeline buttons inside it lose their click.
test("empty week: leaving the field keeps the editor and its buttons clickable", { skip: !hasPlaywright, timeout: 60000 }, () => withPage(async page => {
  await openView(page, "week");
  await page.locator("#nextWorkspaceWeek").click();
  await page.locator("#nextWorkspaceWeek").click();
  await page.locator("#nextWorkspaceWeek").click();
  await page.locator("#weekEmptyStartReview").click();
  const box = page.locator("#weeklyOutputText");
  await box.focus();
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForTimeout(150);
  assert.equal(await box.isVisible(), true, "editor stays open after blur");
  assert.equal(await page.locator("#weekArchiveLink").isVisible(), true, "timeline link still clickable");
}));
