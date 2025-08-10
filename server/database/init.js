const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const dbPath =
  process.env.DB_PATH || path.join(__dirname, "../../data/scrobbler.db");

let db;

function getDatabase() {
  if (!db) {
    db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error("Error opening database:", err.message);
      } else {
        console.log("Connected to SQLite database");
      }
    });
  }
  return db;
}

async function initDatabase() {
  return new Promise((resolve, reject) => {
    const database = getDatabase();

    // Enable foreign keys
    database.run("PRAGMA foreign_keys = ON");

    // Create tables
    const createTables = `
      -- Collections table (Discogs releases)
      CREATE TABLE IF NOT EXISTS collections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        discogs_id INTEGER UNIQUE NOT NULL,
        title TEXT NOT NULL,
        artist TEXT NOT NULL,
        year INTEGER,
        format TEXT,
        genre TEXT,
        cover_image TEXT,
        discogs_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Tracks table
      CREATE TABLE IF NOT EXISTS tracks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        collection_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        duration TEXT,
        position TEXT,
        discogs_id INTEGER,
        FOREIGN KEY (collection_id) REFERENCES collections (id) ON DELETE CASCADE
      );

      -- Scrobbles table (Last.fm scrobble history)
      CREATE TABLE IF NOT EXISTS scrobbles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        track_id INTEGER NOT NULL,
        collection_id INTEGER NOT NULL,
        lastfm_timestamp INTEGER,
        lastfm_id INTEGER,
        scrobbled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'pending',
        error_message TEXT,
        FOREIGN KEY (track_id) REFERENCES tracks (id) ON DELETE CASCADE,
        FOREIGN KEY (collection_id) REFERENCES collections (id) ON DELETE CASCADE
      );

      -- Users table for API credentials
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        discogs_token TEXT,
        discogs_token_secret TEXT,
        lastfm_session_key TEXT,
        lastfm_username TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Settings table
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT UNIQUE NOT NULL,
        value TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Create indexes for better performance
      CREATE INDEX IF NOT EXISTS idx_collections_discogs_id ON collections(discogs_id);
      CREATE INDEX IF NOT EXISTS idx_tracks_collection_id ON tracks(collection_id);
      CREATE INDEX IF NOT EXISTS idx_scrobbles_track_id ON scrobbles(track_id);
      CREATE INDEX IF NOT EXISTS idx_scrobbles_collection_id ON scrobbles(collection_id);
      CREATE INDEX IF NOT EXISTS idx_scrobbles_status ON scrobbles(status);
    `;

    database.exec(createTables, (err) => {
      if (err) {
        console.error("Error creating tables:", err.message);
        reject(err);
      } else {
        console.log("Database tables created successfully");

        // Insert default settings
        insertDefaultSettings(database)
          .then(() => {
            console.log("Default settings inserted");
            resolve();
          })
          .catch(reject);
      }
    });
  });
}

async function insertDefaultSettings(database) {
  return new Promise((resolve, reject) => {
    const defaultSettings = [
      { key: "auto_scrobble", value: "true" },
      { key: "scrobble_delay", value: "30" },
      { key: "last_sync_discogs", value: "" },
      { key: "last_sync_lastfm", value: "" },
    ];

    const insertStmt = database.prepare(
      "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
    );

    defaultSettings.forEach((setting) => {
      insertStmt.run([setting.key, setting.value]);
    });

    insertStmt.finalize((err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

function closeDatabase() {
  if (db) {
    db.close((err) => {
      if (err) {
        console.error("Error closing database:", err.message);
      } else {
        console.log("Database connection closed");
      }
    });
  }
}

module.exports = {
  getDatabase,
  initDatabase,
  closeDatabase,
};
