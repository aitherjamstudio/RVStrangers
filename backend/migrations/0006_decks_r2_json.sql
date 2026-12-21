-- Migration 0006: Connect decks directly to R2 texture and single JSON card bundle
-- Avoids storing individual card and translation rows separately in D1.

ALTER TABLE decks ADD COLUMN texture_r2_key TEXT;
ALTER TABLE decks ADD COLUMN questions_r2_key TEXT;

INSERT INTO decks (
  id, slug, title, description, category, cover_image_url,
  access_type, price_currency, price_amount, card_count,
  plays_count, rating, icon, gradient, is_active,
  texture_r2_key, questions_r2_key
) VALUES (
  'deck_first_spark',
  'first-spark',
  'First Spark',
  'Quick, playful prompts to kick off great conversations with anyone.',
  'icebreaker',
  '/api/assets/textures/first_spark_ice_breaker.webp',
  'FREE',
  'NONE',
  0,
  10,
  0,
  5.0,
  '❄️',
  'from-[#1D0936] via-[#0E7490] to-[#C026D3]',
  1,
  'textures/first_spark_ice_breaker.webp',
  'icebreakers/first_spark_ice_breaker.json'
)
ON CONFLICT(id) DO UPDATE SET
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  cover_image_url = excluded.cover_image_url,
  access_type = excluded.access_type,
  price_currency = excluded.price_currency,
  price_amount = excluded.price_amount,
  card_count = excluded.card_count,
  icon = excluded.icon,
  gradient = excluded.gradient,
  is_active = excluded.is_active,
  texture_r2_key = excluded.texture_r2_key,
  questions_r2_key = excluded.questions_r2_key;
