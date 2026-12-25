import { renderedIndex, uiSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const index = renderedIndex();
const widgets = readFileSync(new URL("../public/today-widgets.js", import.meta.url), "utf8");

const today = index.slice(index.indexOf('id="todayView"'), index.indexOf('id="weekView"'));

function nestedButton(html) {
  let depth = 0;
  for (const tag of html.matchAll(/<\/?button\b[^>]*>/gi)) {
    const raw = tag[0];
    if (raw.startsWith("</")) {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth > 0) return raw;
    if (!/\/>\s*$/.test(raw)) depth += 1;
  }
  return "";
}

function sliceBetween(html, startMark, endMark) {
  const start = html.indexOf(startMark);
  const end = endMark ? html.indexOf(endMark, start + startMark.length) : html.length;
  assert.ok(start >= 0, startMark);
  return html.slice(start, end < 0 ? html.length : end);
}

function hits(html) {
  return [...html.matchAll(/<button\b[^>]*class="[^"]*\btc-card-hit\b[^>]*>/gi)];
}

test("actionable Today cards render one hit with a name and no nested buttons", () => {
  assert.equal(nestedButton(today), "", "Today view nests a button");

  const regions = {
    hero: sliceBetween(today, 'class="hero-card"', 'class="mood-card"'),
    mood: sliceBetween(today, 'class="mood-card"', 'class="section-heading habits-heading"'),
    foundations: sliceBetween(today, 'class="section-heading habits-heading"', 'data-card='),
  };
  assert.equal(hits(regions.hero).length, 0);
  for (const name of ["mood", "foundations"]) {
    const found = hits(regions[name]);
    assert.equal(found.length, 1, name);
    assert.match(found[0][0], /aria-label="[^"]+"/, name);
    assert.equal(nestedButton(regions[name]), "", name);
  }

  // Extra cards (ui/views/TodayWidgetShells.jsx): tappable ones carry one hit; today-widgets.js names it.
  const card = id => sliceBetween(today, `data-module="${id}"`, "data-module=");
  for (const id of ["weather", "rhythm", "focus", "spending"]) {
    assert.equal(hits(card(id)).length, 1, id);
    assert.equal(nestedButton(card(id)), "", id);
  }
  for (const id of ["heatmap", "photos", "freq"]) assert.equal(hits(card(id)).length, 0, id);
  assert.match(widgets, /\.tc-card-hit"\)\?\.setAttribute\("aria-label", t\(id\)\)/);

  assert.match(uiSource(), /id="moodCardHit" onClick=\{openDay\}/);
  assert.match(uiSource(), /id="foundationsCardHit"[^>]*\n\s*onClick=\{\(\) => \{ if \(!editing\(\)\) switchToView\("habits"\)/);
  assert.match(widgets, /wireHit\(cards\.focus,/);
  assert.match(widgets, /setDailyToolPage\("focus"\)/);
  assert.doesNotMatch(widgets, /wireHit\(cards\.focus[\s\S]{0,180}handleFocusQuickPrimary/);
  assert.match(widgets, /wireHit\(cards\.spending, openTodayLedgerSheet\)/);
  assert.match(widgets, /openSettings\("weather"\)/);
  assert.match(widgets, /switchToView\("review"\)/);
  assert.doesNotMatch(index, /data-open-settings/);
  assert.doesNotMatch(widgets, /tw-set-city|tw-spend-add/);
});
