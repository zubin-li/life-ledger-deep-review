import { appSource } from "./helpers/app-source.mjs";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

const appJs = appSource();
const { initialLanguage } = await import("../core/i18n.js");
const resolveInitialLang = (storage, search = "") => initialLanguage({
  search, stored: storage["life-ledger-language"] ?? null, explicit: storage["life-ledger-language-preference-set"] ?? null,
});

test("app.js takes its startup language from the shared core rule", () => {
  assert.match(appJs, /(?:LifeLedgerCore|core)\.i18n\.initialLanguage\(\{\s*search: location\.search, stored: localStorage\.getItem\((?:config\.)?LANGUAGE_KEY\), explicit: localStorage\.getItem\((?:config\.)?LANGUAGE_PREFERENCE_KEY\)/);
});

test("stored language applies without explicit preference flag (Playwright / deep links)", () => {
  assert.equal(resolveInitialLang({ "life-ledger-language": "zh" }), "zh");
  assert.equal(resolveInitialLang({ "life-ledger-language": "de" }), "de");
});

test("explicit preference false keeps English when URL has no lang", () => {
  assert.equal(
    resolveInitialLang({
      "life-ledger-language": "zh",
      "life-ledger-language-preference-set": "false",
    }),
    "en",
  );
});

test("URL lang param wins over stored language", () => {
  assert.equal(
    resolveInitialLang({ "life-ledger-language": "zh" }, "?lang=de"),
    "de",
  );
});
