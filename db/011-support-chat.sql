BEGIN;
CREATE TABLE IF NOT EXISTS shop_support_messages (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 customer_id uuid NOT NULL REFERENCES shop_customers(id) ON DELETE CASCADE,
 sender text NOT NULL CHECK(sender IN ('customer','staff')),
 body text NOT NULL CHECK(char_length(btrim(body)) BETWEEN 1 AND 2000),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE shop_support_messages ADD COLUMN IF NOT EXISTS customer_read_at timestamptz;
CREATE INDEX IF NOT EXISTS shop_support_unread_idx ON shop_support_messages(customer_id,id) WHERE sender='staff' AND customer_read_at IS NULL;
CREATE INDEX IF NOT EXISTS shop_support_customer_idx ON shop_support_messages(customer_id,id DESC);
CREATE INDEX IF NOT EXISTS shop_support_rate_idx ON shop_support_messages(customer_id,sender,created_at DESC);
COMMIT;
