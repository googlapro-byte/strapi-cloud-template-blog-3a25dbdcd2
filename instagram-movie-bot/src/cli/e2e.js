import db from '../db/index.js';
import { logger } from '../logger.js';
import finder from '../agents/movieFinder.js';
import clipMaker from '../agents/clipMaker.js';
import captionWriter from '../agents/captionWriter.js';
import poster from '../agents/instagramPoster.js';

db.init();

const findResult = await finder.run({ source: 'e2e' });
logger.info({ findResult }, 'stage 1 ok');

const ids = findResult.ids || [];
if (ids.length === 0) {
  const pending = db.getDb().prepare("SELECT id FROM movies WHERE status='pending_clip' LIMIT 1").get();
  if (pending) ids.push(pending.id);
}
if (ids.length === 0) {
  logger.warn('no movies to process');
  process.exit(0);
}

const id = ids[0];
logger.info({ id }, 'running stages 2-4 for first movie');

await clipMaker.run({ movieId: id });
await captionWriter.run({ movieId: id });
await poster.run({ movieId: id });

const final = db.getMovie(id);
logger.info({ id, status: final.status, ig: final.instagram_media_id }, 'e2e done');
console.log('\n--- final caption ---\n');
console.log(final.caption);
console.log('\n---------------------\n');
process.exit(0);
