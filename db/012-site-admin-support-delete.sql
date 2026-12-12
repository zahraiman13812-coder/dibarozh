BEGIN;
ALTER TABLE shop_customer_staff_roles DROP CONSTRAINT IF EXISTS shop_customer_staff_roles_role_check;
ALTER TABLE shop_customer_staff_roles ADD CONSTRAINT shop_customer_staff_roles_role_check
 CHECK(role IN ('products','warehouse','support','site_admin'));
-- Retain only message metadata for polling and rate limits; erase deleted text.
ALTER TABLE shop_support_messages ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS shop_support_deleted_idx ON shop_support_messages(customer_id,id) WHERE deleted_at IS NOT NULL;
COMMIT;
