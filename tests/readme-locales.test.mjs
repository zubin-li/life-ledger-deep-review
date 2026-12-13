import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docs = [
  { file: "README.md", lang: "en", showcase: "docs/SHOWCASE.md" },
  { file: "README.zh-CN.md", lang: "zh", showcase: "docs/SHOWCASE.zh-CN.md" },
  { file: "README.de-DE.md", lang: "de", showcase: "docs/SHOWCASE.de-DE.md" },
];

test("each README opens the local-only app in its own language", async () => {
  for (const { file, lang } of docs) {
    const source = await readFile(resolve(root, file), "utf8");
    const expected = `https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=${lang}`;
    const escaped = expected.replace("&", "&amp;");
    assert.ok(source.includes(expected) || source.includes(escaped), `${file} must link to lang=${lang}`);
  }
});

test("all README language and showcase links exist", async () => {
  for (const { file, showcase } of docs) {
    const source = await readFile(resolve(root, file), "utf8");
    for (const languageReadme of docs.map((item) => item.file)) {
      assert.match(source, new RegExp(languageReadme.replaceAll(".", "\\.")));
    }
    assert.match(source, new RegExp(showcase.replaceAll(".", "\\.")));
    await access(resolve(root, showcase));
  }
});

test("every local image referenced by multilingual docs exists", async () => {
  const files = [...docs.map((item) => item.file), ...docs.map((item) => item.showcase)];
  for (const file of files) {
    const source = await readFile(resolve(root, file), "utf8");
    const base = dirname(resolve(root, file));
    const paths = [...source.matchAll(/<img src="(?!https?:)([^"\s]+\.(?:png|jpg|gif))"/g)].map((match) => match[1]);
    assert.ok(paths.length > 0, `${file} must include images`);
    for (const path of paths) await access(resolve(base, path));
  }
});

test("localized setup guides keep local links relative to docs", async () => {
  for (const { showcase } of docs) {
    const guide = showcase.replace("SHOWCASE", "GUIDE");
    const source = await readFile(resolve(root, guide), "utf8");
    for (const [, path] of source.matchAll(/\]\((?!https?:|#)([^)#]+)(?:#[^)]*)?\)/g)) {
      await access(resolve(root, dirname(guide), path));
    }
  }
});

test("each language shows the same composed gallery scenes and ships motion and still previews", async () => {
  const scenesIn = (text, lang) => [...text.matchAll(/<img src="[^"]*images\/gallery\/(\w+)-([\w-]+)\.jpg"/g)]
    .map(([, l, id]) => { assert.equal(l, lang, `cross-language image ${l}-${id}`); return id; });
  let reference;
  for (const { file, lang, showcase } of docs) {
    const source = await readFile(resolve(root, showcase), "utf8");
    const gallery = scenesIn(source, lang);
    assert.equal(gallery.length, 22);
    assert.equal(new Set(gallery).size, gallery.length);
    for (const name of ["timeline", "ledger", "insights", "history", "backup", "walk", "reflection", "account", "ai", "detail", "subscriptions"]) {
      assert.ok(gallery.some((id) => id.endsWith(`-${name}`)), `${showcase} missing ${name}`);
    }
    assert.doesNotMatch(source, /<details/, `${showcase}: scenes stay visible, not collapsed`);
    const home = await readFile(resolve(root, file), "utf8");
    const featured = scenesIn(home, lang);
    assert.ok(featured.length >= 6 && featured.length <= 10, `${file}: ${featured.length} featured scenes`);
    for (const id of featured) assert.ok(gallery.includes(id), `${file}: ${id} not in showcase`);
    assert.doesNotMatch(home + source, /demo-preview/, "docs use composed gallery images only");
    reference ??= [featured, gallery];
    assert.deepEqual([featured, gallery], reference, `${lang}: inconsistent scene order`);
    assert.match(home, /prefers-reduced-motion: reduce/);
    for (const suffix of ["tour.gif", "cover.png"]) {
      const path = `docs/images/${lang}-${suffix}`;
      assert.ok(home.includes(path));
      await access(resolve(root, path));
    }
  }
});
