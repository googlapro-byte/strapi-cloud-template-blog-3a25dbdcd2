import db from '../db/index.js';
import { logger } from '../logger.js';
import poster from '../agents/instagramPoster.js';

const movieId = Number(process.argv[2]);
if (!movieId) {
  console.error('usage: npm run pipeline:post <movieId>');
  process.exit(1);
}
db.init();
const result = await poster.run({ movieId });
logger.info({ result }, 'post cli done');
process.exit(0);
