import db from '../db/index.js';
import { logger } from '../logger.js';
import finder from '../agents/movieFinder.js';

db.init();
const result = await finder.run({ source: 'cli' });
logger.info({ result }, 'find cli done');
process.exit(0);
