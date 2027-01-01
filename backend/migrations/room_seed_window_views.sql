-- Seed 5 window views from R2 bucket "room" (prefix: wallandwindow/)
INSERT OR REPLACE INTO room_items (
    id, target_type, slot_key, name, asset_url, color_hex, price_currency, price_amount, is_default, is_active
) VALUES
    ('window_view_1', 'ROOM_SLOT', 'SLOT_window_view', 'Window View 1', '/api/room-assets/wallandwindow/window_view_1.webp', '#38bdf8', 'COINS', 50, 0, 1),
    ('window_view_2', 'ROOM_SLOT', 'SLOT_window_view', 'Window View 2', '/api/room-assets/wallandwindow/window_view_2.webp', '#fb923c', 'COINS', 50, 0, 1),
    ('window_view_3', 'ROOM_SLOT', 'SLOT_window_view', 'Window View 3', '/api/room-assets/wallandwindow/window_view_3.webp', '#4ade80', 'COINS', 50, 0, 1),
    ('window_view_4', 'ROOM_SLOT', 'SLOT_window_view', 'Window View 4', '/api/room-assets/wallandwindow/window_view_4.webp', '#a855f7', 'COINS', 50, 0, 1),
    ('window_view_5', 'ROOM_SLOT', 'SLOT_window_view', 'Window View 5', '/api/room-assets/wallandwindow/window_view_5.webp', '#f43f5e', 'COINS', 50, 0, 1);
