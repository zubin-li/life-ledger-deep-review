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

test("every local screenshot referenced by multilingual docs exists", async () => {
  const files = [...docs.map((item) => item.file), ...docs.map((item) => item.showcase)];
  for (const file of files) {
    const source = await readFile(resolve(root, file), "utf8");
    const base = dirname(resolve(root, file));
    const paths = [...source.matchAll(/<img src="([^"\s]+\.png)"/g)].map((match) => match[1]);
    for (const path of paths) {
      await access(resolve(base, path));
    }
  }
});

test("each language document references only its own versioned screenshots", async () => {
  for (const { file, lang, showcase } of docs) {
    for (const document of [file, showcase]) {
      const source = await readFile(resolve(root, document), "utf8");
      const paths = [...source.matchAll(/<img src="([^"\s]+demo-preview[^"\s]+\.png)"/g)].map((match) => match[1]);
      assert.ok(paths.length > 0, `${document} must include product screenshots`);
      for (const path of paths) {
        assert.ok(path.includes(`/${lang}-desktop/${lang}-`) || path.includes(`/${lang}-mobile/${lang}-`), `${document} has a cross-language screenshot: ${path}`);
        assert.match(path, /-v\d+\.png$/, `${document} must use a versioned screenshot: ${path}`);
      }
    }
  }
});

test("every localized showcase includes the current Timeline feature", async () => {
  for (const { lang, showcase } of docs) {
    const source = await readFile(resolve(root, showcase), "utf8");
    assert.match(source, new RegExp(`images/demo-preview/${lang}-desktop/${lang}-07-timeline-v\\d+\\.png`));
    assert.match(source, new RegExp(`images/demo-preview/${lang}-mobile/${lang}-07-timeline-v\\d+\\.png`));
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

test("each tour pairs the same desktop and phone scenes and ships motion and still previews", async () => {
  let reference;
  for (const { file, lang, showcase } of docs) {
    const source = await readFile(resolve(root, showcase), "utf8");
    const scenes = device => [...source.matchAll(/<img src="([^"]+)"/g)]
      .map(m => m[1]).filter(path => path.includes(`/${lang}-${device}/`)).map(path => path.split("/").pop());
    const desktop = scenes("desktop");
    assert.deepEqual(desktop, scenes("mobile"));
    assert.equal(desktop.length, 22);
    assert.equal(new Set(desktop).size, desktop.length);
    for (const name of ["ledger", "insights", "history", "backup", "walk", "reflection", "account", "ai", "detail", "subscriptions"]) {
      assert.ok(desktop.some(path => path.includes(`-${name}-v`)), `${showcase} missing ${name}`);
    }
    const home = await readFile(resolve(root, file), "utf8");
    const featured = [...home.matchAll(/<img src="[^"]*demo-preview\/[^/]+\/([^"]+)"/g)].map(m => m[1]);
    assert.equal(featured.length, 16);
    for (const path of featured) assert.ok(desktop.includes(path), `${file}: ${path} not in showcase`);
    const order = text => [...text.matchAll(/demo-preview\/\w+-(desktop|mobile)\/\w+-([^"]+\.png)"/g)].map(m => `${m[1]}/${m[2]}`);
    const localized = [order(home), order(source)];
    reference ??= localized;
    assert.deepEqual(localized, reference, `${lang}: inconsistent scene or device order`);
    assert.match(home, /prefers-reduced-motion: reduce/);
    for (const suffix of ["tour.gif", "cover.png"]) {
      const path = `docs/images/${lang}-${suffix}`;
      assert.ok(home.includes(path));
      await access(resolve(root, path));
    }
  }
});