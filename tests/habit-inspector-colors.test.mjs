import { appSource, renderedIndex } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = appSource();

test("habit inspector swatches paint their literal catalog colour with important priority", () => {
  // ui/views/HabitEditor.jsx: a swatch must show its own colour whatever the habit row styles around it say.
  const editor = readFileSync(new URL("../ui/views/HabitEditor.jsx", import.meta.url), "utf8");
  assert.match(editor, /setProperty\("background-color", solidColor\(colors\[key\]\.solid\), "important"\)/);
  assert.match(editor, /const solidColor = value => \(\/\^#\[0-9a-fA-F\]\{6\}\$\/\.test\(value\) \? value : colors\.sage\.solid\)/);
  const solids = [...app.matchAll(/(\w+): \{ solid: "(#[0-9a-fA-F]{6})"/g)].map(match => match[2].toLowerCase());
  assert.ok(solids.length >= 6);
  assert.equal(new Set(solids).size, solids.length);
});

test("icon and colour pickers are not wrapped in <label> (a label forwards every click to its first button)", () => {
  const html = renderedIndex();
  const wrapped = [...html.matchAll(/<label\b[^>]*class="[^"]*(?:icon|color)-picker-field/g)];
  assert.equal(wrapped.length, 0, "a picker inside <label> makes WebKit re-click the first swatch/icon after every choice");
  assert.equal([...html.matchAll(/role="group"[^>]*class="[^"]*(?:icon|color)-picker-field/g)].length, 4);
});

test("open pickers are opaque and lifted above the following form sections", () => {
  const css = readFileSync(new URL("../public/v202.css", import.meta.url), "utf8") + readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");
  assert.match(css, /:is\(\.icon-picker-popover, \.color-picker-popover\) \{ background: #fff; \}/);
  assert.match(css, /\.habit-inspector-group:has\(\.icon-picker-popover:not\(\[hidden\]\)\)/);
});
