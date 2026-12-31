// Everything a sample leaves on the device, for the tests of its endings: read in one go, before and after a restart.
import assert from "node:assert/strict";
import { base, both, open, picturesInWebKit, reload, showcase } from "./sample-page.mjs";

const PREVIEW = "-preview-demo-showcase-v1";
export const LOCAL = `${base}?mode=local`;

// All three walls hold a sample photo; with `own` the second one also holds one of the user's own.
async function fillWalls(page, own, suffix) {
  await page.evaluate(async ([own, suffix]) => {
    localStorage.setItem(`life-ledger-wall-demo-seeded${suffix}`, "1");
    const blob = window.noFiles ? undefined : await (await fetch("./assets/demo-memories/run-park.jpg")).blob();
    for (const wall of ["", "-2", "-3"]) await new Promise((resolve, reject) => {
      const request = indexedDB.open(`life-ledger-wall${wall}${suffix}`, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("photos", { keyPath: "id" });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const tx = request.result.transaction("photos", "readwrite"), store = tx.objectStore("photos");
        store.clear();
        const row = { type: "image/jpeg", created: 0, x: 50, y: 50, ...(blob && { blob }) };
        store.put({ ...row, id: "demo-run-park", name: "sample" });
        if (own && wall === "-2") store.put({ ...row, id: "0c5a3c1e-example", name: "own", created: 1 });
        tx.oncomplete = () => { request.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    });
  }, [own, suffix]);
}
export const showWalls = page => page.evaluate(() => ["wall", "wall2", "wall3"].forEach(id => LifeLedgerTodayCards.show(id)));
const settled = page => page.waitForTimeout(500);

export async function onDevice(page) {
  await showWalls(page);
  await settled(page);
  const suffix = new URL(page.url()).searchParams.get("local-preview") ? PREVIEW : "";
  return page.evaluate(async suffix => {
    const data = LifeLedgerData.read(), walls = {}, stored = {};
    for (const id of ["wall", "wall2", "wall3"]) {
      const stage = document.querySelector(`#todayView > [data-card="${id}"] .tw-wall-stage`);
      walls[id] = Number(/\/ (\d+)/.exec(stage.getAttribute("aria-label"))?.[1] || 0);
      stored[id] = await new Promise(done => {
        const request = indexedDB.open(`life-ledger-wall${id.slice(4) && `-${id.slice(4)}`}${suffix}`);
        request.onupgradeneeded = () => request.transaction.abort();
        request.onerror = event => { event.preventDefault(); done(0); };
        request.onsuccess = () => { const db = request.result; db.transaction("photos").objectStore("photos").getAllKeys().onsuccess = event => { db.close(); done(event.target.result.length); }; };
      });
    }
    return {
      sample: Boolean(data.meta?.demo?.active), days: Object.keys(data.logs).length, money: data.ledger?.transactions?.length || 0,
      calendarPhotos: document.querySelectorAll(".day-photo-marker").length, walls: Object.values(walls).join(), stored: Object.values(stored).join(),
      ownShown: Boolean(document.querySelector('#todayView img[alt="own"]')) || walls.wall2 === 2,
      notice: !document.querySelector("#demoWorkspaceNotice").hidden, city: /· (.+)$/.exec(document.querySelector("#heroWeather").textContent)?.[1],
      dismissed: localStorage.getItem(suffix ? "life-ledger-preview-demo-showcase-v1-dismissed" : "life-ledger-demo-dismissed-v1") === "1",
    };
  }, suffix);
}
// The same twice: at once and after a restart.
export async function onDeviceNowAndLater(page) {
  const now = await onDevice(page);
  await reload(page);
  return [now, await onDevice(page)];
}

// An open sample with filled walls, behind the showcase link or in the local edition, optionally with one own photo.
export function ending(name, run, { own = false } = {}) {
  both(`${name}${own ? ", with one photo of the user's own" : ""}`, async (page, mac) => {
    // One fixed day: how many sample photos the month shows and the hours of the forecast depend on it.
    await page.clock.setFixedTime(new Date("2026-12-30T12:00:00Z"));
    await page.route("https://api.open-meteo.com/**", route => {
      const hours = Array.from({ length: 96 }, (_, i) => new Date(Date.UTC(2026, 11, 29, i)).toISOString().slice(0, 16)), zero = hours.map(() => 0);
      return route.fulfill({ json: { utc_offset_seconds: 0, current: { time: "2026-12-30T12:00", weather_code: 0, temperature_2m: 5 }, hourly: { time: hours, temperature_2m: zero, weather_code: zero } } });
    });
    if (mac) { await picturesInWebKit(page); await page.addInitScript(() => { window.noFiles = true; }); }
    await open(page, `${showcase}&demo-reset=1`); // written on that day
    await fillWalls(page, own, PREVIEW);
    await reload(page);
    await run(page, { own, fill: suffix => fillWalls(page, own, suffix) });
  });
}

export const same = (states, expected, label) => states.forEach((state, i) => assert.deepEqual(state, expected, `${label}: ${i ? "after a restart" : "at once"}`));
export const BLANK = { sample: false, days: 0, money: 0, calendarPhotos: 0, walls: "0,0,0", stored: "0,0,0", ownShown: false, notice: false, city: "London", dismissed: true };
export const OWN = { walls: "0,1,0", stored: "0,1,0", ownShown: true };

// Undo needs the sample's photos, so a restore keeps them, unseen.
export const RESTORED = own => ({ ...BLANK, days: 1, ...(own && OWN), stored: own ? "1,2,1" : "1,1,1" });

export async function sampleShown(page, own) {
  const state = await onDevice(page);
  assert.deepEqual([state.sample, state.notice, state.city, state.walls, state.stored, state.ownShown, state.dismissed], [true, true, "Berlin", own ? "1,2,1" : "1,1,1", own ? "1,2,1" : "1,1,1", own, false]);
  assert.ok(state.days > 50 && state.money > 20 && state.calendarPhotos > 0, JSON.stringify(state));
  return state;
}

// The question of "Clear this device" is answered with yes and kept for the test.
export async function clearDevice(page) {
  await page.evaluate(() => { window.appConfirm = async text => { sessionStorage.setItem("asked", text); return true; }; });
  await page.evaluate(() => document.querySelector("#settingsButton").click());
  await Promise.all([page.waitForEvent("load"), page.locator("#settingsClearLocal").click()]);
  await page.waitForFunction(() => window.LifeLedgerData?.read());
  return page.evaluate(() => sessionStorage.getItem("asked"));
}
