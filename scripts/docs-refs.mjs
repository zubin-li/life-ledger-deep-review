#!/usr/bin/env node
// Docs gate: every repo path a markdown file points at must exist. AGENTS.md (the agent entry point) told agents
// to "edit ui/legacy/NN-*.js" and to read .hermes/... files long after public/app.js and ui/legacy/ were deleted
// (f4b1ed4); 63 of 219 path references repo-wide were dead before this check existed.
// Scans tracked *.md files for (a) markdown link targets, HTML href/src/srcset values and (b) `inline code` spans that look like a repo path.
// Fenced blocks are scanned too: docs/deploy-with-codex*.md ships a copy-paste prompt inside a ```text fence that tells an
// agent which files to read, so a dead path in there misdirects exactly the reader it was written for.
// Fails (exit 1) when a referenced path does not exist, or when AGENTS.md does not mention an authority doc in
// REQUIRED_FROM_AGENTS (docs/DESIGN.md was reachable from nowhere an agent reads).
// Usage: node scripts/docs-refs.mjs
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Files/dirs whose references are not checked. Both are append-only history that describes the repo as it was
// at the time, so they legitimately name files that were later renamed or deleted.
export const EXEMPT = {
  "CHANGELOG.md": "history log: names files as they were when each change shipped",
  ".github/releases/": "per-release notes: frozen statements about that release",
  "docs/android-design/SPEC-v2.1.zh-CN.md": "frozen Android spec approved 2026-11-25; the README beside it lists what is superseded",
};

// Docs that AGENTS.md must name so they sit on an agent's normal reading path.
export const REQUIRED_FROM_AGENTS = ["PLATFORMS.md", "docs/DESIGN.md"];

// First path segments / root files that make a code span count as a repo path (avoids flagging `a/b` prose).
const TOP_DIRS = new Set(["core", "ui", "src", "src-tauri", "public", "scripts", "tests", "docs", "desktop", "migrations", ".github", ".hermes", ".research"]);
// A bare filename in a code span (`ledger-core.js`) is fine if some tracked file has that name; otherwise it is a dead reference.
const BARE_FILE = /^[\w.-]+\.(?:md|json|jsonc|html|mjs|js|jsx|css|yml|yaml|toml|sql|rs)$/;
// Paths that are intentionally absent from a clean checkout: local-only / generated.
// .hermes/ holds the owner's untracked working notes (AGENTS.md says "local only"); .research/ is git-excluded; src-tauri/target is build output.
// Paths written as bare prose, neither a link nor a code span. docs/deploy-with-codex*.md ships a copy-paste prompt
// telling an agent which files to read and writes those paths bare, so a rotten one misdirects its intended reader.
const PROSE_PATH = /\b(?:core|ui|src|src-tauri|public|scripts|tests|docs|desktop|migrations)\/[\w./-]*[\w-]\.\w{1,5}\b/g;
const LOCAL_ONLY = [/^\.research(\/|$)/, /^node_modules(\/|$)/, /^src-tauri\/target(\/|$)/, /^src-tauri\/gen(\/|$)/, /^\.hermes(\/|$)/];

export function exempt(file) {
  return Object.keys(EXEMPT).some(e => (e.endsWith("/") ? file.startsWith(e) : file === e));
}

export function candidate(raw, link = false) {
  let p = raw.trim().replace(/^\.\//, "").replace(/[#?].*$/, "").replace(/:\d+(?:-\d+)?$/, "").replace(/[.,;)]+$/, "");
  if (!p || /\s|^[a-z]+:|^\/|[*<>{}$|\\=]|\.\.\.|\bNN\b|\bvX\b|\bX\.Y/.test(p)) return null;
  if (link) return /^[\w.\/-]+$/.test(p) && /\.\w+$|\/$/.test(p) ? p : null;  // relative file links: any local target
  if (p.includes("/")) return TOP_DIRS.has(p.split("/")[0]) ? p : null;
  return BARE_FILE.test(p) ? p : null;
}

export function refsIn(text) {
  const out = [];
  let fenced = false;
  text.split(/\r?\n/).forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; return; }
    for (const m of line.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) out.push({ line: i + 1, raw: m[1], link: true });
    // HTML attributes: href/src (one URL) and srcset (comma-separated "url [descriptor]" entries). External URLs,
    // anchors and data: URIs are dropped by candidate(); a "?query" or "#frag" suffix is stripped there too.
    for (const m of line.matchAll(/(?<![\w-])(href|src|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const value = m[2] ?? m[3];
      const urls = m[1].toLowerCase() === "srcset" ? value.split(",").map(e => e.trim().split(/\s+/)[0]) : [value];
      for (const raw of urls) if (raw) out.push({ line: i + 1, raw, link: true });
    }
    for (const m of line.matchAll(/`([^`]+)`/g)) out.push({ line: i + 1, raw: m[1], link: false });
    for (const m of line.matchAll(PROSE_PATH)) out.push({ line: i + 1, raw: m[0], link: false });
  });
  return out;
}

export function check(root = ROOT, files) {
  const git = pattern => execFileSync("git", ["ls-files", ...pattern], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 }).split("\n").filter(Boolean);
  files ||= git(["*.md"]);
  const names = new Set(git([]).map(f => f.split("/").pop()));
  const problems = [];
  const seen = new Set();
  for (const file of files) {
    if (exempt(file)) continue;
    for (const ref of refsIn(readFileSync(join(root, file), "utf8"))) {
      const p = candidate(ref.raw, ref.link);
      if (!p || LOCAL_ONLY.some(re => re.test(p))) continue;
      // Links resolve against the file; code spans name repo-root paths (bare names: any tracked file).
      const bases = ref.link ? [resolve(root, dirname(file), p), resolve(root, p)] : [resolve(root, p)];
      if (bases.some(existsSync) || (!ref.link && !p.includes("/") && names.has(p))) continue;
      // One path can match several extractors (a code span is also prose), so the same file:line:ref
      // would otherwise be reported two to four times and read as several distinct problems.
      const key = `${file}:${ref.line}:${p}`;
      if (seen.has(key)) continue;
      seen.add(key);
      problems.push({ file, line: ref.line, ref: p, reason: "path does not exist" });
    }
  }
  if (!exempt("AGENTS.md") && existsSync(join(root, "AGENTS.md"))) {
    const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
    for (const doc of REQUIRED_FROM_AGENTS) {
      if (!agents.includes(doc)) problems.push({ file: "AGENTS.md", line: 0, ref: doc, reason: "authority doc is not mentioned in AGENTS.md" });
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = check();
  if (problems.length) {
    console.error("Docs references broken:\n- " + problems.map(p => `${p.file}:${p.line} ${p.ref} (${p.reason})`).join("\n- "));
    process.exit(1);
  }
  console.log("Docs references ok: every repo path named in the markdown files exists.");
}
