import test from "node:test";
import assert from "node:assert/strict";
import { changed, enter } from "../ui/page-switch.js";

function fakeSection(animations) {
  const classes = new Set();
  return {
    classList: { contains: c => classes.has(c), add: c => classes.add(c), remove: c => classes.delete(c) },
    getAnimations: () => animations,
  };
}
const anim = (animationName, iterations = 1) => ({ animationName, finished: false, effect: { getTiming: () => ({ iterations }) }, finish() { this.finished = true; } });

test("an unchanged page skips its redraw and per-item replays; the card entrance and loops keep running", () => {
  const data = {};
  const bars = anim("rv-spark-grow"), cards = anim("pageCardIn"), loop = anim("pulse", Infinity);
  const section = fakeSection([bars, cards, loop]);
  assert.equal(enter(section, "review", () => data), null, "first visit redraws");
  assert.ok(section.classList.contains("is-entering"));
  const settle = enter(section, "review", () => data);
  assert.equal(typeof settle, "function", "revisit with the same inputs keeps the page");
  settle();
  assert.deepEqual([bars.finished, cards.finished, loop.finished], [true, false, false]);
});

test("any save or full render, or new data, makes the next visit redraw", () => {
  const section = fakeSection([]);
  let data = {};
  enter(section, "week", () => data);
  changed();
  assert.equal(enter(section, "week", () => data), null, "after a save");
  data = {};
  assert.equal(enter(section, "week", () => data), null, "after the state object was replaced (sync, import)");
  assert.equal(typeof enter(section, "week", () => data), "function");
  assert.equal(enter(null, "week"), null);
});
