import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// Minimal DOM: textContent concatenates child text like a browser does.
function el(tag) {
  const node = {
    tagName: tag, className: "", children: [], dataset: {}, attrs: {}, _text: "",
    classList: { set: new Set(), add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); }, contains(c) { return this.set.has(c); } },
    setAttribute(k, v) { this.attrs[k] = v; },
    replaceChildren(...kids) { this.children = kids; this._text = ""; },
    append(...kids) { this.children.push(...kids); },
    addEventListener() {},
    get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join("") : this._text; },
    set textContent(v) { this.children = []; this._text = String(v); },
  };
  return node;
}

const code = fs.readFileSync(new URL("../public/interaction.js", import.meta.url), "utf8");
const root = {
  document: { documentElement: el("html"), createElement: el },
  matchMedia: () => ({ matches: false }),
  setTimeout: () => 0,
  clearTimeout() {},
  requestAnimationFrame: () => 0,
};
vm.runInNewContext(code, { window: root, globalThis: root });
const { rollText } = root.LifeLedgerInteraction;

test("rollText: re-reading textContent mid-roll does not grow the value (review freeze)", () => {
  const cell = el("b");
  cell.textContent = "29%";
  // Month switches faster than the 200ms roll: each render reads the cell as "previous".
  for (const next of ["73%", "3%", "29%", "73%", "3%", "29%", "73%", "3%"]) {
    rollText(cell, next, cell.textContent);
  }
  assert.equal(cell.textContent, "3%");
  const old = cell.children.find((c) => c.className === "roll-old");
  assert.ok(old, "outgoing value still animates");
  assert.equal(old.dataset.rollText, "73%");
});
