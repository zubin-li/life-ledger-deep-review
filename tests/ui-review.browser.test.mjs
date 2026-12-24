// Review page, monthly reflection (React island, ui/review.jsx). Shares ui/reflection.jsx with the week editor.
import { spawn } from "node:child_process";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { hasPlaywright, playwrightRoot, openView } from "./playwright-resolve.mjs";

const port = 5317;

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

test("monthly reflection: saves each keystroke, survives re-render while typing, adopts sync on blur", { skip: !hasPlaywright, timeout: 60000 }, () => withPage(async page => {
  await openView(page, "review");
  const box = page.locator("#reviewText");
  assert.equal(await page.locator("#reviewReflectionEmptyHint").isVisible(), true, "empty month shows the hint");
  await page.locator("#reviewReflectionEmptyWrite").click();
  await page.waitForFunction(() => document.activeElement?.id === "reviewText");
  await page.keyboard.type("Local");
  assert.equal(await page.evaluate(() => LifeLedgerData.read().reviews[LifeLedgerPage.monthKey(LifeLedgerPage.page.cursor)]), "Local", "each keystroke is saved");
  await page.evaluate(() => { LifeLedgerData.read().reviews[LifeLedgerPage.monthKey(LifeLedgerPage.page.cursor)] = "Remote newer"; LifeLedgerPage.renderReview(); });
  assert.equal(await box.inputValue(), "Local", "a render while typing does not replace the text");
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForTimeout(100);
  assert.equal(await box.inputValue(), "Remote newer", "after blur the field shows what is saved");
  assert.equal(await page.locator("#reviewReflectionEmptyHint").count(), 0, "hint gone once there is text");
}));

test("monthly reflection: month switch shows that month; IME text never lands in the other month", { skip: !hasPlaywright, timeout: 60000 }, () => withPage(async page => {
  await openView(page, "review");
  const keys = await page.evaluate(() => {
    const now = LifeLedgerPage.monthKey(LifeLedgerPage.page.cursor);
    const prev = LifeLedgerPage.monthKey(new Date(LifeLedgerPage.page.cursor.getFullYear(), LifeLedgerPage.page.cursor.getMonth() - 1, 15, 12));
    LifeLedgerData.read().reviews[prev] = "Last month text"; LifeLedgerData.save(); LifeLedgerPage.renderReview();
    return { now, prev };
  });
  const box = page.locator("#reviewText");
  await box.focus();
  // Composition starts in this month, the month switches (Mac menu shortcut keeps focus), then the IME commits.
  // Synthetic events: CDP's IME emulation drops the composition when the value is replaced.
  await page.evaluate(() => document.activeElement.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "" })));
  await page.evaluate(() => { LifeLedgerPage.page.cursor.setDate(15); LifeLedgerPage.page.cursor.setMonth(LifeLedgerPage.page.cursor.getMonth() - 1); LifeLedgerPage.renderAll(); });
  await page.evaluate(() => {
    const field = document.activeElement;
    field.value += "你";
    field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "你" }));
  });
  await page.waitForTimeout(100);
  const saved = await page.evaluate(k => ({ now: LifeLedgerData.read().reviews[k.now] || "", prev: LifeLedgerData.read().reviews[k.prev] }), keys);
  assert.equal(saved.prev, "Last month text", "composition from the other month is not written here");
  assert.equal(saved.now, "", "nor into the month it started in");
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForTimeout(100);
  assert.equal(await box.inputValue(), "Last month text");
  assert.match(await page.locator("#reviewNarrativeTitle").textContent(), /\S/);
}));
