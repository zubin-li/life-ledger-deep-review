import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../.github/workflows/macos-desktop.yml", import.meta.url), "utf8");
const releaseWorkflow = readFileSync(new URL("../.github/workflows/release.yml", import.meta.url), "utf8");
const tauriConf = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));

test("macOS desktop workflow targets GitHub-hosted Apple Silicon and required gates", () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /pull_request:/);
  assert.match(workflow, /runs-on: macos-15/);
  assert.match(workflow, /timeout-minutes:\s*60/);
  assert.match(workflow, /npm test/);
  assert.match(workflow, /npm run desktop:check/);
  assert.match(workflow, /cargo test --manifest-path src-tauri\/Cargo\.toml/);
  assert.match(workflow, /npm run desktop:build/);
});

test("desktop workflow watches all public assets and zips the configured product bundle", () => {
  assert.match(workflow, /- "public\/\*\*"/);
  assert.doesNotMatch(workflow, /Life Ledger Deep Review\.app/);
  assert.match(workflow, /TAURI_PRODUCT_NAME: Life Ledger/);
  assert.match(workflow, /\$\{TAURI_PRODUCT_NAME\}\.app/);
  assert.match(workflow, /Life-Ledger\.app\.zip/);
  assert.match(workflow, /bundle\/dmg\/\*\.dmg/);
  assert.match(workflow, /uses: actions\/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4\b/);
  assert.equal(tauriConf.productName, "Life Ledger");
});

test("release workflow builds macOS artifacts on macos-15 before attaching them to the GitHub release", () => {
  assert.match(releaseWorkflow, /macos-artifacts:[\s\S]*runs-on: macos-15/);
  assert.match(releaseWorkflow, /needs:\s*verify/);
  assert.match(releaseWorkflow, /macos-artifacts:/);
  assert.match(releaseWorkflow, /needs: \[verify, macos-artifacts, sign-update\]/);
  assert.match(releaseWorkflow, /uses: actions\/download-artifact@d3f86a106a0bac45b974a628896c90dbdf5c8093 # v4\b/);
  assert.match(releaseWorkflow, /gh release create/);
  assert.match(releaseWorkflow, /release-assets\/dmg\/\*\.dmg/);
  assert.match(releaseWorkflow, /release-assets\/macos\/\*\.zip/);
  assert.match(releaseWorkflow, /npm run desktop:build/);
});

test("workflows pin every action to a commit and only the release job may write", () => {
  const dir = new URL("../.github/workflows/", import.meta.url);
  for (const name of readdirSync(dir)) {
    const text = readFileSync(new URL(name, dir), "utf8");
    for (const [line] of text.matchAll(/^\s*(?:- )?uses:.*$/gm)) assert.match(line, /@[0-9a-f]{40} # \S+$/, name);
    const checkouts = text.match(/uses: actions\/checkout@/g)?.length ?? 0;
    assert.equal(text.match(/persist-credentials: false/g)?.length ?? 0, checkouts, name);
  }
  assert.match(releaseWorkflow, /^permissions:\r?\n  contents: read$/m);
  assert.equal(releaseWorkflow.match(/contents: write/g).length, 1);
  assert.match(releaseWorkflow, /\n  release:[\s\S]*contents: write/);
});

test("jobs that run npm cannot publish Pages or mint OIDC tokens", () => {
  const dir = new URL("../.github/workflows/", import.meta.url);
  for (const name of readdirSync(dir)) {
    const [top, jobs] = readFileSync(new URL(name, dir), "utf8").split(/^jobs:/m);
    // Workflow-level grants are inherited by every job, so none may sit there.
    assert.doesNotMatch(top, /(pages|id-token): write/, name);
    for (const job of jobs.split(/\r?\n(?=  [\w-]+:)/)) {
      if (/\bnpm\b/.test(job)) assert.doesNotMatch(job, /(pages|id-token): write|write-all/, name);
    }
  }
});

test("only the sign-update job sees the update key, and it runs no package scripts or builds (M8-9)", () => {
  const jobs = releaseWorkflow.split(/^jobs:/m)[1].split(/^  (?=[a-z-]+:\r?\n)/m).filter(Boolean);
  const withKey = jobs.filter(job => job.includes("secrets.TAURI_SIGNING_PRIVATE_KEY"));
  assert.deepEqual(withKey.map(job => job.split(":")[0]), ["sign-update"]);
  const sign = withKey[0];
  assert.ok(!/npm run|npm install|cargo /.test(sign), "no build or package scripts next to the key");
  assert.equal(sign.match(/npm ci/g).length, 1);
  assert.match(sign, /npm ci --ignore-scripts/);
  assert.match(sign, /tauri signer sign --app-version/);
  assert.match(sign, /minisign -V -p/, "signature checked against the app's public key before publishing");
  assert.match(sign, /updater-feed\.mjs bundle\/macos/);
  assert.match(sign, /needs: macos-artifacts/);
  assert.match(sign, /^    environment: release$/m, "the key is an environment secret only v* tags can reach");
});
