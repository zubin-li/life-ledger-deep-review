import { appSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { gzipSync } from "node:zlib";
import vm from "node:vm";
import { createStore, orderedTodayHabits, shallowEqual } from "../ui/store.js";
import { buildUI, buildCharts } from "../scripts/build-ui.mjs";

const app = appSource();

test("external store caches immutable projections, deduplicates save/render and unsubscribes", () => {
  const state = { completed: [] };
  const store = createStore(() => ({ completed: [...state.completed] }), (a, b) => shallowEqual(a.completed, b.completed));
  const before = store.getSnapshot();
  let calls = 0;
  const unsubscribe = store.subscribe(() => calls++);
  store.notify();
  assert.equal(store.getSnapshot(), before);
  state.completed.push("read");
  store.notify(); store.notify();
  assert.equal(calls, 1);
  assert.deepEqual(before.completed, []);
  assert.deepEqual(store.getSnapshot().completed, ["read"]);
  unsubscribe();
  state.completed.push("walk"); store.notify();
  assert.equal(calls, 1);
});

test("habit toggle publishes completion order, undo, inactive IDs and future locking", () => {
  const habits = ["read", "walk", "write", "sleep", "move"].map(id => ({ id }));
  const state = { logs: { today: { completed: [] } } };
  const store = createStore(() => ({ completed: [...state.logs.today.completed] }), (a, b) => shallowEqual(a.completed, b.completed));
  let calls = 0;
  store.subscribe(() => calls++);
  const context = {
    state, isFutureDate: date => date === "future", getLog: date => state.logs[date],
    activeHabits: () => habits, countsTowardDaily: () => true,
    updateData: change => { change(state); store.notify(); }, renderAll: store.notify,
    document: { querySelector: () => null }, CSS: { escape: id => id }, matchMedia: () => ({ matches: true }),
    $: () => ({ classList: { contains: () => false } }),
    showCelebration() {}, showToast() {}, tr: key => key,
  };
  vm.createContext(context);
  const actions = readFileSync(new URL("../ui/today-actions.js", import.meta.url), "utf8").replace(/^export /gm, "");
  vm.runInContext(`const reducedMotion = () => true, drawerOpen = () => false;\n${actions.slice(actions.indexOf("function toggleHabit("), actions.indexOf("function pulseMoodButton("))}`, context);
  const order = () => orderedTodayHabits(habits, store.getSnapshot().completed).map(h => h.id);
  context.toggleHabit("today", "read");
  assert.deepEqual(order(), ["walk", "write", "sleep", "move", "read"]);
  context.toggleHabit("today", "walk");
  assert.deepEqual(order(), ["write", "sleep", "move", "read", "walk"]);
  context.toggleHabit("today", "read");
  assert.deepEqual(order(), ["read", "write", "sleep", "move", "walk"]);
  context.toggleHabit("future", "read");
  assert.equal(calls, 3);
  assert.deepEqual(orderedTodayHabits(habits, ["deleted", "walk"]).map(h => h.id), order());
});

// The page code that was public/app.js is in the UI bundle now (ui/app/), so the budget covers all of it: React 19 DOM (~65 KB gz) + Motion (~45 KB gz) + the pages. Measured 2026-12-23: 264.3 KiB
// (app.js 113.4 + UI 150.9) before the review/journal moves, 264.0 KiB after. It must not grow.
// 2026-12-25: classic page scripts keep moving into the bundle (Today cards), which moves bytes rather than adding
// them, so the budget is the bundle plus the classic scripts index.html still loads (the data core aside).
// Measured 2026-12-25: 474.4 KiB before the habit/tool cards moved, 473.2 KiB after. It must not grow.
const BUDGET = 474;
test("checked-in UI bundle is byte-identical to rebuild; bundle + classic page scripts within budget", async () => {
  const files = (await buildUI()).outputFiles;
  assert.deepEqual((await readdir(new URL("../public/ui/", import.meta.url))).sort(), files.map(f => basename(f.path)).sort());
  let gzipBytes = 0;
  for (const file of files) {
    // Not deepEqual: on a stale bundle it works out the whole difference, which took many gigabytes.
    assert.ok((await readFile(file.path)).equals(file.contents), `${basename(file.path)} is stale; run npm run build:ui`);
    gzipBytes += gzipSync(file.contents).length;
  }
  const page = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  let classic = 0;
  for (const [, src] of page.matchAll(/<script[^>]*src="\.\/([^"?]+)/g)) {
    if (src !== "core.js") classic += gzipSync(await readFile(new URL(`../public/${src}`, import.meta.url))).length;
  }
  console.log(`UI bundle ${gzipBytes} + classic scripts ${classic} gzip`);
  assert.ok(gzipBytes + classic <= BUDGET * 1024, `UI bundle ${gzipBytes} + classic scripts ${classic} gzip exceeds ${BUDGET} KiB`);
});

// Money donuts only: pie + tooltip + graphic + canvas. Full ECharts was 336 KB gz; measured 157 KB gz 2026-12-22.
test("checked-in chart bundle is byte-identical to rebuild and within 165 KiB gzip", async () => {
  const [file] = (await buildCharts()).outputFiles;
  assert.ok((await readFile(file.path)).equals(file.contents), "echarts.lite.js is stale; run npm run build:ui");
  assert.ok(gzipSync(file.contents).length <= 165 * 1024, `chart bundle gzip ${gzipSync(file.contents).length} exceeds 165 KiB`);
});

test("habit path keeps legacy ownership notifications and removes snapshot animation", () => {
  assert.match(readFileSync(new URL("../ui/data-bridge.js", import.meta.url), "utf8"), /store\.subscribe\(\(\) => globalThis\.LifeLedgerUI\?\.notify\(\)\);/);
  assert.match(app.slice(app.indexOf("function renderAll("), app.indexOf("const motionSurfaceSelector")), /LifeLedgerUI\?\.notify/);
  assert.doesNotMatch(app, /startViewTransition|function habitCard\(|function renderHabitCarousel\(/);
});
