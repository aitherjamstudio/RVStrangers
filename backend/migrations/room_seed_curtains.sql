-- Seed 5 curtain textures from R2 bucket "room" (prefix: wallandwindow/curtain_*)
INSERT OR REPLACE INTO room_items (
    id, target_type, slot_key, name, asset_url, color_hex, price_currency, price_amount, is_default, is_active
) VALUES
    ('curtain_1', 'ROOM_SLOT', 'SLOT_curtains', 'Curtain 1', '/api/room-assets/wallandwindow/curtain_1.webp', '#e8d5c4', 'COINS', 50, 0, 1),
    ('curtain_2', 'ROOM_SLOT', 'SLOT_curtains', 'Curtain 2', '/api/room-assets/wallandwindow/curtain_2.webp', '#3b5998', 'COINS', 50, 0, 1),
    ('curtain_3', 'ROOM_SLOT', 'SLOT_curtains', 'Curtain 3', '/api/room-assets/wallandwindow/curtain_3.webp', '#348c6b', 'COINS', 50, 0, 1),
    ('curtain_4', 'ROOM_SLOT', 'SLOT_curtains', 'Curtain 4', '/api/room-assets/wallandwindow/curtain_4.webp', '#9b3b4e', 'COINS', 50, 0, 1),
    ('curtain_5', 'ROOM_SLOT', 'SLOT_curtains', 'Curtain 5', '/api/room-assets/wallandwindow/curtain_5.webp', '#e5a9b8', 'COINS', 50, 0, 1);
