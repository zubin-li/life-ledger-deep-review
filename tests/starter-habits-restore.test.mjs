// #112: restored habits from the original starter set must survive the next launch. All records are fictional.
import test from "node:test";
import assert from "node:assert/strict";

const values = new Map();
globalThis.LifeLedgerStateStore = {
  getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key),
};
const { STORAGE_KEY, STARTER_PACK_VERSION, CURRENT_STARTER_HABIT_IDS } = await import("../core/config.js");
const { loadState, migrateLocalStarterPack } = await import("../core/store.js");
const { importedPayload } = await import("../core/backup.js");
const { readUndoCopy, restoredRecords, undoneRecords } = await import("../core/restore.js");

const habit = id => ({ id, name: `Example ${id}`, active: true, versions: [{ effectiveDate: "2026-01-01", trackingMode: "check" }] });
const legacy = () => ["wake", "move", "protein", "example-custom"].map(habit);
const usedLogs = { "2026-01-08": { completed: ["wake", "example-custom"] } };
const ids = state => state.habits.map(item => item.id);
const relaunch = state => { values.set(STORAGE_KEY, JSON.stringify(state)); return loadState(); };

// A restore and its undo give the records the current version themselves, so this holds without any check-in too.
test("a full restore and its undo keep the original starter habits on the next launch", () => {
  const storage = { getItem: () => null }, current = { habits: [habit("example-other")], logs: {}, meta: {} };
  for (const logs of [usedLogs, {}]) {
    const data = { habits: legacy(), logs };
    const restored = restoredRecords({ picked: importedPayload({ format: "life-ledger-backup", schemaVersion: 4, scope: "all", data }), current, storage });
    const undone = undoneRecords({ copy: readUndoCopy(JSON.stringify(data)), current, storage });
    for (const { records } of [restored, undone]) {
      const next = relaunch(records);
      assert.deepEqual([ids(next), next.logs], [ids(data), logs]);
    }
  }
});

test("records restored by 2.3.10 or earlier, which have no version, keep starter habits with check-ins", () => {
  const next = relaunch({ habits: legacy(), logs: { "2026-01-07": { note: "Example" }, "2026-01-06": { completed: "damaged" }, ...usedLogs } });
  assert.deepEqual(ids(next), ids({ habits: legacy() }));
  assert.equal(next.meta.starterPackVersion, STARTER_PACK_VERSION);
});

test("an unused original starter set is still replaced, once", () => {
  const first = migrateLocalStarterPack({ habits: legacy(), logs: { "2026-01-08": { completed: ["example-custom"] } } });
  assert.deepEqual(ids(first), [...CURRENT_STARTER_HABIT_IDS, "example-custom"]);
  assert.equal(migrateLocalStarterPack(first), first);
});
