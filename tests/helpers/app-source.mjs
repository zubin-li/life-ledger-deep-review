// Old page code (public/app.js) plus the data core sources (core/*.js) as one classic-script text, for tests
// that read function source or run extracted blocks in a vm. New tests should import core/ modules directly.
import { readFileSync, readdirSync } from "node:fs";

const read = url => readFileSync(url, "utf8");
const coreDir = new URL("../../core/", import.meta.url);
export function coreSource() {
  return readdirSync(coreDir).filter(name => name.endsWith(".js") && name !== "index.js").sort()
    .map(name => read(new URL(name, coreDir)).replace(/^import [\s\S]*?;\n/gm, "").replace(/^export (?!\*)/gm, ""))
    .join("\n");
}
export function appSource() {
  return `${read(new URL("../../public/app.js", import.meta.url))}\n${coreSource()}`;
}
