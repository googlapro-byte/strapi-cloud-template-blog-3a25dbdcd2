CREATE TABLE IF NOT EXISTS movies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tmdb_id INTEGER UNIQUE NOT NULL,
  title TEXT NOT NULL,
  original_title TEXT,
  year INTEGER,
  overview TEXT,
  genres TEXT,
  poster_url TEXT,
  trailer_youtube_key TEXT,
  clip_path TEXT,
  public_clip_url TEXT,
  caption TEXT,
  status TEXT NOT NULL DEFAULT 'pending_clip',
  instagram_media_id TEXT,
  posted_at DATETIME,
  last_error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_movies_status ON movies(status);

CREATE TABLE IF NOT EXISTS post_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  movie_id INTEGER REFERENCES movies(id),
  stage TEXT NOT NULL,
  level TEXT NOT NULL,
  message TEXT,
  payload TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_logs_movie ON post_logs(movie_id);
