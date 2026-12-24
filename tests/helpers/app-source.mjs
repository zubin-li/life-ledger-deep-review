// Old page code (public/app.js) plus the data core sources (core/*.js) as one classic-script text, for tests
// that read function source or run extracted blocks in a vm. New tests should import core/ modules directly.
import { readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { buildSync } from "esbuild";

const read = url => readFileSync(url, "utf8");
const coreDir = new URL("../../core/", import.meta.url);
export function coreSource() {
  return readdirSync(coreDir).filter(name => name.endsWith(".js") && name !== "index.js").sort()
    .map(name => read(new URL(name, coreDir)).replace(/^import [\s\S]*?;\n/gm, "").replace(/^export (?!\*)/gm, ""))
    .join("\n");
}
// Includes the new UI modules too: code that moved out of the old page scripts is still "the app".
export function appSource() {
  return `${read(new URL("../../public/app.js", import.meta.url))}\n${coreSource()}\n${uiSource()}`;
}

// The new UI code (ui/**/*.jsx and ui/**/*.js outside ui/legacy), for source checks on code that moved out of
// the old page scripts.
export function uiSource() {
  const dir = new URL("../../ui/", import.meta.url);
  return readdirSync(dir, { recursive: true }).filter(name => /\.jsx?$/.test(name) && !name.startsWith("legacy")).sort()
    .map(name => read(new URL(name, dir))).join("\n");
}

// public/index.html as the browser sees it after React rendered the document (ui/app.jsx), for tests that
// check markup. Rendered once per test process, synchronously (tests read it at module level).
let indexHtml;
export function renderedIndex() {
  if (indexHtml) return indexHtml;
  const root = new URL("../../", import.meta.url).pathname;
  const out = buildSync({
    absWorkingDir: root, entryPoints: ["ui/app.jsx"], bundle: true, format: "cjs", platform: "node", jsx: "automatic",
    write: false, external: ["react", "react-dom", "motion"],
  });
  const dir = new URL("../../node_modules/.cache/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  const file = new URL(`app-render-${process.pid}.cjs`, dir);
  writeFileSync(file, out.outputFiles[0].text);
  const require = createRequire(import.meta.url);
  const { App } = require(file.pathname);
  const markup = require("react-dom/server").renderToStaticMarkup(require("react").createElement(App));
  rmSync(file);
  indexHtml = read(new URL("../../public/index.html", import.meta.url)).replace(/<div id="app"([^>]*)><\/div>/, (_, attrs) => `<div id="app"${attrs}>${markup}</div>`);
  return indexHtml;
}
