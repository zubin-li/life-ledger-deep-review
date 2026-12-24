// Foundation gates after the old 12k-line public/app.js was taken apart (2026-12-24). Its code now lives in ui/
// modules that import what they use; ui/app/index.js is only the start-up order plus the bare global names the
// classic page scripts (public/*.js) still call. These are ratchets: syntactic budgets that may only go down.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const ui = new URL("../ui/", import.meta.url);
const modules = readdirSync(ui, { recursive: true }).filter(name => /\.jsx?$/.test(name)).sort();
const source = name => readFileSync(new URL(name, ui), "utf8");

test("the old page runtime stays gone: no ui/app, no bare page globals", () => {
  assert.equal(modules.some(name => name.startsWith("app/")), false, "new work goes to ui/ modules and components");
  for (const name of modules) {
    assert.doesNotMatch(source(name), /Object\.assign\(globalThis|^\/\* global (?!__LL_OFFLINE__ \*\/|localStorage, sessionStorage \*\/)/m,
      `${name}: import what you use; the classic scripts reach the page through window.LifeLedgerPage (ui/page-api.js)`);
  }
});

test("UI code writes records through the data API, not the state object", () => {
  for (const name of modules) {
    assert.doesNotMatch(source(name), /\bstate\.|saveState\(|localStorage\.setItem/, `${name} must go through LifeLedgerData / the data core`);
  }
});

// Raw storage writes outside the data core: per-file count, only goes down (mode switch, restore safety copy,
// demo clear and the local-edition backup still clear or copy storage keys directly).
const STORAGE_WRITE = /\bstateStorage\.(?:setItem|removeItem)\(/g;
const STORAGE_WRITES = { "backup.js": 3, "demo.js": 2, "profile-settings.js": 5, "runtime.js": 2 };
test("raw storage writes stay where they already were", () => {
  for (const name of modules) {
    const writes = (source(name).match(STORAGE_WRITE) || []).length;
    assert.ok(writes <= (STORAGE_WRITES[name] || 0), `${name}: ${writes} raw storage writes (allowed ${STORAGE_WRITES[name] || 0}); use the data core`);
  }
});
