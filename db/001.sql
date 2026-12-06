BEGIN;
CREATE TABLE IF NOT EXISTS shop_documents (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS shop_customers (id uuid PRIMARY KEY, email text UNIQUE NOT NULL, password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS shop_inventory (product_id text NOT NULL, size text NOT NULL, color text NOT NULL, quantity integer NOT NULL CHECK(quantity>=0), PRIMARY KEY(product_id,size,color));
CREATE TABLE IF NOT EXISTS shop_coupons (code text PRIMARY KEY, percent integer NOT NULL CHECK(percent BETWEEN 1 AND 90), active boolean NOT NULL DEFAULT true, expires_at timestamptz);
CREATE TABLE IF NOT EXISTS shop_orders (id uuid PRIMARY KEY, customer_id uuid REFERENCES shop_customers(id), customer text NOT NULL, items jsonb NOT NULL, recipient jsonb NOT NULL, total bigint NOT NULL CHECK(total>=0), discount bigint NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'ثبت شده', created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS shop_orders_customer_idx ON shop_orders(customer_id,created_at DESC);
CREATE TABLE IF NOT EXISTS shop_login_limits (key text PRIMARY KEY, attempts integer NOT NULL DEFAULT 0, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS shop_customer_data (customer_id uuid PRIMARY KEY REFERENCES shop_customers(id) ON DELETE CASCADE, value jsonb NOT NULL DEFAULT '{}'::jsonb);
CREATE TABLE IF NOT EXISTS shop_expenses (id uuid PRIMARY KEY, description text NOT NULL, amount bigint NOT NULL CHECK(amount>0), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS shop_alerts (id uuid PRIMARY KEY, customer_id uuid NOT NULL REFERENCES shop_customers(id), product_id text NOT NULL, kind text NOT NULL CHECK(kind IN ('stock','price')), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(customer_id,product_id,kind));
ALTER TABLE shop_customers ADD COLUMN IF NOT EXISTS phone text;
CREATE UNIQUE INDEX IF NOT EXISTS shop_customers_phone_unique ON shop_customers(phone) WHERE phone IS NOT NULL;
ALTER TABLE shop_customers ALTER COLUMN email DROP NOT NULL;
ALTER TABLE shop_customers ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;
ALTER TABLE shop_customers ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS shop_customer_otp (id uuid PRIMARY KEY, channel text NOT NULL CHECK(channel IN ('email','phone')), destination text NOT NULL, code_hash text NOT NULL, account_id uuid REFERENCES shop_customers(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0, used boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS shop_customer_otp_destination_idx ON shop_customer_otp(destination,created_at);
CREATE TABLE IF NOT EXISTS shop_media (
 id uuid PRIMARY KEY,
 name text NOT NULL,
 mime_type text NOT NULL CHECK(mime_type='image/webp'),
 width integer NOT NULL CHECK(width BETWEEN 1 AND 8000),
 height integer NOT NULL CHECK(height BETWEEN 1 AND 8000),
 size integer NOT NULL CHECK(size BETWEEN 1 AND 4194304),
 digest text NOT NULL,
 data bytea NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shop_media_created_idx ON shop_media(created_at DESC);
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS shipping bigint NOT NULL DEFAULT 0 CHECK(shipping>=0);
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS subtotal bigint;
UPDATE shop_orders SET subtotal=total+discount-shipping WHERE subtotal IS NULL;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS client_request_id uuid;
ALTER TABLE shop_orders ADD COLUMN IF NOT EXISTS request_hash text;
CREATE UNIQUE INDEX IF NOT EXISTS shop_orders_request_unique ON shop_orders(customer_id,client_request_id);
COMMIT;
