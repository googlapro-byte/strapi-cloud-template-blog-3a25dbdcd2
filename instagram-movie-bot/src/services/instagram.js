import { config } from '../config.js';
import { childLogger } from '../logger.js';

const log = childLogger('svc:instagram');

/**
 * Phase 1 mock: logs payload, returns fake media id.
 * Phase 2: real Graph API:
 *   1) POST /{IG_BUSINESS_ACCOUNT_ID}/media?media_type=REELS&video_url=...&caption=... → creation_id
 *   2) Poll GET /{creation_id}?fields=status_code every 5s until FINISHED
 *   3) POST /{IG_BUSINESS_ACCOUNT_ID}/media_publish?creation_id=... → ig_media_id
 */
export async function publishReel({ videoUrl, caption, shareToFeed = true }) {
  if (config.flags.mockInstagram || config.flags.dryRun) {
    const id = `ig_mock_${Date.now()}`;
    log.info(
      {
        videoUrl,
        captionPreview: caption.slice(0, 80),
        captionLength: caption.length,
        shareToFeed,
        dryRun: config.flags.dryRun,
        id,
      },
      'MOCK publishReel — would publish to IG'
    );
    return {
      id,
      permalink: `https://instagram.com/mock/p/${id}`,
    };
  }
  throw new Error('Real Instagram Graph API is not implemented in Phase 1 (skeleton). Keep MOCK_INSTAGRAM=1 or DRY_RUN=1.');
}

export default { publishReel };
