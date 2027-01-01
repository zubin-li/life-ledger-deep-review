// A file exported from the fictional sample holds nothing of the user's own: no name, no profile photo. All data is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { createBackup, importedPayload } from "../core/backup.js";
import { restoredRecords } from "../core/restore.js";

const KEY = "life-ledger-device-profile", OWN = { name: "Alex Example", avatar: "data:image/png;base64,iVBORw0KGgo=" };
const RECORDS = { habits: [], logs: { "2026-01-02": { completed: [], note: "Example" } } };
const SAMPLE = { ...RECORDS, meta: { demo: { version: 1, active: true } } };
const LINK = { suffix: "-preview-demo-showcase-v1" };
const storage = (values = { [KEY]: JSON.stringify(OWN) }) => {
  const items = new Map(Object.entries(values));
  return { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)), removeItem: key => items.delete(key) };
};
const exported = (state, options = {}) => JSON.stringify(createBackup("all", { state, storage: storage(), suffix: "", ...options }));
const ways = { "behind the sample link": [RECORDS, LINK], "loaded into the own workspace": [SAMPLE, {}], "with the name only in the records": [{ ...SAMPLE, profile: OWN }, { storage: storage({}) }] };

for (const [way, [state, options]] of Object.entries(ways)) test(`the sample, ${way}: its file has no name and no photo`, () => {
  const text = exported(state, options);
  assert.ok(!text.includes(OWN.name) && !text.includes(OWN.avatar));
  assert.equal(JSON.parse(text).data.logs["2026-01-02"].note, "Example");
});

test("a complete export of the own workspace still has both, also after a sample has ended and in another preview", () => {
  for (const [meta, suffix] of [[undefined, ""], [{ demo: { version: 1, active: false } }, ""], [undefined, "-preview-day-plan-calendar-v1"]]) {
    const { name, avatar } = JSON.parse(exported({ ...RECORDS, meta }, { suffix })).preferences.values.deviceProfile;
    assert.deepEqual({ name, avatar }, OWN);
  }
});

test("restoring a file of the sample leaves the name and photo on the device alone", () => {
  const picked = importedPayload(JSON.parse(exported(RECORDS, LINK)));
  for (const cloud of [false, true]) {
    const here = storage(), current = { ...RECORDS, ...(cloud && { profile: OWN }) };
    const { records, settings } = restoredRecords({ picked, current, storage: here, cloud, now: 1 });
    settings.write();
    const { name, avatar } = JSON.parse(here.getItem(KEY));
    assert.deepEqual({ name, avatar }, OWN);
    if (cloud) assert.deepEqual([records.profile.name, records.profile.avatar], [OWN.name, OWN.avatar]);
  }
});
