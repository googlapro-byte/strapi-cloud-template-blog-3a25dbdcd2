import { config } from '../config.js';
import { childLogger } from '../logger.js';

const log = childLogger('svc:tmdb');

const MOCK_TRENDING = [
  {
    tmdb_id: 693134,
    title: 'Дюна: Часть вторая',
    original_title: 'Dune: Part Two',
    year: 2024,
    overview:
      'Пол Атрейдес объединяется с Чани и фрименами, вступая на путь мести убийцам его семьи и пытаясь предотвратить страшное будущее, которое видел лишь он.',
    genres: ['Фантастика', 'Приключения'],
    poster_url: 'https://example.com/mock/poster/dune2.jpg',
    trailer_youtube_key: 'Way9Dexny3w',
  },
  {
    tmdb_id: 872585,
    title: 'Оппенгеймер',
    original_title: 'Oppenheimer',
    year: 2023,
    overview:
      'История американского физика Роберта Оппенгеймера, сыгравшего ключевую роль в создании атомной бомбы.',
    genres: ['Драма', 'История', 'Биография'],
    poster_url: 'https://example.com/mock/poster/oppenheimer.jpg',
    trailer_youtube_key: 'uYPbbksJxIg',
  },
  {
    tmdb_id: 225195,
    title: 'Грифон',
    original_title: 'Grifon',
    year: 2023,
    overview:
      'Майор Логинов расследует серию загадочных убийств, которые оказываются частью охоты на мистическое существо — Грифона.',
    genres: ['Мистика', 'Детектив', 'Триллер'],
    poster_url: 'https://example.com/mock/poster/grifon.jpg',
    trailer_youtube_key: 'mock_grifon_key',
  },
];

export async function trending() {
  if (config.flags.mockTmdb) {
    log.info({ count: MOCK_TRENDING.length }, 'MOCK trending');
    return MOCK_TRENDING.map((m) => ({ ...m, genres: [...m.genres] }));
  }
  throw new Error('Real TMDb is not implemented in Phase 1 (skeleton). Keep MOCK_TMDB=1.');
}

export async function getVideos(tmdbId) {
  if (config.flags.mockTmdb) {
    const movie = MOCK_TRENDING.find((m) => m.tmdb_id === tmdbId);
    const key = movie?.trailer_youtube_key ?? 'mock_default_key';
    log.info({ tmdbId, key }, 'MOCK getVideos');
    return { key, site: 'YouTube', type: 'Trailer', official: true };
  }
  throw new Error('Real TMDb is not implemented in Phase 1 (skeleton). Keep MOCK_TMDB=1.');
}

export default { trending, getVideos };
