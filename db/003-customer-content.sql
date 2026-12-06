BEGIN;

CREATE TABLE IF NOT EXISTS shop_reviews (
  id uuid PRIMARY KEY,
  product_id text NOT NULL,
  customer_id uuid NOT NULL REFERENCES shop_customers(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, customer_id)
);
CREATE INDEX IF NOT EXISTS shop_reviews_public_idx ON shop_reviews(product_id,status,created_at DESC);

CREATE TABLE IF NOT EXISTS shop_wholesale_requests (
  id uuid PRIMARY KEY,
  shop text NOT NULL,
  phone text NOT NULL,
  city text NOT NULL,
  note text NOT NULL DEFAULT '',
  lines jsonb NOT NULL,
  total bigint NOT NULL CHECK (total > 0),
  status text NOT NULL DEFAULT 'جدید' CHECK (status IN ('جدید','در حال بررسی','پاسخ داده شده','بسته شده')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shop_wholesale_requests_date_idx ON shop_wholesale_requests(created_at DESC);
CREATE INDEX IF NOT EXISTS shop_wholesale_requests_phone_idx ON shop_wholesale_requests(phone,created_at DESC);

COMMIT;
