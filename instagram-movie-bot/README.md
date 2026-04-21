# instagram-movie-bot

Автоматизация публикации Instagram Reels с рекомендациями фильмов по образцу
поста `kino.patrik`. Четыре стадии:

```
find → clip → caption → post
```

---

## ⚠️ Это Phase 1 — каркас на моках

**Никакие реальные API не вызываются.** Все внешние сервисы (TMDb, YouTube,
ffmpeg, Claude, Instagram Graph API, S3) заменены на заглушки, возвращающие
детерминированные данные. Цель — убедиться, что архитектура корректна, очереди
работают, БД обновляется, логи пишутся.

В Phase 2 моки поочерёдно заменяются на реальные реализации.

---

## Быстрый старт

```bash
cd /home/user/projects/instagram-movie-bot
npm install
cp .env.example .env
npm run db:init
npm run pipeline:e2e    # прогнать все 4 стадии для одного фильма
```

Ожидаемый результат:

- `data/bot.sqlite` создан
- 3 фильма в таблице `movies`, один со статусом `posted`
- `media/movie_693134_reel.mp4` существует (копия fixture)
- в консоли — финальный русский caption с баннером «ЭТОТ ФИЛЬМ СТОИТ ПОСМОТРЕТЬ»
- в логах — `MOCK publishReel — would publish to IG`

---

## Режимы запуска

### Стадия по стадии (для отладки)

```bash
npm run pipeline:find              # → добавляет фильмы со статусом pending_clip
npm run pipeline:clip <movieId>    # → status=pending_caption, клип скопирован
npm run pipeline:caption <movieId> # → status=pending_post, caption записан
npm run pipeline:post <movieId>    # → status=posted, ig_mock_<ts>
```

### End-to-end одной командой

```bash
npm run pipeline:e2e
```

### Демон с планировщиком

```bash
npm start
```

По крону `*/5 * * * *` (настраивается через `CRON_EXPR` в `.env`) запускается
Stage 1, дальше цепочка идёт автоматически через BullMQ (если задан
`REDIS_URL`) или синхронно внутри процесса (если Redis не указан).

---

## Проверка БД вручную

```bash
sqlite3 data/bot.sqlite "SELECT id, title, status, instagram_media_id FROM movies"
sqlite3 data/bot.sqlite "SELECT stage, level, message FROM post_logs ORDER BY id DESC LIMIT 20"
```

---

## Структура

```
src/
├── index.js              # entrypoint: workers + scheduler
├── config.js             # dotenv + дефолты
├── logger.js             # pino + pino-pretty
├── db/
│   ├── schema.sql        # movies, post_logs
│   └── index.js          # init(), CRUD helpers
├── queues.js             # BullMQ + in-memory fallback
├── scheduler.js          # node-cron → enqueue find
├── agents/               # ПАЙПЛАЙН (реальная логика, не моки)
│   ├── movieFinder.js
│   ├── clipMaker.js
│   ├── captionWriter.js
│   └── instagramPoster.js
├── services/             # ВСЁ ВНЕШНЕЕ (моки в Phase 1)
│   ├── tmdb.js
│   ├── youtube.js
│   ├── ffmpeg.js
│   ├── storage.js
│   ├── claude.js
│   └── instagram.js
├── prompts/
│   └── caption.ru.js     # шаблон + SYSTEM_RU + few-shot для Phase 2
└── cli/
    ├── db-init.js
    ├── find.js
    ├── clip.js
    ├── caption.js
    ├── post.js
    └── e2e.js
fixtures/
└── sample-trailer.mp4    # placeholder, копируется моками
```

Агенты (`src/agents/*`) содержат **финальную** логику пайплайна и в Phase 2 не
трогаются. Меняются только сервисы в `src/services/*`.

---

## Флаги (`.env`)

| Переменная          | Значение       | Смысл                                             |
| ------------------- | -------------- | ------------------------------------------------- |
| `DRY_RUN`           | `1`            | Не публиковать в Instagram, только логировать     |
| `MOCK_TMDB`         | `1`            | Возвращать hardcoded 3 фильма                     |
| `MOCK_YOUTUBE`      | `1`            | Копировать `fixtures/sample-trailer.mp4`          |
| `MOCK_FFMPEG`       | `1`            | Копировать вход → выход без обработки             |
| `MOCK_STORAGE`      | `1`            | Возвращать `https://example.com/mock/...`         |
| `MOCK_CLAUDE`       | `1`            | Использовать шаблон из `prompts/caption.ru.js`    |
| `MOCK_INSTAGRAM`    | `1`            | Только лог payload, не POST в Graph API           |
| `REDIS_URL`         | пусто          | Без Redis → синхронный in-memory режим очередей   |
| `CRON_EXPR`         | `*/5 * * * *`  | Как часто запускать Stage 1                       |

---

## Roadmap в Phase 2 (реальные сервисы)

Для перехода к реальным публикациям по одному заменяются моки:

1. **TMDb** (`services/tmdb.js`, `MOCK_TMDB=0`): получить API-ключ на
   themoviedb.org, реализовать `/trending/movie/week?language=ru-RU` и
   `/movie/{id}/videos?language=ru-RU` через axios.
2. **yt-dlp** (`services/youtube.js`, `MOCK_YOUTUBE=0`): `apt install yt-dlp`,
   использовать `yt-dlp-wrap`.
3. **ffmpeg** (`services/ffmpeg.js`, `MOCK_FFMPEG=0`): `apt install ffmpeg`,
   `fluent-ffmpeg` c `-vf scale=1080:1920:force_original_aspect_ratio=decrease,pad=...,drawtext=...`.
4. **Storage** (`services/storage.js`, `MOCK_STORAGE=0`): S3/R2 bucket или
   Cloudinary, публичный HTTPS.
5. **Claude** (`services/claude.js`, `MOCK_CLAUDE=0`): `@anthropic-ai/sdk`,
   модель `claude-opus-4-7`, prompt caching на `SYSTEM_RU` и few-shot.
6. **Instagram Graph API** (`services/instagram.js`, `MOCK_INSTAGRAM=0`,
   `DRY_RUN=0`). Требует одноразовый onboarding:
   - переключить IG-аккаунт в Creator/Business;
   - создать пустую Facebook Page и привязать;
   - создать Meta app (developers.facebook.com);
   - подключить продукт Instagram Graph API;
   - получить long-lived page token + `IG_BUSINESS_ACCOUNT_ID`;
   - прописать в `.env`.

   App review **не нужен**, пока вы сами admin app и используете бота для
   своего аккаунта.

---

## Про git / PR

Этот код дублируется в двух местах:

- `/home/user/projects/instagram-movie-bot/` — здесь вы работаете и запускаете.
- `/home/user/strapi-cloud-template-blog-3a25dbdcd2/instagram-movie-bot/` — та
  же копия в соседнем репозитории, нужна только чтобы код попал в draft PR на
  ревью.

Когда устроит, можно вынести в отдельный репозиторий:

```bash
cd /home/user/strapi-cloud-template-blog-3a25dbdcd2
git subtree split --prefix=instagram-movie-bot -b ig-bot-extract
# затем: создать новый репо на github и push ветки ig-bot-extract в него
```

Либо просто удалить из strapi репо и продолжить в `/home/user/projects/...` с
`git init` локально.

---

## Вопросы / TODO

- [ ] Решить про аккаунт IG / email / SIM перед переходом в Phase 2.
- [ ] Выбрать хранилище (S3 / R2 / Cloudinary) и получить credentials.
- [ ] Получить `TMDB_API_KEY` и `ANTHROPIC_API_KEY`.
- [ ] Установить `ffmpeg` и `yt-dlp` в систему (или Docker-образ).
- [ ] Поднять Redis (локально через docker либо Upstash/Redis Cloud бесплатный tier).
