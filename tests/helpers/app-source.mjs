// Old page code (public/app.js) plus the data core sources (core/*.js) as one classic-script text, for tests
// that read function source or run extracted blocks in a vm. New tests should import core/ modules directly.
import { readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

const read = url => readFileSync(url, "utf8");
const coreDir = new URL("../../core/", import.meta.url);
export function coreSource() {
  return readdirSync(coreDir).filter(name => name.endsWith(".js") && name !== "index.js").sort()
    .map(name => read(new URL(name, coreDir)).replace(/^import [\s\S]*?;\n/gm, "").replace(/^export (?!\*)/gm, ""))
    .join("\n");
}
// The page code (ui/: the runtime in ui/app/ that was public/app.js, plus the React views) and the data core
// as one classic-script text: imports dropped, `export` prefixes removed, so extracted blocks run in a vm.
export function appSource() {
  return `${coreSource()}\n${uiSource().replace(/^import [\s\S]*?;\n/gm, "").replace(/^export (?!\*)/gm, "")}`;
}

// The new UI code (ui/**/*.jsx and ui/**/*.js outside ui/legacy), for source checks on code that moved out of
// the old page scripts.
export function uiSource() {
  const dir = new URL("../../ui/", import.meta.url);
  return readdirSync(dir, { recursive: true }).filter(name => /\.jsx?$/.test(name) && !name.startsWith("legacy")).sort()
    .map(name => read(new URL(name, dir))).join("\n");
}

// The Money page (ui/money-ui.js + ui/views/MoneyPage.jsx) as one classic script for vm harnesses: running it
// publishes globalThis.LifeLedgerMoneyUI as before, plus globalThis.LifeLedgerMoneyModule = the module's exports and
// the page components. markup: true adds html(element) = static markup (react-dom/server; the sandbox then needs
// TextEncoder and a MessageChannel stub).
const moneyText = {};
export function moneySource({ markup = false } = {}) {
  const dir = fileURLToPath(new URL("../../", import.meta.url));
  moneyText[markup] ??= buildSync({
    absWorkingDir: dir, bundle: true, format: "iife", jsx: "automatic", charset: "utf8", write: false,
    stdin: { loader: "jsx", resolveDir: dir, contents: `import * as M from "./ui/money-ui.js"; import * as P from "./ui/views/MoneyPage.jsx"; import { createElement } from "react";
      ${markup ? 'import { renderToStaticMarkup as html } from "react-dom/server.browser";' : "const html = undefined;"}
      globalThis.LifeLedgerMoneyModule = { ...M, ...P, html, createElement };` },
    define: { __LL_OFFLINE__: "false", "process.env.NODE_ENV": '"production"' },
  }).outputFiles[0].text;
  return moneyText[markup];
}
/** Globals a vm sandbox needs for moneySource({ markup: true }). */
export const markupGlobals = { TextEncoder, MessageChannel: class { port1 = {}; port2 = { postMessage() {} }; } };

// public/index.html as the browser sees it after React rendered the document (ui/app.jsx), for tests that
// check markup. Rendered once per test process, synchronously (tests read it at module level).
let indexHtml;
export function renderedIndex() {
  if (indexHtml) return indexHtml;
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const out = buildSync({
    absWorkingDir: root, entryPoints: ["ui/app.jsx"], bundle: true, format: "cjs", platform: "node", jsx: "automatic",
    write: false, external: ["react", "react-dom", "motion"], define: { __LL_OFFLINE__: "false" },
  });
  const dir = new URL("../../node_modules/.cache/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  const file = new URL(`app-render-${process.pid}.cjs`, dir);
  writeFileSync(file, out.outputFiles[0].text);
  const require = createRequire(import.meta.url);
  const { App } = require(fileURLToPath(file));
  const markup = require("react-dom/server").renderToStaticMarkup(require("react").createElement(App));
  rmSync(file);
  indexHtml = read(new URL("../../public/index.html", import.meta.url)).replace(/<div id="app"([^>]*)><\/div>/, (_, attrs) => `<div id="app"${attrs}>${markup}</div>`);
  return indexHtml;
}

// For vm harnesses that declare the page's values as plain globals: the moved code reads them as pageState.x,
// the records through readData() and the store's replaceState()/save() (save calls the harness's saveState).
// Every style sheet index.html links, in cascade order: tests should not care which file a rule lives in.
export function styleSource() {
  return [...renderedIndex().matchAll(/<link rel="stylesheet" href="\.\/([^"?]+)/g)]
    .map(m => readFileSync(new URL(`../../public/${m[1]}`, import.meta.url), "utf8")).join("\n");
}

export const PAGE_SHIM = `
// Direct eval sees the harness's top-level const/let too (they are not properties of the global object).
const pageState = new Proxy({}, {
  get: (_, key) => { try { return eval(String(key)); } catch { return undefined; } },
  set: (_, key, value) => { globalThis.__pageValue = value; eval(\`\${String(key)} = globalThis.__pageValue\`); return true; },
});
function readData() { return state; }
function updateData(change, options) { change(state); saveState(options); }
const coreStore = { replaceState(next) { state = next; }, save(options) { saveState(options); }, getState() { return state; } };
`;

/** ui/motion.js as a script that leaves its exports on globalThis.LifeLedgerMotion (run it with vm in a fake window). */
export function motionSource() {
  return buildSync({ entryPoints: [fileURLToPath(new URL("../../ui/motion.js", import.meta.url))], bundle: true, format: "iife", globalName: "LifeLedgerMotion", write: false }).outputFiles[0].text;
}
