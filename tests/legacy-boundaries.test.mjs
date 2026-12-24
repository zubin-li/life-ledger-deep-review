// Foundation gates for the legacy page runtime (plan B, 2026-12-22). The old 12k-line public/app.js is now the
// ES modules in ui/app/ (they still share bare global names, see ui/app/index.js), bundled into public/ui/index.js.
// These are ratchets (syntactic budgets that may only go down), not a proof: an alias of `state` escapes the
// regex. New features are React components in ui/ that read and write data through LifeLedgerData
// (ui/app/save-status.js); every move out of ui/app/ lowers its ceiling.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("../ui/app/", import.meta.url);
const files = readdirSync(dir).filter(name => name.endsWith(".js") && name !== "index.js").sort();
const source = name => readFileSync(new URL(name, dir), "utf8");

// Line counts when app.js became modules (2026-12-24); their sum is the legacy ceiling. Lower a number when a file shrinks; never raise one.
const CEILING = {
  "backup.js": 416,
  "boot.js": 161,
  "calendar-review.js": 78,
  "config.js": 297,
  "demo.js": 214,
  "events.js": 231,
  "foundation-bridge.js": 116,
  "google-calendar.js": 302,
  "habit-actions.js": 144,
  "journal.js": 145,
  "language.js": 169,
  "model.js": 147,
  "profile-settings.js": 335,
  "reminders.js": 100,
  "render.js": 216,
  "save-status.js": 97,
  "toast.js": 197,
  "week-journal.js": 305,
};
// The data parts of the old script (load/demo seed, sync merge + config, save + cloud status).
const DATA_FILES = new Set(["config.js", "demo.js", "save-status.js"]);

// Direct writes into the shared state object (assignment, ++, array mutators, delete, Object.assign).
const STATE_WRITE = /\bstate(?:\.[A-Za-z_$][\w$]*|\[[^\]\n]+\])+\s*(?:=(?!=)|\+\+|--|[+\-*/|&]=|\?\?=|\|\|=)|\bstate(?:\.[A-Za-z_$][\w$]*|\[[^\]\n]+\])+\.(?:push|splice|unshift|pop|shift|sort|reverse)\(|\bdelete\s+state[.[]|\bstate\s*=(?!=)|Object\.assign\(state\b/g;
// Outside the data files: per-file count; only goes down (use LifeLedgerData.update instead).
const STATE_WRITES_OUTSIDE_DATA = {
  "backup.js": 7,
  "events.js": 1,
  "habit-actions.js": 2,
  "language.js": 2,
  "profile-settings.js": 7,
  "toast.js": 5,
};
// Persistence and cloud I/O belong to the data files (the one existing exception: mode switch clears storage).
const IO = /\bstateStorage\.(?:setItem|removeItem)\(\s*STORAGE_KEY|\bfetch\(\s*(?:CLOUD_API|cloudApiWithParts\()/g;
const IO_OUTSIDE_DATA = { "profile-settings.js": 1 };

test("no new legacy files; legacy code in total only shrinks", () => {
  assert.deepEqual(files, Object.keys(CEILING).sort(), "new features go to ui/ as components, not ui/app");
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
    .filter(name => /\.jsx?$/.test(name) && !name.startsWith("app"));
  assert.ok(components.length > 0);
  for (const name of components) {
    const text = readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /\bstate\.|saveState\(|localStorage\.setItem/, `${name} must go through its bridge / LifeLedgerData`);
  }
});
