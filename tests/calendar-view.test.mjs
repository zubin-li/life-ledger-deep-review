import { appSource, renderedIndex, uiSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = renderedIndex();
const css = readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");
const app = appSource();

test("month calendar switches between mood and completion heatmap", () => {
  assert.match(html, /id="calendarViewSwitch"/);
  assert.match(html, /data-calendar-view="mood"/);
  assert.match(html, /data-calendar-view="heatmap"/);
  assert.match(app, /CALENDAR_VIEW_KEY = "life-ledger-calendar-view"/);
  assert.match(app, /function setCalendarViewMode\(mode\)/);
  assert.match(app, /function calendarHeatLevel\(progress\)/);
  assert.match(uiSource(), /className="calendar-grid" id=\{id\} data-mode=\{model \? (?:pageState\.)?calendarViewMode/);
});

test("calendar removes per-habit dots and uses icon-backed mood colors", () => {
  const calendarRenderer = uiSource().match(/function DayCell\(\{([\s\S]*?)\n\}\n/);
  assert.ok(calendarRenderer, "calendar renderer is missing");
  assert.doesNotMatch(calendarRenderer[1], /class="day-status"/);
  assert.doesNotMatch(calendarRenderer[1], /scheduleColors/);
  assert.match(calendarRenderer[1], /className="day-photo-marker"/);
  assert.match(calendarRenderer[1], /className="day-reason-marker"/);
  assert.match(calendarRenderer[1], /className="day-calendar-status"[\s\S]*?<svg/);
  assert.match(app, /平静: '<path d="M20 4C10\.4 4\.5/);
  assert.match(app, /moodCalendarIcons/);
  assert.match(css, /\.calendar-grid\[data-mode="mood"\] \.calendar-day\.mood-low/);
  assert.match(css, /\.calendar-grid\[data-mode="mood"\] \.calendar-day\.mood-calm/);
  assert.match(css, /\.calendar-grid\[data-mode="mood"\] \.calendar-day\.mood-good/);
  assert.match(css, /\.calendar-grid\[data-mode="heatmap"\] \.calendar-day\.heat-4/);
});

test("mood choices keep the positive-to-low visual order", () => {
  for (const id of ["quickMood", "drawerMood"]) {
    const block = html.match(new RegExp(`id="${id}"[\\s\\S]*?<\\/div>`));
    assert.ok(block, `${id} is missing`);
    assert.ok(block[0].indexOf('data-mood="很好"') < block[0].indexOf('data-mood="平静"'));
    assert.ok(block[0].indexOf('data-mood="平静"') < block[0].indexOf('data-mood="低落"'));
  }
});

test("calendar visualization controls remain touch friendly on mobile", () => {
  assert.match(css, /\.calendar-view-switch button\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.calendar-controls\s*\{[^}]*width:\s*100%;[^}]*justify-content:\s*space-between;/);
});
