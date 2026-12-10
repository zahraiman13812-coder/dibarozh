BEGIN;
ALTER TABLE shop_expenses ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'سایر';
ALTER TABLE shop_expenses ADD COLUMN IF NOT EXISTS expense_date date;
UPDATE shop_expenses SET expense_date=(created_at AT TIME ZONE 'Asia/Tehran')::date WHERE expense_date IS NULL;
ALTER TABLE shop_expenses ALTER COLUMN expense_date SET DEFAULT ((now() AT TIME ZONE 'Asia/Tehran')::date);
ALTER TABLE shop_expenses ALTER COLUMN expense_date SET NOT NULL;
CREATE INDEX IF NOT EXISTS shop_expenses_date_idx ON shop_expenses(expense_date DESC);
COMMIT;
