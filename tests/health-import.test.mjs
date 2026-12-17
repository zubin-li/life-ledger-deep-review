import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import "../public/health-import.js";

const H = globalThis.LifeLedgerHealth;
const TZ = "Europe/Berlin";

const rec = (value, start, end, source = "Zubins Apple Watch") =>
  `  <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="${source}" sourceVersion="11.2" creationDate="${end}" startDate="${start}" endDate="${end}" value="HKCategoryValueSleepAnalysis${value}">\n   <MetadataEntry key="HKTimeZone" value="Europe/Berlin"/>\n  </Record>\n`;
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE HealthData [
<!ATTLIST Record type CDATA #REQUIRED value CDATA #IMPLIED>
]>
<HealthData locale="de_DE">
 <Record type="HKQuantityTypeIdentifierHeartRate" sourceName="Zubins Apple Watch" unit="count/min" startDate="2026-12-09 23:00:00 +0100" endDate="2026-12-09 23:00:00 +0100" value="58"/>
${rec("InBed", "2026-12-09 23:10:00 +0100", "2026-12-10 07:20:00 +0100", "Zubins iPhone")}${rec("AsleepUnspecified", "2026-12-09 23:30:00 +0100", "2026-12-10 07:00:00 +0100", "Zubins iPhone")}${rec("AsleepCore", "2026-12-09 23:40:00 +0100", "2026-12-10 01:00:00 +0100")}${rec("AsleepDeep", "2026-12-10 01:00:00 +0100", "2026-12-10 02:00:00 +0100")}${rec("AsleepREM", "2026-12-10 02:00:00 +0100", "2026-12-10 03:00:00 +0100")}${rec("Awake", "2026-12-10 03:00:00 +0100", "2026-12-10 03:10:00 +0100")}${rec("AsleepCore", "2026-12-10 03:10:00 +0100", "2026-12-10 06:50:00 +0100")}${rec("AsleepCore", "2026-12-10 03:10:00 +0100", "2026-12-10 06:50:00 +0100")}${rec("AsleepCore", "2026-12-11 00:30:00 +0100", "2026-12-11 06:30:00 +0100")}${rec("AsleepCore", "2026-12-11 14:00:00 +0100", "2026-12-11 14:30:00 +0100")}</HealthData>
`;

// Minimal zip writer (store or deflate) so the test exercises the real central-directory path.
function zip(files) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, text, deflate] of files) {
    const raw = Buffer.from(text), data = deflate ? deflateRawSync(raw) : raw, n = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(deflate ? 8 : 0, 8);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(deflate ? 8 : 0, 10);
    ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, n, data); centrals.push(ch, n);
    offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return new Blob([...locals, cd, end]);
}

test("night belongs to the wake-up day (18:00 → 18:00)", () => {
  assert.equal(H.nightOf("2026-12-09T23:30"), "2026-12-10");
  assert.equal(H.nightOf("2026-12-10T01:30"), "2026-12-10");
  assert.equal(H.nightOf("2026-12-10T14:00"), "2026-12-10");
  assert.equal(H.nightOf("2026-12-10T18:30"), "2026-12-11");
  assert.equal(H.parseTime("2026-12-10 07:00:00 +0100", TZ).at, Date.parse("2026-12-10T06:00:00Z"));
  // a winter export writes summer nights as +0100 too; the wall clock must follow summer time
  assert.equal(H.parseTime("2026-07-10 22:46:00 +0100", TZ).wall, "2026-07-10T23:46");
  assert.equal(H.parseTime("2026-12-10 22:46:00 +0100", TZ).wall, "2026-12-10T22:46");
});

test("plain export.xml: one source per night, stages, no double count", async () => {
  const nights = await H.readFile(new Blob([XML]), null, TZ);
  assert.deepEqual(Object.keys(nights).sort(), ["2026-12-10", "2026-12-11"]);
  const n = nights["2026-12-10"];
  assert.equal(n.source, "Zubins Apple Watch"); // staged source beats the longer iPhone estimate
  assert.equal(n.core, 80 + 220);               // duplicate record merged, not added twice
  assert.equal(n.deep, 60);
  assert.equal(n.rem, 60);
  assert.equal(n.awake, 10);
  assert.equal(n.asleep, 80 + 60 + 60 + 220);
  assert.equal(n.inBed, 490);                   // in-bed comes from the iPhone even though the Watch wins
  assert.equal(n.bed, "23:40");
  assert.equal(n.wake, "06:50");
  // the 14:00 nap is kept apart from the night that ended that morning
  assert.equal(nights["2026-12-11"].asleep, 360);
  assert.equal(nights["2026-12-11"].nap, 30);
  assert.equal(nights["2026-12-11"].wake, "06:30");
});

test("export.zip: finds the localised main xml, skips CDA, streams deflate", async () => {
  const blob = zip([
    ["apple_health_export/export_cda.xml", "<x/>".repeat(50000), true],
    ["apple_health_export/Export.xml", XML, true],
    ["apple_health_export/workout-routes/route.gpx", "<gpx/>", false],
  ]);
  let progress = 0;
  const nights = await H.readFile(blob, p => { progress = p; }, TZ);
  assert.equal(Object.keys(nights).length, 2);
  assert.ok(progress > 0);
});

test("records split across stream chunks are still read", async () => {
  const seen = [];
  const text = XML;
  async function* chunks() { for (let i = 0; i < text.length; i += 7) yield text.slice(i, i + 7); }
  await H.scanText(chunks(), s => seen.push(s), TZ);
  assert.equal(seen.length, 10);
});

const sample = (kind, start, end, source = "Watch") => ({ kind, source, start: H.parseTime(start, TZ), end: H.parseTime(end, TZ) });

test("daytime-only sleep is a nap, not a night", () => {
  const n = H.summarize([sample("core", "2026-01-07 13:48:00 +0100", "2026-01-07 15:50:00 +0100")])["2026-01-07"];
  assert.equal(n.asleep, 0);
  assert.equal(n.nap, 122);
});

test("a screen-time app's guess loses to a real tracker even when longer", () => {
  const n = H.summarize([
    sample("asleep", "2026-03-01 23:00:00 +0100", "2026-03-02 09:00:00 +0100", "OffScreen: Screen Time Control"),
    sample("asleep", "2026-03-01 23:30:00 +0100", "2026-03-02 07:00:00 +0100", "Zepp Life"),
  ])["2026-03-02"];
  assert.equal(n.source, "Zepp Life");
  assert.equal(n.asleep, 450);
});

test("merge: newer export replaces its nights, keeps older ones, drops nights over ~13 months old", () => {
  const first = H.merge(undefined, { "2025-11-01": { asleep: 380 }, "2026-12-01": { asleep: 400 }, "2026-12-02": { asleep: 410 } }, "2026-12-10T08:00:00.000Z");
  assert.deepEqual(Object.keys(first.sleep).sort(), ["2026-12-01", "2026-12-02"]);
  const next = H.merge(first, { "2026-12-02": { asleep: 420 }, "2026-12-03": { asleep: 430 } }, "2026-12-17T08:00:00.000Z");
  assert.deepEqual(Object.keys(next.sleep).sort(), ["2026-12-01", "2026-12-02", "2026-12-03"]);
  assert.equal(next.sleep["2026-12-02"].asleep, 420);
  assert.deepEqual(next.lastImport, { nights: 2, from: "2026-12-02", to: "2026-12-03" });
  assert.equal(next.importedAt, "2026-12-17T08:00:00.000Z");
});

const q = (type, value, start, end = start, source = "Zubins Apple Watch") =>
  `  <Record type="HKQuantityTypeIdentifier${type}" sourceName="${source}" unit="count" startDate="${start}" endDate="${end}" value="${value}"/>\n`;

test("steps: Watch and iPhone counting the same walk are not added up", async () => {
  const xml = `<HealthData>\n${
    q("StepCount", 1000, "2026-12-10 09:00:00 +0100", "2026-12-10 09:10:00 +0100")
  }${q("StepCount", 900, "2026-12-10 09:00:00 +0100", "2026-12-10 09:10:00 +0100", "Zubins iPhone") // same walk
  }${q("StepCount", 600, "2026-12-10 09:05:00 +0100", "2026-12-10 09:15:00 +0100", "Zubins iPhone") // half overlaps → 300
  }${q("StepCount", 500, "2026-12-10 12:00:00 +0100", "2026-12-10 12:05:00 +0100", "Zubins iPhone") // watch off → counts
  }${q("StepCount", 800, "2026-12-10 12:00:00 +0100", "2026-12-10 12:05:00 +0100", "Zepp Life") // lower than iPhone
  }${q("RestingHeartRate", 60, "2026-12-10 08:00:00 +0100")}${q("RestingHeartRate", 64, "2026-12-10 20:00:00 +0100")
  }${q("HeartRateVariabilitySDNN", 41.4, "2026-12-10 03:00:00 +0100")}${q("VO2Max", 34.21, "2026-12-10 18:00:00 +0100")
  }${q("StepCount", 50, "2024-01-01 09:00:00 +0100")}</HealthData>`;
  const r = await H.readExport(new Blob([xml]), null, TZ, "2026-12-17T12:00:00.000Z");
  assert.deepEqual(r.steps, { "2026-12-10": 1800 });
  assert.deepEqual(r.vitals, { rhr: { "2026-12-10": 62 }, hrv: { "2026-12-10": 41 }, vo2: { "2026-12-10": 34.2 } });
});

test("merge keeps steps and vitals per day; newer import wins", () => {
  const a = H.merge(undefined, {}, "2026-12-10T08:00:00.000Z", { "2026-12-01": 100, "2026-12-02": 200 }, { rhr: { "2026-12-01": 60 } });
  const b = H.merge(a, {}, "2026-12-17T08:00:00.000Z", { "2026-12-02": 250 }, { rhr: { "2026-12-02": 61 }, hrv: {}, vo2: {} });
  assert.deepEqual(b.steps, { "2026-12-01": 100, "2026-12-02": 250 });
  assert.deepEqual(b.vitals.rhr, { "2026-12-01": 60, "2026-12-02": 61 });
});
