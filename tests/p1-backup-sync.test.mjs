// P1 batch 3: backups, restore and sync status.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createBackup, importedPayload, mergeBackupData } from "../core/backup.js";

const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("M2-17: a partial restore adds to the same day instead of replacing it, and twice changes nothing", () => {
  const here = { habits: [], logs: { "2026-10-01": { completed: ["run"], mood: "开心", moodReason: "", note: "written after the backup" } } };
  const backup = { habits: [], logs: { "2026-10-01": { completed: ["read"], mood: "", moodReason: "", note: "from the backup" } } };
  const once = mergeBackupData(here, backup);
  const day = once.logs["2026-10-01"];
  assert.deepEqual([...day.completed].sort(), ["read", "run"]);
  assert.equal(day.mood, "开心");
  assert.match(day.note, /written after the backup/);
  assert.match(day.note, /from the backup/);
  assert.deepEqual(mergeBackupData(once, backup).logs, once.logs);
  const conflict = mergeBackupData(here, { habits: [], logs: { "2026-10-01": { mood: "累", note: "" } } }).logs["2026-10-01"];
  assert.equal(conflict.mood, "开心", "this device's newer mood is kept");
  assert.equal(conflict.note, "written after the backup");
});

test("M7-4: the Mac bridge sends the backup under the payload argument the native command expects", () => {
  assert.match(read("desktop/mac/backup-bridge.js"), /invoke\("save_backup_json", \{ payload \}\)/);
});

test("ARCH-7: every JSON backup the app writes can be imported again (same 50 MB ceiling)", () => {
  assert.match(read("core/config.js"), /MAX_IMPORT_BYTES = 50 \* 1024 \* 1024/);
  assert.match(read("src-tauri/src/lib.rs"), /MAX_JSON_IMPORT_BYTES: u64 = 50 \* 1024 \* 1024/);
});

test("M2-19: a login page returned for a photo fails the photo export", async () => {
  const code = read("core/media-backup.js");
  const root = {};
  vm.runInNewContext(code, { window: root, TextEncoder, TextDecoder, Blob, Uint8Array, DataView, JSON, Error, Date, fetch: () => { throw new Error("unexpected fetch"); } });
  const api = root.LifeLedgerMediaBackup;
  const photos = [{ id: "p1", url: "/photo/p1", date: "2026-10-01" }];
  const html = async () => new Response("<html>sign in</html>", { headers: { "content-type": "text/html" } });
  await assert.rejects(() => api.createBundle({ scope: "month", range: { start: "2026-10-01", end: "2026-10-31" } }, photos, html));
});

test("M2-13/M2-32: load keeps data on a failed write-back; syncing until uploaded", () => {
  assert.match(read("core/store.js"), /try \{ stateStorage\.setItem\(STORAGE_KEY, JSON\.stringify\(migrated\)\); \} catch/);
  assert.match(read("core/cloud.js"), /runtime\.state\.dirty \? "save\.syncing" : "save\.cloudSaved"/);
});

// #134: a partial restore adds goals, plans and reviews; it never overwrites what is on this device.
const restore = (here, file) => mergeBackupData({ habits: [], logs: {}, ...here }, { habits: [], logs: {}, ...file });
const draft = "# October\n\n## 我的理解\n这个月哪些做法值得保留？哪些目标需要调整？\n\n## 下个月的一个关键改变";
const goal = (id, text, done = false) => ({ id, text, done });
const old = { area: "work", score: 3 };
const ADDS = [
  ["year text: both, this device first", "reviews", { 2026: "Here" }, { 2026: "File" }, { 2026: "Here\n\nFile" }],
  ["month review: both", "reviews", { "2026-10": "Here" }, { "2026-10": "File" }, { "2026-10": "Here\n\nFile" }],
  ["the file contains this one: the longer", "reviews", { 2026: "Start" }, { 2026: "Start, and more" }, { 2026: "Start, and more" }],
  ["this one contains the file: the longer", "reviews", { 2026: "Start, and more" }, { 2026: "Start" }, { 2026: "Start, and more" }],
  ["blank gives way, other keys stay or arrive", "reviews", { 2024: "Only here", 2025: " ", 2026: "Here" }, { 2023: "Only file", 2025: "File", 2026: "" }, { 2023: "Only file", 2024: "Only here", 2025: "File", 2026: "Here" }],
  ["an automatic month draft counts as empty", "reviews", { "2026-08": draft, "2026-09": draft, "2026-10": "Mine", "2026-11": draft }, { "2026-08": old, "2026-09": "File", "2026-10": draft, "2026-11": "" }, { "2026-08": old, "2026-09": "File", "2026-10": "Mine", "2026-11": draft }],
  ["only a month can be a draft", "reviews", { 2026: draft }, { 2026: "File" }, { 2026: `${draft}\n\nFile` }],
  ["week output", "weeklyOutputs", { "2026-W40": "Here", "2026-W41": draft }, { "2026-W40": "File", "2026-W41": "File", "2026-W42": "New" }, { "2026-W40": "Here\n\nFile", "2026-W41": `${draft}\n\nFile`, "2026-W42": "New" }],
  ["old weekly review", "weeklyReviews", { "2026-W40": "Here" }, { "2026-W40": "File" }, { "2026-W40": "Here\n\nFile" }],
  ["not text: this device's value stays", "reviews", { 2023: old, 2024: "Here", 2025: old }, { 2023: "File", 2024: old, 2025: { area: "home" } }, { 2023: old, 2024: "Here", 2025: old }],
  ["not text: the file fills what is not here", "weeklyReviews", { "2026-W41": "" }, { "2026-W40": old, "2026-W41": old }, { "2026-W40": old, "2026-W41": old }],
  ["daily goals: this device's stay, the others follow", "dailyGoals",
    { "2026-10-01": [goal("a", "Renamed", true), goal("b", "Same name")], "2026-10-02": [goal("c", "Only here")] },
    { "2026-10-01": [goal("x", "New"), goal("a", "Before"), goal("y", "Same name")], "2026-10-03": [goal("d", "Only file")] },
    { "2026-10-01": [goal("a", "Renamed", true), goal("b", "Same name"), goal("x", "New"), goal("y", "Same name")], "2026-10-02": [goal("c", "Only here")], "2026-10-03": [goal("d", "Only file")] }],
  ["daily goals without id, which no page shows, are added as they are", "dailyGoals",
    { "2026-10-01": ["Run", { text: "No id" }] }, { "2026-10-01": ["Read", { text: "No id" }, "Run", { text: "Third" }] }, { "2026-10-01": ["Run", { text: "No id" }, "Read", { text: "Third" }] }],
  ["long-term goals: this device's order and values", "longTermGoals",
    [goal("b", "Here B", true), goal("a", "Here A"), goal("a", "Here A twice")],
    [goal("c", "File C"), goal("a", "File A"), goal("d", "File D"), goal("b", "File B")],
    [goal("b", "Here B", true), goal("a", "Here A"), goal("a", "Here A twice"), goal("c", "File C"), goal("d", "File D")]],
  ["a daily goal record that is no list stays", "dailyGoals", { "2026-10-01": "Here", "2026-10-02": [goal("a", "A")] }, { "2026-10-01": [goal("b", "B")], "2026-10-02": null, "2026-10-03": "File" }, { "2026-10-01": "Here", "2026-10-02": [goal("a", "A")], "2026-10-03": "File" }],
];

const scribble = value => {
  if (!value || typeof value !== "object") return;
  Object.values(value).forEach(scribble);
  value.scribbled = true;
};

for (const [name, part, here, file, expected] of ADDS) test(`#134 partial restore: ${name}`, () => {
  const [mine, backup] = [structuredClone(here), structuredClone(file)];
  const once = restore({ [part]: mine }, { [part]: backup });
  assert.deepEqual(once[part], expected);
  assert.deepEqual(restore(once, { [part]: backup })[part], expected, "twice changes nothing");
  scribble(once[part]);
  assert.deepEqual([mine, backup], [here, file], "both inputs stay as they were");
});

// The pages tell goals apart by their id: two without one were ticked and deleted together, and plain text showed blank.
test("#134: goals without id get one when they are added, the same one every time", () => {
  const here = { weeklyGoals: { "2026-W40": ["Run", "Run", { text: "No id", done: false }] }, longTermGoals: [{ name: "Here" }] };
  const file = {
    weeklyGoals: { "2026-W40": ["Read", { done: false, text: "No id" }, "Run", { text: "No id", done: true }, "Read", { text: "Third", done: false }], "2026-W41": ["Read"] },
    longTermGoals: [{ name: "Here" }, { name: "One", area: "work" }, { name: "Two", area: "work" }],
  };
  const inputs = structuredClone([here, file]), once = restore(here, file), week = once.weeklyGoals["2026-W40"];
  const bare = goals => goals.map(({ id, ...goal }) => goal), ids = goals => goals.map(goal => goal.id);
  assert.deepEqual(week.slice(0, 3), here.weeklyGoals["2026-W40"], "this device's stay as they are");
  assert.deepEqual(bare(week.slice(3)), [{ text: "Read", done: false }, { text: "No id", done: true }, { text: "Third", done: false }]);
  assert.deepEqual(bare(once.weeklyGoals["2026-W41"]), [{ text: "Read", done: false }]);
  assert.deepEqual(bare(once.longTermGoals), [{ name: "Here" }, { name: "One", area: "work" }, { name: "Two", area: "work" }]);
  for (const added of [week.slice(3), once.longTermGoals.slice(1)]) {
    assert.ok(ids(added).every(id => typeof id === "string" && id), "each has an id");
    assert.equal(new Set(ids(added)).size, added.length, "of its own");
  }
  assert.deepEqual(restore(once, file), once, "the same file again adds nothing");
  const changed = structuredClone(once);
  Object.assign(changed.weeklyGoals["2026-W40"][3], { done: true, text: "Read more" });
  assert.deepEqual(restore(changed, file).weeklyGoals, changed.weeklyGoals, "also after one was ticked or renamed");
  assert.deepEqual([here, file], inputs, "both inputs stay as they were");
});

test("#134: restoring file A, then B, then A keeps every text and goal once", () => {
  const file = text => ({ reviews: { 2026: text }, weeklyGoals: { "2026-W40": [text] } });
  const out = [file("A"), file("B"), file("A")].reduce(restore, file("Here"));
  assert.deepEqual([out.reviews, out.weeklyGoals["2026-W40"].map(goal => goal.text ?? goal)], [{ 2026: "Here\n\nA\n\nB" }, ["Here", "A", "B"]]);
});

const exported = (scope, date, state) => importedPayload(JSON.parse(JSON.stringify(createBackup(scope, { state: { habits: [], logs: {}, ...state }, date, storage: { getItem: () => null } })))).data;

test("#134: an exported day brings the old year text, and loses nothing written since", () => {
  const file = exported("day", "2026-10-01", { reviews: { 2026: "A year. It was calm." } });
  const restored = text => mergeBackupData({ habits: [], logs: {}, reviews: { 2026: text } }, file).reviews[2026];
  assert.equal(restored("A year. It was calm. Then more."), "A year. It was calm. Then more.");
  assert.equal(restored("A year. It was busy. Then more."), "A year. It was busy. Then more.\n\nA year. It was calm.");
});

test("#134: the week that touches two years keeps both year texts", () => {
  const file = exported("week", "2026-12-31", { reviews: { 2026: "Old 2026", 2027: "Old 2027" } });
  assert.deepEqual(mergeBackupData({ habits: [], logs: {}, reviews: { 2026: "New 2026", 2027: "New 2027" } }, file).reviews, { 2026: "New 2026\n\nOld 2026", 2027: "New 2027\n\nOld 2027" });
});
