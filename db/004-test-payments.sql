BEGIN;
ALTER TABLE shop_customers ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'legacy' CHECK(payment_status IN ('legacy','pending','succeeded','failed','cancelled','expired','refunded'));
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS payment_reference text;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS payment_expires_at timestamptz;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS paid_at timestamptz;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS inventory_released boolean NOT NULL DEFAULT false;
-- Old cancelled orders have already restored their inventory in the previous API.
UPDATE shop_orders SET inventory_released=true WHERE status='لغو شده' AND payment_status='legacy' AND NOT inventory_released;
CREATE INDEX IF NOT EXISTS shop_orders_pending_payment_idx ON shop_orders(payment_expires_at) WHERE is_test AND payment_status='pending';
CREATE UNIQUE INDEX IF NOT EXISTS shop_orders_payment_reference_unique ON shop_orders(payment_reference) WHERE payment_reference IS NOT NULL;
COMMIT;
