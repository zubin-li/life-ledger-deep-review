import { build } from "esbuild";
import { mkdir, writeFile, readdir, unlink, readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
export async function buildUI() {
  // One shared file preserves the existing service-worker precache contract.
  return build({
    absWorkingDir: root, entryPoints: { index: "ui/bootstrap.jsx" }, outdir: "public/ui",
    bundle: true, splitting: false, format: "esm", minify: true, target: "es2022", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' }, legalComments: "linked", write: false,
  });
}
// The data core (core/): one classic script, global LifeLedgerCore, loaded before the old page scripts.
export function buildCore() {
  return build({
    absWorkingDir: root, entryPoints: ["core/index.js"], outfile: "public/core.js",
    bundle: true, format: "iife", globalName: "LifeLedgerCore", minify: false, target: "es2022",
    legalComments: "none", write: false,
  });
}
// Money's charts: classic script loaded on demand (window.echarts), only the parts the donuts use.
export function buildCharts() {
  return build({
    absWorkingDir: root, entryPoints: ["ui/echarts-lite.js"], outfile: "public/vendor/echarts.lite.js",
    bundle: true, format: "iife", minify: true, target: "es2020", legalComments: "none", write: false,
  });
}
// The classic app script is assembled from ui/legacy/NN-*.js in file-name order (one script, so the
// runtime is unchanged: same hoisting, same globals). Edit those files, never public/app.js.
export async function buildLegacyApp() {
  const dir = resolve(root, "ui/legacy");
  const names = (await readdir(dir)).filter(name => /^\d\d-[\w-]+\.js$/.test(name)).sort();
  const parts = await Promise.all(names.map(name => readFile(resolve(dir, name), "utf8")));
  parts.slice(0, -1).forEach((text, i) => { if (!text.endsWith("\n")) throw new Error(`ui/legacy/${names[i]} must end with a newline`); });
  return parts.join("");
}
// Packaging scripts copy public/ as is; stop them if public/app.js is older than ui/legacy.
export async function assertLegacyAppBuilt() {
  if (await readFile(resolve(root, "public/app.js"), "utf8") !== await buildLegacyApp()) {
    throw new Error("public/app.js is out of date with ui/legacy — run npm run build:ui");
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeFile(resolve(root, "public/app.js"), await buildLegacyApp());
  for (const file of (await buildCore()).outputFiles) await writeFile(file.path, file.contents);
  for (const file of (await buildCharts()).outputFiles) {
    await writeFile(file.path, file.contents);
    // ponytail: same bundle under the pre-S7 name for pages opened before the update (they still request it);
    // delete after the next release.
    await writeFile(file.path.replace("echarts.lite.js", "echarts.min.js"), file.contents);
  }
  const files = (await buildUI()).outputFiles;
  const output = resolve(root, "public/ui");
  await mkdir(output, { recursive: true });
  // Only this generated directory is owned by the UI build. Remove superseded hashed chunks.
  const expected = new Set(files.map(file => file.path));
  for (const name of await readdir(output)) {
    const path = resolve(output, name);
    if (!expected.has(path)) await unlink(path);
  }
  for (const file of files) {
    await mkdir(dirname(file.path), { recursive: true });
    await writeFile(file.path, file.contents);
  }
  console.log("Built UI → public/ui");
}
