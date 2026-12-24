import { appSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = appSource();

// Measured regression in PR #13: a browser that already had a custom Today layout/city or a profile never uploaded
// them, because the seed save ran during the first pull (gate closed) and was not marked dirty.
test("first-device seeds are uploaded once the first pull has opened the gate", () => {
  assert.match(app, /updateData\(records => \{ records\.prefs = seed; \}, options\); (?:pageState\.)?coreCloud\.markSeedPending\(\);/);
  assert.match(app, /updateData\(records => \{ records\.profile = (?:pageState\.)?cloneData\(local\); \}, options\); (?:pageState\.)?coreCloud\.markSeedPending\(\);/);
  assert.match(app, /result\.outcome === "loaded" && seedPending && !conflictBlocksAutoPush\(\)\) \{[\s\S]{0,260}?save\(\{ bumpUpdatedAt: true \}\);/);
});

test("a full restore and its Undo keep the cloud photo wall list", () => {
  const keep = app.match(/function keepCloudWallMedia\(records, wallMedia\) \{\n([^\n]+)\n\}/);
  assert.ok(keep, "helper exists");
  const run = (cloudMode, current, restored) => {
    const ctx = { pageState: { cloudMode, cloneData: v => JSON.parse(JSON.stringify(v)) }, cloudMode, isRecord: v => v && typeof v === "object" && !Array.isArray(v), cloneData: v => JSON.parse(JSON.stringify(v)) };
    return new Function("ctx", "records", "wallMedia", `with (ctx) { ${keep[1]} }`)(ctx, restored, current);
  };
  const wall = { wall2: [{ id: "11111111-1111-4111-8111-111111111111", x: 30, y: 60 }] };
  assert.deepEqual(run(true, wall, { habits: [], logs: {} }).wallMedia, wall);
  assert.equal(run(false, wall, { habits: [], logs: {} }).wallMedia, undefined, "local edition unchanged");
  assert.equal(app.match(/coreStore\.replaceState\(keepCloudWallMedia\(\w+, readData\(\)\.wallMedia\)\);/g)?.length, 2, "restore and undo both keep it");
});
