CREATE TABLE IF NOT EXISTS gc_accounts(
 id uuid PRIMARY KEY, username text UNIQUE NOT NULL, name text NOT NULL,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('Resident','Collector','Admin')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS gc_sessions(
 digest text PRIMARY KEY, account uuid NOT NULL REFERENCES gc_accounts ON DELETE CASCADE, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS gc_invites(
 digest text PRIMARY KEY, role text NOT NULL CHECK(role IN ('Collector','Admin')), expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS gc_limits(
 bucket text PRIMARY KEY, hits integer NOT NULL, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS gc_pilot(
 id int PRIMARY KEY CHECK(id=1), records jsonb NOT NULL
);
INSERT INTO gc_pilot(id,records) VALUES (1,'{"jobs":[],"changes":[],"entries":[]}') ON CONFLICT DO NOTHING;
