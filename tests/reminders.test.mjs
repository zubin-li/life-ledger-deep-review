// Daily reminder store (ui/reminders.js): stored choice read back, switched off without notification
// permission, saved through the device-preference core, one notification a day after the chosen time.
import test from "node:test";
import assert from "node:assert/strict";

const store = new Map();
const sent = [];
const notification = { permission: "default", requestPermission: async () => notification.permission };
Object.assign(globalThis, {
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
  window: { setInterval: () => 1, Notification: notification },
  Notification: notification,
  showToast: () => {},
  document: { addEventListener() {}, querySelector: () => null },
});
globalThis.Notification = function Notification(title, options) { sent.push(options.tag); };
Object.assign(globalThis.Notification, notification);
Object.defineProperty(globalThis.Notification, "permission", { get: () => notification.permission });
globalThis.window.Notification = globalThis.Notification;
globalThis.LifeLedgerCore = {
  devicePrefs: await import("../core/device-prefs.js"),
  i18n: { translate: (lang, key, vars) => (vars?.time ? `${key}@${vars.time}` : key) },
};
(await import("../ui/page.js")).pageState.currentLang = "en";
const reminders = await import("../ui/reminders.js");

test("a stored reminder without notification permission is switched off and saved so", () => {
  store.set("life-ledger-reminder", JSON.stringify({ enabled: true, time: "08:30" }));
  notification.permission = "default";
  reminders.reloadReminders();
  assert.deepEqual(JSON.parse(store.get("life-ledger-reminder")), { enabled: false, time: "08:30" });
  assert.equal(reminders.reminderSettings().enabled, false);
  assert.equal(reminders.reminderStatus().title, "reminder.off");
  assert.equal(reminders.reminderStatus().card, "reminder.cardOff");
});

test("saving with permission enables it; the status reads ready with the time", async () => {
  notification.permission = "granted";
  assert.equal(await reminders.saveReminder({ enabled: true, time: "00:00" }), true);
  assert.equal(JSON.parse(store.get("life-ledger-reminder")).enabled, true);
  assert.equal(reminders.reminderStatus().card, "reminder.cardOn@00:00");
  assert.equal(reminders.reminderStatus().kind, "ready");
});

test("the daily reminder goes out once per day after the chosen time", async () => {
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(sent.length, 1, "saving re-armed the clock, which sent today's reminder right away (00:00 has passed)");
  await reminders.maybeSendDailyReminder();
  await reminders.maybeSendDailyReminder();
  assert.equal(sent.length, 1);
  assert.equal(JSON.parse(store.get("life-ledger-reminder")).lastSent, new Date().toISOString().slice(0, 10));
});

test("refused permission keeps it off and the dialog open; blocked status", async () => {
  notification.permission = "denied";
  assert.equal(await reminders.saveReminder({ enabled: true, time: "21:00" }), false);
  assert.equal(reminders.reminderSettings().enabled, false);
  assert.equal(reminders.reminderStatus().kind, "blocked");
});
