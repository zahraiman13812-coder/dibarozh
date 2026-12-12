BEGIN;
CREATE TABLE IF NOT EXISTS shop_support_deletions (
 id bigint PRIMARY KEY,
 customer_id uuid NOT NULL REFERENCES shop_customers(id) ON DELETE CASCADE,
 sender text NOT NULL CHECK(sender IN ('customer','staff')),
 created_at timestamptz NOT NULL,
 deleted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shop_support_deletions_customer_idx ON shop_support_deletions(customer_id,id);
INSERT INTO shop_support_deletions(id,customer_id,sender,created_at,deleted_at)
 SELECT id,customer_id,sender,created_at,deleted_at FROM shop_support_messages WHERE deleted_at IS NOT NULL ON CONFLICT(id) DO NOTHING;
DELETE FROM shop_support_messages WHERE deleted_at IS NOT NULL;
COMMIT;
