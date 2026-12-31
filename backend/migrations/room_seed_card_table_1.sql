-- Seed real non-default card table from R2 bucket "room" (key: table/card_table_1.glb)
INSERT OR REPLACE INTO room_items (
    id,
    target_type,
    slot_key,
    name,
    asset_url,
    color_hex,
    price_currency,
    price_amount,
    is_default,
    is_active
) VALUES (
    'card_table_1',
    'ROOM_SLOT',
    'SLOT_center_desk_01',
    'Card Table 1',
    '/api/room-assets/table/card_table_1.glb',
    NULL,
    'COINS',
    100,
    0,
    1
);
