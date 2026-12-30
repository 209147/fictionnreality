export const schema = [
  `CREATE TABLE IF NOT EXISTS fiction_records (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, work_id TEXT REFERENCES fiction_records(id) ON DELETE RESTRICT,
    title TEXT NOT NULL, fields TEXT NOT NULL DEFAULT '{}', links TEXT NOT NULL DEFAULT '[]',
    position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS fiction_records_kind_work ON fiction_records(kind,work_id,position)`,
  `CREATE TABLE IF NOT EXISTS fiction_photos (
    id TEXT PRIMARY KEY, record_id TEXT REFERENCES fiction_records(id) ON DELETE CASCADE,
    mime TEXT NOT NULL, payload TEXT NOT NULL, caption TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0, x REAL NOT NULL DEFAULT 50, y REAL NOT NULL DEFAULT 50,
    zoom REAL NOT NULL DEFAULT 100, created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS fiction_photos_record ON fiction_photos(record_id,position)`,
  `CREATE TABLE IF NOT EXISTS fiction_gallery_frames (
    photo_id TEXT PRIMARY KEY REFERENCES fiction_photos(id) ON DELETE CASCADE,
    x REAL NOT NULL, y REAL NOT NULL, zoom REAL NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS login_attempts (
    fingerprint TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL
  )`
];
const ready = new WeakMap();
export function ensureSchema(db){
  if(!ready.has(db)){
    const task=db.batch(schema.map(s=>db.prepare(s))).catch(err=>{ready.delete(db);throw err});
    ready.set(db,task);
  }
  return ready.get(db);
}
