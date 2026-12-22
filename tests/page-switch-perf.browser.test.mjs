import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPlaywright, playwrightRoot } from './playwright-resolve.mjs';

// Hermes baseline, three fresh demo pages at 4x CPU, click + double-rAF + 600ms:
// Review style 40–42/layout 34–36; Money style 22–26/layout 9–10.
// Measured by Hermes 2026-12-22 (demo, 4x, click..+600 ms incl. animation frames, so runs vary):
// Review before S6 style 40-42 / layout 34-36, after 14-30 / 14-30. Money 21-26 / 8-10 (unchanged; guard only).
// Budgets sit between: the old forced-layout pattern coming back fails, animation-frame noise passes.
const REVIEW_STYLE_BUDGET = 33;
const REVIEW_LAYOUT_BUDGET = 32;
const MONEY_STYLE_BUDGET = 28;
const MONEY_LAYOUT_BUDGET = 12;
const RUNS = 3;
const CPU_RATE = 4;
const SETTLE_MS = 600;
const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = 5326;

// Written in Codex; only Hermes/CI may launch it. No browser profiling in Codex.
test('first demo switches stay within style/layout budgets (4x CPU)', { skip: !hasPlaywright }, async t => {
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: join(repo, 'public'), stdio: 'ignore',
  });
  let browser;
  try {
    await new Promise(resolve => setTimeout(resolve, 400));
    const { chromium } = await import(join(playwrightRoot, 'index.mjs'));
    browser = await chromium.launch({ headless: true });
    for (const [view, styleBudget, layoutBudget] of [
      ['review', REVIEW_STYLE_BUDGET, REVIEW_LAYOUT_BUDGET],
      ['ledger', MONEY_STYLE_BUDGET, MONEY_LAYOUT_BUDGET],
    ]) {
      for (let run = 1; run <= RUNS; run++) {
        const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        try {
          await page.addInitScript(() => localStorage.setItem('life-ledger-demo-dismissed-v1', '1'));
          await page.goto(`http://127.0.0.1:${port}/index.html?mode=local&local-preview=demo-showcase-v1`, { waitUntil: 'networkidle' });
          await page.waitForTimeout(2500);
          assert.equal(await page.locator('#todayView').evaluate(el => el.classList.contains('active')), true);
          const cdp = await page.context().newCDPSession(page);
          await cdp.send('Performance.enable');
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
          const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
          const before = await metrics();
          const start = Date.now();
          await page.evaluate(async target => {
            document.querySelector(`[data-view="${target}"]`).click();
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          }, view);
          const switchMs = Date.now() - start;
          await page.waitForTimeout(SETTLE_MS);
          const after = await metrics();
          assert.equal(await page.locator(`#${view}View`).evaluate(el => el.classList.contains('active')), true);
          const style = after.RecalcStyleCount - before.RecalcStyleCount;
          const layout = after.LayoutCount - before.LayoutCount;
          const styleMs = Math.round((after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000);
          const sample = `${view} run ${run}: style=${style}, layout=${layout}, styleMs=${styleMs}, switchMs=${switchMs}`;
          t.diagnostic(sample);
          assert.ok(Number.isFinite(style) && Number.isFinite(layout), 'CDP metrics available');
          assert.ok(style <= styleBudget, `${sample}; style budget ${styleBudget}`);
          assert.ok(layout <= layoutBudget, `${sample}; layout budget ${layoutBudget}`);
        } finally { await page.close(); }
      }
    }
  } finally {
    await browser?.close();
    server.kill();
  }
});
