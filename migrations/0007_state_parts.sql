-- Big, rarely changing state sections (ledger, insights) stored once, addressed by SHA-256.
-- The states row references them as {"$part": hash}; see src/state-store.js.
-- No data migration: the existing row splits itself on its next write.
CREATE TABLE IF NOT EXISTS state_parts (
  key_hash TEXT NOT NULL,
  hash TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (key_hash, hash)
);
