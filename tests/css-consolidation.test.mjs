import { renderedIndex } from "./helpers/app-source.mjs";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

const index = renderedIndex();
const v210Links = [...index.matchAll(/href="\.\/v210\.css/g)];
const splitV21Links = [...index.matchAll(/href="\.\/v21[1-9][^"]*\.css/g)];

test("2.1 styles load from consolidated v210.css only", () => {
  assert.equal(v210Links.length, 1, "expected exactly one v210.css link");
  assert.equal(splitV21Links.length, 0, "v211+ split stylesheets should be removed from index.html");
});

test("legacy v211–v232 stylesheets are removed from public/", () => {
  for (const name of [
    "v211-polish.css",
    "v232-ledger-entry-feedback.css",
    "v231-review-ledger-retarget.css",
  ]) {
    assert.ok(!existsSync(new URL(`../public/${name}`, import.meta.url)), `${name} should be merged into v210.css`);
  }
});

test("v210.css is the last stylesheet in index.html", () => {
  const links = [...index.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)"/g)].map(m => m[1]);
  assert.ok(links.length >= 2);
  assert.equal(links[links.length - 1], "v210.css?v=2.3.11");
  const polishIdx = links.indexOf("pages-polish.css?v=2.3.11");
  const v210Idx = links.indexOf("v210.css?v=2.3.11");
  assert.ok(polishIdx >= 0 && v210Idx > polishIdx, "pages-polish.css must load before v210.css");
});


const layerOrder = "@layer legacy, tokens, base, components, views, shell, utilities;";
const linkedSheets = [...index.matchAll(/<link rel="stylesheet" href="\.\/([^?" ]+)/g)].map(m => m[1]);
const publicRoot = new URL("../public/", import.meta.url);
const shellSheet = new URL("../desktop/mac/shell.css", import.meta.url);
const withoutComments = css => css.replace(/\/\*[\s\S]*?\*\//g, "");

// Read top-level rules without treating quoted braces, functions or comments as delimiters.
function topLevelRules(css) {
  const rules = [];
  let start = 0, depth = 0, parens = 0, quote = null, open = -1;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (css.startsWith("/*", i)) {
      const end = css.indexOf("*/", i + 2);
      assert.ok(end >= 0, "unterminated CSS comment");
      i = end + 1;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === "(" || c === "[") parens++;
    if (c === ")" || c === "]") parens--;
    if (parens) continue;
    if (c === "{") {
      if (depth++ === 0) open = i;
    } else if (c === "}") {
      assert.ok(depth > 0, "unmatched closing brace");
      if (--depth === 0) {
        rules.push({ head: withoutComments(css.slice(start, open)).trim(), body: css.slice(open + 1, i) });
        start = i + 1;
      }
    } else if (c === ";" && depth === 0) {
      rules.push({ head: withoutComments(css.slice(start, i + 1)).trim(), body: null });
      start = i + 1;
    }
  }
  assert.equal(depth, 0, "unclosed CSS block");
  assert.equal(quote, null, "unclosed CSS string");
  assert.equal(parens, 0, "unclosed CSS function/attribute");
  assert.equal(withoutComments(css.slice(start)).trim(), "", "unparsed/unlayered CSS tail");
  return rules;
}

function assertLayered(css, expectedLayer) {
  const rules = topLevelRules(css);
  assert.ok(rules.some(rule => rule.body !== null), "stylesheet must contain a layer block");
  for (const { head, body } of rules) {
    if (body === null) {
      assert.match(head, /^@(import\s|layer\s[\w\s,]+;)/, "only imports and layer order statements may be outside a layer");
    } else {
      assert.match(head, expectedLayer ? new RegExp(`^@layer ${expectedLayer}$`) : /^@layer (legacy|tokens|base|components|views|shell|utilities)$/, "unlayered or unknown-layer CSS block");
    }
  }
}

function cssFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const url = new URL(entry.name + (entry.isDirectory() ? "/" : ""), directory);
    return entry.isDirectory() ? cssFiles(url) : entry.name.endsWith(".css") ? [url] : [];
  });
}
const allSheets = ["public/", "desktop/", "ui/", "src-tauri/src/"].flatMap(dir => cssFiles(new URL(`../${dir}`, import.meta.url)));

test("tokens load first and fix the layer order before any rule or import", () => {
  assert.equal(linkedSheets[0], "tokens.css");
  const tokens = readFileSync(new URL("tokens.css", publicRoot), "utf8");
  assert.ok(tokens.startsWith(layerOrder + "\n"));
  assert.equal(allSheets.map(url => readFileSync(url, "utf8")).join("\n").split(layerOrder).length - 1, 1);
  assert.match(readFileSync(new URL("sw.js", publicRoot), "utf8"), /"\.\/tokens\.css\?v=2\.3\.11"/);
});

test("all nine legacy sheets and injected Mac shell are fully in the same layer", () => {
  assert.equal(linkedSheets.length, 10);
  for (const name of linkedSheets) assertLayered(readFileSync(new URL(name, publicRoot), "utf8"), name === "tokens.css" ? "tokens" : "legacy");
  assertLayered(readFileSync(shellSheet, "utf8"), "legacy");
});

test("CSS guard rejects unlayered rules including trailing or conditional rules", () => {
  for (const css of ["body { color: red }", "@layer legacy {} body {}", "@media (width > 1px) { body {} }", "@layer legacy {} body"]) {
    assert.throws(() => assertLayered(css));
  }
  assertLayered('@layer legacy { .x::before { content: "} ; {" } @media (width > 1px) { .x { color: red } } }');
});

test("all application CSS is layered, including future stylesheets", () => {
  for (const url of allSheets) {
    // Existing standalone launcher document does not load the application sheets.
    if (url.pathname.endsWith("/desktop/launcher.css")) continue;
    assertLayered(readFileSync(url, "utf8"));
  }
});

test("important declarations stay within the post-S4 budget", () => {
  // 2026-12-22 S4: 327 across public/, desktop/, ui/ and src-tauri/src/. Only lower this ceiling.
  const budget = 327;
  const count = allSheets.reduce((sum, url) => sum + (withoutComments(readFileSync(url, "utf8")).match(/!\s*important\b/gi) || []).length, 0);
  assert.ok(count <= budget, `${count} important declarations exceeds the S4 ceiling of ${budget}`);
});

test("legacy CSS only shrinks; new styles go to a named layer", () => {
  // 2026-12-22 after S8a: legacy sheets + Mac shell measured below. New features add their own
  // component/view sheet (layer components|views); editing legacy may only remove. Only lower this ceiling.
  const budget = 815512;
  const legacy = linkedSheets.filter(name => name !== "tokens.css" && !name.startsWith("vendor/")).map(name => new URL(name, publicRoot));
  const bytes = [...legacy, shellSheet].reduce((sum, url) => sum + readFileSync(url).length, 0);
  assert.ok(bytes <= budget, `legacy CSS grew to ${bytes} bytes (ceiling ${budget}); put new rules in a components/views layer sheet`);
});
