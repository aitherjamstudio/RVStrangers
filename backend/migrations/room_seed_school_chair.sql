-- Seed School Chair from R2 bucket "room" (key: chair/SchoolChair_01_lowpoly.glb)
INSERT OR REPLACE INTO room_items (
    id, target_type, slot_key, name, asset_url, color_hex, price_currency, price_amount, is_default, is_active
) VALUES (
    'school_chair_01',
    'ROOM_SLOT',
    'SLOT_table_chairs',
    'School Chair',
    '/api/room-assets/chair/SchoolChair_01_lowpoly.glb',
    '#8b5a3c',
    'COINS',
    50,
    0,
    1
);
