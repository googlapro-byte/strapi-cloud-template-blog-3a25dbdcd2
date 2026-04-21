import { childLogger } from '../logger.js';
import db from '../db/index.js';
import instagram from '../services/instagram.js';

const log = childLogger('agent:post');

export async function run({ movieId }) {
  log.info({ movieId }, 'stage 4: publish');
  const movie = db.getMovie(movieId);
  if (!movie) throw new Error(`movie ${movieId} not found`);
  if (!movie.public_clip_url) throw new Error(`movie ${movieId} has no public_clip_url`);
  if (!movie.caption) throw new Error(`movie ${movieId} has no caption`);

  try {
    db.incrementAttempts(movieId);
    const result = await instagram.publishReel({
      videoUrl: movie.public_clip_url,
      caption: movie.caption,
      shareToFeed: true,
    });

    db.updateMovie(movieId, {
      status: 'posted',
      instagram_media_id: result.id,
      posted_at: new Date().toISOString(),
      last_error: null,
    });
    db.logEvent({
      movieId,
      stage: 'post',
      level: 'info',
      message: 'posted',
      payload: { id: result.id, permalink: result.permalink },
    });
    log.info({ movieId, id: result.id }, 'stage 4 done');
    return { movieId, ...result };
  } catch (err) {
    db.updateMovie(movieId, { status: 'failed', last_error: err.message });
    db.logEvent({ movieId, stage: 'post', level: 'error', message: err.message });
    throw err;
  }
}

export default { run };
