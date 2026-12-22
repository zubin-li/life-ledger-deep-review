import { build } from "esbuild";
import { mkdir, writeFile, readdir, unlink } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
export async function buildUI() {
  // ponytail: one file so the service worker precaches it whole; split per page once a second page moves to React.
  return build({
    absWorkingDir: root, entryPoints: { index: "ui/index.jsx" }, outdir: "public/ui",
    bundle: true, splitting: false, format: "esm", minify: true, target: "es2022",
    define: { "process.env.NODE_ENV": '"production"' }, legalComments: "linked", write: false,
  });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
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
