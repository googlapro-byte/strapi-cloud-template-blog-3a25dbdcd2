import db from '../db/index.js';
import { logger } from '../logger.js';

db.init();
logger.info('db init ok');
process.exit(0);
