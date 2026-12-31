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
