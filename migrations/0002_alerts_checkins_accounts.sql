-- Phase 2: devices, push subscriptions, watches, area rules, favourites, accounts.
-- Phase 3: driver check-ins and the live status they produce.

-- A device is one installed copy of the app. It has no personal data: just a random id
-- and the hash of a secret only that device knows. An account (optional) can own several.
CREATE TABLE IF NOT EXISTS devices (
	id TEXT PRIMARY KEY,
	token_hash TEXT NOT NULL,
	account_id TEXT,
	locale TEXT NOT NULL DEFAULT 'es',
	tz TEXT NOT NULL DEFAULT 'Europe/Madrid',
	quiet_start INTEGER, -- minutes after midnight, local time; NULL = no quiet hours
	quiet_end INTEGER,
	max_per_hour INTEGER NOT NULL DEFAULT 3,
	paused_until TEXT, -- ISO time; "snooze all alerts"
	created_at TEXT NOT NULL,
	seen_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS devices_account ON devices(account_id);

-- Web Push subscriptions (and, from the native app, FCM tokens).
CREATE TABLE IF NOT EXISTS push_subs (
	endpoint TEXT PRIMARY KEY, -- Web Push endpoint URL, or "fcm:<token>" for the native app
	device_id TEXT NOT NULL,
	kind TEXT NOT NULL DEFAULT 'webpush', -- webpush | fcm
	p256dh TEXT,
	auth TEXT,
	created_at TEXT NOT NULL,
	last_ok_at TEXT,
	fail_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS push_subs_device ON push_subs(device_id);

-- "Tell me when this charger frees up."
CREATE TABLE IF NOT EXISTS watches (
	owner TEXT NOT NULL, -- "d:<device id>" or "a:<account id>"
	charger_id TEXT NOT NULL,
	created_at TEXT NOT NULL,
	PRIMARY KEY (owner, charger_id)
);
CREATE INDEX IF NOT EXISTS watches_charger ON watches(charger_id);

-- "Tell me when any charger within X km with at least Y kW and my connector frees up."
CREATE TABLE IF NOT EXISTS rules (
	id TEXT PRIMARY KEY,
	owner TEXT NOT NULL,
	label TEXT,
	lat REAL NOT NULL,
	lng REAL NOT NULL,
	radius_km REAL NOT NULL,
	min_kw REAL NOT NULL DEFAULT 0,
	connector_mask INTEGER NOT NULL DEFAULT 0, -- 0 = any
	enabled INTEGER NOT NULL DEFAULT 1,
	created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS rules_owner ON rules(owner);
CREATE INDEX IF NOT EXISTS rules_geo ON rules(enabled, lat, lng);

CREATE TABLE IF NOT EXISTS favourites (
	owner TEXT NOT NULL,
	charger_id TEXT NOT NULL,
	created_at TEXT NOT NULL,
	PRIMARY KEY (owner, charger_id)
);

-- Rate limit and de-duplication for alerts.
CREATE TABLE IF NOT EXISTS sent_log (
	device_id TEXT NOT NULL,
	charger_id TEXT NOT NULL,
	sent_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sent_log_device ON sent_log(device_id, sent_at);

-- Optional accounts: email magic links, so favourites and alerts follow you between devices.
CREATE TABLE IF NOT EXISTS accounts (
	id TEXT PRIMARY KEY,
	email TEXT NOT NULL UNIQUE,
	created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS magic_links (
	token_hash TEXT PRIMARY KEY,
	email TEXT NOT NULL,
	device_id TEXT NOT NULL,
	expires_at TEXT NOT NULL,
	used_at TEXT
);

-- Phase 3: what drivers report at a charger.
CREATE TABLE IF NOT EXISTS checkins (
	id TEXT PRIMARY KEY,
	charger_id TEXT NOT NULL,
	device_id TEXT NOT NULL,
	kind TEXT NOT NULL, -- plugged | left | broken
	created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS checkins_charger ON checkins(charger_id, created_at);
CREATE INDEX IF NOT EXISTS checkins_device ON checkins(device_id, created_at);

-- The current live status of a charger, from whichever source spoke last.
-- Rows expire: an old report is worse than no report.
CREATE TABLE IF NOT EXISTS live_status (
	charger_id TEXT PRIMARY KEY,
	status TEXT NOT NULL, -- free | busy | broken
	source TEXT NOT NULL, -- checkin | <feed id>
	reported_at TEXT NOT NULL,
	expires_at TEXT NOT NULL,
	lat REAL NOT NULL,
	lng REAL NOT NULL,
	reports INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS live_status_geo ON live_status(lat, lng);
CREATE INDEX IF NOT EXISTS live_status_exp ON live_status(expires_at);

-- Alerts waiting to go out. A check-in sends a few right away; the cron drains the rest,
-- so no single request spends more than a sliver of CPU on encryption.
CREATE TABLE IF NOT EXISTS outbox (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	device_id TEXT NOT NULL,
	charger_id TEXT NOT NULL,
	kind TEXT NOT NULL, -- freed | test
	data TEXT NOT NULL, -- JSON: name, reportedAt, source
	created_at TEXT NOT NULL,
	attempts INTEGER NOT NULL DEFAULT 0
);
