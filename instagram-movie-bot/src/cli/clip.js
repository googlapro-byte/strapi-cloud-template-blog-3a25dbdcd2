import db from '../db/index.js';
import { logger } from '../logger.js';
import clipMaker from '../agents/clipMaker.js';

const movieId = Number(process.argv[2]);
if (!movieId) {
  console.error('usage: npm run pipeline:clip <movieId>');
  process.exit(1);
}
db.init();
const result = await clipMaker.run({ movieId });
logger.info({ result }, 'clip cli done');
process.exit(0);
