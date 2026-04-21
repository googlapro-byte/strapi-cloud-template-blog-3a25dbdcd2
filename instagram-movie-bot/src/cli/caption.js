import db from '../db/index.js';
import { logger } from '../logger.js';
import captionWriter from '../agents/captionWriter.js';

const movieId = Number(process.argv[2]);
if (!movieId) {
  console.error('usage: npm run pipeline:caption <movieId>');
  process.exit(1);
}
db.init();
const result = await captionWriter.run({ movieId });
logger.info({ result }, 'caption cli done');
console.log('\n--- generated caption ---\n');
console.log(db.getMovie(movieId).caption);
console.log('\n-------------------------\n');
process.exit(0);
