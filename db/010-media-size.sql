BEGIN;
ALTER TABLE shop_media DROP CONSTRAINT IF EXISTS shop_media_size_check;
ALTER TABLE shop_media ADD CONSTRAINT shop_media_size_check CHECK(size BETWEEN 1 AND 5242880);
COMMIT;
