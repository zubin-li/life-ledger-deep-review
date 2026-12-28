-- QA-only schema for tests/fakecloud/fakecloud.sh (local Miniflare D1). Not used in production deploy.
CREATE TABLE IF NOT EXISTS states (
  key_hash TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_states_updated_at ON states(updated_at);

CREATE TABLE IF NOT EXISTS state_parts (
  key_hash TEXT NOT NULL,
  hash TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (key_hash, hash)
);
