// When each record last changed (core/times.js): what gets a time, what a time says after the content changed under
// it, and that the text written from the pieces is the text of the whole state.
import test from "node:test";
import assert from "node:assert/strict";
import { snapshot, joined, stamp, timeOf, follow, withOwnTimes } from "../core/times.js";
import { mergeCloudStates as oldMerge } from "./fixtures/sync-merge-2.3.10.mjs";

const clone = value => JSON.parse(JSON.stringify(value));
const edit = (state, minute, change) => {
  const before = snapshot(state);
  change(state);
  return stamp(state, before, minute);
};
const note = ["logs", "2026-12", "-31", "note"], tick = ["done", "walk", "2026-12", "-31"];
const fresh = () => ({ habits: [], logs: { "2026-12-31": { completed: [], mood: null, note: "" } }, meta: {} });

test("the text put together from the pieces is the text of the whole state", () => {
  const states = [
    {}, { logs: {} }, { habits: [], logs: {}, meta: {}, reviews: {} }, { logs: [] }, { logs: null, x: null },
    { logs: { "2026-12-31": { note: "中文 \"quoted\"\nsecond line \\ \u2028", completed: ["a"] }, 'we"ird\\': { note: "q" } } },
    JSON.parse('{"__proto__":{"a":1},"logs":{"__proto__":{"note":"p"},"2026-12-30":{}}}'),
    { a: undefined, logs: { "2026-12-31": undefined }, b: { c: undefined, d: [undefined] }, times: undefined, z: 1 },
    { logs: { "2026-12-31": {} }, ledger: { transactions: [] } },
  ];
  for (const state of states) {
    assert.equal(joined(snapshot(state)), JSON.stringify(state));
    // ... also after the times were noted, wherever `times` stands among the parts.
    const before = snapshot(state);
    state.habits = [{ id: "__proto__", name: "p" }, { id: 'q"', name: "q" }];
    assert.equal(joined(stamp(state, before, 100)), JSON.stringify(state));
  }
});

test("the times keep their place among the parts when they were there before", () => {
  const state = { logs: {}, times: undefined, meta: {} };
  const out = edit(state, 100, s => { s.reviews = { "2026-12": "r" }; });
  assert.equal(joined(out), JSON.stringify(state));
  assert.equal(timeOf(state, ["reviews", "2026-12"]), 100);
});

test("each day item and each check-in has its own time, and nothing gets one for being empty", () => {
  const state = fresh();
  edit(state, 100, s => { s.logs["2026-12-31"].completed = ["walk"]; });
  assert.deepEqual(state.times, { done: { walk: { "2026-12": { "-31": 100 } } } });
  edit(state, 110, s => { s.logs["2026-12-31"].note = "a"; });
  edit(state, 120, s => { s.logs["2026-12-31"].mood = "calm"; });
  edit(state, 130, s => { s.logs["2026-12-31"].moodReason = "sun"; });
  assert.deepEqual(["note", "mood", "moodReason"].map(field => timeOf(state, ["logs", "2026-12", "-31", field])), [110, 120, 130]);
  assert.equal(timeOf(state, tick), 100);
  edit(state, 140, s => { s.logs["2026-12-31"].completed = []; });
  assert.equal(timeOf(state, tick), 140);
  assert.equal(state.times.done.walk["2026-12"]["-31"], -140);
  assert.equal(timeOf(state, note), 110);
  edit(state, 150, s => { s.logs["2026-12-31"].note = ""; });
  assert.equal(timeOf(state, note), 150, "a deleted note keeps the time it was deleted");
  const times = state.times;
  edit(state, 160, () => {});
  assert.equal(state.times, times, "saving without a change notes nothing");
});

test("a record that only changed the order of its names has not changed", () => {
  const state = { habits: [{ id: "h", name: "Walk", icon: "sun" }], logs: {} };
  edit(state, 100, s => { s.habits = [{ icon: "sun", name: "Walk", id: "h" }]; });
  assert.equal(state.times, undefined);
});

test("habits, weekly goals, daily goals and reviews are timed one by one", () => {
  const state = { habits: [{ id: "h1", name: "a" }, { id: "h2", name: "b" }], logs: {}, weeklyGoals: {}, dailyGoals: {}, weeklyOutputs: {}, weeklyReviews: {}, reviews: {} };
  edit(state, 100, s => { s.habits[0].name = "renamed"; });
  assert.deepEqual(state.times, { habits: { h1: state.times.habits.h1 } });
  edit(state, 110, s => { s.habits[1].active = false; });
  edit(state, 120, s => { s.weeklyGoals.w = [{ id: "g1", text: "x" }, { id: "g2", text: "y" }]; });
  edit(state, 130, s => { s.weeklyGoals.w = [s.weeklyGoals.w[1]]; });
  edit(state, 140, s => {
    s.dailyGoals["2026-12-31"] = [{ id: "d", text: "t" }];
    s.weeklyOutputs.w = "out"; s.weeklyReviews.w = { text: "review" }; s.reviews["2026-12"] = "month"; s.reviews["2026"] = "year";
  });
  assert.deepEqual([["habits", "h1"], ["habits", "h2"], ["weeklyGoals", "w", "g1"], ["weeklyGoals", "w", "g2"], ["dailyGoals", "2026-12-31"],
    ["weeklyOutputs", "w"], ["weeklyReviews", "w"], ["reviews", "2026-12"], ["reviews", "2026"]].map(path => timeOf(state, path)),
  [100, 110, 130, 120, 140, 140, 140, 140, 140]);
  edit(state, 150, s => { s.habits = [s.habits[1]]; });
  assert.equal(timeOf(state, ["habits", "h1"]), 150);
  assert.equal(timeOf(state, ["habits", "h2"]), 110);
});

test("records with a time of their own: only that they are gone, and then that they came back, is noted", () => {
  const state = { logs: {}, longTermGoals: [], focusSessions: [], planning: { phases: [], note: "" }, ledger: { transactions: [] } };
  edit(state, 100, s => {
    s.longTermGoals = [{ id: "g", updatedAt: 1 }]; s.focusSessions = [{ id: "f" }];
    s.planning.phases = [{ id: "p" }]; s.ledger.transactions = [{ id: "t" }];
  });
  const paths = [["longTermGoals", "g"], ["focusSessions", "f"], ["planning", "p"], ["ledger", "transactions", "t"]];
  assert.deepEqual(paths.map(path => timeOf(state, path)), [undefined, undefined, undefined, undefined]);
  edit(state, 110, s => { s.longTermGoals[0].updatedAt = 2; s.ledger.transactions[0].note = "n"; });
  assert.deepEqual(paths.map(path => timeOf(state, path)), [undefined, undefined, undefined, undefined]);
  const kept = clone(state);
  edit(state, 120, s => { s.longTermGoals = []; s.focusSessions = []; s.planning.phases = []; s.ledger.transactions = []; });
  assert.deepEqual(paths.map(path => timeOf(state, path)), [120, 120, 120, 120]);
  edit(state, 130, s => { Object.assign(s, { longTermGoals: kept.longTermGoals, focusSessions: kept.focusSessions, planning: kept.planning, ledger: kept.ledger }); });
  assert.deepEqual(paths.map(path => timeOf(state, path)), [130, 130, 130, 130], "brought back: their own times are from before");
  edit(state, 140, s => { s.longTermGoals = [{ id: "g", updatedAt: 140 * 60_000 }]; });
  assert.equal(timeOf(state, ["longTermGoals", "g"]), undefined, "changed again, it says so itself");
});

test("ledger accounts, categories, fixed items and budgets are timed one by one, its settings as one", () => {
  const state = { logs: {}, ledger: { accounts: [{ id: "a", name: "Cash" }], categories: [{ id: "c" }], recurring: [], budgets: [], settings: { currency: "EUR" }, transactions: [] } };
  edit(state, 100, s => { s.ledger.accounts[0].name = "Wallet"; });
  assert.deepEqual(state.times, { ledger: { accounts: { a: state.times.ledger.accounts.a } } });
  edit(state, 110, s => { s.ledger.categories[0].name = "Food"; s.ledger.recurring = [{ id: "r" }]; s.ledger.settings.currency = "CNY"; });
  edit(state, 120, s => { s.ledger.budgets = [{ month: "2026-12", categoryId: "c", limitMinor: 5 }]; });
  edit(state, 125, s => { s.ledger.budgets[0].id = "later"; });
  assert.deepEqual([["ledger", "accounts", "a"], ["ledger", "categories", "c"], ["ledger", "recurring", "r"], ["ledger", "settings"], ["ledger", "budgets", "2026-12/c"]]
    .map(path => timeOf(state, path)), [100, 110, 110, 110, 120]);
});

test("any other part, also one added later, has one time; meta, health, insights and profile have none", () => {
  const state = { logs: {}, meta: {} };
  edit(state, 100, s => { s.focusSettings = { sound: true }; s.prefs = { a: 1 }; s.addedLater = [1]; s.meta.updatedAt = 5; s.health = { sleep: {} }; s.insights = { weeks: {} }; s.profile = { name: "Sam", updatedAt: 1 }; });
  assert.deepEqual(Object.keys(state.times).sort(), ["addedLater", "focusSettings", "prefs"]);
});

test("names from a file: a habit called note or __proto__", () => {
  const state = fresh();
  edit(state, 77, s => { s.logs["2026-12-31"].note = "n"; s.logs["2026-12-31"].completed = ["note", "__proto__"]; });
  edit(state, 99, s => { s.logs["2026-12-31"].completed = ["__proto__"]; });
  assert.equal(timeOf(state, ["done", "note", "2026-12", "-31"]), 99);
  assert.equal(timeOf(state, ["done", "__proto__", "2026-12", "-31"]), 77);
  assert.equal(timeOf(state, note), 77);
  assert.equal(Object.getPrototypeOf(state.times.done), Object.prototype);
  assert.equal(timeOf(clone(state), ["done", "__proto__", "2026-12", "-31"]), 77);
});

// Every kind of record: where its time is, and how it is written (value undefined: deleted; minute: the page's clock).
const inList = (list, fields) => (s, value, minute) => {
  const box = list(s), at = box.findIndex(item => item.id === "x");
  if (at >= 0) box.splice(at, 1);
  if (value !== undefined) box.push({ id: "x", ...fields(value, minute) });
};
const inBox = (box, key) => (s, value) => { if (value === undefined) delete box(s)[key]; else box(s)[key] = value; };
const named = value => ({ name: value });
const own = (value, minute) => ({ name: value, updatedAt: minute * 60_000 });
const DAY = "2026-12-31", KINDS = {
  note: [note, inBox(s => s.logs[DAY], "note")],
  mood: [["logs", "2026-12", "-31", "mood"], inBox(s => s.logs[DAY], "mood")],
  habit: [["habits", "x"], inList(s => s.habits, named)],
  "weekly goal": [["weeklyGoals", "w", "x"], inList(s => s.weeklyGoals.w, named)],
  "daily goals": [["dailyGoals", DAY], inBox(s => s.dailyGoals, DAY)],
  "weekly output": [["weeklyOutputs", "w"], inBox(s => s.weeklyOutputs, "w")],
  "weekly review": [["weeklyReviews", "w"], inBox(s => s.weeklyReviews, "w")],
  review: [["reviews", "2026"], inBox(s => s.reviews, "2026")],
  account: [["ledger", "accounts", "x"], inList(s => s.ledger.accounts, named)],
  category: [["ledger", "categories", "x"], inList(s => s.ledger.categories, named)],
  "fixed item": [["ledger", "recurring", "x"], inList(s => s.ledger.recurring, named)],
  budget: [["ledger", "budgets", "2026-12/c"], inList(s => s.ledger.budgets, value => ({ month: "2026-12", categoryId: "c", limitMinor: value }))],
  "ledger settings": [["ledger", "settings"], inBox(s => s.ledger, "settings")],
  "any other part": [["prefs"], inBox(s => s, "prefs")],
  // These carry a time of their own, written by the page with the same clock.
  entry: [["ledger", "transactions", "x"], inList(s => s.ledger.transactions, own), s => s.ledger.transactions[0]],
  "long-term goal": [["longTermGoals", "x"], inList(s => s.longTermGoals, own), s => s.longTermGoals[0]],
  phase: [["planning", "x"], inList(s => s.planning.phases, (value, minute) => ({ name: value, updatedAt: new Date(minute * 60_000).toISOString() })), s => s.planning.phases[0]],
};
const CLOCKS = { right: [100, 110, 120, 130], "behind at every step": [100, 90, 80, 70], "behind for the change": [100, 90, 120, 130], "behind for the deletion": [100, 110, 105, 130], "behind for the undo": [100, 110, 120, 115] };

for (const [kind, [path, write, record]] of Object.entries(KINDS)) {
  test(`${kind}: made, changed, deleted and brought back, its time never goes back, whichever clock is behind`, () => {
    for (const [name, clock] of Object.entries(CLOCKS)) {
      let state = { habits: [], logs: { [DAY]: { completed: [] } }, weeklyGoals: { w: [] }, dailyGoals: {}, weeklyOutputs: {}, weeklyReviews: {}, reviews: {}, longTermGoals: [],
        planning: { phases: [] }, ledger: { accounts: [], categories: [], recurring: [], budgets: [], transactions: [] }, meta: {} };
      // The undo puts back the record as it was deleted, with the time it had then.
      for (const [step, value, from] of [[0, "a"], [1, "b"], [2, undefined], [3, "b", 1]]) {
        edit(state, clock[step], s => write(s, value, clock[from ?? step]));
        state = clone(withOwnTimes(clone(state))); // saved and loaded
        const time = Math.max(timeOf(state, path) ?? 0, new Date(record?.(state)?.updatedAt ?? 0).getTime() / 60_000);
        assert.equal(time, Math.max(...clock.slice(0, step + 1)), `clock ${name}, step ${step + 1}`);
      }
    }
  });
}

test("a time of its own that is none counts as missing, and the rest is noted", () => {
  for (const updatedAt of [{ toString: 1 }, [], null, undefined, true, "soon", NaN, -5, 1e300]) {
    const state = { ...fresh(), longTermGoals: [{ id: "g", title: "x", updatedAt }] };
    edit(state, 100, s => { s.longTermGoals = []; s.logs[DAY].note = "n"; });
    assert.deepEqual([timeOf(state, ["longTermGoals", "g"]), timeOf(state, note)], [100, 100]);
  }
});

test("a check-in and the plan as a whole: their time never goes back either", () => {
  for (const [name, clock] of Object.entries(CLOCKS)) {
    let state = { ...fresh(), planning: { phases: [], note: "", updatedAt: 0 } };
    clock.forEach((minute, step) => {
      edit(state, minute, s => {
        s.logs[DAY].completed = step % 2 ? [] : ["walk"];
        s.planning = { ...s.planning, note: `n${step}`, updatedAt: minute * 60_000 };
      });
      state = clone(withOwnTimes(clone(state))); // saved and loaded
      const expected = Math.max(...clock.slice(0, step + 1));
      assert.equal(timeOf(state, tick), expected, `check-in, clock ${name}`);
      assert.equal(Math.max(timeOf(state, ["planning", ""]) ?? 0, state.planning.updatedAt / 60_000), expected, `plan, clock ${name}`);
    });
  }
});

test("a made-up future time does not come back with the next edit", () => {
  const state = fresh();
  edit(state, 100, s => { s.logs["2026-12-31"].note = "t"; });
  state.times = { logs: { "2026-12": { "-31": { note: "2000000000.zzzzz" } } } };
  assert.equal(timeOf(state, note), undefined);
  edit(state, 610, s => { s.logs["2026-12-31"].note = "t2"; });
  assert.equal(timeOf(state, note), 610);
});

test("the app's own tidying keeps the time with the content and gives none to what had none", () => {
  const state = { logs: {}, ledger: { accounts: [{ id: "a", name: "Cash" }, { id: "b", name: "Bank" }] } };
  edit(state, 210, s => { s.ledger.accounts[0].name = "Wallet"; });
  edit(state, null, s => { for (const account of s.ledger.accounts) account.currency = "EUR"; s.ledger.accounts.push({ id: "new" }); });
  assert.equal(timeOf(state, ["ledger", "accounts", "a"]), 210);
  assert.deepEqual(Object.keys(state.times.ledger.accounts), ["a"]);
});

test("the app's own tidying hands no time on to other content", () => {
  const state = { logs: {}, ledger: { accounts: ["a", "b", "c"].map(id => ({ id, name: id, tags: [{ x: 1 }] })) } };
  edit(state, 210, s => { for (const account of s.ledger.accounts) account.name += "!"; });
  edit(state, null, s => { const [a, b] = s.ledger.accounts; a.name = "changed"; b.tags[0].y = 2; s.ledger.accounts.pop(); });
  assert.deepEqual(["a", "b", "c"].map(id => timeOf(state, ["ledger", "accounts", id])), [undefined, 210, undefined]);
  assert.deepEqual(Object.keys(state.times.ledger.accounts), ["b"]);
});

test("anything else a file may hold is no time", () => {
  const state = fresh();
  edit(state, 600, s => { s.logs["2026-12-31"].note = "t"; s.logs["2026-12-31"].completed = ["walk"]; });
  const good = state.times.logs["2026-12"]["-31"].note, print = good.slice(good.indexOf("."));
  for (const entry of ["123abc" + print, "600", "1e5" + print, " 600" + print, "-5" + print, "0600" + print, "99999999999" + print, 600, 1.5, null, {}, [good], true, undefined]) {
    state.times.logs["2026-12"]["-31"].note = entry;
    assert.equal(timeOf(state, note), undefined, JSON.stringify(entry));
  }
  for (const entry of [1.5, "600", -600, 2 ** 40, 0, NaN, null, {}]) {
    state.times.done.walk["2026-12"]["-31"] = entry;
    assert.equal(timeOf(state, tick), undefined, String(entry));
  }
  for (const times of [5, "x", [], { logs: 5, done: "no" }]) {
    const broken = { ...state, times };
    assert.equal(timeOf(broken, note), undefined);
    assert.equal(timeOf(broken, tick), undefined);
  }
});

// A restored file's ledger is stored as it is until Money tidies it. Noting must never make that save fail.
test("records of the wrong shape do not stop a save from being noted", () => {
  for (const ledger of [{ budgets: [null, 5, "x"], accounts: {}, categories: "no" }, { budgets: {} }, { budgets: "x", transactions: 3 }, "junk", null]) {
    const state = { logs: { "2026-12-31": "junk" }, weeklyGoals: { w: [null, "old goal"] }, planning: 5, ledger };
    edit(state, 100, s => { s.ledger = { accounts: [{ id: "a" }], budgets: [] }; });
    assert.equal(timeOf(state, ["ledger", "accounts", "a"]), 100);
  }
});

test("put together from several copies, each item takes the latest time that fits what is there", () => {
  const first = fresh(), second = fresh();
  edit(first, 100, s => { s.logs["2026-12-31"].note = "same"; s.logs["2026-12-31"].completed = ["walk"]; s.prefs = { a: 1 }; });
  edit(second, 300, s => { s.logs["2026-12-31"].note = "same"; s.logs["2026-12-31"].completed = ["run"]; });
  edit(second, 400, s => { s.prefs = { a: 2 }; });
  const result = { ...clone(first), logs: { "2026-12-31": { completed: ["walk", "run"], note: "same" } } };
  const one = follow(result, [first, second]), other = follow(result, [second, first]);
  assert.equal(JSON.stringify(one), JSON.stringify(other), "the same text from both sides");
  result.times = one;
  assert.deepEqual([note, tick, ["done", "run", "2026-12", "-31"], ["prefs"]].map(path => timeOf(result, path)), [300, 100, 300, 100]);
  assert.equal(follow(result, [fresh(), fresh()]), undefined);
});

test("times mixed up by an older version's merge read as unknown, never as a wrong time", () => {
  const base = fresh();
  edit(base, 600, s => { s.logs["2026-12-31"].note = "A"; s.habits = [{ id: "h", name: "Walk", color: "a" }]; });
  base.meta.updatedAt = 600;
  // This device changes the note and the name; the one not updated changes the note later and the colour.
  const here = clone(base);
  edit(here, 610, s => { s.logs["2026-12-31"].note = "here"; s.habits[0].name = "Run"; });
  here.meta.updatedAt = 610;
  const old = clone(base);
  old.logs["2026-12-31"].note = "old"; old.habits[0].color = "b"; old.meta.updatedAt = 620;
  for (const merged of [oldMerge(base, here, old), oldMerge(base, old, here), oldMerge(undefined, clone(old), here)]) {
    assert.equal(merged.logs["2026-12-31"].note, "old");
    assert.equal(timeOf(merged, note), undefined);
    assert.equal(timeOf(merged, ["habits", "h"]), undefined);
  }
});
