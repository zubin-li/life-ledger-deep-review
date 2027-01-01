// The small text under "Clear this device" in Settings, rendered from the real component and the real settings facts.
import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

test("Clear this device says what goes, behind the sample link and in the ordinary app", () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const out = buildSync({
    absWorkingDir: root, bundle: true, format: "cjs", platform: "node", jsx: "automatic", write: false, define: { __LL_OFFLINE__: "false" },
    stdin: { loader: "js", resolveDir: root, contents: `export { SettingsDialog } from "./ui/shell/SettingsDialogs.jsx";
      export { settingsFacts } from "./ui/profile-settings.js"; export { pageState } from "./ui/page.js"; export { shell } from "./ui/shell-store.js";
      export { createElement } from "react"; export { renderToStaticMarkup } from "react-dom/server";` },
  });
  const dir = new URL("../node_modules/.cache/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  const file = new URL(`clear-text-${process.pid}.cjs`, dir);
  writeFileSync(file, out.outputFiles[0].text);
  globalThis.window = {};
  globalThis.LifeLedgerCore = {};
  const page = createRequire(import.meta.url)(fileURLToPath(file));
  rmSync(file);
  page.pageState.stateStorage = { getItem: () => null };
  let lang;
  globalThis.LifeLedgerShellFacts = () => ({ lang, ...page.settingsFacts() });
  const help = (preview, next) => {
    page.pageState.previewName = preview;
    lang = next;
    page.shell.notify();
    return page.renderToStaticMarkup(page.createElement(page.SettingsDialog)).match(/<small id="settingsClearHelp">(.*?)<\/small>/)[1];
  };
  assert.deepEqual(["zh", "en", "de"].map(next => help("demo-showcase-v1", next)), [
    "删除示例数据和你在示例里写的内容；名字头像、日期照片、照片墙、洞察原图和外观设置保留",
    "Removes the sample data and what you wrote in it; name and picture, day photos, photo walls, insight originals and appearance stay",
    "Löscht die Beispieldaten und was du darin erfasst hast; Name und Bild, Tagesfotos, Fotowände, Originale der Einblicke und Darstellung bleiben",
  ]);
  const [zh, en, de] = ["zh", "en", "de"].map(next => help(undefined, next));
  assert.match(zh, /^删除.*名字头像.*；日期照片/);
  assert.match(en, /^Removes.*name and picture.*; day photos/);
  assert.match(de, /^Löscht.*Name und Bild.*; Tagesfotos/);
});
