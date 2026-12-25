import { appSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { exportRange, mergeBackupData } from "../core/backup.js";

const app = appSource();
const widgets = fs.readFileSync(new URL("../ui/views/TodayToolCards.jsx", import.meta.url), "utf8");

test("scopedState includes ledger for backup export", () => {
  assert.match(app, /scopeLedgerForBackup\(\s*\n?\s*state\.ledger/);
  assert.match(app, /result\.ledger\s*=/);
});

test("mergeBackupData merges ledger via LifeLedgerLedger", () => {
  assert.match(app, /mergeLedgerForBackup\(current\.ledger,\s*incoming\.ledger/);
  assert.match(app, /\.\.\.\(ledger\s*\?\s*\{\s*ledger\s*\}\s*:\s*\{\}\)/);
});

test("Today spending avoids negative zero formatting", () => {
  // Slice 1: total is shown as a positive amount, so no sign flip can produce "-0".
  assert.match(widgets, /L\.formatMoney\(todayMinor, cur, LOCALE\[lang\] \|\| "de-DE"\)/);
  assert.doesNotMatch(widgets, /formatMoney\(-todayMinor/);
});

test("backup week range is the Monday-Sunday around the picked day, across a year boundary too", () => {
  assert.deepEqual({ ...exportRange("week", { date: "2026-12-23" }) }, { scope: "week", start: "2026-12-21", end: "2026-12-27" });
  assert.deepEqual({ ...exportRange("week", { date: "2026-01-01" }) }, { scope: "week", start: "2025-12-29", end: "2026-01-04" });
  assert.deepEqual({ ...exportRange("month", { month: "2026-02" }) }, { scope: "month", start: "2026-02-01", end: "2026-02-28" });
  const merged = mergeBackupData({ habits: [{ id: "a", versions: [] }], logs: { "2026-01-01": { note: "mine" } } }, { habits: [{ id: "b", versions: [] }], logs: { "2026-01-02": { note: "theirs" } } });
  assert.deepEqual(merged.habits.map(habit => habit.id), ["a", "b"]);
  assert.deepEqual(Object.keys(merged.logs), ["2026-01-01", "2026-01-02"]);
});
