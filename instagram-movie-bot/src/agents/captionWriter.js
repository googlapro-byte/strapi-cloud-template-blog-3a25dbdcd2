import { childLogger } from '../logger.js';
import db from '../db/index.js';
import claude from '../services/claude.js';
import { enqueue, QUEUE_NAMES } from '../queues.js';

const log = childLogger('agent:caption');

export async function run({ movieId }) {
  log.info({ movieId }, 'stage 3: write caption');
  const movie = db.getMovie(movieId);
  if (!movie) throw new Error(`movie ${movieId} not found`);

  try {
    db.incrementAttempts(movieId);

    const genres = movie.genres ? JSON.parse(movie.genres) : [];
    const caption = await claude.generateCaption({
      title: movie.title,
      year: movie.year,
      overview: movie.overview,
      genres,
    });

    db.updateMovie(movieId, {
      caption,
      status: 'pending_post',
      last_error: null,
    });
    db.logEvent({
      movieId,
      stage: 'caption',
      level: 'info',
      message: 'caption ready',
      payload: { length: caption.length },
    });

    await enqueue(QUEUE_NAMES.post, { movieId }, { jobId: `post:${movieId}` });
    log.info({ movieId, length: caption.length }, 'stage 3 done');
    return { movieId, captionLength: caption.length };
  } catch (err) {
    db.updateMovie(movieId, { status: 'failed', last_error: err.message });
    db.logEvent({ movieId, stage: 'caption', level: 'error', message: err.message });
    throw err;
  }
}

export default { run };
