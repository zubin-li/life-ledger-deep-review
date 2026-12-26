// Removing a habit and undoing it (core/habits.js), and the toast's single-use action (ui/toast-store.js).
// The full delete → Undo flow in the page is tests/habit-delete-undo.browser.test.mjs.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deletionSnapshot, moveHabit, removeHabit, restoreHabit } from "../core/habits.js";
import { toast, showToast, dismissToast, runToastAction } from "../ui/toast-store.js";

const css = readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");

function sample() {
  return {
    habits: [
      { id: "h1", name: "Walk" },
      { id: "h2", name: "Deep Reading", versions: [{ effectiveDate: "2026-10-01" }, { effectiveDate: "2026-10-03", note: "Essays" }] },
      { id: "h3", name: "Stretch" },
    ],
    logs: {
      "2026-10-01": { completed: ["h2", "h1", "h3"], note: "Day 1 note" },
      "2026-10-02": { completed: ["h1", "h2", "h3"] },
      "2026-10-03": { completed: ["h3", "h1", "h2"], moodReason: "Tired" },
      "2026-10-04": { completed: ["h2"] },
      "2026-10-05": { completed: ["h1", "h3"] },
    },
  };
}

test("removing a habit drops it and every tick; restoring puts it back at its index with each day's order", () => {
  const state = sample();
  const original = structuredClone(state);
  const snapshot = deletionSnapshot(state, "h2");
  assert.equal(snapshot.index, 1);
  assert.equal(snapshot.logs.length, 4);
  removeHabit(state, "h2");
  assert.deepEqual(state.habits.map(h => h.id), ["h1", "h3"]);
  assert.deepEqual(state.logs["2026-10-03"].completed, ["h3", "h1"]);
  assert.deepEqual(state.logs["2026-10-04"].completed, []);
  const habit = restoreHabit(state, snapshot);
  assert.equal(habit.id, "h2");
  assert.deepEqual(state, original);
  assert.equal(deletionSnapshot(state, "missing"), null);
});

test("restore copes with the first/last position, a re-added habit and a day that no longer exists", () => {
  const state = sample();
  const first = deletionSnapshot(state, "h1");
  removeHabit(state, "h1");
  restoreHabit(state, first);
  assert.deepEqual(state.habits.map(h => h.id), ["h1", "h2", "h3"]);
  const last = deletionSnapshot(state, "h3");
  removeHabit(state, "h3");
  state.habits.push({ id: "h3", name: "re-added" });
  delete state.logs["2026-10-05"];
  restoreHabit(state, last);
  assert.deepEqual(state.habits.map(h => h.id), ["h1", "h2", "h3"]);
  assert.equal(state.habits[2].name, "Stretch");
  assert.deepEqual(state.logs["2026-10-05"], { completed: ["h1", "h3"], mood: null, note: "" });
});

test("moving a habit swaps it with its neighbour and stops at either end", () => {
  const state = sample();
  assert.equal(moveHabit(state, "h1", -1), false);
  assert.equal(moveHabit(state, "h1", 1), true);
  assert.deepEqual(state.habits.map(h => h.id), ["h2", "h1", "h3"]);
  assert.equal(moveHabit(state, "h3", 1), false);
  assert.equal(moveHabit(state, "missing", 1), false);
});

test("toast action runs at most once and is dropped on timeout or when another toast replaces it", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    let runs = 0;
    showToast("Habit deleted", { actionLabel: "Undo", onAction: () => { runs++; } });
    assert.deepEqual({ ...toast.getSnapshot(), serial: 0 }, { message: "Habit deleted", show: true, actionLabel: "Undo", serial: 0 });
    assert.equal(runToastAction(), true);
    assert.equal(runToastAction(), false);
    assert.equal(runs, 1);
    assert.equal(toast.getSnapshot().show, false);

    showToast("Second delete", { actionLabel: "Undo", onAction: () => { runs++; } });
    mock.timers.tick(4499);
    assert.equal(toast.getSnapshot().show, true);
    mock.timers.tick(1);
    assert.equal(toast.getSnapshot().show, false);
    assert.equal(runToastAction(), false);

    showToast("Third delete", { actionLabel: "Undo", onAction: () => { runs++; } });
    showToast("Saved");
    assert.equal(toast.getSnapshot().actionLabel, "");
    assert.equal(runToastAction(), false);
    mock.timers.tick(1599);
    assert.equal(toast.getSnapshot().show, true, "an ordinary toast stays 1.6 s");
    mock.timers.tick(1);
    assert.equal(toast.getSnapshot().show, false);
    assert.equal(runs, 1);
    dismissToast();
  } finally {
    mock.timers.reset();
  }
});

test("toast button styles exist", () => {
  assert.match(css, /\.toast\.show\.has-action,\s*\.toast\.show \.toast-action\s*\{\s*pointer-events:\s*auto;\s*\}/);
  assert.match(css, /html\[data-theme="dark"\] \.toast \.toast-action/);
});
