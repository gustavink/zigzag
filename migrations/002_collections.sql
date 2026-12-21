CREATE TABLE zz_customers (
  id text PRIMARY KEY,
  sort_index integer NOT NULL,
  derived boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL
);
CREATE TABLE zz_coupons (
  id text PRIMARY KEY,
  sort_index integer NOT NULL,
  payload jsonb NOT NULL
);
ALTER TABLE zz_orders ADD COLUMN customer_id text
  REFERENCES zz_customers(id) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE zz_deliveries (
  id text PRIMARY KEY,
  order_id text REFERENCES zz_orders(id) DEFERRABLE INITIALLY DEFERRED,
  sort_index integer NOT NULL,
  derived boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL
);
CREATE TABLE zz_vip_subscriptions (
  id text PRIMARY KEY,
  customer_id text REFERENCES zz_customers(id) DEFERRABLE INITIALLY DEFERRED,
  plan_id text REFERENCES zz_vip_plans(id) DEFERRABLE INITIALLY DEFERRED,
  sort_index integer NOT NULL,
  payload jsonb NOT NULL
);
CREATE TABLE zz_vip_renewals (
  id text PRIMARY KEY,
  subscription_id text REFERENCES zz_vip_subscriptions(id) DEFERRABLE INITIALLY DEFERRED,
  sort_index integer NOT NULL,
  payload jsonb NOT NULL
);

-- Preserve optional collections previously held in the store's extra fields.
INSERT INTO zz_customers (id, sort_index, payload)
SELECT item->>'id', n - 1, item
FROM zz_store_state,
LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(extra->'customers') = 'array'
  THEN extra->'customers' ELSE '[]'::jsonb END) WITH ORDINALITY AS a(item, n);
INSERT INTO zz_coupons (id, sort_index, payload)
SELECT item->>'id', n - 1, item
FROM zz_store_state,
LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(extra->'coupons') = 'array'
  THEN extra->'coupons' ELSE '[]'::jsonb END) WITH ORDINALITY AS a(item, n);

INSERT INTO zz_customers (id, sort_index, derived, payload)
SELECT DISTINCT ON (o.payload->'discordUser'->>'id')
  o.payload->'discordUser'->>'id', 0, true,
  jsonb_strip_nulls(jsonb_build_object(
    'id', o.payload->'discordUser'->'id',
    'username', o.payload->'discordUser'->'username',
    'avatar', o.payload->'discordUser'->'avatar',
    'email', o.payload->'discordUser'->'email',
    'cityUserId', o.payload->'cityUserId'))
FROM zz_orders o
WHERE o.payload->'discordUser'->>'id' IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM zz_customers c WHERE c.id = o.payload->'discordUser'->>'id')
ORDER BY o.payload->'discordUser'->>'id', o.sort_index;
UPDATE zz_orders o SET customer_id = c.id FROM zz_customers c
WHERE c.id = COALESCE(o.payload->>'customerId', o.payload->'discordUser'->>'id');

INSERT INTO zz_deliveries (id, order_id, sort_index, payload)
SELECT item->>'id', o.id, n - 1, item
FROM zz_store_state,
LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(extra->'deliveries') = 'array'
  THEN extra->'deliveries' ELSE '[]'::jsonb END) WITH ORDINALITY AS a(item, n)
LEFT JOIN zz_orders o ON o.id = item->>'orderId';
INSERT INTO zz_deliveries (id, order_id, sort_index, derived, payload)
SELECT 'order:' || o.id, o.id, o.sort_index, true,
  jsonb_build_object('id', 'order:' || o.id, 'orderId', o.id,
    'status', o.payload->'deliveryStatus', 'cityUserId', o.payload->'cityUserId',
    'error', o.payload->'deliveryError')
FROM zz_orders o
WHERE (o.payload->>'deliveryStatus' IS NOT NULL OR o.payload->>'deliveryError' IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM zz_deliveries d WHERE d.id = 'order:' || o.id);

INSERT INTO zz_vip_subscriptions (id, customer_id, plan_id, sort_index, payload)
SELECT item->>'id', c.id, p.id, n - 1, item
FROM zz_store_state,
LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(extra->'vipSubscriptions') = 'array'
  THEN extra->'vipSubscriptions' ELSE '[]'::jsonb END) WITH ORDINALITY AS a(item, n)
LEFT JOIN zz_customers c ON c.id = item->>'customerId'
LEFT JOIN zz_vip_plans p ON p.id = item->>'planId';
INSERT INTO zz_vip_renewals (id, subscription_id, sort_index, payload)
SELECT item->>'id', s.id, n - 1, item
FROM zz_store_state,
LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(extra->'vipRenewals') = 'array'
  THEN extra->'vipRenewals' ELSE '[]'::jsonb END) WITH ORDINALITY AS a(item, n)
LEFT JOIN zz_vip_subscriptions s ON s.id = item->>'subscriptionId';
