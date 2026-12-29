# Деплой — GitHub Pages (бесплатно)

**Онлайн:** https://npodgornyi.github.io/mantis-armory/  
**Репозиторий:** https://github.com/npodgornyi/mantis-armory (public, MIT)  
**Статус:** GitHub Pages, статическая сборка через Actions; HTTPS включён.

## Как устроено

- `.github/workflows/pages.yml` — на каждый push в `main` (и вручную `workflow_dispatch`):
  `npm ci` → `npm run build` → `actions/upload-pages-artifact` → `actions/deploy-pages`.
- В настройках репозитория Pages включён в режиме **GitHub Actions** (`build_type: workflow`).
- `vite.config.js`: `base: './'` — все ассеты относительные, сайт работает на подпути
  `/mantis-armory/`. Аудио в `src/audio.js` резолвится от `document.baseURI`, поэтому
  `audio/score.mp3`, `audio/ambient.mp3`, `audio/ui-click.wav` также корректно грузятся
  из-под подпути. Фавикон и OG-картинка — относительные/абсолютные под этот URL.
- `public/og.jpg` (1200×630) + `twitter:card=summary_large_image` — карточка ссылки в X.
- В сборку идут только `dist/`: ~19–20 МБ статики, без серверной части и внешних сервисов.
- Крупные файлы: `film/mantis-field-film.mp4` 72,4 МиБ (GitHub принял; рекомендованный
  лимит 50 МиБ — только предупреждение, жёсткий лимит 100 МиБ на файл).
  Для будущих версий лучше Git LFS или внешний CDN.

## Проверка продакшена

`node tools/deploy-test.mjs` → `docs/deploy-test.json`, `screenshots/22-live-github-pages-1280.png`,
`screenshots/23-live-film-1280.png`.

- 6/6 PASS: загрузка с подпути, резолв аудио, переключение финиша, запуск фильма со звуком,
  0 ошибок консоли, 0 упавших сетевых запросов.
- `curl -I https://npodgornyi.github.io/mantis-armory/` → `HTTP/2 200`;
  `og.jpg` → `HTTP/2 200`, `content-type: image/jpeg`.
- Workflow runs: `52547326833` — success (34 s) на коммите `465bd0b` (15-секундный тизер без музыки, новый текст); `51818410600` — success (34 s) на `5510d66` (синий лазер); `51805467936` — success (34 s) на `048d1d2`; `51796809652` — success (39 s) на `f5e5e9b` (первый деплой).
- Live-ассеты после деплоя: `og.jpg` → 200 image/jpeg 169 229 B; `audio/teaser-sfx.wav` →
  200 audio/wav 2 880 044 B; `reel-mobile.jpg` → 200 image/jpeg 71 243 B; `audio/score.mp3` → 200 1 921 920 B.
- `docs/deploy-test.json` перезапущен после финального деплоя — **6/6 PASS**, 0 errors / 0 failed requests.
- Локальная проверка подпути (до пуша): `http://localhost:4191/mantis-armory/` —
  `document.baseURI` = `.../mantis-armory/`, `score.src` = `.../mantis-armory/audio/score.mp3`.

## Как передеплоить / форкнуть

```bash
cd mantis-armory
# правки → коммит → push в main
git push origin main
```

Если форкаете под свой аккаунт — обновите в `index.html`:
`og:url`, `og:image`, `twitter:image`, `canonical` (там сейчас `npodgornyi.github.io/mantis-armory/`),
а также URL на финальной карточке тизера/фильма (в `src/film.js`, `tools/record-teaser.mjs`).

## Стоимость

- GitHub Pages: **0 ₽ / $0** (public repo, статический сайт, HTTPS).
- GitHub Actions: бесплатные минуты для public repo (workflow ~40 c на деплой).
- Домен: не нужен; используется `*.github.io`.
