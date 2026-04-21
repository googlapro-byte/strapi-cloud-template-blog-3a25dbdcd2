import cron from 'node-cron';
import { config } from './config.js';
import { childLogger } from './logger.js';
import { enqueue, QUEUE_NAMES } from './queues.js';

const log = childLogger('scheduler');

export function startScheduler() {
  const expr = config.scheduler.cronExpr;
  if (!cron.validate(expr)) {
    log.error({ expr }, 'invalid cron expression — scheduler not started');
    return null;
  }
  const task = cron.schedule(expr, async () => {
    log.info({ expr }, 'cron tick → enqueue find');
    try {
      await enqueue(QUEUE_NAMES.find, { at: Date.now() });
    } catch (err) {
      log.error({ err: err.message }, 'enqueue find failed');
    }
  });
  log.info({ expr }, 'scheduler started');
  return task;
}
