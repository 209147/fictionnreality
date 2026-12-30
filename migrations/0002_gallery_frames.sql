CREATE TABLE IF NOT EXISTS fiction_gallery_frames (
    photo_id TEXT PRIMARY KEY REFERENCES fiction_photos(id) ON DELETE CASCADE,
    x REAL NOT NULL, y REAL NOT NULL, zoom REAL NOT NULL
);
