BEGIN;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_state text CHECK (aq_state IN ('creating','unknown','ready','rejected','paid','closed','late_paid','refunded'));
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_operation uuid;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_lease_until timestamptz;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_next_check timestamptz;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_failures integer NOT NULL DEFAULT 0 CHECK (aq_failures>=0);
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_last_code text;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_recovery_only boolean NOT NULL DEFAULT false;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_closed_at timestamptz;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_refund_ref text;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS aq_refunded_at timestamptz;
UPDATE shop_orders SET aq_state=CASE payment_status WHEN 'succeeded' THEN 'paid' WHEN 'refunded' THEN 'refunded' WHEN 'pending' THEN 'ready' ELSE 'closed' END,
 aq_next_check=CASE WHEN payment_status='pending' THEN now() ELSE NULL END
 WHERE aq_transid IS NOT NULL AND aq_state IS NULL;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='shop_aq_state_consistency' AND conrelid='shop_orders'::regclass) THEN
  ALTER TABLE shop_orders ADD CONSTRAINT shop_aq_state_consistency CHECK (aq_state IS NULL OR
   (NOT is_test AND blu_id IS NULL AND total BETWEEN 1000 AND 400000000 AND
    (CASE aq_state
      WHEN 'creating' THEN aq_transid IS NULL AND payment_status='pending' AND NOT inventory_released
      WHEN 'unknown' THEN aq_transid IS NULL AND payment_status='pending' AND NOT inventory_released
      WHEN 'ready' THEN aq_transid IS NOT NULL AND payment_status='pending' AND NOT inventory_released
      WHEN 'paid' THEN aq_transid IS NOT NULL AND payment_status='succeeded'
      WHEN 'late_paid' THEN aq_transid IS NOT NULL AND payment_status='succeeded' AND status='لغو شده'
      WHEN 'refunded' THEN aq_transid IS NOT NULL AND payment_status='refunded'
      WHEN 'closed' THEN payment_status NOT IN ('pending','succeeded')
      WHEN 'rejected' THEN aq_transid IS NULL AND payment_status='failed' AND inventory_released
      ELSE false END))) NOT VALID;
 END IF;
END $$;
CREATE INDEX IF NOT EXISTS shop_aq_due_idx ON shop_orders(aq_next_check,created_at) WHERE aq_state='ready' AND payment_status='pending';
CREATE INDEX IF NOT EXISTS shop_aq_closed_due_idx ON shop_orders(aq_next_check) WHERE aq_state='closed' AND aq_transid IS NOT NULL;
CREATE INDEX IF NOT EXISTS shop_aq_creating_idx ON shop_orders(aq_lease_until) WHERE aq_state='creating';
CREATE INDEX IF NOT EXISTS shop_aq_customer_pending_idx ON shop_orders(customer_id,request_hash) WHERE aq_state IS NOT NULL AND payment_status='pending';
CREATE INDEX IF NOT EXISTS shop_aq_customer_recent_idx ON shop_orders(customer_id,created_at DESC) WHERE aq_state IS NOT NULL;
CREATE INDEX IF NOT EXISTS shop_aq_attention_idx ON shop_orders(created_at) WHERE aq_state IN ('unknown','late_paid') OR (aq_state='ready' AND payment_status='pending');
CREATE TABLE IF NOT EXISTS shop_aq_gateway_slots (
 purpose text NOT NULL CHECK(purpose IN ('create','verify')), slot integer NOT NULL,
 token uuid, lease_until timestamptz, PRIMARY KEY(purpose,slot)
);
INSERT INTO shop_aq_gateway_slots(purpose,slot) VALUES ('create',1),('create',2),('verify',1),('verify',2) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS shop_aq_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id uuid NOT NULL REFERENCES shop_orders(id),
 event text NOT NULL, code text, evidence text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shop_aq_events_order_idx ON shop_aq_events(order_id,id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS shop_aq_refund_ref_unique ON shop_orders(aq_refund_ref) WHERE aq_refund_ref IS NOT NULL;
COMMIT;
