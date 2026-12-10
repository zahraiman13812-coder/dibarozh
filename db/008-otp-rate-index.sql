-- Speeds up the rolling site-wide OTP budget and retention cleanup.
CREATE INDEX IF NOT EXISTS shop_customer_otp_created_idx ON shop_customer_otp(created_at);
