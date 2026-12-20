BEGIN;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_transid text
  CHECK (aq_transid IS NULL OR (blu_id IS NULL AND NOT is_test AND total BETWEEN 1000 AND 400000000));
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_checked_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS shop_aq_transaction ON shop_orders(aq_transid) WHERE aq_transid IS NOT NULL;
CREATE INDEX IF NOT EXISTS shop_aq_pending ON shop_orders(payment_expires_at) WHERE aq_transid IS NOT NULL AND payment_status='pending';
COMMIT;
