import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// 12/2026: a Cloudflare 503 (error 1102) was read as "sign-in expired" and the Mac app stopped syncing for days.
const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const start = app.indexOf("/* life-ledger-cloud-auth-start */");
const end = app.indexOf("/* life-ledger-cloud-auth-end */");
assert.ok(start >= 0 && end > start, "cloud auth block must exist in app.js");
const context = {};
vm.createContext(context);
vm.runInContext(app.slice(start, end) + ";globalThis.isAuthFailure = isAuthFailure; globalThis.nextCloudRetryDelay = nextCloudRetryDelay;", context);
const { isAuthFailure, nextCloudRetryDelay } = context;

const response = (status, extra = {}) => ({ status, type: "basic", redirected: false, url: "https://life-ledger-1tj.pages.dev/api/state", ...extra });

test("only a real sign-in problem stops sync", () => {
  assert.equal(isAuthFailure(response(401)), true);
  assert.equal(isAuthFailure(response(403)), true);
  assert.equal(isAuthFailure(response(0, { type: "opaqueredirect" })), true);
  assert.equal(isAuthFailure(response(200, { redirected: true, url: "https://team.cloudflareaccess.com/cdn-cgi/access/login" })), true);
});

test("temporary Cloudflare errors are retried, not treated as sign-in", () => {
  for (const status of [500, 502, 503, 504, 409, 404]) assert.equal(isAuthFailure(response(status)), false, String(status));
  assert.equal(isAuthFailure(response(200)), false);
});

test("retry waits back off to five minutes and start again at four seconds", () => {
  const delays = [];
  let delay = 0;
  for (let i = 0; i < 10; i += 1) delays.push(delay = nextCloudRetryDelay(delay));
  assert.deepEqual(delays.slice(0, 4), [4000, 8000, 16000, 32000]);
  assert.equal(delays.at(-1), 300000);
  assert.equal(nextCloudRetryDelay(0), 4000);
});
