// P1 batch 3: backups, restore and sync status.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { mergeBackupData } from "../core/backup.js";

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

test("M2-13/M2-15/M2-32: load keeps data on a failed write-back; old backups keep the ledger; syncing until uploaded", () => {
  assert.match(read("core/store.js"), /try \{ stateStorage\.setItem\(STORAGE_KEY, JSON\.stringify\(migrated\)\); \} catch/);
  assert.match(read("ui/backup.js"), /restored\.ledger === undefined && readData\(\)\.ledger !== undefined/);
  assert.match(read("core/cloud.js"), /runtime\.state\.dirty \? "save\.syncing" : "save\.cloudSaved"/);
});
