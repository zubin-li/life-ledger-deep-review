import test from "node:test";
import assert from "node:assert/strict";
import { localStore } from "../ui/photo-media.js";

// A stand-in for IndexedDB, as far as localStore().save() uses it. `fail(tx, add)` plays the events of a failed write.
function failingDatabase(fail) {
  const tx = { error: null };
  const add = { error: null };
  const store = {
    index: () => ({
      getAll: () => {
        const request = { result: [] };
        queueMicrotask(() => { request.onsuccess(); fail(tx, add); });
        return request;
      },
    }),
    add: () => add,
  };
  const db = { transaction: () => Object.assign(tx, { objectStore: () => store }), close() {} };
  globalThis.IDBKeyRange = { only: value => value };
  globalThis.indexedDB = {
    open: () => {
      const request = { result: db };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  };
}

const save = () => localStore().save("2026-01-01", new Blob(["x"], { type: "image/jpeg" }), 1, 1);
const named = name => new DOMException(name, name);

// The error event of the request reaches the transaction first, while tx.error is still null.
const requestFails = error => (tx, add) => {
  add.error = error;
  tx.onerror({ target: add });
  tx.error = error;
  tx.onabort({ target: tx });
};

test("a full device reported by the request is named as full", async () => {
  failingDatabase(requestFails(named("QuotaExceededError")));
  await assert.rejects(save(), { code: "PHOTO_LOCAL_FULL" });
});

test("a full device reported only by the abort is named as full", async () => {
  failingDatabase(tx => { tx.error = named("QuotaExceededError"); tx.onabort({ target: tx }); });
  await assert.rejects(save(), { code: "PHOTO_LOCAL_FULL" });
});

test("another storage error is passed on as it is", async () => {
  const error = named("ConstraintError");
  failingDatabase(requestFails(error));
  await assert.rejects(save(), thrown => thrown === error);
});
