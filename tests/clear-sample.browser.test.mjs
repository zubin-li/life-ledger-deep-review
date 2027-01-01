// "Clear demo" may only ever remove an unchanged sample. Everything here is fictional.
import assert from "node:assert/strict";
import { PHOTO, WRITE, assertKept, base, both, clear, freshSample, moveToLocalEdition, open, putPhoto, read, reload, showcase, update } from "./helpers/sample-page.mjs";

both("one entry within a minute of loading: no button, and the entry survives restarts", async page => {
  await update(page, WRITE);
  await assertKept(page);
  await page.reload();
  await assertKept(page);
  assert.equal((await read(page)).mine, "My own example");
  await moveToLocalEdition(page);
  await open(page, `${base}?mode=local`);
  await assertKept(page);
  assert.equal((await read(page)).mine, "My own example");
});

both("a changed sample opened with demo-reset=1 is still there", async page => {
  await update(page, WRITE);
  await page.evaluate(() => LifeLedgerStateStore.flush());
  await open(page, `${showcase}&demo-reset=1`);
  assert.deepEqual([(await read(page)).active, (await read(page)).mine], [true, "My own example"]);
});

both("any other part of the records counts as a change", async page => {
  for (const [part, change] of Object.entries({
    habits: 'data.habits[0].name = "Example";', reviews: 'data.reviews["2020-01"] = "Example";', dailyGoals: 'data.dailyGoals["2020-01-01"] = [{ id: "g", text: "Example" }];',
    weeklyGoals: 'data.weeklyGoals["2020-W01"] = [{ id: "g", text: "Example" }];', longTermGoals: 'data.longTermGoals.push({ id: "g", title: "Example" });',
    planning: 'data.planning = { ...data.planning, example: 1 };', weeklyOutputs: 'data.weeklyOutputs["2020-W01"] = "Example";', focusSessions: "data.focusSessions.pop();",
    focusSettings: "data.focusSettings.focusMinutes = 26;", quoteSettings: 'data.quoteSettings = { mode: "custom", items: ["Example"] };', profile: 'data.profile = { name: "Example" };',
    health: 'data.health = { steps: { "2020-01-01": 1 } };', ledgerSettings: "data.ledger.settings.monthlyBudgetMinor = 12345;", partAddedLater: "data.example = 1;",
  })) {
    const before = await page.evaluate(() => JSON.stringify(LifeLedgerData.read()));
    await clear(page).waitFor({ state: "visible" });
    await update(page, change);
    assert.equal(await clear(page).isHidden(), true, part);
    await update(page, `const old = ${before}; for (const key of Object.keys(data)) delete data[key]; Object.assign(data, old);`);
  }
});

both("only a wall photo added: no button, at once and after a restart", async (page, mac) => {
  await clear(page).waitFor({ state: "visible" });
  await page.locator('#todayView > [data-card="wall"]').waitFor({ state: "visible" });
  if (mac) await putPhoto(page, "life-ledger-wall-preview-demo-showcase-v1"); // test WebKit stores no files
  else {
    await page.locator("#tcEditToggle").click();
    await page.locator('#todayView > [data-card="wall"] [data-tc="settings"]').click();
    await page.locator(".tw-wall-files").first().setInputFiles(PHOTO);
    await assertKept(page);
  }
  await reload(page);
  await assertKept(page);
});

both("only a day photo added: no button, and the sample is not dropped at start", async page => {
  await page.evaluate(() => { const [date, log] = Object.entries(LifeLedgerData.read().logs).filter(([day]) => !LifeLedgerPage.isFutureDate(day)).at(-1); openMoodReasonDialog(date, log.mood); });
  await page.locator("#moodPhotoInput").setInputFiles(PHOTO);
  await assertKept(page);
  await reload(page);
  await assertKept(page);
  await moveToLocalEdition(page);
  await putPhoto(page, "life-ledger-photos");
  await open(page, `${base}?mode=local`);
  assert.equal((await read(page)).active, true);
  await assertKept(page);
});

both("records changed while the question is open: nothing is cleared", async page => {
  for (const button of ["#clearDemoWorkspace", "#demoPreviewReset"]) {
    await freshSample(page);
    await page.locator(button).waitFor({ state: "visible" });
    await page.evaluate(change => { window.appConfirm = async () => { LifeLedgerData.update(new Function("data", change)); return true; }; }, WRITE);
    const { logs } = await read(page);
    await page.locator(button).click();
    await page.getByText("Nothing was cleared", { exact: false }).waitFor({ timeout: 5000 });
    assert.deepEqual(await read(page), { active: true, logs: logs + 1, mine: "My own example" }, button);
    await assertKept(page);
  }
});

both("Clear this device in Settings asks first behind the sample link too", async page => {
  await update(page, WRITE);
  await page.evaluate(() => { localStorage.setItem("life-ledger-device-profile", '{"name":"Example"}'); window.asked = []; window.appConfirm = async text => { asked.push(text); return false; }; });
  await page.locator("#settingsButton").click();
  assert.match(await page.locator("#settingsClearHelp").textContent(), /^Removes the sample data .*; name and picture, .* stay$/);
  await page.locator("#settingsClearLocal").click();
  await page.waitForTimeout(300);
  assert.equal((await read(page)).mine, "My own example");
  assert.match(await page.evaluate(() => asked.join()), /^Clear local records\?.*cannot be undone/);
  await page.evaluate(() => { window.appConfirm = async () => true; });
  await Promise.all([page.waitForEvent("load"), page.locator("#settingsClearLocal").click()]);
  await page.waitForFunction(() => window.LifeLedgerData?.read());
  assert.deepEqual(await read(page), { active: false, logs: 0, mine: undefined });
  assert.equal(await page.evaluate(() => localStorage.getItem("life-ledger-device-profile")), '{"name":"Example"}');
});

both("a synced workspace is never cleared, with either cloud provider", async page => {
  for (const [cloudMode, hostedCloudMode] of [[true, false], [true, true]]) {
    await clear(page).waitFor({ state: "visible" });
    const before = await read(page);
    // CloudBase syncs with hostedCloudMode off (core/config.js).
    await page.evaluate(modes => { Object.assign(LifeLedgerPage.page, modes); window.asked = 0; window.appConfirm = async () => { window.asked++; return true; }; }, { cloudMode, hostedCloudMode });
    await clear(page).click();
    await page.getByText("Nothing was cleared", { exact: false }).waitFor({ timeout: 5000 });
    assert.deepEqual([await read(page), await page.evaluate(() => window.asked)], [before, 0]);
    await page.reload();
  }
});
