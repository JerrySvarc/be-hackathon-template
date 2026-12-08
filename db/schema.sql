CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY,
  username text UNIQUE NOT NULL,
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('editor', 'viewer', 'admin')),
  password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120 AND name ~ '\S'),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  total integer NOT NULL CHECK (total BETWEEN 1 AND 100)
);
CREATE TABLE IF NOT EXISTS loans (
  id uuid PRIMARY KEY,
  item_id uuid NOT NULL REFERENCES items(id),
  owner_id uuid NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'returned')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS loans_owner_created ON loans(owner_id, created_at, id);
CREATE INDEX IF NOT EXISTS loans_item_created ON loans(item_id, created_at, id);
CREATE INDEX IF NOT EXISTS loans_active_item ON loans(item_id) WHERE status = 'active';
-- Transactional handoff to MongoDB. IDs are reused on retries for idempotent delivery.
CREATE TABLE IF NOT EXISTS audit_outbox (
  id uuid PRIMARY KEY,
  loan_id uuid NOT NULL REFERENCES loans(id),
  actor_id uuid NOT NULL REFERENCES users(id),
  action text NOT NULL CHECK (action IN ('loan.created', 'loan.returned')),
  at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz
);
CREATE INDEX IF NOT EXISTS audit_pending ON audit_outbox(at, id) WHERE delivered_at IS NULL;
