import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { childLogger } from '../logger.js';

const log = childLogger('svc:youtube');

export async function download(youtubeKey, outPath) {
  if (config.flags.mockYoutube) {
    const fixture = path.join(config.paths.fixtures, 'sample-trailer.mp4');
    if (!fs.existsSync(fixture)) {
      throw new Error(
        `fixtures/sample-trailer.mp4 not found at ${fixture}. Run: npm run fixture:generate (or create one manually).`
      );
    }
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.copyFileSync(fixture, outPath);
    log.info({ youtubeKey, outPath }, 'MOCK download — copied fixture');
    return outPath;
  }
  throw new Error('Real yt-dlp is not implemented in Phase 1 (skeleton). Keep MOCK_YOUTUBE=1.');
}

export default { download };
