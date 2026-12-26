import { appSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = appSource();
const cards = readFileSync(new URL("../ui/views/TodayCards.jsx", import.meta.url), "utf8");
const prefs = readFileSync(new URL("../ui/views/today-prefs.js", import.meta.url), "utf8");

// User 10/28: in the cloud edition the Today layout and weather city must be the same on every device.
test("cloud edition syncs the Today layout and weather city with the records", () => {
  for (const key of ["life-ledger-web-today-cards-v4", "life-ledger-weather-city"]) assert.ok(app.includes(`"${key}"`), key);
  assert.equal(
    app.match(/hooks\.adoptRemote\(remote\?\.payload, \{ full: true \}\);/g)?.length,
    3,
    "CloudBase, Cloudflare pull, and pending conflict GET resolution apply synced prefs after a pull",
  );
  assert.match(app, /adoptCloudProfile\(payload, \{ skipCloud: true, preserveUpdatedAt: true \}\);\n\s+if \(!full\) return;\n\s+renderDeviceProfile\(\);\n\s+applyCloudPrefs\(\{ skipCloud: true, preserveUpdatedAt: true \}\);/);
  assert.match(cards, /setPref\(KEY\(\), JSON\.stringify\(layout\)\);\n  globalThis\.LifeLedgerPrefs\?\.changed\(\);/);
  assert.match(prefs, /globalThis\.LifeLedgerPrefs\?\.keys\(\)\.includes\(key\)\) globalThis\.LifeLedgerPrefs\.changed\(\)/);
  assert.match(app, /function notePrefChange\(\) \{\n  if \(!cloudMode/, "local edition never writes prefs into records");
});
