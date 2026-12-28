import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, workerRoutes } from "../scripts/pages-parity.mjs";

const root = join(import.meta.dirname, "..");
const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;

function upload() {
  const dir = mkdtempSync(join(tmpdir(), "pages-parity-"));
  const put = (path, text) => { mkdirSync(join(dir, path, ".."), { recursive: true }); writeFileSync(join(dir, path), text); };
  const src = name => readFileSync(join(root, "src", name), "utf8");
  put("sw.js", `const CACHE = "life-ledger-pwa-${version}";`);
  put("functions/_state.js", src("state-store.js"));
  for (const m of ["calendar", "photos", "voice"]) put(`functions/_${m}.js`, src(`${m}.js`));
  put("functions/_wall.js", src("wall.js").replace('from "./photos.js"', 'from "./_photos.js"'));
  put("functions/api/state.js", 'import { readStateRow } from "../_state.js";');
  put("functions/api/voice-review.js", 'import { handleVoiceReview } from "../_voice.js";');
  for (const r of ["calendar", "photos", "wall"]) put(`functions/api/${r}/[[route]].js`, `import { x } from "../../_${r}.js";`);
  return { dir, put };
}

test("the Worker's routes are read from src/index.js", () => {
  const routes = workerRoutes(readFileSync(join(root, "src/index.js"), "utf8"));
  for (const r of ["/api/state", "/api/voice-review", "/api/calendar", "/api/photos", "/api/wall"]) assert.ok(routes.includes(r), r);
  assert.ok(!routes.includes("/api"), "the /api/ 404 fallback is not a route");
});

test("a complete upload passes", () => {
  assert.deepEqual(check(upload().dir), []);
});

test("missing route, stale copy, hand-written handler, dangling import and old sw.js are each blocked", () => {
  const { dir, put } = upload();
  put("functions/api/voice-review.js", "export async function onRequestPost() { return new Response('old'); }");
  put("functions/_calendar.js", "export const stale = 1;\n");
  put("functions/_photos.js", readFileSync(join(root, "src/photos.js"), "utf8") + '\nimport "./_gone.js";\n');
  put("sw.js", 'const CACHE = "life-ledger-pwa-0.0.1";');
  const problems = check(dir).join("\n");
  assert.match(problems, /voice-review\.js does not import a repo module copy/);
  assert.match(problems, /_calendar\.js is not the current src\/calendar\.js/);
  assert.match(problems, /imports \.\/_gone\.js/);
  assert.match(problems, /sw\.js does not carry version/);
});
