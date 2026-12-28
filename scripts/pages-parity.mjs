#!/usr/bin/env node
// Release gate for the Cloudflare Pages edition: run on the exact folder about to be uploaded, before
// `wrangler pages deploy`. The Pages Functions are copies of this repo's src/ modules plus thin wrappers;
// 2.3.1 and 2.3.2 shipped without refreshing four of those copies, so their server fixes never went live.
// Fails (exit 1) when
//   1. a server route of src/index.js has no Pages Function (unless listed in WORKER_ONLY with a reason),
//   2. a functions/_X.js copy differs from the repo's src/ module it was copied from,
//   3. a route handler under functions/api runs its own code instead of importing a repo copy (2.3.1/2.3.2 served
//      /api/voice-review from a hand-written 234-line handler that never received src/voice.js fixes),
//   4. a relative import inside functions/ points at a file that is not in the upload,
//   5. sw.js does not carry this package version.
// Usage: node scripts/pages-parity.mjs <deploy-dir>
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Routes the Worker edition serves that the Pages edition deliberately does not.
export const WORKER_ONLY = {
  "/api/version": "release metadata for the Worker release tool (npm run deploy:verify); Pages releases are checked by this script",
  "/api/insights/import": "the screenshot publisher writes D1/R2 directly with the owner's wrangler login",
};

// Pages copy name -> repo source, when the name differs from _<source>.
const COPY_SOURCE = { "_state.js": "state-store.js" };

export function workerRoutes(indexSource) {
  const routes = new Set();
  for (const m of indexSource.matchAll(/url\.pathname(?:\s*===\s*|\.startsWith\()\s*"(\/api\/[^"]*)"/g)) {
    if (m[1] !== "/api/") routes.add(m[1].replace(/\/$/, ""));  // "/api/" alone is the 404 fallback
  }
  if (/isVersionPath\(/.test(indexSource)) routes.add("/api/version");
  return [...routes].sort();
}

function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

export function pagesRoutes(functionsDir) {
  return files(join(functionsDir, "api")).filter(f => f.endsWith(".js")).map(f => {
    const rel = relative(functionsDir, f).replace(/\\/g, "/").replace(/\.js$/, "");
    return "/" + rel.replace(/\/(?:\[\[[^\]]+\]\]|index)$/, "");
  }).sort();
}

const normalise = text => text.replace(/from "\.\/(?!_)([\w-]+\.js)"/g, (_, f) => `from "./_${f}"`);

export function check(deployDir, root = ROOT) {
  const problems = [];
  const fnDir = join(deployDir, "functions");
  const served = pagesRoutes(fnDir);
  for (const route of workerRoutes(readFileSync(join(root, "src/index.js"), "utf8"))) {
    if (WORKER_ONLY[route]) continue;
    if (!served.some(r => r === route || route.startsWith(r + "/"))) {
      problems.push(`route ${route} is served by src/index.js but has no Pages Function under functions/api`);
    }
  }
  for (const f of files(fnDir).filter(f => /^_[\w-]+\.js$/.test(f.split(/[\\/]/).pop()) && dirname(f) === fnDir)) {
    const name = f.split(/[\\/]/).pop();
    const src = join(root, "src", COPY_SOURCE[name] || name.slice(1));
    if (!existsSync(src)) continue;
    if (normalise(readFileSync(src, "utf8")) !== normalise(readFileSync(f, "utf8"))) {
      problems.push(`functions/${name} is not the current src/${relative(join(root, "src"), src)} (stale copy)`);
    }
  }
  for (const f of files(join(fnDir, "api")).filter(f => f.endsWith(".js"))) {
    if (!/from\s*"(?:\.\.\/)+_[\w-]+\.js"/.test(readFileSync(f, "utf8"))) {
      problems.push(`functions/${relative(fnDir, f)} does not import a repo module copy (functions/_*.js): hand-written handler`);
    }
  }
  for (const f of files(fnDir).filter(f => f.endsWith(".js"))) {
    for (const m of readFileSync(f, "utf8").matchAll(/(?:from|import)\s*\(?\s*"(\.{1,2}\/[^"]+)"/g)) {
      if (!existsSync(resolve(dirname(f), m[1]))) {
        problems.push(`functions/${relative(fnDir, f)} imports ${m[1]}, which is not in the upload`);
      }
    }
  }
  const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
  const sw = existsSync(join(deployDir, "sw.js")) ? readFileSync(join(deployDir, "sw.js"), "utf8") : "";
  if (!sw.includes(`life-ledger-pwa-${version}"`)) problems.push(`sw.js does not carry version ${version}`);
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  if (!dir || !existsSync(join(dir, "functions"))) {
    console.error("usage: node scripts/pages-parity.mjs <deploy-dir containing functions/>");
    process.exit(2);
  }
  const problems = check(resolve(dir));
  if (problems.length) {
    console.error("Pages release blocked:\n- " + problems.join("\n- "));
    process.exit(1);
  }
  console.log("Pages parity ok: every server route and module copy matches this repo.");
}
