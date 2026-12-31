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
    assert.doesNotMatch(source(name), /(?:globalThis|window)\[/, `${name}: no calls by string name; import the function`);
    assert.doesNotMatch(source(name), /Object\.assign\(globalThis|^\/\* global (?!__LL_OFFLINE__ \*\/|localStorage, sessionStorage \*\/)/m,
      `${name}: import what you use; the classic scripts reach the page through window.LifeLedgerPage (ui/page-api.js)`);
  }
});

test("UI code writes records through the data API, not the state object", () => {
  for (const name of modules) {
    assert.doesNotMatch(source(name), /\bstate\.|saveState\(|localStorage\.setItem/, `${name} must go through LifeLedgerData / the data core`);
  }
});

// Raw storage writes outside the data core: per-file count, only goes down (the parked "load sample" still clears and
// copies keys directly; the clear mark and an unusable undo copy are removed one by one).
const STORAGE_WRITE = /\bstateStorage\.(?:setItem|removeItem)\(/g;
const STORAGE_WRITES = { "demo.js": 1, "profile-settings.js": 2, "runtime.js": 1, "replace-records.js": 2, "restore-records.js": 1 };
test("raw storage writes stay where they already were", () => {
  for (const name of modules) {
    const writes = (source(name).match(STORAGE_WRITE) || []).length;
    assert.ok(writes <= (STORAGE_WRITES[name] || 0), `${name}: ${writes} raw storage writes (allowed ${STORAGE_WRITES[name] || 0}); use the data core`);
  }
});

// Replacing the whole records has one way: replaceAndReload() (ui/replace-records.js), which holds the sync, writes
// everything in one step and loads the page again. What still sets the state directly: the sample writing or adjusting
// itself and the parked "load sample"; in the data core, taking in a cloud copy.
const REPLACES = { "demo.js": 3, "profile-settings.js": 1 };
test("the whole records are replaced in one place", () => {
  for (const name of modules) {
    const count = pattern => (source(name).match(pattern) || []).length;
    assert.ok(count(/\breplaceState\((?!\{\})/g) <= (REPLACES[name] || 0), `${name}: use replaceAndReload()`);
    assert.ok(name === "replace-records.js" || !count(/\breplaceAll\(\(/g), `${name}: use replaceAndReload()`);
  }
});

test("classic scripts do not probe page values as bare globals", async () => {
  // typeof hides a missing global from no-undef: `typeof cloudMode !== "undefined"` silently turned false once
  // page values moved into pageState. Classic scripts read them as LifeLedgerPage.page.<name>.
  const { pageState } = await import("../ui/page.js");
  const pub = new URL("../public/", import.meta.url);
  const classic = readdirSync(pub).filter(name => name.endsWith(".js") && !["core.js", "sw.js"].includes(name));
  const probe = new RegExp(`typeof (${Object.keys(pageState).join("|")})\\b`);
  for (const name of classic) assert.doesNotMatch(readFileSync(new URL(name, pub), "utf8"), probe, name);
});
