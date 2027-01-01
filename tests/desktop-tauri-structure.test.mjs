import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const mainRs = readFileSync(new URL("../src-tauri/src/main.rs", import.meta.url), "utf8");
const libRs = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const cargoToml = readFileSync(new URL("../src-tauri/Cargo.toml", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const prepareScript = readFileSync(new URL("../scripts/desktop-prepare.mjs", import.meta.url), "utf8");
const defaultCapability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/default.json", import.meta.url), "utf8"));
const localCapability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/local-only.json", import.meta.url), "utf8"));

test("tauri main is thin and local capability is scoped", () => {
  assert.match(mainRs, /life_ledger_desktop_lib::run\(\);/);
  assert.deepEqual(defaultCapability.windows, ["launcher"]);
  assert.deepEqual(localCapability.windows, ["local"]);
  assert.ok(!defaultCapability.windows.includes("cloud"));
  assert.ok(!localCapability.windows.includes("cloud"));
});

test("cloud url validation exists in rust and cloud window is separate", () => {
  assert.match(libRs, /fn validate_cloud_url\(raw_url: &str\)/);
  assert.match(libRs, /WebviewWindowBuilder::new\(\s*&app,\s*"cloud"/);
  assert.match(libRs, /const MAX_JSON_IMPORT_BYTES: u64 = 50 \* 1024 \* 1024;/);
  assert.match(libRs, /const MAX_BINARY_IMPORT_BYTES: u64 = 160 \* 1024 \* 1024;/);
});

// The Mac app has its own version line (3.0 = first Mac app with the sync edition); the web page keeps the web version.
test("mac app version is the same in tauri.conf.json and Cargo.toml", () => {
  const tauriVersion = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8")).version;
  assert.match(tauriVersion, /^\d+\.\d+\.\d+$/);
  assert.ok(cargoToml.includes(`\nversion = "${tauriVersion}"`));
});

test("desktop preparation includes every launcher module", () => {
  assert.match(prepareScript, /launcher-i18n\.js/);
  assert.match(prepareScript, /url-validation\.js/);
});

test("every workspace open is remembered, and sign-out follows the cloud window", () => {
  const code = libRs.replace(/\r\n/g, "\n");
  const body = name => code.slice(code.indexOf(`fn ${name}(`)).split("\n}\n")[0];
  // both the "window already open" branch and the new-window path
  assert.equal(body("open_local_window").match(/save_last_workspace\(&app, &Workspace::Local\)/g).length, 2);
  assert.equal(body("open_cloud_window").match(/remember_cloud\(&app, &raw_url\)/g).length, 2);
  assert.match(body("remember_cloud"), /CLOUD_URL[^;]*= url\.clone\(\);\s*save_last_workspace\(app, &Workspace::Cloud\(url\)\)/);
  assert.match(body("sign_out_of_cloud"), /logout_url\(&CLOUD_URL/);
  assert.doesNotMatch(body("sign_out_of_cloud"), /last_workspace/);
  assert.match(body("forget_workspace"), /forget_cloud\(&path\)/);
  assert.match(body("forget_cloud"), /Some\(Workspace::Cloud\(_\)\)/);
});

test("menu commands go to one window and the shell listens as that window only", () => {
  assert.match(libRs, /window\.emit_to\(window\.label\(\), MENU_EVENT, action\)/);
  assert.doesNotMatch(libRs, /\.emit\(MENU_EVENT/);
  const listened = [];
  const actions = [];
  const window = {
    __TAURI__: {
      // a global listen would also receive the other window's commands
      event: { listen: () => assert.fail("global listen") },
      webviewWindow: { getCurrentWebviewWindow: () => ({ listen: (name, fn) => listened.push([name, fn]) }) },
    },
    dispatchEvent: event => actions.push(event.detail),
  };
  window.top = window;
  const document = { documentElement: { classList: { add() {} } }, body: { inert: true }, readyState: "loading", addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
  runInNewContext(readFileSync(new URL("../desktop/mac/shell.js", import.meta.url), "utf8"),
    { window, document, addEventListener() {}, CustomEvent: class { constructor(type, init) { this.detail = init.detail; } } });
  assert.deepEqual(listened.map(([name]) => name), ["menu://action"]);
  listened[0][1]({ payload: "settings" });
  assert.deepEqual(actions, [], "nothing while the records are being replaced");
  document.body.inert = false;
  listened[0][1]({ payload: "settings" });
  assert.deepEqual(actions, ["settings"]);
});
