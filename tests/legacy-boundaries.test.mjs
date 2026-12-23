// Foundation gates for the legacy app script (plan B, 2026-12-22). The old 12k-line public/app.js is now
// assembled from ui/legacy/NN-*.js. These are ratchets (syntactic budgets that may only go down), not a
// proof: an alias of `state` escapes the regex. New features are React components in ui/ that read and
// write data through LifeLedgerData (ui/legacy/07-data-save-cloud.js).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { buildLegacyApp } from "../scripts/build-ui.mjs";

const dir = new URL("../ui/legacy/", import.meta.url);
const files = readdirSync(dir).filter(name => name.endsWith(".js")).sort();
const source = name => readFileSync(new URL(name, dir), "utf8");

// Line counts at the split; their sum is the legacy ceiling. Lower a number when a file shrinks; never raise one.
const CEILING = {
  "01-config.js": 101, "02-i18n.js": 2095, "03-runtime.js": 140, "04-format-language.js": 430,
  "05-data-load-demo.js": 262, "06-data-sync-merge.js": 550, "07-data-save-cloud.js": 466,
  "08-google-calendar.js": 298, "09-habit-model.js": 64, "10-toast-undo.js": 197, "11-render-motion.js": 150,
  "12-goals-timeline.js": 185, "13-foundation-bridge.js": 105, "14-today.js": 557, "15-calendar-review.js": 386,
  "16-week-dates.js": 71, "17-habit-settings.js": 435, "18-backup.js": 942, "19-reminders.js": 102,
  "20-focus-timer.js": 285, "21-events.js": 556, "22-week-journal.js": 928, "23-review-insights.js": 1457,
  "24-inspector-journal.js": 467, "25-navigation-boot.js": 205, "26-profile-settings.js": 520,
};
const DATA_FILES = new Set(["05-data-load-demo.js", "06-data-sync-merge.js", "07-data-save-cloud.js"]);

// Direct writes into the shared state object (assignment, ++, array mutators, delete, Object.assign).
const STATE_WRITE = /\bstate(?:\.[A-Za-z_$][\w$]*|\[[^\]\n]+\])+\s*(?:=(?!=)|\+\+|--|[+\-*/|&]=|\?\?=|\|\|=)|\bstate(?:\.[A-Za-z_$][\w$]*|\[[^\]\n]+\])+\.(?:push|splice|unshift|pop|shift|sort|reverse)\(|\bdelete\s+state[.[]|\bstate\s*=(?!=)|Object\.assign\(state\b/g;
// Outside the data files: per-file count at the split; only goes down (use LifeLedgerData.update instead).
const STATE_WRITES_OUTSIDE_DATA = {
  "03-runtime.js": 1, "04-format-language.js": 2, "10-toast-undo.js": 5, "12-goals-timeline.js": 2,
  "14-today.js": 4, "17-habit-settings.js": 4, "18-backup.js": 7, "20-focus-timer.js": 4,
  "21-events.js": 4, "22-week-journal.js": 3, "24-inspector-journal.js": 2, "26-profile-settings.js": 7,
};
// Persistence and cloud I/O belong to the data files (the one existing exception: mode switch clears storage).
const IO = /\bstateStorage\.(?:setItem|removeItem)\(\s*STORAGE_KEY|\bfetch\(\s*(?:CLOUD_API|cloudApiWithParts\()/g;
const IO_OUTSIDE_DATA = { "26-profile-settings.js": 1 };

test("public/app.js is exactly the ordered concatenation of ui/legacy (run npm run build:ui)", async () => {
  assert.equal(readFileSync(new URL("../public/app.js", import.meta.url), "utf8"), await buildLegacyApp());
});

test("no new legacy files; legacy code in total only shrinks", () => {
  assert.deepEqual(files, Object.keys(CEILING).sort(), "new features go to ui/ as components, not ui/legacy");
  // A bug fix may add lines to one file if it removes as many elsewhere in the legacy code.
  const total = files.reduce((sum, name) => sum + source(name).split("\n").length - 1, 0);
  const ceiling = Object.values(CEILING).reduce((sum, lines) => sum + lines, 0);
  assert.ok(total <= ceiling, `legacy code grew to ${total} lines (ceiling ${ceiling}); build new work in ui/`);
});

test("state is written directly only where it already was; persistence and cloud I/O stay in the data files", () => {
  for (const name of files) {
    if (DATA_FILES.has(name)) continue;
    const writes = (source(name).match(STATE_WRITE) || []).length;
    assert.ok(writes <= (STATE_WRITES_OUTSIDE_DATA[name] || 0), `${name}: ${writes} direct state writes (allowed ${STATE_WRITES_OUTSIDE_DATA[name] || 0}); use LifeLedgerData.update`);
    const io = (source(name).match(IO) || []).length;
    assert.ok(io <= (IO_OUTSIDE_DATA[name] || 0), `${name}: storage/cloud I/O belongs in the data files`);
  }
});

test("React islands write through the data API, not the state object", () => {
  const components = readdirSync(new URL("../ui/", import.meta.url), { recursive: true })
    .filter(name => /\.jsx?$/.test(name) && !name.startsWith("legacy"));
  assert.ok(components.length > 0);
  for (const name of components) {
    const text = readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /\bstate\.|saveState\(|localStorage\.setItem(?!\("life-ledger-perf-)/, `${name} must go through its bridge / LifeLedgerData`);
  }
});
