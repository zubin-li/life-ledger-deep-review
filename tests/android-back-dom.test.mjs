import test from "node:test";
import assert from "node:assert/strict";
import { createAndroidBackDom, installAndroidBack } from "../ui/android-back-dom.js";

// Minimal DOM stub: elements with tag/id/classes/attrs and a matcher for the simple selectors the adapter uses
// (tag, #id, .class, [attr], :not([attr]), comma lists).
class El extends EventTarget {
  constructor(tag, { id = "", classes = [], attrs = [] } = {}) {
    super();
    Object.assign(this, { tag, id, classes: new Set(classes), attrs: new Set(attrs), clicks: 0, children: [] });
  }
  click() { this.clicks++; }
  close() { this.attrs.delete("open"); }
}
class Key extends Event { constructor(type, init) { super(type, init); this.key = init.key; } }

function matches(el, compound) {
  let rest = compound.trim();
  for (const [, name] of rest.matchAll(/:not\(\[([\w-]+)\]\)/g)) if (el.attrs.has(name)) return false;
  rest = rest.replace(/:not\(\[[\w-]+\]\)/g, "");
  const tag = /^[a-z]+/i.exec(rest)?.[0];
  if (tag && el.tag !== tag) return false;
  for (const [, kind, name] of rest.slice(tag?.length || 0).matchAll(/([#.]|\[)([\w-]+)\]?/g)) {
    if (kind === "#" && el.id !== name) return false;
    if (kind === "." && !el.classes.has(name)) return false;
    if (kind === "[" && !el.attrs.has(name)) return false;
  }
  return true;
}
function makeDoc() {
  const els = [];
  const all = selector => els.filter(el => selector.split(",").some(part => matches(el, part)));
  return {
    els, body: { dataset: {} },
    add: (tag, init) => { const el = new El(tag, init); els.push(el); return el; },
    querySelector: selector => all(selector)[0] ?? null,
    querySelectorAll: selector => all(selector),
  };
}
function setup(extra = {}) {
  const doc = makeDoc();
  const calls = { drawer: 0, views: [] };
  const dom = createAndroidBackDom({
    doc, KeyboardEventCtor: Key,
    closeDrawer: () => { calls.drawer++; },
    switchToView: view => { calls.views.push(view); },
    ...extra,
  });
  return { doc, calls, ...dom };
}
const flags = (...open) => ({ picker: false, dialog: false, sheet: false, todaySheet: false, drawer: false, ...Object.fromEntries(open.map(k => [k, true])) });

test("read(): nothing open", () => {
  const { read, doc } = setup();
  doc.add("dialog"); // closed dialog has no [open]
  doc.add("div", { id: "moneySheetRoot" }); // sheet root without .money-open
  doc.add("div", { id: "moneyPickerPanel", attrs: ["hidden"] });
  doc.body.dataset.activeView = "today";
  assert.deepEqual(read(), [flags(), "today"]);
});

test("read(): recognises each layer, and several at once", () => {
  const { read, doc } = setup();
  doc.body.dataset.activeView = "ledger";
  doc.add("dialog", { attrs: ["open"] });
  assert.deepEqual(read()[0], flags("dialog"));
  doc.add("div", { id: "moneyImportSheetRoot", classes: ["money-open"] });
  doc.add("div", { classes: ["today-ledger-sheet", "is-open"] });
  doc.add("aside", { classes: ["day-drawer", "open"] });
  doc.add("div", { id: "moneyPickerPanel" });
  assert.deepEqual(read(), [flags("picker", "dialog", "sheet", "todaySheet", "drawer"), "ledger"]);
});

test("read(): the removed #moneyCatSheetRoot no longer counts as a sheet", () => {
  const { read, doc } = setup();
  doc.add("div", { id: "moneyCatSheetRoot", classes: ["money-open"] });
  assert.equal(read()[0].sheet, false);
});

test("perform(): picker and sheet get the Esc keydown on their own element", () => {
  const { perform, doc } = setup();
  const picker = doc.add("div", { id: "moneyPickerPanel" });
  const sheet = doc.add("div", { id: "moneySheetRoot", classes: ["money-open"] });
  const seen = [];
  picker.addEventListener("keydown", e => seen.push(["picker", e.key]));
  sheet.addEventListener("keydown", e => seen.push(["sheet", e.key]));
  perform("picker"); perform("sheet");
  assert.deepEqual(seen, [["picker", "Escape"], ["sheet", "Escape"]]);
});

test("perform(): dialog fires cancel first and only closes when it is not prevented", () => {
  const { perform, doc } = setup();
  const voice = doc.add("dialog", { attrs: ["open"] });
  voice.addEventListener("cancel", e => e.preventDefault());
  perform("dialog");
  assert.ok(voice.attrs.has("open"), "a dialog that handles cancel itself stays open");
  const plain = doc.add("dialog", { attrs: ["open"] });
  perform("dialog"); // topmost = last in document order = plain
  assert.ok(!plain.attrs.has("open"));
  assert.ok(voice.attrs.has("open"));
});

test("perform(): today sheet close button, drawer, and home", () => {
  const { perform, doc, calls } = setup();
  const sheet = doc.add("div", { classes: ["today-ledger-sheet", "is-open"] });
  const btn = new El("button", { attrs: ["data-tls-close"] });
  sheet.children.push(btn); doc.els.push(btn);
  doc.querySelector = (orig => selector => selector === ".today-ledger-sheet [data-tls-close]" ? btn : orig(selector))(doc.querySelector);
  perform("todaySheet"); perform("drawer"); perform("home");
  assert.equal(btn.clicks, 1);
  assert.equal(calls.drawer, 1);
  assert.deepEqual(calls.views, ["today"]);
});

function installRig(enabled) {
  const doc = makeDoc();
  const listeners = [], observed = [], pushes = [];
  const win = { KeyboardEvent: Key, addEventListener: (type, fn) => listeners.push(type), requestAnimationFrame: cb => cb() };
  class MO { constructor() { observed.push("created"); } observe(target, opts) { observed.push(opts.attributeFilter); } }
  const history = { pushState: s => pushes.push(s), back() {} };
  doc.body.dataset.activeView = "today";
  const guard = installAndroidBack({ enabled, doc, win, history, closeDrawer() {}, switchToView() {}, MutationObserverCtor: MO });
  return { doc, guard, listeners, observed, pushes };
}

test("bindAndroidBack: without androidNativeBackup nothing is installed", () => {
  const r = installRig(undefined);
  assert.equal(r.guard, null);
  assert.deepEqual(r.listeners, []);
  assert.deepEqual(r.observed, []);
  assert.deepEqual(r.pushes, []);
});

test("bindAndroidBack: on Android it listens for popstate, observes the DOM and arms when a layer is open", () => {
  const r = installRig(true);
  assert.deepEqual(r.listeners, ["popstate"]);
  assert.equal(r.observed[0], "created");
  assert.ok(r.observed[1].includes("hidden"), "picker open/close is a hidden toggle");
  assert.deepEqual(r.pushes, [], "Today with nothing open: no history entry");
  const open = installRig(true);
  open.doc.add("dialog", { attrs: ["open"] });
  open.guard.sync();
  assert.equal(open.pushes.length, 1);
});
