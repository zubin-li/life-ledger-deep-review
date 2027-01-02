import { appSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createStore, sameToday } from "../ui/store.js";

const app = appSource();
const week = readFileSync(new URL("../ui/week.jsx", import.meta.url), "utf8");
function setup() {
  const state = { weeklyGoals: {}, weeklyOutputs: {} };
  let saved, saves = 0;
  const context = { state, readData: () => state, selectedWorkspaceWeek: "one", emptyWeekGoals: [], weekRevision: 0,
    currentLang: "en", tr: key => key, languageText() {}, formatWeekRange() {}, attachVoiceInput() {},
    createId: () => "goal", showToast() {}, saveState() { saved = structuredClone(state); saves++; },
    cardWeek: () => context.selectedWorkspaceWeek,
    chooseWeek: key => { context.selectedWorkspaceWeek = key; context.renderWeeklyWorkspace(); },
    isoWeekKey: () => "one", shiftWeekKey: (_, delta) => delta > 0 ? "two" : "one",
    renderWeeklyWorkspace() { context.weekRevision++; context.LifeLedgerUI.notify(); },
    currentWeekRevision: () => context.weekRevision,
    // Same contract as the real data API: change, save (which notifies mounted views).
    LifeLedgerData: { update(change) { const result = change(state); context.saveState(); context.LifeLedgerUI.notify(); return result; } },
    updateData: change => context.LifeLedgerData.update(change),
  };
  // Page state is a module object in the app; here it reads and writes the same fake context.
  context.pageState = new Proxy({}, { get: (_, key) => context[key], set: (_, key, value) => { context[key] = value; return true; } });
  vm.createContext(context);
  const source = app.slice(app.indexOf("  week: {", app.indexOf("globalThis.LifeLedgerFoundation")) + 8, app.indexOf("  pageLabel: (page, total)"));
  const bridge = vm.runInContext(`(${source.trim().replace(/,$/, "")})`, context);
  const store = createStore(bridge.read);
  context.LifeLedgerUI = { notify: store.notify };
  return { bridge, store, state, saved: () => saved, saves: () => saves };
}

test("Week add, single toggle and delete persist through the actual bridge", () => {
  const s = setup();
  s.bridge.add("one", "  Important  ");
  assert.equal(s.saved().weeklyGoals.one[0].text, "Important");
  const previous = s.store.getSnapshot();
  s.bridge.act("one", "goal", "toggle");
  assert.equal(s.saves(), 2);
  assert.equal(s.saved().weeklyGoals.one[0].done, true);
  assert.equal(previous.goals[0].done, false);
  s.bridge.act("one", "goal", "delete");
  assert.equal(s.saved().weeklyGoals.one.length, 0);
  assert.equal(s.saves(), 3);
});

test("Week reflection survives unrelated notify and switching weeks", () => {
  const s = setup();
  s.bridge.write("one", "第一周\nWeek one");
  s.store.notify();
  assert.equal(s.store.getSnapshot().output, "第一周\nWeek one");
  s.bridge.navigate(1);
  assert.equal(s.store.getSnapshot().output, "");
  s.bridge.write("two", "Zweite Woche");
  s.bridge.navigate(-1);
  assert.equal(s.store.getSnapshot().output, "第一周\nWeek one");
  assert.equal(s.saved().weeklyOutputs.two, "Zweite Woche");
});

test("Week deletes legacy render/listener paths and assigns each toggle to one React handler", () => {
  assert.doesNotMatch(app, /function pulseWeeklyGoalRow\(|\$\$\("\.weekly-goal"\)|#weeklyGoalList"\)\.innerHTML/);
  assert.doesNotMatch(app, /#(?:weeklyGoalForm|weeklyOutputText|previousWorkspaceWeek|nextWorkspaceWeek|currentWorkspaceWeek)"\)\.addEventListener/);
  assert.equal((week.match(/data-action="toggle"/g) || []).length, 2);
  assert.equal((week.match(/onClick=\{\(\) => act\("toggle"\)\}/g) || []).length, 2);
  assert.doesNotMatch(week, /renderAll|addEventListener/);
  assert.match(week, /useReflection\(/); // shared draft/IME/sync logic (ui/reflection.jsx)
  assert.match(week, /data-react-owned|reactOwned/);
});

test("Today slice shallow comparison ignores unrelated saves without serialization", () => {
  const read = () => ({ date: "today", locked: false, perPage: 4, completed: [], labels: { carousel: "Habits" }, habits: [{ id: "read", style: { color: "red" } }] });
  const store = createStore(read, sameToday), before = store.getSnapshot();
  store.notify();
  assert.equal(store.getSnapshot(), before);
});
