import { childLogger } from '../logger.js';
import db from '../db/index.js';
import tmdb from '../services/tmdb.js';
import { enqueue, QUEUE_NAMES } from '../queues.js';

const log = childLogger('agent:find');

export async function run(jobData = {}) {
  log.info({ jobData }, 'stage 1: find trending');
  const trending = await tmdb.trending();

  const known = new Set(db.listKnownTmdbIds());
  const fresh = trending.filter((m) => !known.has(m.tmdb_id));

  db.logEvent({
    stage: 'find',
    level: 'info',
    message: `trending=${trending.length} fresh=${fresh.length}`,
    payload: { fresh_ids: fresh.map((m) => m.tmdb_id) },
  });

  if (fresh.length === 0) {
    log.info('no new movies — exit');
    return { added: 0 };
  }

  const addedIds = [];
  for (const movie of fresh) {
    const id = db.insertMovie(movie);
    if (!id) continue;
    addedIds.push(id);
    db.logEvent({
      movieId: id,
      stage: 'find',
      level: 'info',
      message: `inserted ${movie.title}`,
      payload: { tmdb_id: movie.tmdb_id },
    });
    await enqueue(QUEUE_NAMES.clip, { movieId: id }, { jobId: `clip:${id}` });
  }
  log.info({ added: addedIds.length, ids: addedIds }, 'stage 1 done');
  return { added: addedIds.length, ids: addedIds };
}

export default { run };
