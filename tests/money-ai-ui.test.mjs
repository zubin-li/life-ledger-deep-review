import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const coreRoot = {};
vm.runInNewContext(fs.readFileSync(new URL('../core/ledger-core.js', import.meta.url), 'utf8'), { globalThis: coreRoot, URL }); // URL: provider address comparison needs it
const L = coreRoot.LifeLedgerLedger;
// Slices of the module source run below (the AI block has no imports).
const source = fs.readFileSync(new URL('../ui/money-ui.js', import.meta.url), 'utf8');

// Run the actual sheet handlers with a minimal DOM; no browser launch or owner data.
function fixture() {
  let ledger = L.normalize(null), commits = 0;
  const categoryId = ledger.categories.find(c => c.defaultSlug === 'other').id;
  ledger.transactions = [{ id: 'a', note: 'Example Cafe', categoryId, accountId: ledger.accounts[0].id, date: '2026-12-01', amountMinor: -1500, currency: 'EUR', categoryReason: 'fallback: no matching category rule' }];
  const storage = new Map([['ll-device-deepseek-key', 'synthetic-key']]);
  const elements = new Map(), toasts = [];
  const element = selector => {
    if (!elements.has(selector)) elements.set(selector, { disabled: false, textContent: '', handlers: {}, focus() {},
      addEventListener(type, fn) { this.handlers[type] = fn; },
      click() { if (!this.disabled) return this.handlers.click?.({ target: this }); },
    });
    return elements.get(selector);
  };
  element('[data-ai-key-form]').elements = { aiKey: { value: '' } };
  element('[data-ai-key-form]').reset = () => {};
  const host = { innerHTML: '', classList: { add() {}, remove() {} }, querySelector: element,
    querySelectorAll: selector => selector === '[data-ai-selected]:checked' ? [{ dataset: { aiSelected: '0' } }] : [],
  };
  const core = { ...L };
  const context = {
    AbortController, setTimeout: () => 0, requestAnimationFrame: fn => fn(),
    setPref: (key, value) => { storage.set(key, value); return true; },
    core: () => core, root: { localStorage: { getItem: key => storage.get(key) || null, removeItem: key => storage.delete(key), setItem: (key, value) => storage.set(key, value) } },
    ui: { sheetHost: 'settings' }, ctx: { state: () => ({}), toast: (...args) => toasts.push(args) },
    t: (_zh, en) => en, esc: String, ledgerState: () => ledger, sheetEl: () => host,
    commit: next => { ledger = next; commits++; }, render() {}, selectedAccounts: () => null,
    beginPickers() {}, pickerOpen: false, closeCategoryPicker() {},
    document: { getElementById: () => host, querySelector: () => null },
    openSettingsSheet() { context.ui.sheetHost = 'settings'; },
    createElement: () => null, showSheet: () => host, AiPreviewSheet: null,
  };
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('  const AI_KEY ='), source.indexOf('  function selectedAccounts('))
    + source.slice(source.indexOf('  function closeSheet()'), source.indexOf('  function openSettingsSheet()')), context);
  const api = vm.runInContext('({ forgetAiKey, testAiConnection, suggestAi, openAiPreview, applyAiPreview, closeSheet, busy: () => aiBusy })', context);
  return { api, core, context, element, storage, toasts, ledger: () => ledger, commits: () => commits };
}

test('AI Apply selected ignores a second click during sheet close and keeps the original undo', () => {
  const f = fixture();
  const batch = L.aiTidyBatches(f.ledger(), f.ledger().transactions)[0];
  const suggestions = L.parseAiTidy({ choices: [{ finish_reason: 'stop', message: { content: '{"items":[{"id":0,"name":"Cafe","category":"dining"}]}' } }] }, batch);
  f.api.openAiPreview(suggestions, false);
  const apply = { disabled: false };
  f.api.applyAiPreview(apply, suggestions, ['a']);
  assert.equal(apply.disabled, true);
  // A second (already queued) click must not apply again.
  f.api.applyAiPreview(apply, suggestions, ['a']);
  assert.equal(f.commits(), 1);
  assert.equal(f.toasts.length, 1);
  f.toasts[0][1].onAction();
  assert.equal(f.ledger().transactions[0].displayName, undefined);
  assert.equal(f.ledger().transactions[0].categoryId, batch.categories.find(c => c.slug === 'other').id);
});

test('AI close, forget and replacement runs abort immediately; old completions cannot reopen a preview or clear a newer busy state', async () => {
  const f = fixture(), requests = [];
  f.core.requestAiTidy = (_batch, _key, _fetch, signal) => new Promise(resolve => requests.push({ signal, resolve }));
  const button = f.element('[data-ai-tidy]');
  const first = f.api.suggestAi(true, button);
  f.api.closeSheet();
  assert.equal(requests[0].signal.aborted, true);
  assert.equal(f.api.busy(), false);
  f.context.ui.sheetHost = 'settings';
  const second = f.api.suggestAi(true, button);
  const third = f.api.suggestAi(true, button);
  assert.equal(requests[1].signal.aborted, true);
  requests[0].resolve([]); requests[1].resolve([]);
  await Promise.all([first, second]);
  assert.equal(f.api.busy(), true);
  f.api.forgetAiKey(f.element('[data-ai-key-form]'));
  assert.equal(requests[2].signal.aborted, true);
  assert.equal(f.api.busy(), false);
  requests[2].resolve([{ id: 'a', displayName: 'Cafe' }]);
  await third;
  assert.equal(f.context.ui.sheetHost, 'settings');
  assert.equal(f.toasts.length, 0);

  // A key removed elsewhere (e.g. another tab) must also block a completed preview.
  f.storage.set('ll-device-deepseek-key', 'synthetic-key');
  const fourth = f.api.suggestAi(true, button);
  f.storage.delete('ll-device-deepseek-key');
  requests[3].resolve([{ id: 'a', displayName: 'Cafe' }]);
  await fourth;
  assert.equal(f.context.ui.sheetHost, 'settings');

  f.storage.set('ll-device-deepseek-key', 'synthetic-key');
  const connection = f.api.testAiConnection(f.element('[data-ai-key-form]'), f.element('[data-ai-test]'), () => {}, () => {});
  await new Promise(resolve => setImmediate(resolve));  // the provider's model list is fetched first
  f.api.closeSheet();
  assert.equal(requests[4].signal.aborted, true);
  assert.equal(f.api.busy(), false);
  requests[4].resolve([]);
  await connection;
});

test('AI non-empty batches with no suggestions show a friendly message and leave the sheet and ledger intact', async () => {
  const f = fixture(), before = JSON.stringify(f.ledger());
  f.core.requestAiTidy = async () => [];
  await f.api.suggestAi(true, f.element('[data-ai-tidy]'));
  assert.equal(f.context.ui.sheetHost, 'settings');
  assert.equal(f.toasts[0][0], 'No suggestions to apply.');
  assert.equal(f.api.busy(), false);
  assert.equal(f.commits(), 0);
  assert.equal(JSON.stringify(f.ledger()), before);
});

test('M4-4: a saved key is never sent to, or saved for, another provider address', async () => {
  const f = fixture(), sent = [];
  f.core.requestAiModels = async key => { sent.push(key); return []; };
  f.core.requestAiTidy = async (_batch, key) => { sent.push(key); return []; };
  f.storage.set('ll-device-ai-endpoint', 'https://api.deepseek.com');
  f.storage.set('ll-device-ai-model', 'old-model');
  const form = f.element('[data-ai-key-form]');
  const fill = (endpoint, model) => { Object.assign(form.elements, { aiEndpoint: { value: endpoint }, aiModel: { value: model } }); };
  const saveAiKey = vm.runInContext('saveAiKey', f.context);
  const before = JSON.stringify([...f.storage]), status = [];
  fill('https://other.example/v1', 'm');
  await f.api.testAiConnection(form, f.element('[data-ai-test]'), text => status.push(text), () => {});
  status.push(saveAiKey(form));
  assert.equal(sent.length, 0);
  assert.equal(JSON.stringify([...f.storage]), before);
  assert.ok(status.every(text => /enter the API key for this provider/.test(text)), status.join());
  // Same address written differently, new model only: the saved key still works.
  fill('https://api.deepseek.com/chat/completions', 'new-model');
  await f.api.testAiConnection(form, f.element('[data-ai-test]'), () => {}, () => {});
  assert.deepEqual(sent, ['synthetic-key', 'synthetic-key']);
  assert.equal(saveAiKey(form), '');
  assert.equal(f.storage.get('ll-device-ai-model'), 'new-model');
});

test('M4-4: changing the address while a request runs never redirects the key', async () => {
  const f = fixture(), sent = [];
  f.storage.set('ll-device-ai-endpoint', 'https://api.deepseek.com');
  f.storage.set('ll-device-ai-model', 'm');
  const form = f.element('[data-ai-key-form]');
  Object.assign(form.elements, { aiEndpoint: { value: 'https://api.deepseek.com' }, aiModel: { value: 'm' } });
  f.core.requestAiModels = async (_key, provider) => { sent.push(provider.endpoint); form.elements.aiEndpoint.value = 'https://other.example/v1'; return []; };
  f.core.requestAiTidy = async (_batch, _key, _fetch, _signal, provider) => { sent.push(provider.endpoint); f.storage.set('ll-device-ai-endpoint', 'https://other.example/v1'); return []; };
  await f.api.testAiConnection(form, f.element('[data-ai-test]'), () => {}, () => {});
  assert.deepEqual(sent, ['https://api.deepseek.com', 'https://api.deepseek.com']);
  f.storage.set('ll-device-ai-endpoint', 'https://api.deepseek.com'); sent.length = 0;
  f.core.aiTidyBatches = () => [{ items: [] }, { items: [] }];
  await f.api.suggestAi(true, f.element('[data-ai-tidy]'));
  assert.deepEqual(sent, ['https://api.deepseek.com', 'https://api.deepseek.com']);
});

test('P0 M4-5: a saved key alone never sends text; explicit automation consent is required', async () => {
  const f = fixture();
  const autoTidy = vm.runInContext('autoTidy', f.context);
  let requests = 0;
  f.core.aiAutoRows = () => f.ledger().transactions;
  f.core.requestAiTidy = async () => { requests++; return []; };
  await autoTidy();
  assert.equal(requests, 0);
  assert.equal(f.commits(), 0);
  f.storage.set('ll-device-ai-auto-consent-v1', '1');
  await autoTidy();
  assert.ok(requests > 0);
  f.storage.delete('ll-device-ai-auto-consent-v1');
  const before = requests;
  await autoTidy();
  assert.equal(requests, before);
});
