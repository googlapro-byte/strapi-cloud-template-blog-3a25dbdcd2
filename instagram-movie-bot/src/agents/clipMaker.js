import path from 'node:path';
import { config } from '../config.js';
import { childLogger } from '../logger.js';
import db from '../db/index.js';
import tmdb from '../services/tmdb.js';
import youtube from '../services/youtube.js';
import ffmpeg from '../services/ffmpeg.js';
import storage from '../services/storage.js';
import { enqueue, QUEUE_NAMES } from '../queues.js';

const log = childLogger('agent:clip');

export async function run({ movieId }) {
  log.info({ movieId }, 'stage 2: build clip');
  const movie = db.getMovie(movieId);
  if (!movie) throw new Error(`movie ${movieId} not found`);

  try {
    db.incrementAttempts(movieId);

    const video = await tmdb.getVideos(movie.tmdb_id);
    const rawPath = path.join(config.paths.tmp, `movie_${movie.tmdb_id}.mp4`);
    await youtube.download(video.key, rawPath);

    const reelPath = path.join(config.paths.media, `movie_${movie.tmdb_id}_reel.mp4`);
    await ffmpeg.buildReel({
      inPath: rawPath,
      outPath: reelPath,
      durationSec: 25,
      banner: 'ЭТОТ ФИЛЬМ СТОИТ ПОСМОТРЕТЬ 🎬👍',
    });

    const publicUrl = await storage.upload(reelPath);

    db.updateMovie(movieId, {
      clip_path: reelPath,
      public_clip_url: publicUrl,
      trailer_youtube_key: video.key,
      status: 'pending_caption',
      last_error: null,
    });
    db.logEvent({
      movieId,
      stage: 'clip',
      level: 'info',
      message: 'clip ready',
      payload: { reelPath, publicUrl },
    });

    await enqueue(QUEUE_NAMES.caption, { movieId }, { jobId: `caption:${movieId}` });
    log.info({ movieId, reelPath, publicUrl }, 'stage 2 done');
    return { movieId, reelPath, publicUrl };
  } catch (err) {
    db.updateMovie(movieId, { status: 'failed', last_error: err.message });
    db.logEvent({ movieId, stage: 'clip', level: 'error', message: err.message });
    throw err;
  }
}

export default { run };
