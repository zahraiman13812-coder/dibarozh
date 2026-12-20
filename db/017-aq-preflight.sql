BEGIN;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_intent_hash text;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_refund_restock boolean;
ALTER TABLE shop_orders DROP CONSTRAINT IF EXISTS shop_orders_aq_state_check;
ALTER TABLE shop_orders ADD CONSTRAINT shop_orders_aq_state_check CHECK (aq_state IN ('creating','unknown','ready','rejected','paid','closed','late_paid','recovered_paid_review','refunded')) NOT VALID;
ALTER TABLE shop_orders DROP CONSTRAINT IF EXISTS shop_aq_state_consistency;
  ALTER TABLE shop_orders ADD CONSTRAINT shop_aq_state_consistency CHECK (aq_state IS NULL OR
   (NOT is_test AND blu_id IS NULL AND total BETWEEN 1000 AND 400000000 AND
    (CASE aq_state
      WHEN 'creating' THEN aq_transid IS NULL AND payment_status='pending' AND NOT inventory_released
      WHEN 'unknown' THEN aq_transid IS NULL AND payment_status='pending' AND NOT inventory_released
      WHEN 'ready' THEN aq_transid IS NOT NULL AND payment_status='pending' AND NOT inventory_released
      WHEN 'paid' THEN aq_transid IS NOT NULL AND payment_status='succeeded'
      WHEN 'recovered_paid_review' THEN aq_transid IS NOT NULL AND aq_recovery_only AND payment_status='succeeded' AND status='نیازمند بررسی پرداخت' AND NOT inventory_released
      WHEN 'late_paid' THEN aq_transid IS NOT NULL AND payment_status='succeeded' AND status='لغو شده'
      WHEN 'refunded' THEN aq_transid IS NOT NULL AND payment_status='refunded'
      WHEN 'closed' THEN payment_status NOT IN ('pending','succeeded')
      WHEN 'rejected' THEN aq_transid IS NULL AND payment_status='failed' AND inventory_released
      ELSE false END))) NOT VALID;
CREATE INDEX IF NOT EXISTS shop_aq_intent_pending_idx ON shop_orders(customer_id,aq_intent_hash) WHERE aq_state IS NOT NULL AND payment_status='pending';
CREATE INDEX IF NOT EXISTS shop_aq_pending_global_idx ON shop_orders(id) WHERE aq_state IS NOT NULL AND payment_status='pending';
CREATE INDEX IF NOT EXISTS shop_aq_recovery_review_idx ON shop_orders(created_at) WHERE aq_state='recovered_paid_review';
CREATE INDEX IF NOT EXISTS shop_test_expiry_idx ON shop_orders(payment_expires_at) WHERE is_test AND blu_id IS NULL AND payment_status='pending';
CREATE TABLE IF NOT EXISTS shop_aq_poll_control (
 id boolean PRIMARY KEY CHECK(id), token uuid, lease_until timestamptz,
 last_started_at timestamptz, last_finished_at timestamptz, last_errors int
);
INSERT INTO shop_aq_poll_control(id) VALUES(true) ON CONFLICT DO NOTHING;
COMMIT;
