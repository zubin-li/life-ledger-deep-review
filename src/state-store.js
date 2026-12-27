// Cloud state storage (D1). Shared by the Worker (src/index.js) and the local QA cloud
// (tests/fakecloud/fakecloud.sh copies this file), so browser tests exercise the real code.
//
// Big, rarely changing sections (ledger, insights) live in state_parts, addressed by the
// SHA-256 of their JSON; the states row holds {"$part": hash} in their place. One revision
// on the states row still decides every write, exactly as before. Clients that already hold
// a part (?have=ledger:<hash>) neither download nor upload it again; old clients send and
// receive the whole state and the split stays invisible to them.

function validPayload(payload) {
  return payload
    && Array.isArray(payload.habits)
    && payload.logs
    && typeof payload.logs === "object"
    && !Array.isArray(payload.logs);
}

function stateRevision(value) {
  const revision = Number(value);
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : 0;
}

function validBaseRevision(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

// Large states are stored gzip+base64 in the same row ("gz1:" prefix) so one atomic
// compare-and-swap still covers the whole state while D1's ~2 MB row cap holds ~10x more data.
const STATE_GZIP_FROM = 1_500_000;
const MAX_STORED_STATE = 1_900_000;
const GZIP_PREFIX = "gz1:";

// Limits count UTF-8 bytes (D1 counts bytes; Chinese text is 3 bytes per character).
// The gzip form is base64, so its length is its byte size.
async function encodeStoredState(serialized) {
  if (new TextEncoder().encode(serialized).length <= STATE_GZIP_FROM) return serialized;
  const zipped = new Uint8Array(await new Response(
    new Blob([serialized]).stream().pipeThrough(new CompressionStream("gzip")),
  ).arrayBuffer());
  let binary = "";
  for (let i = 0; i < zipped.length; i += 0x8000) binary += String.fromCharCode(...zipped.subarray(i, i + 0x8000));
  return GZIP_PREFIX + btoa(binary);
}

async function decodeStoredState(stored) {
  if (!stored.startsWith(GZIP_PREFIX)) return stored;
  const bytes = Uint8Array.from(atob(stored.slice(GZIP_PREFIX.length)), c => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}

const STATE_TOO_LARGE = { status: 413, body: { error: "State is too large", code: "STATE_TOO_LARGE" } };

// ---- Parts ---------------------------------------------------------------------------
const STATE_PARTS = ["ledger", "insights"];
const PART_FROM = 32_000;                    // smaller sections stay inline
const PART_GC_AFTER_MS = 24 * 60 * 60 * 1000; // unreferenced parts are kept a day, then removed

const isPartRef = value => Boolean(value) && typeof value === "object" && !Array.isArray(value)
  && typeof value.$part === "string" && Object.keys(value).length === 1;

// Same content → same hash, whatever the key order (devices merge objects and may reorder keys).
const canonicalJson = value => JSON.stringify(value, (_key, item) => (item && typeof item === "object" && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
  : item));

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

// "ledger:<hash>,insights:<hash>" → { ledger: "<hash>", insights: "<hash>" }
function parseHaveParts(value) {
  const have = {};
  for (const pair of String(value || "").split(",")) {
    const [name, hash] = pair.split(":");
    if (STATE_PARTS.includes(name) && /^[0-9a-f]{64}$/.test(hash || "")) have[name] = hash;
  }
  return have;
}

// Moves big sections into state_parts and returns the payload with references.
// A reference the client sent must already exist; it is touched so the cleanup keeps it.
// Returns { payload, refs }, { missing: true } or { tooLarge: true }.
async function storeParts(db, keyHash, payload, now = Date.now()) {
  const out = { ...payload };
  const refs = {};
  for (const name of STATE_PARTS) {
    const value = payload[name];
    if (isPartRef(value)) {
      const kept = await db.prepare(
        "UPDATE state_parts SET created_at = ? WHERE key_hash = ? AND hash = ? RETURNING hash",
      ).bind(now, keyHash, value.$part).first();
      if (!kept) return { missing: true };
      refs[name] = value.$part;
      continue;
    }
    if (value === undefined || value === null) continue;
    const text = JSON.stringify(value);
    if (text.length < PART_FROM) continue;
    const hash = await sha256Hex(canonicalJson(value));
    const stored = await encodeStoredState(text);
    if (stored.length > MAX_STORED_STATE) return { tooLarge: true };
    await db.prepare(`
      INSERT INTO state_parts (key_hash, hash, payload, created_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(key_hash, hash) DO UPDATE SET created_at = excluded.created_at
    `).bind(keyHash, hash, stored, now).run();
    out[name] = { $part: hash };
    refs[name] = hash;
  }
  return { payload: out, refs };
}

// Old versions of a part are deleted a day after nothing references them (a write that
// is still in flight touched its parts, so they are never "old").
async function cleanupParts(db, keyHash, refs, now = Date.now()) {
  const keep = Object.values(refs);
  try {
    await db.prepare(
      `DELETE FROM state_parts WHERE key_hash = ? AND created_at < ?${keep.length ? ` AND hash NOT IN (${keep.map(() => "?").join(", ")})` : ""}`,
    ).bind(keyHash, now - PART_GC_AFTER_MS, ...keep).run();
  } catch (error) {
    console.warn("state part cleanup failed", error?.message);
  }
}


// Reads the stored state row. Returns an `{ status, body }` result (no JWT involved).
// Parts are filled in unless `have[name]` is their hash (the client has them) or true
// (server-side callers that do not touch that section). `parts` lists the current hashes.
// A write that lands between reading the row and reading its parts may clean up a part the row still named;
// the read then starts over once on the new row instead of failing the sync (M1-11).
async function readStateRow(db, keyHash, have = {}, retried = false) {
  try {
    return await readStateRowOnce(db, keyHash, have);
  } catch (error) {
    if (retried || !/State part .* is missing/.test(error?.message || "")) throw error;
    return readStateRow(db, keyHash, have, true);
  }
}

async function readStateRowOnce(db, keyHash, have = {}) {
  const row = await db.prepare(
    "SELECT payload, updated_at, revision FROM states WHERE key_hash = ?",
  ).bind(keyHash).first();

  if (!row) return { status: 404, body: { error: "No cloud state yet" } };
  const payload = JSON.parse(await decodeStoredState(row.payload));
  const parts = {};
  for (const name of STATE_PARTS) {
    const ref = payload[name];
    if (!isPartRef(ref)) continue;
    parts[name] = ref.$part;
    if (have[name] === true || have[name] === ref.$part) continue;
    const part = await db.prepare(
      "SELECT payload FROM state_parts WHERE key_hash = ? AND hash = ?",
    ).bind(keyHash, ref.$part).first();
    if (!part) throw new Error(`State part ${name} is missing`);
    payload[name] = JSON.parse(await decodeStoredState(part.payload));
  }
  return {
    status: 200,
    body: {
      payload,
      updatedAt: row.updated_at,
      revision: stateRevision(row.revision),
      ...(Object.keys(parts).length ? { parts } : {}),
    },
  };
}

// Current remote copy for a rejected compare-and-swap. A missing row yields a
// deterministic empty copy (payload/updatedAt null, revision 0).
async function stateConflict(db, keyHash, have = {}) {
  const current = await readStateRow(db, keyHash, have);
  const remote = current.status === 200
    ? current.body
    : { payload: null, updatedAt: null, revision: 0 };
  return {
    status: 409,
    body: {
      error: "Cloud state changed since your last sync",
      code: "STATE_CONFLICT",
      payload: remote.payload,
      updatedAt: remote.updatedAt,
      revision: remote.revision,
      ...(remote.parts ? { parts: remote.parts } : {}),
    },
  };
}

// New-client write. The conditional INSERT/UPDATE itself decides the winner;
// the statement only affects a row when its revision equals `baseRevision`.
async function compareAndSwapState(db, keyHash, payload, updatedAt, baseRevision, have = {}) {
  const split = await storeParts(db, keyHash, payload);
  if (split.tooLarge) return STATE_TOO_LARGE;
  // A part this client thinks the cloud has is gone: only possible when its base is stale.
  if (split.missing) return stateConflict(db, keyHash, have);
  const serialized = await encodeStoredState(JSON.stringify(split.payload));
  if (serialized.length > MAX_STORED_STATE) return STATE_TOO_LARGE;
  const row = baseRevision === 0
    // Creates the row, or adopts a legacy-migrated row that is still at revision 0.
    ? await db.prepare(`
      INSERT INTO states (key_hash, payload, updated_at, revision)
      VALUES (?, ?, ?, 1)
      ON CONFLICT(key_hash) DO UPDATE SET
        payload = excluded.payload,
        updated_at = excluded.updated_at,
        revision = states.revision + 1
      WHERE states.revision = ?
      RETURNING updated_at, revision
    `).bind(keyHash, serialized, updatedAt, baseRevision).first()
    // Never inserts: a missing row cannot match a nonzero base revision.
    : await db.prepare(`
      UPDATE states
      SET payload = ?, updated_at = ?, revision = revision + 1
      WHERE key_hash = ? AND revision = ?
      RETURNING updated_at, revision
    `).bind(serialized, updatedAt, keyHash, baseRevision).first();

  if (!row) return stateConflict(db, keyHash, have);
  await cleanupParts(db, keyHash, split.refs);
  return {
    status: 200,
    body: { ok: true, updatedAt: row.updated_at, revision: stateRevision(row.revision), applied: true, ...(Object.keys(split.refs).length ? { parts: split.refs } : {}) },
  };
}

// Old clients may initialize an empty/migrated workspace, but cannot overwrite revisioned data.
async function legacyTimestampWriteState(db, keyHash, payload, updatedAt) {
  const current = await readStateRow(db, keyHash);
  if (current.status === 200 && current.body.revision > 0) return stateConflict(db, keyHash);
  const split = await storeParts(db, keyHash, payload);
  if (split.tooLarge || split.missing) return STATE_TOO_LARGE;
  const serialized = await encodeStoredState(JSON.stringify(split.payload));
  if (serialized.length > MAX_STORED_STATE) return STATE_TOO_LARGE;
  const row = await db.prepare(`
    INSERT INTO states (key_hash, payload, updated_at, revision)
    VALUES (?, ?, ?, 1)
    ON CONFLICT(key_hash) DO UPDATE SET
      payload = excluded.payload,
      updated_at = excluded.updated_at,
      revision = states.revision + 1
    WHERE states.revision = ? AND excluded.updated_at >= states.updated_at
    RETURNING updated_at, revision
  `).bind(keyHash, serialized, updatedAt, 0).first();

  if (row) {
    await cleanupParts(db, keyHash, split.refs);
    return {
      status: 200,
      body: { ok: true, legacy: true, applied: true, updatedAt: row.updated_at, revision: stateRevision(row.revision) },
    };
  }

  // Stale write: nothing was stored. Report the actual current copy's metadata.
  return stateConflict(db, keyHash);
}

// Validates a PUT body and writes it. Authentication is the caller's concern.
async function writeStateRow(db, keyHash, body, have = {}) {
  if (!validPayload(body?.payload)) return { status: 400, body: { error: "Invalid state payload" } };

  const legacy = !("baseRevision" in body);
  if (!legacy && !validBaseRevision(body.baseRevision)) {
    return { status: 400, body: { error: "Invalid baseRevision" } };
  }

  const updatedAt = Number(body.payload.meta?.updatedAt) || Date.now();
  if (legacy) return legacyTimestampWriteState(db, keyHash, body.payload, updatedAt);
  return compareAndSwapState(db, keyHash, body.payload, updatedAt, body.baseRevision, have);
}

export {
  STATE_PARTS, canonicalJson, compareAndSwapState, decodeStoredState, isPartRef, parseHaveParts, readStateRow, sha256Hex, validPayload, writeStateRow,
};
