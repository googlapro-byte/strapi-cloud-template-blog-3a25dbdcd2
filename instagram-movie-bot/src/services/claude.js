import { config } from '../config.js';
import { childLogger } from '../logger.js';
import { TEMPLATE_CAPTION } from '../prompts/caption.ru.js';

const log = childLogger('svc:claude');

export async function generateCaption({ title, year, overview, genres }) {
  if (config.flags.mockClaude) {
    const caption = TEMPLATE_CAPTION({ title, year, overview, genres });
    log.info({ title, year, length: caption.length }, 'MOCK generateCaption');
    return caption;
  }
  throw new Error('Real Anthropic SDK is not implemented in Phase 1 (skeleton). Keep MOCK_CLAUDE=1.');
}

export default { generateCaption };
