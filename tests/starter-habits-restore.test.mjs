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

const habit = id => ({ id, name: `Example ${id}`, active: true, versions: [{ effectiveDate: "2026-01-01", trackingMode: "check" }] });
const legacy = () => ["wake", "move", "protein", "example-custom"].map(habit);
const usedLogs = { "2026-01-08": { completed: ["wake", "example-custom"] } };
const ids = state => state.habits.map(item => item.id);
const relaunch = state => { values.set(STORAGE_KEY, JSON.stringify(state)); return loadState(); };

test("a full restore keeps the original starter habits on the next launch", () => {
  for (const logs of [usedLogs, {}]) {
    const data = { habits: legacy(), logs };
    const files = [data, ...[1, 2, 3, 4].map(schemaVersion => ({ format: "life-ledger-backup", schemaVersion, scope: "all", data }))];
    for (const file of files) {
      const next = relaunch(importedPayload(file).data);
      assert.deepEqual(ids(next), ids(data), `schema ${file.schemaVersion}, ${Object.keys(logs).length} logged days`);
      assert.deepEqual(next.logs, logs);
    }
  }
});

test("records that were restored before the fix keep starter habits with check-ins", () => {
  const next = relaunch({ habits: legacy(), logs: { "2026-01-07": { note: "Example" }, "2026-01-06": { completed: "damaged" }, ...usedLogs } });
  assert.deepEqual(ids(next), ids({ habits: legacy() }));
  assert.equal(next.meta.starterPackVersion, STARTER_PACK_VERSION);
});

test("an unused original starter set is still replaced, once", () => {
  const first = migrateLocalStarterPack({ habits: legacy(), logs: { "2026-01-08": { completed: ["example-custom"] } } });
  assert.deepEqual(ids(first), [...CURRENT_STARTER_HABIT_IDS, "example-custom"]);
  assert.equal(migrateLocalStarterPack(first), first);
});
