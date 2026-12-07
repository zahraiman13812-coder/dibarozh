-- Staff roles are assigned only to existing, verified customer accounts.
CREATE TABLE IF NOT EXISTS shop_customer_staff_roles (
 customer_id uuid PRIMARY KEY REFERENCES shop_customers(id) ON DELETE CASCADE,
 role text NOT NULL CHECK(role IN ('products','warehouse','support')),
 active boolean NOT NULL DEFAULT true,
 granted_at timestamptz NOT NULL DEFAULT now()
);
