-- Chispi D1 schema
CREATE TABLE IF NOT EXISTS chargers (
  id             TEXT PRIMARY KEY,          -- "ocm:12345" | "nap:XYZ"
  source         TEXT NOT NULL,             -- winning source after merge
  source_ids     TEXT NOT NULL,             -- JSON array of every merged record id
  lat            REAL NOT NULL,
  lng            REAL NOT NULL,
  name           TEXT NOT NULL,
  operator       TEXT,
  address        TEXT,
  town           TEXT,
  province       TEXT,
  postcode       TEXT,
  connectors     TEXT NOT NULL,             -- JSON [{type, kw, qty}]
  connector_mask INTEGER NOT NULL DEFAULT 0,
  max_kw         REAL,
  points         INTEGER,
  cost           TEXT,
  usage          TEXT NOT NULL DEFAULT 'unknown',
  condition      TEXT NOT NULL DEFAULT 'unknown',  -- static condition, NOT live availability
  verified_at    TEXT,
  updated_at     TEXT,
  seen_at        TEXT DEFAULT CURRENT_TIMESTAMP     -- last import that still listed it
);
CREATE INDEX IF NOT EXISTS idx_chargers_lat_lng ON chargers (lat, lng);
CREATE INDEX IF NOT EXISTS idx_chargers_seen ON chargers (seen_at);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
