BEGIN;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS tracking_code varchar(6);
CREATE UNIQUE INDEX IF NOT EXISTS shop_orders_tracking_code_unique ON shop_orders(tracking_code) WHERE tracking_code IS NOT NULL;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='shop_orders_tracking_code_format' AND conrelid='shop_orders'::regclass) THEN ALTER TABLE shop_orders ADD CONSTRAINT shop_orders_tracking_code_format CHECK (tracking_code IS NULL OR tracking_code ~ '^[0-9]{6}$'); END IF; END $$;
COMMIT;
