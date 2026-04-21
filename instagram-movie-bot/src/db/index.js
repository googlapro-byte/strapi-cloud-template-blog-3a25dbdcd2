import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { config } from '../config.js';
import { childLogger } from '../logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const log = childLogger('db');

let db;

export function init() {
  fs.mkdirSync(config.paths.data, { recursive: true });
  db = new Database(config.paths.dbFile);
  db.pragma('journal_mode = WAL');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
  log.info({ file: config.paths.dbFile }, 'db ready');
  return db;
}

export function getDb() {
  if (!db) init();
  return db;
}

export function insertMovie(movie) {
  const stmt = getDb().prepare(`
    INSERT INTO movies (tmdb_id, title, original_title, year, overview, genres, poster_url, trailer_youtube_key, status)
    VALUES (@tmdb_id, @title, @original_title, @year, @overview, @genres, @poster_url, @trailer_youtube_key, 'pending_clip')
    ON CONFLICT(tmdb_id) DO NOTHING
  `);
  const info = stmt.run({
    tmdb_id: movie.tmdb_id,
    title: movie.title,
    original_title: movie.original_title ?? null,
    year: movie.year ?? null,
    overview: movie.overview ?? null,
    genres: JSON.stringify(movie.genres ?? []),
    poster_url: movie.poster_url ?? null,
    trailer_youtube_key: movie.trailer_youtube_key ?? null,
  });
  return info.lastInsertRowid || getDb().prepare('SELECT id FROM movies WHERE tmdb_id = ?').get(movie.tmdb_id)?.id;
}

export function getMovie(id) {
  return getDb().prepare('SELECT * FROM movies WHERE id = ?').get(id);
}

export function getMovieByTmdb(tmdbId) {
  return getDb().prepare('SELECT * FROM movies WHERE tmdb_id = ?').get(tmdbId);
}

export function listKnownTmdbIds() {
  return getDb().prepare('SELECT tmdb_id FROM movies').all().map((r) => r.tmdb_id);
}

export function updateMovie(id, patch) {
  const keys = Object.keys(patch);
  if (keys.length === 0) return;
  const assignments = keys.map((k) => `${k} = @${k}`).join(', ');
  const stmt = getDb().prepare(
    `UPDATE movies SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = @id`
  );
  stmt.run({ id, ...patch });
}

export function incrementAttempts(id) {
  getDb().prepare('UPDATE movies SET attempts = attempts + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
}

export function logEvent({ movieId, stage, level, message, payload }) {
  getDb()
    .prepare(
      `INSERT INTO post_logs (movie_id, stage, level, message, payload)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(movieId ?? null, stage, level, message ?? null, payload ? JSON.stringify(payload) : null);
}

export default {
  init,
  getDb,
  insertMovie,
  getMovie,
  getMovieByTmdb,
  listKnownTmdbIds,
  updateMovie,
  incrementAttempts,
  logEvent,
};
