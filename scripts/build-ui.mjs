import { build } from "esbuild";
import { mkdir, writeFile, readdir, unlink, readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
// offline: the Android build (no cloud, no updater, no service worker); those branches are compiled out.
export async function buildUI({ offline = false, outdir = "public/ui" } = {}) {
  // One shared file preserves the existing service-worker precache contract.
  return build({
    absWorkingDir: root, entryPoints: { index: "ui/bootstrap.jsx" }, outdir,
    bundle: true, splitting: false, format: "esm", minify: true, target: "es2022", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"', __LL_OFFLINE__: String(offline) }, legalComments: "linked", write: false,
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
// Packaging scripts copy public/ as is; stop them if the built page code is older than core/ and ui/.
export async function assertUIBuilt() {
  for (const file of [...(await buildCore()).outputFiles, ...(await buildUI()).outputFiles]) {
    if (await readFile(file.path, "utf8").catch(() => "") !== file.text) {
      throw new Error(`${file.path.slice(root.length)} is out of date with core/ and ui/ — run npm run build:ui`);
    }
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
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
