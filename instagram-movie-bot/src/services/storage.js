import path from 'node:path';
import { config } from '../config.js';
import { childLogger } from '../logger.js';

const log = childLogger('svc:storage');

/**
 * Phase 1 mock: returns a fake example.com URL without uploading.
 * Phase 2: real S3/R2/Cloudinary upload, returning an HTTPS URL that the
 * Instagram Graph API can fetch (public, CORS-unrestricted, no auth).
 */
export async function upload(localPath) {
  if (config.flags.mockStorage) {
    const basename = path.basename(localPath);
    const url = `https://example.com/mock/cdn/${basename}`;
    log.info({ localPath, url }, 'MOCK upload');
    return url;
  }
  throw new Error('Real storage upload is not implemented in Phase 1 (skeleton). Keep MOCK_STORAGE=1.');
}

export default { upload };
