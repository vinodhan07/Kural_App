import * as SQLite from "expo-sqlite";

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function addColumnIfMissing(
  db: SQLite.SQLiteDatabase,
  table: string,
  column: string,
  definition: string
) {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!columns.some((c) => c.name === column)) {
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function getDb() {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync("my_voice.db").then(async (db) => {
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS notes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          text TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS dictionary_words (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          word TEXT NOT NULL UNIQUE,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS snippets (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          trigger TEXT NOT NULL UNIQUE,
          expansion TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
      `);
      await addColumnIfMissing(db, "notes", "duration_ms", "INTEGER NOT NULL DEFAULT 0");
      await addColumnIfMissing(db, "notes", "expansions_applied", "INTEGER NOT NULL DEFAULT 0");
      await addColumnIfMissing(db, "notes", "audio_uri", "TEXT DEFAULT NULL");
      await addColumnIfMissing(db, "notes", "category", "TEXT NOT NULL DEFAULT 'General'");
      await addColumnIfMissing(db, "notes", "mode", "TEXT NOT NULL DEFAULT 'quick_clean'");
      await addColumnIfMissing(db, "notes", "summary", "TEXT DEFAULT NULL");
      await addColumnIfMissing(db, "notes", "action_items", "TEXT NOT NULL DEFAULT '[]'");
      await addColumnIfMissing(db, "notes", "key_points", "TEXT NOT NULL DEFAULT '[]'");
      await addColumnIfMissing(db, "notes", "user_id", "TEXT NOT NULL DEFAULT 'guest'");
      await addColumnIfMissing(db, "notes", "remote_id", "TEXT DEFAULT NULL");
      await addColumnIfMissing(db, "notes", "client_id", "TEXT DEFAULT NULL");
      await addColumnIfMissing(db, "notes", "updated_at", "INTEGER NOT NULL DEFAULT 0");
      await addColumnIfMissing(db, "notes", "synced_at", "INTEGER DEFAULT NULL");
      await addColumnIfMissing(db, "notes", "sync_status", "TEXT NOT NULL DEFAULT 'pending'");
      await addColumnIfMissing(db, "notes", "deleted_at", "INTEGER DEFAULT NULL");
      await db.execAsync(`
        CREATE INDEX IF NOT EXISTS idx_notes_category ON notes(category);
        CREATE INDEX IF NOT EXISTS idx_notes_mode ON notes(mode);
        CREATE INDEX IF NOT EXISTS idx_notes_user_id ON notes(user_id);
        CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_notes_sync_status ON notes(user_id, sync_status);
      `);
      return db;
    });
  }
  return dbPromise;
}
