// What the app does by itself with an active sample: at start, on a language switch, with a newer sample. It may only
// touch an unchanged one. Everything here is fictional.
import assert from "node:assert/strict";
import { ADD_ENTRY, WRITE, assertKept, base, both, clear, ledgerNotes, moveToLocalEdition, open, putPhoto, read, records, refusePhotos, reload, showcase, update } from "./helpers/sample-page.mjs";

// The old check compared the last save with noon of the sample's day, so an edit made around noon looked like none.
both("an entry made within a minute of the sample's own time survives the clean-up at start", async page => {
  await page.clock.setFixedTime(new Date("2026-12-20T12:00:20"));
  await open(page, `${showcase}&demo-reset=1`);
  await update(page, WRITE);
  await moveToLocalEdition(page);
  await open(page, `${base}?mode=local`);
  assert.deepEqual({ ...await read(page), logs: 0 }, { active: true, logs: 0, mine: "My own example" });
});

both("an unchanged sample is dropped at start; one without a mark is kept", async page => {
  await moveToLocalEdition(page);
  await open(page, `${base}?mode=local`);
  await page.waitForFunction(() => !LifeLedgerData.read().meta.demo?.active);
  assert.equal((await read(page)).logs, 0);
  await moveToLocalEdition(page, "delete data.meta.demo.mark; data.meta.updatedAt = Date.parse(data.meta.demo.seededAt);");
  await open(page, `${base}?mode=local`);
  assert.equal((await read(page)).active, true);
  await assertKept(page);
});

// A sample written by an earlier release, as this version finds it: with an older persona number.
const makeOlder = (page, change = "") => page.evaluate(async source => {
  const key = "life-ledger-preview-demo-showcase-v1", state = JSON.parse(LifeLedgerStateStore.getItem(key));
  state.meta.demo.persona -= 1;
  new Function("data", source)(state);
  LifeLedgerStateStore.setItem(key, JSON.stringify(state));
  await LifeLedgerStateStore.flush();
}, change);
const persona = page => page.evaluate(() => LifeLedgerData.read().meta.demo.persona);

both("a newer version of the sample replaces an unchanged older one, never one with the user's changes", async page => {
  const current = await persona(page);
  await makeOlder(page);
  await page.reload();
  await page.waitForFunction(version => LifeLedgerData.read().meta.demo.persona === version, current);
  await clear(page).waitFor({ state: "visible" });
  await update(page, WRITE);
  await makeOlder(page);
  await reload(page);
  assert.deepEqual([(await read(page)).mine, await persona(page)], ["My own example", current - 1]);
  await assertKept(page);
});

both("an older sample without a mark, or with a photo of the user's own, is not replaced either", async page => {
  const current = await persona(page);
  await makeOlder(page, "delete data.meta.demo.mark;");
  await reload(page);
  assert.equal(await persona(page), current - 1);
  await page.goto(`${showcase}&demo-reset=1`);
  await clear(page).waitFor({ state: "visible" });
  await makeOlder(page);
  await putPhoto(page, "life-ledger-photos-preview-demo-showcase-v1");
  await reload(page);
  assert.equal(await persona(page), current - 1);
});

both("starting again never clips or rewrites a changed or unmarked sample", async page => {
  for (const strip of ["", "delete data.meta.demo.mark;"]) {
    await page.goto(`${showcase}&demo-reset=1`);
    await clear(page).waitFor({ state: "visible" });
    // An entry dated tomorrow, as after a flight west, and moods and check-ins from before the sample's last realignment.
    await update(page, `${ADD_ENTRY("mine-1", "My own entry", 1)} delete data.meta.demo.insightAlign; for (const log of Object.values(data.logs)) { log.mood = "My mood"; log.completed = []; } ${strip}`);
    const before = await page.evaluate(() => JSON.stringify([LifeLedgerData.read().logs, LifeLedgerData.read().focusSessions]));
    await reload(page);
    assert.deepEqual(await ledgerNotes(page), ["My own entry"], strip);
    assert.equal(await page.evaluate(() => JSON.stringify([LifeLedgerData.read().logs, LifeLedgerData.read().focusSessions])), before, strip);
    await assertKept(page);
  }
});

both("switching the language leaves a changed sample as it is", async page => {
  // "Salary" is also a word of the sample, which the language switch translates.
  await update(page, ADD_ENTRY("mine-1", "Salary", 0));
  const before = await page.evaluate(() => JSON.stringify({ ...LifeLedgerData.read(), meta: 0 }));
  await page.evaluate(() => LifeLedgerPage.changeLanguage("de"));
  await page.waitForTimeout(300);
  assert.deepEqual(await ledgerNotes(page), ["Salary"]);
  assert.equal(await page.evaluate(() => JSON.stringify({ ...LifeLedgerData.read(), meta: 0 })), before);
});

// A photo of the user's own, storage that cannot be read and the cloud count as changed for every step. The same two
// steps without any of them do touch the records, which shows that there was something to do.
const PROTECTED = {
  "nothing": null,
  "a day photo": page => putPhoto(page, "life-ledger-photos-preview-demo-showcase-v1"),
  "photo storage that cannot be read": refusePhotos,
};
for (const [label, protect] of Object.entries(PROTECTED)) both(`start and a language switch with ${label} added to the sample`, async page => {
  await page.clock.setFixedTime(new Date("2026-12-20T15:00:00"));
  await open(page, `${showcase}&demo-reset=1`);
  await protect?.(page);
  await page.clock.setFixedTime(new Date("2026-12-10T15:00:00")); // its last entries are dated in the future now
  const before = await records(page);
  await reload(page);
  assert.equal(await records(page) === before, Boolean(protect), "start");
  const started = await records(page);
  await page.evaluate(() => LifeLedgerPage.changeLanguage("de"));
  await page.waitForTimeout(300);
  assert.equal(await records(page) === started, Boolean(protect), "language");
});

both("a language switch leaves a synced sample alone", async page => {
  await page.evaluate(() => { LifeLedgerPage.page.cloudMode = true; });
  const before = await records(page);
  await page.evaluate(() => LifeLedgerPage.changeLanguage("de"));
  await page.waitForTimeout(300);
  assert.equal(await records(page), before);
});
