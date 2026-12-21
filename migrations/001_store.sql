CREATE TABLE zz_store_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  revision bigint NOT NULL DEFAULT 0,
  extra jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE zz_categories (
  id text PRIMARY KEY,
  sort_index integer NOT NULL,
  payload jsonb NOT NULL
);
CREATE TABLE zz_products (
  id text PRIMARY KEY,
  category_id text REFERENCES zz_categories(id) DEFERRABLE INITIALLY DEFERRED,
  sort_index integer NOT NULL,
  payload jsonb NOT NULL
);
CREATE TABLE zz_vip_plans (
  id text PRIMARY KEY,
  sort_index integer NOT NULL,
  payload jsonb NOT NULL
);
CREATE TABLE zz_events (
  id text PRIMARY KEY,
  product_id text REFERENCES zz_products(id) DEFERRABLE INITIALLY DEFERRED,
  sort_index integer NOT NULL,
  payload jsonb NOT NULL
);
CREATE TABLE zz_orders (
  id text PRIMARY KEY,
  sort_index integer NOT NULL,
  payload jsonb NOT NULL
);
CREATE TABLE zz_images (
  filename text PRIMARY KEY,
  content_type text NOT NULL,
  content bytea NOT NULL
);
CREATE TABLE zz_store_snapshots (
  revision bigint PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL
);
