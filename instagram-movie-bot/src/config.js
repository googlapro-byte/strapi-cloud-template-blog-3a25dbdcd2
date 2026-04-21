import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const bool = (v, def = false) => {
  if (v === undefined || v === '') return def;
  return v === '1' || v === 'true' || v === 'yes';
};

const resolve = (p, fallback) => path.resolve(ROOT, p || fallback);

export const config = {
  root: ROOT,

  paths: {
    data: resolve(process.env.DATA_DIR, './data'),
    media: resolve(process.env.MEDIA_DIR, './media'),
    tmp: resolve(process.env.TMP_DIR, './tmp'),
    fixtures: resolve(process.env.FIXTURES_DIR, './fixtures'),
    dbFile: resolve(process.env.DATA_DIR, './data') + '/bot.sqlite',
  },

  scheduler: {
    cronExpr: process.env.CRON_EXPR || '*/5 * * * *',
  },

  flags: {
    dryRun: bool(process.env.DRY_RUN, true),
    mockTmdb: bool(process.env.MOCK_TMDB, true),
    mockYoutube: bool(process.env.MOCK_YOUTUBE, true),
    mockFfmpeg: bool(process.env.MOCK_FFMPEG, true),
    mockStorage: bool(process.env.MOCK_STORAGE, true),
    mockClaude: bool(process.env.MOCK_CLAUDE, true),
    mockInstagram: bool(process.env.MOCK_INSTAGRAM, true),
  },

  redis: {
    url: process.env.REDIS_URL || '',
    enabled: !!process.env.REDIS_URL,
  },

  secrets: {
    tmdbApiKey: process.env.TMDB_API_KEY || '',
    anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
    igAccessToken: process.env.IG_ACCESS_TOKEN || '',
    igBusinessAccountId: process.env.IG_BUSINESS_ACCOUNT_ID || '',
    fbPageId: process.env.FB_PAGE_ID || '',
  },

  log: {
    level: process.env.LOG_LEVEL || 'info',
  },
};

export default config;
