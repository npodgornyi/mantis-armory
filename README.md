# MANTIS FIELD ARMORY — M-07

**Полная копия пиксельного оружейного ролика [@azygod](https://x.com/azygod/status/2136104291253244014) — и на порядок больше.**
Не 14,5-секундное видео, а живая 3D-витрина: настоящая геометрия, 61 деталь, шесть финишей,
WebGPU-рендер «hi-bit» пикселями, разборка, стрельба, 48-секундный фильм с оригинальной музыкой
и полевое руководство.

> **Онлайн (GitHub Pages, бесплатно):** **https://npodgornyi.github.io/mantis-armory/**  
> **Локально сейчас:** **http://localhost:4190/** (`vite preview`, production-сборка)  
> **Исходники:** [github.com/npodgornyi/mantis-armory](https://github.com/npodgornyi/mantis-armory) · **Деплой:** [docs/DEPLOY.md](docs/DEPLOY.md)
> **Laser Blue release:** https://laser.fortytwo.network/ · **Цены API:** https://docs.fortytwo.network/docs/pricing
>
> **Фильм:** [`film/mantis-field-film.mp4`](film/mantis-field-film.mp4) — 48 с, 1920×1080, 60 fps, H.264 + AAC 320k.  
> **Тизер для X (60 fps, без музыки):** [`film/mantis-armory-teaser.mp4`](film/mantis-armory-teaser.mp4) — 15 с, 1920×1080, только один финиш MANTIS и звуки выстрелов; [постер](film/teaser-poster-end.jpg) · [контакт-лист](film/teaser-contact-sheet.jpg) · [тексты поста](docs/TWEET.md).  
> **Постер:** [`film/poster-mantis.jpg`](film/poster-mantis.jpg) · **Арт-досье:** [`docs/DESIGN.md`](docs/DESIGN.md) · **Звук:** [`docs/SOUND.md`](docs/SOUND.md) · **QA:** [`docs/QA.md`](docs/QA.md)

![MANTIS — главный экран](screenshots/01-hero-mantis-1920.png)

| SCORCHED | GOLD | ORCHID |
|---|---|---|
| ![SCORCHED](screenshots/02-scorched-1920.png) | ![GOLD](screenshots/06-gold-1920.png) | ![ORCHID](screenshots/05-orchid-1920.png) |

| Разобранный вид (61 деталь) | Выстрел | Field Manual |
|---|---|---|
| ![Exploded](screenshots/07-exploded-1920.png) | ![Fire](screenshots/08-fire-1920.png) | ![Manual](screenshots/09-manual-1920.png) |

---

## Что это

**MANTIS FIELD ARMORY** — фанатская, но полностью самостоятельная переработка ролика
«MANTIS»: тот же финиш-дизайн, те же шесть цветовых тем, та же сборка из разобранного вида,
тот же богомол, лазер, гильзы, барабан и гигантские пиксельные слова на клетчатой бумаге.
Только теперь это не запись, а **работающий в реальном времени 3D-инструмент**, который можно
крутить, разбирать, перекрашивать, настраивать и снимать.

Коротко, что можно сделать за минуту:

1. Потянуть мышью — винтовка повернётся; колесо — приблизит.
2. Нажать `E` — 61 деталь разлетится на орбиты; `E` ещё раз — соберётся.
3. Щёлкнуть по финишам внизу — краска «выгорит» искрами, стена и слово сменятся,
   а сигнатурная сборка приедет сама (призма / подавитель / фонарь / барабан).
4. Пробел или клик — очередь: вспышка, дым, гильзы, отдача, нагрев ствола до короны.
5. `R` — смена магазина. `1–4` — четыре ракурса. `M` — Field Manual. `S` — звук.
6. `F` или **WATCH THE FILM** — 48-секундный живой фильм (та же сцена, тот же рендер,
   та же музыка, что и в приложенном MP4).

---

## Почему это уже не «просто копия», а с отрывом

| Бит оригинала (14,5 с видео) | Что было | Что у нас |
|---|---|---|
| Разобранный вид → сборка | линейная анимация на ~2 с | **61 самостоятельная 3D-группа**; разборка/сборка по `E`/клику; видны внутренности — поршень, пружины, патроны; отдельные искры и доводка деталей; можно крутить в любой момент |
| Шесть финишей | шесть быстрых сцен | **шесть интерактивных тем**: 7-тоновые рампы на материал, «выжигание» старой краски (`spill`), перекраска стены, гигантское слово, акцент UI, лучи/свет и **сигнатурная сборка** у каждого |
| Оружие | спрайт/рендер в ролике | **настоящая 3D-геометрия** в WebGPU + TSL: контуры по depth/normal, тональные рампы, блики и световые пробеги, пыль, лучи, зерно, тень на стене, лазерный луч и пятно фонаря |
| Стрельба | вспышка, гильзы, дым | всё это + отдача, подброс, реальные гильзы, очереди, нагрев ствола, «корона» искр при перегреве, ударная волна, 17 выстрелов в фильме под акценты партитуры |
| Барабан и модули | пара смен силуэта | **5 переключаемых модулей**: `LASER`, `LIGHT`, `SUPP.`, `PRISM`, `DRUM` (+ базовый holo); плавное появление по rail, защёлка, искра; `R` меняет магазин |
| Финал | диагональный коллаж из цветов | финальный **строб-парад всех шести финишей** + титульная карточка + CTA; осознанное отличие, сохранено в `DESIGN.md` |
| Музыка и звук | трек + выстрелы | **оригинальный 48-секундный скор** (120 BPM, D minor, 24 такта, 100 % синтез, −14,0 LUFS, TP −1.2 dBFS), бесшовный эмбиент-луп на 24 с, 4 стингера, SFX движка; выстрелы синхронизированы с `cues.json` |
| Носитель | 14,5 с MP4 | интерактивная витрина + **48 с живой фильм** + записанный **1080p60 MP4** + постер + Field Manual + полное QA-досье |

**Чего не было в оригинале и что появилось:**

- **Свобода камеры и 4 ракурса:** Hero, Receiver, Muzzle, Magazine; орбита, зум, колесо/пинч.
- **Field Manual** (`M`) — 12 строк ТТХ, шесть финишей, 12 горячих клавиш, полевые заметки.
- **Редакционная оболочка:** загрузчик, шесть карточек финишей, OPERATOR, LOADOUT, телеметрия
  (азимут/зум/FPS), подсказки, live-регион, focus states, `prefers-reduced-motion`.
- **Мобильная раскладка** 390×844, `?webgl`-фолбэк, звук только после жеста, сохранение
  выбранного звука.
- **Оригинальная партитура и фильм**, а не тишина/чужой трек.
- **Синий лазер:** по запросу луч, flare, точка на стене и световой ореол перекрашены в электрический синий (`BLUE = [0.22, 0.56, 1.0]`); красной осталась только сетка коллиматора.
- **Воспроизводимая проверка:** `tools/qa.mjs` (49 авто-проверок), `tools/qa-extra.mjs`,
  `tools/film-qa.mjs`, `tools/record-film.mjs`, JSON-отчёты в `docs/`.

---

## Управление

| Действие | Клавиша / жест |
|---|---|
| Орбита | перетаскивание мышью / пальцем |
| Зум | колесо / пинч |
| Выстрел (очередь — удержание) | клик по винтовке / `Space` |
| Разобрать / собрать | `E` (или `D`, или кнопка EXPLODE) |
| Сменить магазин (30 ↔ 60) | `R` |
| Ракурсы | `1` Hero · `2` Receiver · `3` Muzzle · `4` Magazine |
| Сброс вида | `0` |
| Финиши | клик по карточке / `[` `]` / `T` |
| Модули | LASER · LIGHT · SUPP. · PRISM · DRUM в LOADOUT |
| Field Manual | `M` |
| Фильм | `F` / **WATCH THE FILM**; `Esc` — выход |
| Звук | `S` |

---

## Шесть финишей

| № | Финиш | Теглайн | Сигнатурная сборка |
|---|---|---|---|
| 01 | **MANTIS** · Verdant Standard | *The last thing they never see.* | laser |
| 02 | **SCORCHED** · Desert Issue | *Built for the heat that breaks the rest.* | prism + laser |
| 03 | **BLACKOUT** · Night Operations | *No glint. No trail. No second chance.* | suppressor + light |
| 04 | **POLAR** · Arctic Issue | *White out. Never out of place.* | prism + suppressor |
| 05 | **ORCHID** · Chromatic Series | *No two angles. No two answers.* | laser + light, плёночный film-эффект |
| 06 | **GOLD** · Commander's Edition | *Earned, never issued.* | drum + light |

Каждая тема меняет рампы всех материалов, стену, слово, лучи, акцент интерфейса и силуэт.
Полные описания — в `src/content.js`; палитры и сигнатуры — в `src/flat/mantis/themes.js`.

---

## Фильм «MANTIS — A field film in six finishes»

48,000 с · 120 BPM · 24 такта · D minor. Каждый титр ложится на акцент партитуры.
Полный сценарий и таблица таймкодов — в [`docs/DESIGN.md`](docs/DESIGN.md#5-фильм-mantis--a-field-film-in-six-finishes);
карта синхронизации — [`public/audio/cues.json`](public/audio/cues.json).

| Время | Сцена | Титр |
|---|---|---|
| 0–2 | прелюдия, чёрный экран, знак MANTIS | *A field film / in six finishes.* |
| 2–4 | 61 деталь в разобранном виде | **EVERY PART HAS A PURPOSE.** |
| 4–8 | детали собираются | **61 PARTS.** → **ONE INSTINCT.** |
| 8–12 | MANTIS | **MANTIS** — *The last thing they never see.* |
| 12–16 | SCORCHED | **SCORCHED** — *Built for the heat that breaks the rest.* |
| 16–20 | BLACKOUT | **BLACKOUT** — *No glint. No trail. No second chance.* |
| 20–24 | POLAR | **POLAR** — *White out. Never out of place.* |
| 24–28 | ORCHID | **ORCHID** — *No two angles. No two answers.* |
| 28–32 | GOLD, барабан | **GOLD** — *Earned, never issued.* |
| 32–40 | полевая съёмка: Muzzle → Receiver → Hero → Magazine, 17 выстрелов | **NO GLINT.** → **NO TRAIL.** → **NO SECOND CHANCE.** → **600 METRES.** |
| 40–43 | все шесть финишей за 2,6 с | **ALL COLOURS.** / *One instinct.* |
| 43–44 | MANTIS, обратно в Hero | **FIND YOUR FINISH.** |
| 44–48 | финальная карточка, CTA | **MANTIS** / *Find your finish.* |

---

## Под капотом

- **Рендер:** `three@0.188`, `WebGPURenderer` + TSL. `src/flat/mantis/` — сцена:
  `model.js` (геометрия и материалы), `index.js` (движение, состояния, API), `themes.js`
  (6 финишей), `look.js` (тональные рампы, металл, свет), `post.js` (пиксельный пост-пайплайн),
  `glow.js` / `heat.js` / `wave.js` (лазер, свет, нагрев, ударная волна),
  `spill.js` (переход краски), `kit.js` (модули), `sound.js` (SFX).
- **Фон:** `src/flat/stage.js` — «миллиметровка» и гигантское слово: 5×7-растровый алфавит,
  клетки на той же сетке, дизеринг у края, попиксельная плотность.
- **Оболочка:** `src/shell.js` + `shell.css` — вся HUD-логика, состояния, клавиатура,
  фокус, мануал, тосты, загрузчик; `src/content.js` — тексты и ТТХ.
- **Фильм:** `src/film.js` + `film.css` — таймлайн 48 с, титры, переходы, CTA; использует
  только публичный API сцены. Это не видео-файл — фильм собирается на лету из того же рендера.
- **Звук:** `src/audio.js`; `public/audio/` — скор, эмбиент, стингеры, cues; `docs/SOUND.md`.
- **Сцена-API:** `window.mantis` (`theme`, `loadout`, `apart`, `fire`, `burst`, `view`,
  `reset`, `reload`, `sound`, `setPose`, `state` + событие `mantis-change`).
  `window.__flat` — детерминированные хуки для скриншотов и QA (остаются и в production-сборке).
- **Сборка:** Vite 8, статический `dist/`, без бэкенда и внешних сервисов; шрифты локальные
  (`@fontsource`): Jersey 10, IBM Plex Mono, Instrument Serif.

Структура подробнее — в [`docs/DESIGN.md`](docs/DESIGN.md).

---

## Проверка

Полный отчёт — [`docs/QA.md`](docs/QA.md), машинные результаты — `docs/qa-results.json`,
`docs/qa-extra.json`, `docs/film-qa.json`; запись фильма — `film/recording.json`.

- **Функциональный QA (production-сборка, Chrome/WebGPU, 1920×1080):** 49 проверок — загрузка, 6 финишей,
  переключение темы с перекрёстным затуханием стены, сигнатурные LOADOUT, drag-орбита,
  wheel-зум, разборка/сборка, выстрел (гильзы/дым), перезарядка, 4 ракурса, Field Manual,
  запуск/выход фильма, звук, клавиатура, доступные имена кнопок, `aria-live`, отсутствие
  ошибок консоли.
- **Адаптив:** 1440×900, 1280×720, 390×844 — без горизонтального скролла, оружие вписано
  в свободную зону, нижний док и кнопки в пределах экрана.
- **Производительность:** ≈2–5.5 мс на кадр (замер `__flat.time(90)`), 60 fps в телеметрии.
- **Фолбэк:** `/?webgl` — рендер WebGL2, без ошибок; WebGPU по умолчанию.
- **`prefers-reduced-motion`:** `is-calm`, без зерна/пульсаций, спокойный финал фильма.
- **Фильм:** 20 контрольных точек по всем битам, 0 ошибок; полный прогон 48 с.
- **Деплой:** GitHub Pages, HTTPS; [`docs/deploy-test.json`](docs/deploy-test.json) — 6/6 PASS (загрузка, аудио из-под подпути, тема, фильм, 0 ошибок/0 failed requests); workflow ≈ 40 с. См. [docs/DEPLOY.md](docs/DEPLOY.md).
- **Тизер для X (15 с, без музыки):** 15.000 с · 1920×1080 · 60 fps · yuv420p · H.264 + AAC; 829 кадров screencast (53.49 fps) → 900 кадров на 60 fps; только SFX: 11 выстрелов, перезарядка, тиканье деталей, клики (−16.7 LUFS, TP −1.0 dBFS, lag 0, corr 0.9999); один финиш MANTIS, без монтажа всех финишей; 30-кадровый контакт-лист, 4 постера, 0 ошибок.
- **Сборка:** `npm run build` — статический `dist/`; production-превью проверено на 4190.

**Честные ограничения:** проверялось в Chrome (WebGPU + WebGL2); Safari/Firefox с WebGPU
не проверялись. M-07 — вымышленная винтовка; финальный коллаж оригинала заменён
строб-парадом (см. DESIGN). В фильме 17 выстрелов синхронизированы с акцентами партитуры;
в записанном MP4 звучит композиторский скор (SFX движка при записи были отключены, чтобы
не дублировать акценты), а в браузере фильм звучит со всеми SFX сцены.

---

## Деплой

Онлайн-версия: **https://npodgornyi.github.io/mantis-armory/** (GitHub Pages, бесплатно, HTTPS).
Пуш в `main` → GitHub Actions `npm ci && npm run build` → `actions/deploy-pages`; конфиг —
[`.github/workflows/pages.yml`](.github/workflows/pages.yml). Сайт работает на подпути
`/mantis-armory/`: ассеты относительные, аудио резолвится от `document.baseURI`, OG-карточка —
`public/og.jpg`. Проверка: [`docs/deploy-test.json`](docs/deploy-test.json),
[`screenshots/22-live-github-pages-1280.png`](screenshots/22-live-github-pages-1280.png).
Подробности, передеплой и форк — [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Цена в токенах

**187 866 882 токена (≈188M) → $3.57** по текущим ценам Fortytwo API (`fortytwo/laser-blue`):
$0.225/M input, $0.004/M cached input, $0.90/M output. В том числе 8.35M нового ввода,
178.43M чтения из кэша, 1.09M вывода; 446 вызовов, 2 субагента.
95% объёма — cached input, поэтому 188M стоят $3.57, а не $42.
Расчёт и источник — [`docs/PRICING.md`](docs/PRICING.md) · [прайс](https://docs.fortytwo.network/docs/pricing) ·
[Laser Blue release](https://laser.fortytwo.network/).

## Запуск

```bash
cd mantis-armory
npm install
npm run dev            # http://localhost:4190  (Vite, горячая перезагрузка)
npm run build          # статический dist/
npm run preview        # http://localhost:4190  (production-превью)
```

QA и запись:

```bash
npm run qa             # 49 проверок + screenshots/ + docs/qa-results.json
node tools/qa-extra.mjs  # WebGL fallback + prefers-reduced-motion
node tools/film-qa.mjs   # 20 точек по фильму
npm run film           # 48s фильм 1080p60 → film/mantis-field-film.mp4
node tools/record-teaser.mjs  # 15s тизер 1080p60 без музыки → film/mantis-armory-teaser.mp4
node tools/deploy-test.mjs  # smoke-тест живого GitHub Pages
```

Нужен Node 20.19+ и Chrome/Edge с WebGPU (или WebGL2 — `?webgl`). Внешние сети и сервисы
не требуются.

---

## Происхождение и лицензии

- **Референс:** [@azygod — «i made this pixel-art weapon with opus 5.6…»](https://x.com/azygod/status/2136104291253244014)
  (24 декабря 2026), и [скилл @dottermon `dotta-experiments`](https://github.com/aimrdy/dotta-experiments),
  указанный автором в комментариях. Оригинал — 14,5-секундный ролик о винтовке MANTIS.
- **Движок:** `dotta-experiments` (MIT) — `WebGPURenderer`/TSL-подход, пиксельный пост-пайплайн,
  механика `spill`, spring-движения, звуковой скелет. Вся геометрия M-07, шесть финишей,
  тексты, оболочка, фильм, партитура и звук — сделаны для этого проекта.
- **Шрифты:** Jersey 10, IBM Plex Mono, Instrument Serif — SIL Open Font License,
  подключены локально через `@fontsource`.
- **Звук:** 100 % оригинальный синтез (см. `docs/SOUND.md`); сторонних сэмплов и чужих мелодий нет.
- **Оригинальные ассеты ролика** (кадры/спрайты/музыка) в сборку не входят.
  Это неофициальный фанатский трибьют; MANTIS — вымышленная марка.

**Лицензия кода:** MIT — см. [`LICENSE`](LICENSE). Текст наследуется от `dotta-experiments`;
дополнения MANTIS FIELD ARMORY распространяются под той же лицензией.
