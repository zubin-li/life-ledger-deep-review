import { appSource } from "./helpers/app-source.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createPartCodec } from '../core/parts.js';
const root = {};
vm.runInNewContext(fs.readFileSync(new URL('../core/ledger-core.js', import.meta.url), 'utf8'), { globalThis: root, AbortController, setTimeout, clearTimeout, URL });
const L = root.LifeLedgerLedger;
const plain = v => JSON.parse(JSON.stringify(v));
function fixture() {
  const ledger = L.normalize(null);
  ledger.settings.ownerNames = ['Alex Beispiel'];
  const cat = slug => ledger.categories.find(c => c.defaultSlug === slug).id;
  ledger.transactions = ['a', 'b', 'c'].map((id, i) => ({ id, accountId: ledger.accounts[0].id, categoryId: cat('other'), note: `PAYPAL *Example Cafe — invoice ${i + 1}`, amountMinor: -8765, date: '2026-12-01', currency: 'EUR', source: 'import', categoryReason: 'fallback: no matching category rule' }));
  return { ledger, cat };
}
const reply = items => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ items }) } }] });

test('AI redacts reordered holder name parts, accents and German transliteration without blank-token regexes', () => {
  const { ledger } = fixture();
  ledger.settings.ownerNames = ['Jürgen Müller', '   '];
  const text = L.aiTidyText('Müller, Jürgen MUELLER JURGEN Muller Jurgen Example Café Léonie Testperson', ledger, ['Léonie Testperson', '  ']);
  assert.equal(text.trim(), ', Example Café');
  assert.equal(L.aiTidyText('Example Cafe', ledger, ['   ']), 'Example Cafe');
});

test('AI redacts all digit runs even when glued to letters and skips text without letters', () => {
  const { ledger } = fixture();
  const text = L.aiTidyText('Cafe EUR1200 EUR87.65 2026-12-01T14:30 Datum2026-12-01 ref9/42', ledger);
  assert.doesNotMatch(text, /\d/);
  assert.match(text, /Cafe/);
  assert.equal(L.aiTidyBatches(ledger, [{ ...ledger.transactions[0], note: '12:34 / 56-78' }]).length, 0);
});

test('AI apply skips any row whose preview note, category or display name changed', () => {
  const { ledger, cat } = fixture();
  const suggestions = L.parseAiTidy(reply([{ id: 0, name: 'Cafe', category: 'dining' }]), L.aiTidyBatches(ledger, ledger.transactions)[0]);
  ledger.transactions[0].note = 'Manual note';
  ledger.transactions[1].categoryId = cat('shopping');
  ledger.transactions[2].displayName = 'Manual name';
  const before = plain(ledger.transactions);
  const result = L.applyAiTidy(ledger, suggestions, ['a', 'b', 'c']);
  assert.equal(result.undo.rows.length, 0);
  assert.deepEqual(plain(result.ledger.transactions), before);
  assert.deepEqual(plain(result.ledger.meta.noteCategoryHints), plain(ledger.meta.noteCategoryHints));
});

test('AI rejects oversized content before parsing JSON', () => {
  const { ledger } = fixture(), batch = L.aiTidyBatches(ledger, ledger.transactions)[0];
  const response = reply([]);
  response.choices[0].message.content = ' '.repeat(205_000) + '{"items":[]}';
  assert.throws(() => L.parseAiTidy(response, batch), /response/);
});

test('AI request forwards caller cancellation and never fetches an already aborted run', async () => {
  const { ledger } = fixture(), batch = L.aiTidyBatches(ledger, ledger.transactions)[0];
  const controller = new AbortController();
  let requestSignal;
  const pending = L.requestAiTidy(batch, 'synthetic-key', async (_url, init) => {
    requestSignal = init.signal;
    return new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));
  }, controller.signal, { endpoint: 'https://api.deepseek.com', model: 'test-model' });
  controller.abort();
  assert.equal(requestSignal.aborted, true);
  await assert.rejects(pending, /network/);
  await assert.rejects(L.requestAiTidy(batch, 'synthetic-key', async () => assert.fail('must not fetch'), controller.signal, { endpoint: 'https://api.deepseek.com', model: 'test-model' }), /network/);
});

test('AI request sends only deduplicated sanitized text; strips holder, IBAN, dates, amounts and references; batches at 200', () => {
  const { ledger } = fixture();
  ledger.accounts[0].iban = 'DE89370400440532013000';
  ledger.transactions.forEach(tx => { tx.note = 'PAYPAL *Example Cafe — Alex Beispiel DE89 3704 0044 0532 0130 00 ref 4029357733 2026-12-01 EUR 87.65'; });
  const batches = L.aiTidyBatches(ledger, ledger.transactions);
  assert.equal(batches.length, 1);
  assert.equal(batches[0].items.length, 1);
  const body = JSON.stringify(L.aiTidyRequest(batches[0], 'test-model'));
  assert.match(body, /Example Cafe/);
  for (const secret of ['Alex', 'Beispiel', 'DE89', '3704', '4029357733', '2026-12-01', '87.65', '8765', 'amountMinor', 'accountId', 'balance']) assert.ok(!body.includes(secret), secret);
  assert.deepEqual(plain(batches[0].items[0].ids), ['a', 'b', 'c']);
  assert.ok(!L.aiTidyText('Alex   Beispiel Example Cafe', ledger).includes('Alex'));
  ledger.categories.push({ id: 'private', name: 'Private label', kind: 'expense', defaultSlug: 'PrivatePersonName' });
  assert.ok(!JSON.stringify(L.aiTidyRequest(L.aiTidyBatches(ledger, ledger.transactions)[0], 'test-model')).includes('PrivatePersonName'));
  ledger.transactions = Array.from({ length: 401 }, (_, i) => ({ ...ledger.transactions[0], id: String(i), note: `Shop ${String.fromCharCode(65 + Math.floor(i / 26))}${String.fromCharCode(65 + i % 26)}` }));
  assert.deepEqual(plain(L.aiTidyBatches(ledger, ledger.transactions).map(b => b.items.length)), [200, 200, 1]);
});

test('AI parser rejects unknown categories, duplicate/foreign IDs, long names and truncated or malformed responses', () => {
  const { ledger } = fixture(), batch = L.aiTidyBatches(ledger, ledger.transactions)[0];
  // One bad item is skipped, never applied; the rest of the paid batch survives.
  for (const items of [[{ id: 0, name: 'Cafe', category: 'invented' }], [{ id: 0, name: 'x'.repeat(61), category: 'dining' }], [{ id: 9, name: 'Cafe', category: '' }]]) assert.equal(L.parseAiTidy(reply(items), batch).length, 0);
  assert.throws(() => L.parseAiTidy(reply([{ id: 0, name: 'Cafe', category: '' }, { id: 0, name: 'Other', category: '' }]), batch)); // more items than sent: whole reply is suspect
  assert.throws(() => L.parseAiTidy(reply(Array.from({ length: batch.items.length + 1 }, (_, id) => ({ id, name: 'Cafe', category: '' }))), batch));
  assert.throws(() => L.parseAiTidy({ choices: [{ finish_reason: 'length', message: { content: '{}' } }] }, batch));
  assert.throws(() => L.parseAiTidy({}, batch));
});

test('AI apply touches checked rows only, preserves notes, learns category and undo preserves unrelated edits', () => {
  const { ledger, cat } = fixture(), batch = L.aiTidyBatches(ledger, ledger.transactions)[0];
  const suggestions = L.parseAiTidy(reply([{ id: 0, name: 'Example Cafe', category: 'dining' }]), batch);
  const before = JSON.stringify(ledger);
  const result = L.applyAiTidy(ledger, suggestions, ['a']);
  assert.equal(JSON.stringify(ledger), before);
  const tx = result.ledger.transactions[0];
  assert.equal(tx.displayName, 'Example Cafe');
  assert.equal(tx.note, ledger.transactions[0].note);
  assert.equal(tx.categoryId, cat('dining'));
  assert.equal(tx.categoryReason, undefined);
  assert.equal(result.ledger.transactions[1].displayName, undefined);
  assert.equal(L.guessCategory(result.ledger, 'PAYPAL *Example Cafe — next invoice', -50).categoryId, cat('dining'));
  result.ledger.transactions[2].note = 'Unrelated user edit';
  const undone = L.undoAiTidy(result.ledger, result.undo);
  assert.deepEqual(plain(undone.transactions[0]), plain(ledger.transactions[0]));
  assert.equal(undone.transactions[2].note, 'Unrelated user edit');
  assert.deepEqual(plain(undone.meta.noteCategoryHints), plain(ledger.meta.noteCategoryHints));
  assert.equal(L.applyAiTidy(ledger, suggestions, []).undo.rows.length, 0);
});

// The CSP guards the app's local windows; connect-src must keep https: so sync, voice and AI tidy endpoints still work.
test('the desktop CSP allows any https endpoint; web headers add none', () => {
  const headers = fs.readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  const config = JSON.parse(fs.readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
  assert.doesNotMatch(headers, /Content-Security-Policy/);
  const directives = Object.fromEntries(config.app.security.csp.split(';').map(d => d.trim().split(' ')).map(([name, ...values]) => [name, values]));
  assert.ok(directives['connect-src'].includes('https:'));
  assert.deepEqual(directives['default-src'], ["'self'"]);
  assert.ok(!directives['script-src'].includes("'unsafe-inline'"));
});

test('names-only tidy never changes categories; stale rows and invalid categories cannot be applied', () => {
  const { ledger, cat } = fixture();
  const batch = L.aiTidyBatches(ledger, ledger.transactions, { namesOnly: true })[0];
  const suggestions = L.parseAiTidy(reply([{ id: 0, name: 'Cafe', category: 'dining' }]), batch);
  assert.equal(L.applyAiTidy(ledger, suggestions, ['a']).ledger.transactions[0].categoryId, cat('other'));
  const review = L.parseAiTidy(reply([{ id: 0, name: 'Cafe', category: 'dining' }]), L.aiTidyBatches(ledger, ledger.transactions)[0]);
  ledger.transactions[0].note = 'Changed meanwhile';
  assert.equal(L.applyAiTidy(ledger, review, ['a']).ledger.transactions[0].displayName, undefined);
});

test('stubbed AI fetch handles errors without mutating ledger or exposing provider messages/key; success uses only fixed endpoint', async () => {
  const { ledger } = fixture(), batch = L.aiTidyBatches(ledger, ledger.transactions)[0];
  const before = JSON.stringify(ledger);
  await assert.rejects(L.requestAiTidy(batch, '', async () => { assert.fail('must not fetch without a key'); }), /key/);
  for (const status of [401, 429, 500]) {
    await assert.rejects(L.requestAiTidy(batch, 'synthetic-key', async () => ({ ok: false, status, json: async () => ({ error: 'synthetic-key secret' }) }), undefined, { endpoint: 'https://api.deepseek.com', model: 'test-model' }), e => !e.message.includes('synthetic-key') && !e.message.includes('secret'));
  }
  await assert.rejects(L.requestAiTidy(batch, 'synthetic-key', async () => { throw new Error('synthetic-key'); }, undefined, { endpoint: 'https://api.deepseek.com', model: 'test-model' }), /network/);
  const rows = await L.requestAiTidy(batch, 'synthetic-key', async (url, init) => {
    assert.equal(url, 'https://api.deepseek.com/chat/completions');
    assert.equal(init.credentials, 'omit'); assert.equal(init.redirect, 'error');
    assert.ok(!init.body.includes('synthetic-key'));
    return { ok: true, json: async () => reply([{ id: 0, name: 'Cafe', category: 'dining' }]) };
  }, undefined, { endpoint: 'https://api.deepseek.com', model: 'test-model' });
  assert.equal(rows.length, 3);
  assert.equal(JSON.stringify(ledger), before);
});

test('device key stays outside actual Cloudflare and CloudBase sync payloads and ledger', async () => {
  const app = appSource();
  const start = app.indexOf('async function push('), end = app.indexOf('async function pull(', start);
  const { ledger } = fixture();
  const state = { habits: [], logs: {}, ledger };
  for (const cloudProvider of ['cloudflare', 'cloudbase']) {
    let payload;
    const context = {
      getState: () => state, cloudProvider, authExpired: false, paused: false,
      localStorage: { getItem: () => 'synthetic-device-secret' },
      storageBlockPaused: () => false, runtime: { canPush: () => true, clearPendingPushTimer() {}, afterPushSuccess() {} },
      hooks: { status() {} }, async keepSyncBase() {}, afterPushSuccess() {}, revisionTracker: { baseRevisionForPut: () => 1, notePutSuccess() {} }, isAuthFailure: () => false,
      fetch: async (_url, init) => { payload = JSON.parse(init.body).payload; return { ok: true, status: 200, json: async () => ({ revision: 2 }) }; },
      cloudBaseAdapter: { putState: async data => { payload = data; } },
      parts: createPartCodec(), textOf: JSON.stringify, forUpload: records => records,
    };
    vm.createContext(context); vm.runInContext(app.slice(start, end), context);
    assert.equal(await context.push(), true);
    assert.deepEqual(plain(payload.ledger), plain(ledger));
    assert.ok(!JSON.stringify(payload).includes('synthetic-device-secret'));
  }
  assert.ok(!JSON.stringify(L.normalize(ledger)).includes('synthetic-device-secret'));
});

test('private payees (bank transfers, MoneyBeam, person-shaped names) are never sent unless clearly a company', () => {
  const ledger = L.normalize(null);
  const tx = (id, note, extra = {}) => ({ id, note, amountMinor: -1000, currency: "EUR", date: "2026-11-02", categoryId: "", source: "import", createdAt: 1, updatedAt: 1, ...extra });
  const rows = [
    tx("a", "Max Mustermann — Dinner"),
    tx("b", "ERIKA MUSTER"),
    tx("c", "Mr Beispiel"),
    tx("d", "PAYPAL *MUSTERMANN.MAX 4029357733"),
    tx("d2", "PAYPAL *max_muster123 — -"),
    tx("e", "Landlord Example — Miete", { bankTransfer: true }),
    tx("f", "Beispiel Versicherung AG — Beitrag", { bankTransfer: true }),
    tx("g", "REWE MARKT              FRANKFURT"),
    tx("h", "Sushi Bar Beispiel"),
  ];
  const sent = L.aiTidyBatches(ledger, rows, {}).flatMap(b => b.items.map(i => i.text)).join(" | ");
  for (const name of ["Mustermann", "ERIKA", "Beispiel —", "MUSTERMANN", "Landlord", "max_muster", "— -"]) assert.doesNotMatch(sent, new RegExp(name));
  assert.match(sent, /Versicherung AG/);
  assert.match(sent, /REWE MARKT/);
  assert.match(sent, /Sushi Bar/);
});

test('bank import flags rows with a partner IBAN or MoneyBeam as bank transfers without storing the IBAN', () => {
  const src = fs.readFileSync(new URL('../public/bank-import.js', import.meta.url), 'utf8');
  assert.match(src, /if \(partnerIban \|\| \/moneybeam\/i\.test\(status\)\) row\.bankTransfer = true;/);
  assert.doesNotMatch(src, /tx\.counterpartyIban\s*=/);
});

test('cost control: one request item per merchant, known brands and remembered names are not sent again', () => {
  let ledger = L.normalize(null);
  const other = ledger.categories.find(c => c.defaultSlug === 'other').id;
  const tx = (id, note) => ({ id, note, amountMinor: -1000, currency: "EUR", date: "2026-11-02", categoryId: other, accountId: ledger.accounts[0].id, source: "import", createdAt: 1, updatedAt: 1 });
  ledger.transactions = [
    tx("a", "SATURN ZEIL             FRANKFURT"), tx("b", "SATURN ZEIL             BERLIN"),
    tx("c", "LIDL 1216               BEISPIELSTADT"), tx("d", "Example Bistro — Kartenzahlung"),
  ];
  let items = L.aiTidyBatches(ledger, ledger.transactions, { namesOnly: true }).flatMap(b => b.items);
  assert.equal(items.map(i => i.ids.length).join(","), "2,1");            // Saturn once for both branches, LIDL (brand) skipped
  assert.ok(items.every(i => !/LIDL/i.test(i.text)));
  const suggestions = L.parseAiTidy({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ items: [{ id: 0, name: 'Saturn', category: '' }, { id: 1, name: "Example Bistro", category: '' }] }) } }] }, { items, categories: [], namesOnly: true });
  const result = L.applyAiTidy(ledger, suggestions, ['a', 'b', 'd']);
  ledger = result.ledger;
  ledger.transactions.push(tx("e", "SATURN ZEIL             HAMBURG"));
  assert.equal(L.rememberedName(ledger, ledger.transactions[4]), 'Saturn');  // future import named locally
  assert.equal(L.aiTidyBatches(ledger, ledger.transactions, { namesOnly: true }).length, 0);
  const merged = L.normalize(JSON.parse(JSON.stringify(ledger)));
  assert.equal(merged.meta.merchantNames[L.aiMerchantKey('SATURN ZEIL  X')], 'Saturn');
  const undone = L.undoAiTidy(ledger, result.undo);
  assert.equal(Object.keys(undone.meta.merchantNames).length, 0);
});

test('AI request works with any OpenAI-compatible endpoint and model, https only', async () => {
  assert.equal(L.aiEndpointUrl(''), '');  // no default provider
  assert.equal(L.aiEndpointUrl('https://api.openai.com/v1/'), 'https://api.openai.com/v1/chat/completions');
  assert.equal(L.aiEndpointUrl('https://example.test/v1/chat/completions'), 'https://example.test/v1/chat/completions');
  assert.equal(L.aiEndpointUrl('http://localhost:11434/v1'), 'http://localhost:11434/v1/chat/completions');
  for (const bad of ['http://api.example.test/v1', 'https://user:pw@example.test', 'javascript:alert(1)', 'not a url']) assert.equal(L.aiEndpointUrl(bad), '');
  const { ledger } = fixture(), batch = L.aiTidyBatches(ledger, ledger.transactions)[0];
  await assert.rejects(L.requestAiTidy(batch, 'synthetic-key', async () => assert.fail('must not fetch'), undefined, { endpoint: 'http://api.example.test' }), /endpoint/);
  await L.requestAiTidy(batch, 'synthetic-key', async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/chat/completions');
    assert.equal(JSON.parse(init.body).model, 'gpt-4o-mini');
    return { ok: true, json: async () => reply([]) };
  }, undefined, { endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini' });
  await assert.rejects(L.requestAiTidy(batch, 'synthetic-key', async () => assert.fail('must not fetch'), undefined, { endpoint: 'https://api.openai.com/v1' }), /model/);
  await assert.rejects(L.requestAiTidy(batch, 'synthetic-key', async () => assert.fail('must not fetch')), /endpoint/);
  assert.ok(L.AI_PROVIDERS.every(p => L.aiEndpointUrl(p.endpoint) && p.model));
  const models = await L.requestAiModels('synthetic-key', { endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/' }, async (url, init) => {
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/openai/models');
    assert.equal(init.headers.Authorization, 'Bearer synthetic-key'); assert.equal(init.credentials, 'omit');
    return { ok: true, json: async () => ({ data: [{ id: 'models/b-model' }, { id: 'a-model' }, { id: 'a-model' }, {}] }) };
  });
  assert.equal(JSON.stringify(models), '["a-model","b-model"]');
  await assert.rejects(L.requestAiModels('synthetic-key', { endpoint: 'https://x.test/v1' }, async () => ({ ok: false, status: 401 })), /key/);
});
