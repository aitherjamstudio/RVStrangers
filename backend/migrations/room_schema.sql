-- ========================================================
-- RVSTRANGERS ROOM & CHARACTER CUSTOMIZATION D1 SCHEMA
-- Database: rvstrangers-room (binding: ROOM_DB)
-- ========================================================

-- 1. CATALOG OF CHANGEABLE / PAID ROOM & CHARACTER ITEMS
CREATE TABLE IF NOT EXISTS room_items (
    id TEXT PRIMARY KEY,
    target_type TEXT NOT NULL CHECK (target_type IN ('ROOM_SLOT', 'CHARACTER_OUTFIT', 'CHARACTER_MODEL')),
    slot_key TEXT NOT NULL,                        -- e.g. 'SLOT_curtains', 'SLOT_center_desk_01', 'shirt', 'pant', 'shoes'
    name TEXT NOT NULL,
    asset_url TEXT,                                -- R2 .glb or .webp URL (NULL for color-only items)
    color_hex TEXT,                                -- Optional hex color for paints, curtains, lights, flames
    price_currency TEXT NOT NULL DEFAULT 'COINS' CHECK (price_currency IN ('NONE', 'COINS', 'DIAMONDS')),
    price_amount INTEGER NOT NULL DEFAULT 0 CHECK (price_amount >= 0),
    is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_room_items_slot ON room_items(target_type, slot_key, is_active);

-- 2. USER INVENTORY (Only non-default items owned/unlocked by user)
CREATE TABLE IF NOT EXISTS user_owned_items (
    user_id TEXT NOT NULL,
    item_id TEXT NOT NULL REFERENCES room_items(id) ON DELETE CASCADE,
    acquired_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_owned_items_user ON user_owned_items(user_id);

-- 3. ACTIVE ROOM LOADOUT (Only non-default & non-empty slot overrides per user)
CREATE TABLE IF NOT EXISTS user_room_loadouts (
    user_id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL DEFAULT 'default_room',
    slots_json TEXT NOT NULL DEFAULT '{}',         -- {"SLOT_curtains":"velvet_navy","SLOT_center_desk_01":"table_4p"}
    light_color_id TEXT NOT NULL DEFAULT 'warm_amber',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. ACTIVE CHARACTER LOADOUT (Selected character + non-default outfit overrides)
CREATE TABLE IF NOT EXISTS user_character_loadouts (
    user_id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL DEFAULT 'alex',
    outfits_json TEXT NOT NULL DEFAULT '{}',       -- {"shirt":"alex_shirt_street","pant":"alex_pant_cargo"}
    expression TEXT NOT NULL DEFAULT 'Basis',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
