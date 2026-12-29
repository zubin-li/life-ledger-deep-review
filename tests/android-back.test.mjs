import test from "node:test";
import assert from "node:assert/strict";
import { BACK_ORDER, resolveBack, createBackGuard } from "../core/navigation.js";

const none = { picker: false, dialog: false, sheet: false, todaySheet: false, drawer: false };


test("layers close top-first, then page → Today, then nothing", () => {
  const all = { picker: true, dialog: true, sheet: true, todaySheet: true, drawer: true };
  assert.equal(resolveBack(all, "ledger"), "picker");
  assert.equal(resolveBack({ ...all, picker: false }, "ledger"), "dialog");
  assert.equal(resolveBack({ ...all, picker: false, dialog: false }, "ledger"), "sheet");
  assert.equal(resolveBack({ ...all, picker: false, dialog: false, sheet: false }, "ledger"), "todaySheet");
  assert.equal(resolveBack({ ...none, drawer: true }, "ledger"), "drawer");
  assert.equal(resolveBack(none, "ledger"), "home");
  assert.equal(resolveBack(none, "today"), null);
});

test("BACK_ORDER is exactly the layers the DOM adapter reports, topmost first", () => {
  assert.deepEqual(BACK_ORDER, ["picker", "dialog", "sheet", "todaySheet", "drawer"]);
  assert.deepEqual(Object.keys(none), BACK_ORDER);
});

function rig(initial) {
  const state = { layers: { ...none, ...initial.layers }, view: initial.view || "today" };
  const stack = [{ base: true }];
  const performed = [];
  let guard;
  const history = {
    pushState: s => stack.push(s),
    back: () => { stack.pop(); queueMicrotask(guard.onPop); },
  };
  guard = createBackGuard({
    history,
    read: () => [state.layers, state.view],
    settle: async () => {},
    perform: action => {
      performed.push(action);
      if (state.refuse?.has(action)) return; // a layer that ignores the close request
      if (action === "home") state.view = "today"; else state.layers[action] = false;
    },
  });
  // The Activity: Back pops history while it can, otherwise the app exits.
  const press = async () => {
    if (stack.length === 1) return "exit";
    stack.pop(); await guard.onPop(); await Promise.resolve(); return "handled";
  };
  return { state, stack, performed, guard, press };
}

test("open dialog is closed first and the app stays; next Back exits from Today", async () => {
  const r = rig({ layers: { dialog: true } });
  r.guard.sync();
  assert.equal(await r.press(), "handled");
  assert.deepEqual(r.performed, ["dialog"]);
  assert.equal(r.stack.length, 1, "no stale entry once nothing is open");
  assert.equal(await r.press(), "exit");
});

test("on Today with nothing open Back is not intercepted", async () => {
  const r = rig({});
  r.guard.sync();
  assert.equal(r.stack.length, 1);
  assert.equal(await r.press(), "exit");
  assert.deepEqual(r.performed, []);
});

test("stacked layers need one Back each: drawer → page → exit", async () => {
  const r = rig({ layers: { drawer: true }, view: "week" });
  r.guard.sync();
  assert.equal(await r.press(), "handled");
  assert.equal(await r.press(), "handled");
  assert.deepEqual(r.performed, ["drawer", "home"]);
  assert.equal(await r.press(), "exit");
});

test("a layer closed by its own button drops the entry, so Back still exits at once", async () => {
  const r = rig({ layers: { sheet: true } });
  r.guard.sync();
  r.state.layers.sheet = false;
  r.guard.sync();
  await Promise.resolve();
  assert.equal(r.stack.length, 1);
  assert.equal(await r.press(), "exit");
  assert.deepEqual(r.performed, []);
});

test("a layer that refuses to close does not pin Back: the next Back exits", async () => {
  const r = rig({ layers: { dialog: true } });
  r.state.refuse = new Set(["dialog"]);
  r.guard.sync();
  assert.equal(await r.press(), "handled");
  assert.deepEqual(r.performed, ["dialog"], "tried once");
  assert.equal(r.stack.length, 1, "no entry left in front of the app");
  assert.equal(await r.press(), "exit");
  assert.deepEqual(r.performed, ["dialog"], "never retried");
});

test("a refusing layer is skipped, the layers beneath it still close", async () => {
  const r = rig({ layers: { dialog: true, drawer: true }, view: "week" });
  r.state.refuse = new Set(["dialog"]);
  r.guard.sync();
  assert.equal(await r.press(), "handled");
  assert.equal(r.stack.length, 2, "still armed for the drawer");
  assert.equal(await r.press(), "handled");
  assert.equal(await r.press(), "handled");
  assert.deepEqual(r.performed, ["dialog", "drawer", "home"]);
  assert.equal(await r.press(), "exit");
});

test("a page switch that does not land is not retried either", async () => {
  const r = rig({ view: "week" });
  r.state.refuse = new Set(["home"]);
  r.guard.sync();
  assert.equal(await r.press(), "handled");
  assert.equal(await r.press(), "exit");
});

test("a layer that was stuck is intercepted again once it has closed and reopened", async () => {
  const r = rig({ layers: { dialog: true } });
  r.state.refuse = new Set(["dialog"]);
  r.guard.sync();
  await r.press();
  r.state.layers.dialog = false; r.guard.sync();
  r.state.refuse = null;
  r.state.layers.dialog = true; r.guard.sync();
  assert.equal(r.stack.length, 2);
  assert.equal(await r.press(), "handled");
  assert.deepEqual(r.performed, ["dialog", "dialog"]);
  assert.equal(r.state.layers.dialog, false);
});
