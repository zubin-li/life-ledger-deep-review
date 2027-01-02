import test from "node:test";
import assert from "node:assert/strict";
import { crc32 as zlibCrc32 } from "node:zlib";
const zlibCrc = b => zlibCrc32(b) >>> 0;
import { androidReadSource, androidWriteSink, readTextSource, crc32, bytesToBase64 } from "../core/backup.js";

const bytes = text => new TextEncoder().encode(text);

function readBridge(payload, closeResult) {
  let sent = false;
  return {
    documentLength: async () => ({ length: payload.length }),
    openRead: async () => ({ handle: 1 }),
    readChunk: async () => {
      if (sent) return { done: true, data: "" };
      sent = true;
      return { done: false, data: bytesToBase64(payload) };
    },
    closeRead: async () => closeResult,
  };
}

test("crc32 matches zlib (same algorithm as java.util.zip.CRC32)", () => {
  for (const text of ["", "a", "life-ledger", "日本語 ✓".repeat(50)]) assert.equal(crc32(bytes(text)), zlibCrc(bytes(text)));
  assert.equal(crc32(bytes("world"), crc32(bytes("hello "))), crc32(bytes("hello world")));
});

test("import rejects a file whose native checksum does not match the bytes JS received", async () => {
  const payload = bytes('{"habits":[]}');
  const source = await androidReadSource(readBridge(payload, { checksum: String(crc32(payload) ^ 1) }), "content://x");
  await assert.rejects(readTextSource(source), /backup-checksum-mismatch/);
});

test("import accepts a matching checksum", async () => {
  const payload = bytes('{"habits":[]}');
  const source = await androidReadSource(readBridge(payload, { checksum: String(crc32(payload)) }), "content://x");
  assert.equal(await readTextSource(source), '{"habits":[]}');
});

test("older bridges / backups without a checksum still import", async () => {
  const payload = bytes('{"habits":[]}');
  for (const closeResult of [undefined, null, {}, { checksum: "" }, { checksum: null }]) {
    const source = await androidReadSource(readBridge(payload, closeResult), "content://x");
    assert.equal(await readTextSource(source), '{"habits":[]}');
  }
});

test("export fails when native wrote different bytes than JS sent", async () => {
  const payload = bytes("hello");
  const mk = checksum => ({ openWrite: async () => ({ handle: 2 }), writeChunk: async () => ({}), closeWrite: async () => ({ checksum }) });
  let sink = await androidWriteSink(mk(String(crc32(payload))), "content://x", 4);
  await sink.write(payload);
  await sink.close();
  sink = await androidWriteSink(mk(String(crc32(payload) + 1)), "content://x", 4);
  await sink.write(payload);
  await assert.rejects(sink.close(), /backup-checksum-mismatch/);
  sink = await androidWriteSink(mk(undefined), "content://x", 4);
  await sink.write(payload);
  await sink.close();
});

test("one read returns one native chunk, and the whole file still arrives with its checksum", async () => {
  const payload = bytes('{"habits":[],"logs":{}}');
  const bridge = () => {
    let offset = 0;
    return {
      documentLength: async () => ({ length: payload.length }),
      openRead: async () => ({ handle: 1 }),
      readChunk: async () => {
        const part = payload.subarray(offset, offset + 4);
        offset += part.length;
        return { done: !part.length, data: bytesToBase64(part) };
      },
      closeRead: async () => ({ checksum: String(crc32(payload)) }),
    };
  };
  assert.equal((await (await androidReadSource(bridge(), "content://x")).read(100)).byteLength, 4);
  assert.equal(await readTextSource(await androidReadSource(bridge(), "content://x")), '{"habits":[],"logs":{}}');
});
