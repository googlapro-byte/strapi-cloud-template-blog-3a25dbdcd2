import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { childLogger } from '../logger.js';

const log = childLogger('svc:ffmpeg');

/**
 * In Phase 1 this is a no-op copy: input → output.
 * Phase 2: real ffmpeg with scale=1080:1920, drawtext banner, trim to ~25s, H.264/AAC.
 */
export async function buildReel({ inPath, outPath, durationSec, banner }) {
  if (config.flags.mockFfmpeg) {
    if (!fs.existsSync(inPath)) {
      throw new Error(`input video not found: ${inPath}`);
    }
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.copyFileSync(inPath, outPath);
    log.info({ inPath, outPath, durationSec, banner }, 'MOCK buildReel — copied input to output');
    return outPath;
  }
  throw new Error('Real ffmpeg pipeline is not implemented in Phase 1 (skeleton). Keep MOCK_FFMPEG=1.');
}

export default { buildReel };
