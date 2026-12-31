// Replacing whole records in public/state-store.js: one write for everything, then silence until the reload.
// The real file runs against a small stand-in for IndexedDB. Everything is fictional.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../public/state-store.js", import.meta.url), "utf8");
const RECORD = "life-ledger-v1", UNDO = "life-ledger-restore-safety-v1", MOVED_COPY = `${RECORD}-superseded`;
const later = ms => new Promise(done => setTimeout(done, ms));

// One window on the device whose IndexedDB is `disk`. control: fail (next writes that fail), closed (next
// transactions on a closed connection), options (of the last write).
async function open(disk, control = {}, localStorage = new Map()) {
  const request = value => {
    const r = {};
    queueMicrotask(() => { r.result = value(); r.onsuccess?.(); });
    return r;
  };
  const database = {
    transaction(_store, mode, options) {
      if (mode && control.closed) { control.closed--; throw Object.assign(new Error("closed"), { name: "InvalidStateError" }); }
      if (mode) control.options = options;
      const work = [], tx = { abort() { tx.aborted = true; } };
      tx.objectStore = () => ({
        get: key => request(() => disk.get(key)),
        getAllKeys: () => request(() => [...disk.keys()]),
        getAll: () => request(() => [...disk.values()]),
        put: (value, key) => work.push(() => disk.set(key, value)),
        delete: key => work.push(() => disk.delete(key)),
      });
      setTimeout(() => {
        if (work.length && control.fail) { control.fail--; tx.error = new Error("QuotaExceededError"); return tx.onabort?.(); }
        if (tx.aborted) return tx.onabort?.();
        work.forEach(step => step());
        tx.oncomplete?.();
      }, 5);
      return tx;
    },
  };
  const window = {
    indexedDB: disk && { open: () => request(() => database) },
    localStorage: {
      getItem: key => localStorage.get(key) ?? null,
      setItem(key, value) { if (control.full === key) throw new Error("QuotaExceededError"); control.log?.push(key); localStorage.set(key, String(value)); },
      removeItem(key) { control.log?.push(`-${key}`); localStorage.delete(key); },
    },
  };
  vm.runInNewContext(source, {
    window, document: { readyState: "complete", getElementById: () => null, addEventListener() {} },
    console: { ...console, warn() {} }, setTimeout, clearTimeout, queueMicrotask, URL,
  });
  await window.LifeLedgerStateStore.ready;
  return window.LifeLedgerStateStore;
}
const device = () => new Map([[RECORD, "old"], [MOVED_COPY, "older"]]);
const settled = async store => { await store.flush(); await later(30); };

test("everything is written at once and durably, and the copy of an earlier move can be deleted", async () => {
  const disk = device(), control = {}, store = await open(disk, control);
  assert.equal(await store.replaceAll(() => ({ [RECORD]: "new", [UNDO]: "old", [MOVED_COPY]: null })), true);
  assert.deepEqual([...disk], [[RECORD, "new"], [UNDO, "old"]]);
  assert.equal(control.options.durability, "strict");
});

test("the copy that the move itself makes can be deleted in the same session", async () => {
  const disk = new Map([[RECORD, '{"meta":{"updatedAt":2}}']]), store = await open(disk, {}, new Map([[RECORD, '{"meta":{"updatedAt":1}}']]));
  assert.ok(disk.has(MOVED_COPY));
  await store.replaceAll(() => Object.fromEntries(store.keys().map(key => [key, null])));
  assert.equal(disk.size, 0);
});

test("a save made during or after the write never comes back", async () => {
  const disk = device(), store = await open(disk);
  const replaced = store.replaceAll(() => ({ [RECORD]: "new" }));
  await later(1);
  store.setItem(RECORD, "old, saved during the write");
  await replaced;
  store.setItem(RECORD, "old, saved afterwards");
  store.removeItem(RECORD);
  await settled(store);
  assert.equal(disk.get(RECORD), "new");
});

test("the replacement is built from what was saved while it waited", async () => {
  const disk = device(), store = await open(disk);
  store.setItem(RECORD, "typing");
  const replaced = store.replaceAll(() => ({ [RECORD]: "new", [UNDO]: store.getItem(RECORD) }));
  store.setItem(RECORD, "typing, finished");
  await replaced;
  assert.deepEqual([disk.get(RECORD), disk.get(UNDO)], ["new", "typing, finished"]);
});

test("a write that fails changes nothing, not later either, and saves go on", async () => {
  const disk = device(), store = await open(disk, { fail: 1 });
  const replaced = store.replaceAll(() => ({ [RECORD]: "new", [UNDO]: "old" }));
  const failed = assert.rejects(replaced, /Quota/);
  await later(1);
  store.setItem(RECORD, "old, saved during the write");
  await failed;
  await settled(store);
  assert.deepEqual([disk.get(RECORD), disk.has(UNDO)], ["old, saved during the write", false]);
  store.setItem(RECORD, "saved afterwards");
  await settled(store);
  assert.equal(disk.get(RECORD), "saved afterwards");
});

test("an earlier save that never reached the disk does not come back after a clear", async () => {
  const disk = device(), store = await open(disk, { fail: 1 });
  store.setItem(RECORD, "stuck");
  assert.ok(await store.flush());
  await store.replaceAll(() => ({ [RECORD]: null, [MOVED_COPY]: null }));
  await settled(store);
  assert.equal(disk.size, 0);
});

test("nothing to replace: nothing is written and saves go on", async () => {
  const disk = device(), store = await open(disk);
  assert.equal(await store.replaceAll(() => null), false);
  store.setItem(RECORD, "saved afterwards");
  await settled(store);
  assert.equal(disk.get(RECORD), "saved afterwards");
});

test("another window: its newer records are not replaced, and it cannot write over a replacement", async () => {
  const disk = device(), one = await open(disk), two = await open(disk);
  two.setItem(RECORD, "from the other window");
  await settled(two);
  await assert.rejects(one.replaceAll(() => ({ [RECORD]: "new", [UNDO]: "old" })), error => error.otherWindow === true);
  assert.deepEqual([disk.get(RECORD), disk.has(UNDO)], ["from the other window", false]);
  const three = await open(disk);
  await two.replaceAll(() => ({ [RECORD]: null }));
  three.setItem(RECORD, "stale");
  assert.ok(await three.flush());
  assert.equal(disk.has(RECORD), false);
});

test("a connection the browser closed is opened again once", async () => {
  const disk = device(), store = await open(disk, { closed: 1 });
  assert.equal(await store.replaceAll(() => ({ [RECORD]: "new" })), true);
  assert.equal(disk.get(RECORD), "new");
});

test("a key that does not live here is refused instead of silently copied", async () => {
  const disk = device(), store = await open(disk);
  await assert.rejects(store.replaceAll(() => ({ [RECORD]: "new", "life-ledger-theme": null })), /life-ledger-theme/);
  assert.equal(disk.get(RECORD), "old");
  store.setItem(RECORD, "saved afterwards");
  await settled(store);
  assert.equal(disk.get(RECORD), "saved afterwards");
});

test("without IndexedDB: deletions come last, and a failure puts everything back", async () => {
  const values = new Map([[RECORD, "restored"], [UNDO, "before"]]), control = { log: [] }, store = await open(null, control, values);
  control.full = RECORD;
  await assert.rejects(store.replaceAll(() => ({ [UNDO]: null, [`${UNDO}-history`]: "archive", [RECORD]: "before" })).finally(() => { control.full = null; }), /Quota/);
  assert.deepEqual([...values], [[RECORD, "restored"], [UNDO, "before"]]);
  control.log.length = 0;
  await store.replaceAll(() => ({ [UNDO]: null, [`${UNDO}-history`]: "archive", [RECORD]: "before" }));
  assert.deepEqual(control.log, [`${UNDO}-history`, RECORD, `-${UNDO}`]);
  store.setItem(RECORD, "late");
  assert.equal(values.get(RECORD), "before");
});
