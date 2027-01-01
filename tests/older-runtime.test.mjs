// Older browsers next to this core.
import test from "node:test";
import assert from "node:assert/strict";
import { cloneData } from "../core/config.js";

test("without structuredClone a part that is not there stays away", () => {
  const own = globalThis.structuredClone;
  try {
    globalThis.structuredClone = undefined;
    assert.deepEqual([cloneData(undefined), cloneData({ a: [1] })], [undefined, { a: [1] }]);
  } finally { globalThis.structuredClone = own; }
});
