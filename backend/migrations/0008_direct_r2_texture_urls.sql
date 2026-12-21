-- Migration 0008: Point deck cover_image_url directly to public R2 CDN (0 Worker invocations for textures)
-- Note: questions_r2_key is intentionally kept as-is for later.

UPDATE decks
SET cover_image_url = 'https://pub-46173bd311ec437d9612f2a3a541f353.r2.dev/' || texture_r2_key
WHERE texture_r2_key IS NOT NULL AND texture_r2_key != '';
