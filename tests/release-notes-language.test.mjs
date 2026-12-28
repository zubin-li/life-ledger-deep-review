import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Public text is English first (AGENTS.md). The Mac update sheet picks the part after the separator for Chinese.
const dir = new URL("../.github/releases/", import.meta.url);
const SEPARATOR = "\n---\n\n**中文**\n";
const cjk = text => (text.match(/[\u4e00-\u9fff]/g) || []).length;
const latin = text => (text.match(/[A-Za-z]/g) || []).length;

test("release notes are English first; Chinese only after the 中文 separator", () => {
  for (const name of readdirSync(dir).filter(n => n.endsWith(".md"))) {
    const body = readFileSync(new URL(name, dir), "utf8").replace(/^# .*\n+/, "");
    const [english, chinese] = body.split(SEPARATOR);
    assert.ok(latin(english) > 0, `${name}: starts with English`);
    // Quoted UI labels and language names in the English part are fine; a Chinese paragraph is not.
    for (const paragraph of english.split(/\n\s*\n/)) {
      assert.ok(cjk(paragraph) * 10 <= latin(paragraph), `${name}: Chinese paragraph before the separator: ${paragraph.slice(0, 40)}`);
    }
    if (chinese !== undefined) assert.ok(cjk(chinese) > 0, `${name}: the 中文 section has Chinese text`);
  }
});
