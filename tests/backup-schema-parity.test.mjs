import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../core/ledger-core.js";
import { BACKUP_FORMAT, BACKUP_SCHEMA_VERSION } from "../core/config.js";
import { BACKUP_SCHEMA_VERSION as RELEASE_SCHEMA_VERSION } from "../src/release-metadata.js";
import { createBackup, importedPayload } from "../core/backup.js";

const storage = { length: 0, key: () => null, getItem: () => null, setItem() {}, removeItem() {} };
const state = {
  habits: [{ id: "h1", versions: [{ effectiveDate: "2026-01-01", name: "Read" }] }],
  logs: { "2026-03-02": { completed: ["h1"], note: "n" } },
  reviews: { "2026-03": { text: "r" } },
  dailyGoals: { "2026-03-02": ["g"] },
  weeklyGoals: { "2026-W10": ["w"] },
  longTermGoals: [{ id: "l1", title: "L" }],
  weeklyOutputs: {}, weeklyReviews: {},
  focusSessions: [{ id: "f1", date: "2026-03-02", minutes: 25 }],
};
const exported = () => createBackup("all", { state, storage, suffix: "" });
const asFile = (over = {}) => ({ ...JSON.parse(JSON.stringify(exported())), ...over });

test("exported backup carries the current schema version and format", () => {
  const b = exported();
  assert.equal(b.format, BACKUP_FORMAT);
  assert.equal(b.schemaVersion, BACKUP_SCHEMA_VERSION);
});

test("every copy of the schema version agrees (config, release metadata, preferences test floor)", () => {
  assert.equal(RELEASE_SCHEMA_VERSION, BACKUP_SCHEMA_VERSION);
  // Android/web bundles must not hold their own literal: only core/config.js may define it.
  const hits = ["core/backup.js", "core/cloud.js", "core/sync.js", "core/preferences.js"]
    .filter(f => /BACKUP_SCHEMA_VERSION\s*=\s*\d/.test(readFileSync(new URL(`../${f}`, import.meta.url), "utf8")));
  assert.deepEqual(hits, []);
});

test("older backup (version - 1) imports: validation only rejects newer versions", () => {
  const older = asFile({ schemaVersion: BACKUP_SCHEMA_VERSION - 1 });
  const result = importedPayload(older);
  assert.equal(result.modern, true);
  assert.deepEqual(result.data.habits, state.habits);
  assert.deepEqual(result.data.logs, state.logs);
});

test("newer backup is rejected with unsupported-backup-version", () => {
  for (const v of [BACKUP_SCHEMA_VERSION + 1, BACKUP_SCHEMA_VERSION + 100, String(BACKUP_SCHEMA_VERSION + 1)])
    assert.throws(() => importedPayload(asFile({ schemaVersion: v })), { message: "unsupported-backup-version" });
  // the same file at the current version must pass, so the throw above is caused by the version alone
  assert.doesNotThrow(() => importedPayload(asFile({ schemaVersion: BACKUP_SCHEMA_VERSION })));
});

test("export -> JSON -> import round trips data field by field", () => {
  const wire = JSON.parse(JSON.stringify(exported()));
  const { data, scope } = importedPayload(wire);
  assert.equal(scope, "all");
  for (const k of ["habits", "logs", "reviews", "dailyGoals", "weeklyGoals", "longTermGoals", "weeklyOutputs", "weeklyReviews", "focusSessions"])
    assert.deepEqual(data[k], state[k], k);
  assert.notEqual(data.habits, wire.data.habits, "import must deep-copy");
});
