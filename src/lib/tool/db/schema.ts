/** SQL schema for @capacitor-community/sqlite (native). Web uses repository JSON store. */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY,
  uri TEXT NOT NULL,
  bookmark TEXT,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tracks (
  id TEXT PRIMARY KEY,
  folder_id TEXT NOT NULL,
  uri TEXT NOT NULL UNIQUE,
  relative_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  title TEXT NOT NULL,
  album_id TEXT,
  album_name TEXT,
  artist_name TEXT,
  album_artist TEXT,
  genre TEXT,
  year INTEGER,
  track_no INTEGER,
  disc_no INTEGER,
  duration REAL,
  bitrate INTEGER,
  sample_rate INTEGER,
  format TEXT,
  file_size INTEGER,
  hash TEXT,
  replay_gain_track REAL,
  replay_gain_album REAL,
  artwork_key TEXT,
  play_count INTEGER NOT NULL DEFAULT 0,
  last_played_at TEXT,
  rating INTEGER NOT NULL DEFAULT 0,
  favorite INTEGER NOT NULL DEFAULT 0,
  pinned INTEGER NOT NULL DEFAULT 0,
  pin_path TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS artists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  sort_name TEXT NOT NULL,
  artwork_key TEXT
);
CREATE TABLE IF NOT EXISTS albums (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  artist_name TEXT,
  year INTEGER,
  artwork_key TEXT
);
CREATE TABLE IF NOT EXISTS playlists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  parent_id TEXT,
  description TEXT,
  artwork_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS playlist_tracks (
  playlist_id TEXT NOT NULL,
  track_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (playlist_id, track_id)
);
CREATE TABLE IF NOT EXISTS smart_playlist_rules (
  id TEXT PRIMARY KEY,
  playlist_id TEXT NOT NULL,
  field TEXT NOT NULL,
  op TEXT NOT NULL,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lyrics (
  track_id TEXT PRIMARY KEY,
  plain TEXT,
  lrc TEXT,
  source TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS play_history (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL,
  played_at TEXT NOT NULL,
  duration_heard REAL
);
CREATE TABLE IF NOT EXISTS scrobble_queue (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS queue_snapshot (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  track_ids TEXT NOT NULL,
  current_index INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist_name);
CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album_id);
CREATE INDEX IF NOT EXISTS idx_tracks_genre ON tracks(genre);
CREATE INDEX IF NOT EXISTS idx_tracks_year ON tracks(year);
`;

export const SCHEMA_VERSION = 1;
