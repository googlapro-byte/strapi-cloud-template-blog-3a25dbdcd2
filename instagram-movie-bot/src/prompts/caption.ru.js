/**
 * Prompts for caption generation.
 * Phase 1: TEMPLATE_CAPTION is used by the mock Claude service.
 * Phase 2: SYSTEM_RU + FEW_SHOT_* will be sent to the real Claude API
 * with prompt caching enabled (cache_control: ephemeral on system + few-shot).
 */

const BANNER = 'ЭТОТ ФИЛЬМ СТОИТ ПОСМОТРЕТЬ 🎬👍';

export function TEMPLATE_CAPTION({ title, year, overview, genres }) {
  const trimmedOverview = (overview || '').trim().slice(0, 220);
  const genreLine = Array.isArray(genres) && genres.length ? `Жанр: ${genres.join(', ')}` : '';
  const hashtags = [
    '#кино',
    '#фильмы',
    '#рекомендации',
    '#чтопосмотреть',
    '#кинолюбитель',
  ].join(' ');

  return [
    BANNER,
    '',
    `${(title || '').toUpperCase()}${year ? ` ${year}` : ''} 🍿`,
    '',
    trimmedOverview,
    '',
    genreLine,
    '',
    hashtags,
  ]
    .filter((line) => line !== null && line !== undefined)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// --- For Phase 2 ---

export const SYSTEM_RU = `Ты — копирайтер русскоязычного кино-блога в Instagram.
Твоя задача — писать короткие, цепляющие подписи к постам с рекомендациями фильмов и сериалов.

Формат каждой подписи (жёстко):
1. Первая строка: "${BANNER}" либо "ЭТОТ СЕРИАЛ СТОИТ ПОСМОТРЕТЬ 🎬👍" (выбрать в зависимости от типа контента).
2. Пустая строка.
3. НАЗВАНИЕ ЗАГЛАВНЫМИ БУКВАМИ + год + 🍿.
4. Пустая строка.
5. 1–2 предложения пересказа без спойлеров, живым языком, от 120 до 200 символов.
6. Пустая строка.
7. "Жанр: <список через запятую>".
8. Пустая строка.
9. 5–7 хэштегов через пробел, первыми — #кино #фильмы или #сериалы.

Правила:
- Никакой воды, ни слова "рекомендую" и "советую" (это уже в шапке).
- Эмодзи: 🎬 🍿 🎥 🔥 — умеренно, максимум 3 в теле.
- Тон: дружелюбный, зрительский, "посмотрел — рассказываю".
- Язык: только русский.
- Не ставить ссылки и @-упоминания.`;

export const FEW_SHOT_USER = `Входные данные:
title: "Грифон"
year: 2023
overview: "Майор Логинов расследует серию загадочных убийств, которые оказываются частью охоты на мистическое существо — Грифона."
genres: ["Мистика", "Детектив", "Триллер"]
type: "series"`;

export const FEW_SHOT_ASSISTANT = `ЭТОТ СЕРИАЛ СТОИТ ПОСМОТРЕТЬ 🎬👍

ГРИФОН 2023 🍿

Майор Логинов идёт по следу серии жутких убийств — и натыкается на нечто большее, чем маньяк. Мистика, которая цепляет с первой серии 🔥

Жанр: Мистика, Детектив, Триллер

#сериалы #кино #чтопосмотреть #триллер #мистика #российскиесериалы`;

export function buildUserPrompt({ title, year, overview, genres, type = 'movie' }) {
  return `Входные данные:
title: "${title}"
year: ${year ?? 'неизвестно'}
overview: "${(overview || '').replace(/"/g, '\\"')}"
genres: ${JSON.stringify(genres ?? [])}
type: "${type}"

Напиши подпись строго по формату.`;
}

export default {
  TEMPLATE_CAPTION,
  SYSTEM_RU,
  FEW_SHOT_USER,
  FEW_SHOT_ASSISTANT,
  buildUserPrompt,
};
