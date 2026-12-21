-- Migration 0007: Add 3D models reference table (model_id FK on decks),
-- delete dummy placeholder decks/cards, and populate all 4 real Ice Breaker decks.

CREATE TABLE IF NOT EXISTS models (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  model_url TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO models (id, name, model_url, description) VALUES
  ('default_box', 'Default Card Deck Box', './3D/models/default_box.glb', 'Base UV-mapped 3D deck box for custom texture_r2_key wraps'),
  ('box_with_texture', 'Default Textured Box', './3D/models/box_with_texture.glb', '3D deck box with embedded brand texture'),
  ('card', 'Single Question Card', './3D/models/card.glb', 'Single 3D conversation card model');

ALTER TABLE decks ADD COLUMN model_id TEXT REFERENCES models(id);

-- Remove dummy placeholder decks
DELETE FROM decks WHERE id NOT IN (
  'deck_first_spark',
  'deck_vibe_check',
  'deck_zero_awkward',
  'deck_wild_openers'
);

-- Upsert the 4 real Ice Breaker decks mapped to default_box + R2 texture + R2 JSON
INSERT INTO decks (
  id, slug, title, description, category, cover_image_url,
  access_type, price_currency, price_amount, card_count,
  plays_count, rating, icon, gradient, is_active,
  model_id, texture_r2_key, questions_r2_key
) VALUES
(
  'deck_first_spark',
  'first-spark',
  'First Spark',
  'Quick, playful prompts to kick off great conversations with anyone.',
  'icebreaker',
  '/api/assets/textures/first_spark_ice_breaker.webp',
  'FREE', 'NONE', 0, 10, 0, 5.0, '❄️',
  'from-[#1D0936] via-[#0E7490] to-[#C026D3]', 1,
  'default_box',
  'textures/first_spark_ice_breaker.webp',
  'icebreakers/first_spark_ice_breaker.json'
),
(
  'deck_vibe_check',
  'vibe-check',
  'Vibe Check',
  'Easy, upbeat openers that turn any quiet room into good energy.',
  'icebreaker',
  '/api/assets/textures/ice_breaker_vibe_check.webp',
  'FREE', 'NONE', 0, 10, 0, 5.0, '☀️',
  'from-[#2E0B1A] via-[#FF5E62] to-[#FBBF24]', 1,
  'default_box',
  'textures/ice_breaker_vibe_check.webp',
  'icebreakers/ice_breaker_vibe_check.json'
),
(
  'deck_zero_awkward',
  'zero-awkward',
  'Zero Awkward',
  'Skip the small talk with fun, effortless questions anyone can answer.',
  'icebreaker',
  '/api/assets/textures/ice_breaker_zero_awkward.webp',
  'FREE', 'NONE', 0, 10, 0, 5.0, '☕',
  'from-[#061D1B] via-[#0D9488] to-[#34D399]', 1,
  'default_box',
  'textures/ice_breaker_zero_awkward.webp',
  'icebreakers/ice_breaker_zero_awkward.json'
),
(
  'deck_wild_openers',
  'wild-openers',
  'Wild Openers',
  'Unpredictable, witty prompts that skip boring intros and jump straight into fun.',
  'icebreaker',
  '/api/assets/textures/ice_breaker_wild_openers.webp',
  'STANDARD', 'COINS', 200, 10, 0, 5.0, '🎲',
  'from-[#120910] via-[#E11D48] to-[#FACC15]', 1,
  'default_box',
  'textures/ice_breaker_wild_openers.webp',
  'icebreakers/ice_breaker_wild_openers.json'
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
  model_id = excluded.model_id,
  texture_r2_key = excluded.texture_r2_key,
  questions_r2_key = excluded.questions_r2_key;
