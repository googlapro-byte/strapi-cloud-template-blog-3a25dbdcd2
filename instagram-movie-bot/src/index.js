import { logger, childLogger } from './logger.js';
import { config } from './config.js';
import db from './db/index.js';
import { registerWorker, shutdown, QUEUE_NAMES } from './queues.js';
import { startScheduler } from './scheduler.js';
import finder from './agents/movieFinder.js';
import clipMaker from './agents/clipMaker.js';
import captionWriter from './agents/captionWriter.js';
import poster from './agents/instagramPoster.js';

const log = childLogger('main');

async function main() {
  log.info(
    {
      redis: config.redis.enabled ? 'enabled' : 'in-memory fallback',
      dryRun: config.flags.dryRun,
      mocks: {
        tmdb: config.flags.mockTmdb,
        youtube: config.flags.mockYoutube,
        ffmpeg: config.flags.mockFfmpeg,
        storage: config.flags.mockStorage,
        claude: config.flags.mockClaude,
        instagram: config.flags.mockInstagram,
      },
    },
    'starting instagram-movie-bot'
  );

  db.init();

  registerWorker(QUEUE_NAMES.find, (data) => finder.run(data));
  registerWorker(QUEUE_NAMES.clip, (data) => clipMaker.run(data));
  registerWorker(QUEUE_NAMES.caption, (data) => captionWriter.run(data));
  registerWorker(QUEUE_NAMES.post, (data) => poster.run(data));

  startScheduler();

  const close = async (signal) => {
    log.info({ signal }, 'shutting down');
    await shutdown();
    process.exit(0);
  };
  process.on('SIGINT', () => close('SIGINT'));
  process.on('SIGTERM', () => close('SIGTERM'));
}

main().catch((err) => {
  logger.error({ err: err.message, stack: err.stack }, 'fatal');
  process.exit(1);
});
