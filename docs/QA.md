# QA — MANTIS FIELD ARMORY

Итог: **все функциональные проверки пройдены; ошибок консоли и pageerror — 0.**
Сборка `vite build` проверена на production-превью `http://localhost:4190/` (Chromium/Chrome,
Playwright-core, 1920×1080, macOS). Машинные отчёты лежат рядом: `qa-results.json`,
`qa-extra.json`, `film-qa.json`, `prod-smoke.json`, `film/recording.json`.

---

## 1. Что запускалось

| Команда | Что проверяет | Результат |
|---|---|---|
| `npm run qa` (`tools/qa.mjs`) | 49 функциональных, визуальных и адаптивных проверок на production-сборке | **49 / 49 PASS**, 0 ошибок |
| `node tools/qa-extra.mjs` | WebGL2-фолбэк (`?webgl`) и `prefers-reduced-motion` | **PASS**, 0 ошибок |
| `node tools/film-qa.mjs` | 48-секундный фильм по 20 контрольным точкам (реальный сцен-граф) | **20 / 20**, 0 ошибок |
| `node tools/prod-smoke.mjs` | Production-сборка без дев-сервера: загрузка, тема, мануал, фильм, FPS | **7 / 7 PASS** |
| `node tools/backend-check.mjs` | Какой графический backend реально используется | WebGPU по умолчанию; `?webgl` → WebGL2 |
| `npm run build` | Сборка | exit 0, `dist/` ≈ 20 МБ |
| `node tools/record-film.mjs` | Запись 48-секундного фильма 1920×1080/60 fps в MP4 | см. `film/recording.json` |

---

## 2. Функциональный QA — 49 проверок (`docs/qa-results.json`)

Финальный прогон на production-сборке (после `npm run build`, `vite preview` на 4190).

**Загрузка и модель**
- сцена готова (`window.mantis.ready === true`), оболочка показана (`#app.is-ready`);
- старт — **MANTIS**, 61 группа разборки, 4 ракурса (`Hero`, `Receiver`, `Muzzle`, `Magazine`);
- начальный LOADOUT — `holo + laser`;
- ошибок консоли/pageerror за всю сессию — **0**.

**Орбита и зум (реальные события мыши)**
- drag по canvas: азимут `27° → 359°`, `view = -1` (свободный ракурс);
- wheel: `zoom 1 → 1.51`; после `view 0` — снова 1.0; 
- кадр: `__flat.time(90) = 1.98 ms/frame` на финальном production-прогоне (в предыдущих 2.1–5.5 ms;
  разброс — от фоновой нагрузки headless-GPU). Телеметрия интерфейса показывает 60 fps.

**Шесть финишей**
- все 6 переключаются кликом по карточке; проверены `themeName`, заголовок `h1`, активная
  `aria-checked`-карточка, акцент `--accent` и сигнатурный LOADOUT:
  - MANTIS `holo, laser`; SCORCHED `prism, laser`; BLACKOUT `holo, light, suppressor`;
    POLAR `prism, suppressor`; ORCHID `holo, laser, light`; GOLD `holo, light, drum`;
- после каждого перехода `dyeK = 1` и `spillWall = 1` — «выжигание» и кроссфейд стены
  завершены (отдельно проверено, что стена и слово меняются, а не только пушка);
- `[` / `]` переключают финиши с клавиатуры.

**Разборка, модули, стрельба, перезарядка**
- `E`/кнопка EXPLODE → `apart=true`, кнопка становится **ASSEMBLE**; `E` снова → `apart=false`;
- `laser` выключается/включается чипом; `suppressor` появляется и снимается;
- `view 2` (Muzzle) выбран кнопкой, подпись `MUZZLE`, активное состояние;
- выстрел (`__flat.after(0.055)`): `shells=1`, `puffs=16` — гильза и дым на месте;
- `R`: начался swap магазина (`swap=0.16`, анимация пошла), ошибок нет.

**Звук, мануал, фильм, доступность**
- переключатель Sound: `on true → false → true`, `aria-pressed` синхронизирован;
- Field Manual открывается (`hidden=false`, `is-open`, фокус внутри, заголовок «The instrument.»);
  `Esc` закрывает; клик по строке POLAR в мануале переключает финиш и закрывает мануал;
- фильм: `#film` открыт, `is-on`, `.chrome.inert=true`, таймер идёт; `Esc` закрывает,
  `inert=false`, тема возвращается;
- у всех 22 видимых кнопок есть доступные имена; `role=radio`/`aria-checked` у финишей,
  один `h1`, 4 `aria-live`-области, `lang="en"`.

**Адаптив (реальные viewport-переключения)**
- 1440×900 и 1280×720: без горизонтального скролла; сайдбар сжат (146/142 px) и не
  перекрывает ствол; сняты `screenshots/11-hero-1440.png`, `12-hero-1280.png`;
- 390×844: `scrollWidth=390`, `innerWidth=390`; кнопка FILM в экране; нижний док
  `top 731 → bottom 844`; заголовок `top 100`; горизонтального скролла нет;
  снято `13-mobile-390.png`;
- 390×844: Field Manual открывается и вписывается (`390×785`), `Esc` закрывает
  (`13b-mobile-manual.png`).

**Прочее**
- **Лазер — синий:** `BLUE = [0.22, 0.56, 1.0]` для луча, flare, точки/засветки на стене и ореола;
  красной осталась только сетка коллиматора; все скриншоты и оба видео пересняты после перекраски;
- `prefers-reduced-motion`: `matchMedia=true`, `#app.is-calm`, зерно/пульсации отключены;
  фильм запускается, часы идут; 0 ошибок (`docs/qa-extra.json`, `screenshots/15-reduced-motion.png`);
- `?webgl`: контекст **webgl2** (проверено `getContext('webgl2') === true`, `webgpu` отсутствует),
  сцена грузится, 0 ошибок; по умолчанию — **webgpu**
  (`docs/qa-extra.json`, `screenshots/14-webgl-fallback-1280.png`);
- production smoke: 7/7 PASS, 0 ошибок; rAF в основном режиме — **60.2–60.5 fps**
  (`fps-probe` — три замера подряд по 1.8 с; `prod-smoke` — после выхода из фильма);
  телеметрия интерфейса показывает 60 fps.

---

## 3. Кино: 20 контрольных точек (`docs/film-qa.json`)

Фильм смотрелся целиком на production-сборке; время бралось из аудио-часов (`score.currentTime`),
чтобы титры и звук не разъезжались.

| t (аудио) | Состояние сцены | Глава | Титр |
|---|---|---|---|
| 0.59 | MANTIS, apart, view 0 | PROLOGUE | — |
| 2.80 | MANTIS, apart | DISASSEMBLY | EVERY PART HAS A PURPOSE. |
| 4.71 | MANTIS, собран | ASSEMBLY | 61 PARTS. |
| 6.24 | MANTIS, собран | ASSEMBLY | ONE INSTINCT. |
| 8.73 | MANTIS | FINISH 01 / 06 | MANTIS |
| 12.71 | SCORCHED | FINISH 02 / 06 | SCORCHED |
| 16.75 | BLACKOUT | FINISH 03 / 06 | BLACKOUT |
| 20.74 | POLAR | FINISH 04 / 06 | POLAR |
| 24.72 | ORCHID | FINISH 05 / 06 | ORCHID |
| 28.72 | GOLD | FINISH 06 / 06 | GOLD |
| 31.92 | GOLD, view 2 (Muzzle) | FINISH 06 / 06 | GOLD |
| 32.57 | GOLD, view 2, выстрелы | FIELD TEST | NO GLINT. |
| 34.55 | GOLD, view 1 (Receiver) | FIELD TEST | NO TRAIL. |
| 36.55 | GOLD, view 0 (Hero) | FIELD TEST | NO SECOND CHANCE. |
| 38.51 | GOLD, view 3 (Magazine) | FIELD TEST | 600 METRES. |
| 40.82 | SCORCHED (цикл финишей) | THE FINALE | ALL COLOURS. |
| 41.91 | ORCHID (цикл финишей) | THE FINALE | ALL COLOURS. |
| 43.42 | MANTIS | FIND YOUR FINISH | FIND YOUR FINISH. |
| 45.21 | MANTIS, endcard | END | FIND YOUR FINISH. |
| 47.84 | MANTIS, endcard | END | FIND YOUR FINISH. |

Все 20 точек — корректные тема/сцена/глава/титр, **0 ошибок**. После 43.42 глава
обновляется на `FIND YOUR FINISH` (исправлено по итогам первого прогона).
Скриншоты — `screenshots/film-*.png`.

---

## 4. Звук (`docs/SOUND.md`, `public/audio/qa-report.json`)

- `score.wav`: 48.000000 с, 48 kHz / 16-bit / stereo, 2 304 000 сэмплов; **−14.0 LUFS**,
  LRA 6.9–7.1 LU, **true peak −1.2 dBFS**; 0 клипов.
- `score.mp3`: 320 kbps, 48.000 с, −14.0 LUFS, TP −1.1 dBFS.
- Секции: INTRO −23.9 · REVEAL −18.8 · ASSEMBLE −18.2 · MANTIS −13.6 · SCORCHED −13.5 ·
  BLACKOUT −14.5 · POLAR −13.4 · ORCHID −14.0 · GOLD −12.8 · ACTION −13.8 · FINALE −11.5 ·
  OUTRO −18.6 LUFS.
- Акценты выстрелов: 32.0 / 33.0 / 34.0 / 35.0 с (+10.8 / +4.2 / +5.6 / +2.1 дБ).
- Ambient: 24.000 с, −24.0 LUFS, бесшовный (скачок на стыке 0.0019 против медианной
  разницы соседних сэмплов 0.0042).
- 100 % оригинальный синтез, без сторонних сэмплов; лицензия — `docs/SOUND.md`, §9.

---

## 5. Запись фильма (`film/recording.json`)

- **Источник кадров:** CDP `Page.startScreencast` из production-сборки (4190), 1920×1080,
  JPEG q88, реальные таймстемпы. Захвачено **2 801 кадр** за 48.598 с → **57.64 fps**;
  затем раскладка на точную сетку **60 fps × 48.0 с = 2 880 кадров** (повторы соседних
  кадров; реальное движение сэмплировано с 57.64 fps).
- **Аудио:** `public/audio/score.wav` → AAC-LC 320 kbps, 48 kHz, stereo. Проверка
  корреляции декодированной дорожки MP4 с оригинальным WAV: **lag 0 сэмплов**, корреляция
  **0.99938** (оба — 2 304 000 сэмплов ровно).
- **Файл:** `film/mantis-field-film.mp4` — **48.000 с**, 1920×1080, 60 fps, H.264 High
  yuv420p/tv (BT.709), **75 890 151 байт (72.4 МиБ)**, 12.65 Мбит/с; AAC-LC 326 кбит/с;
  `+faststart`; `SHA-256 = f41ef955d412c34f7f9029f5b65447812efe43ff51b347ce015172e94f18925c`.
- **Кадры-проверки:** 10 стоп-кадров из готового MP4 (0.5, 2.8, 8.7, 12.7, 28.7, 32.5,
  40.8, 43.4, 45.2, 47.9 с) — `film/contact-sheet.jpg`; постеры `film/poster-mantis.jpg`,
  `film/poster-gold.jpg`, `film/poster-finale.jpg`.
- Запись запускается `npm run film`; при --keep остаются `_capture/` и `_frames/`.

## 6. Деплой (GitHub Pages, бесплатно)

- **Live:** https://npodgornyi.github.io/mantis-armory/ · **repo:** https://github.com/npodgornyi/mantis-armory
  (public, MIT) · HTTPS включён.
- Workflow [`.github/workflows/pages.yml`](../.github/workflows/pages.yml): push в `main` → `npm ci`
  → `npm run build` → `upload-pages-artifact` → `deploy-pages`; Pages включён в режиме
  `build_type: workflow`. Финальный run `51818410600` — success, 34 с (коммит `5510d66`: синий лазер, 24с рил); `51805467936` — 34 с на `048d1d2`; первый `51796809652` — 39 с. Следующий деплой (тизер + новый текст) — см. `docs/DEPLOY.md`.
- `node tools/deploy-test.mjs` → **6/6 PASS**, `docs/deploy-test.json`,
  `screenshots/22-live-github-pages-1280.png`, `23-live-film-1280.png`:
  загрузка с подпути `/mantis-armory/`, `score.src` и `ambient.src` резолвятся в
  `.../mantis-armory/audio/...`, переключение на SCORCHED + `prism`, фильм играет со звуком
  (`ct=2.56`, `paused=false`), **0** ошибок консоли, **0** упавших сетевых запросов.
- `curl -I` → `HTTP/2 200`; `og.jpg` → `HTTP/2 200`, `image/jpeg`.
- До пуша подпуть проверен локально (`http://localhost:4191/mantis-armory/`): `document.baseURI`
  и все аудио-URL корректны. Это подтверждает, что `base: './'` + `document.baseURI` работают.
- Подробности и передеплой — [`DEPLOY.md`](DEPLOY.md).

## 7. Тизер для X — 15.000 с, 1920×1080, 60 fps, без музыки

Файл: [`../film/mantis-armory-teaser.mp4`](../film/mantis-armory-teaser.mp4) ·
[`../film/teaser-recording.json`](../film/teaser-recording.json) ·
[`../film/teaser-cues.json`](../film/teaser-cues.json) ·
[`../film/teaser-contact-sheet.jpg`](../film/teaser-contact-sheet.jpg) (30 кадров) ·
постеры `teaser-poster-{hero,explode,fire,end}.jpg`.

- **Что изменилось:** 24-секундный рил с музыкой и парадом шести финишей заменён на
  15-секундный тизер. В кадре только **MANTIS** (один финиш); нет монтажа всех финишей,
  Field Manual, фильма и загрузки модулей — всё это осталось на сайте. Музыки нет:
  только SFX. Финальная карточка ведёт на сайт: «your turn. / TRY IT → URL».
- **Формат:** 15.000 с; 1920×1080; **60 fps** CFR; H.264 High, yuv420p, BT.709, CRF16;
  **22 713 597 байт (21.7 МиБ)**, 12.11 Мбит/с; AAC-LC 48 kHz stereo (320k nominal);
  `SHA-256 = f98443e6b5b18af3130b35e82206d2f7375c2e358556cbc455fc21ef569e5ecf`.
- **Захват:** CDP screencast (JPEG q88) — **829 кадров за 15.499 с = 53.49 fps**,
  раскладка на 60 fps × 15 с = **900 кадров**. 0 ошибок консоли/pageerror.
- **Звук:** `teaser-sfx.wav` (15.000 с; **−16.7 LUFS**, TP **−1.0 dBFS**). 11 выстрелов
  (`shot-0..2.ogg`) в 5.10, 5.24, 5.38, 5.95, 6.55, 6.69, 6.83, 7.42, 9.85, 9.99, 10.13 с;
  перезарядка (`back/magOut/magAt/magIn/forth`), тиканье деталей при разборке/сборке,
  shell-гильзы, ui-click. `score.wav` / `reel-score.wav` не использованы.
  Декодированная дорожка MP4 против WAV: **lag 0**, corr **0.9999**.
- **Сценарий (30 контрольных кадров):** 0.15 бренд-карточка; 0.55–1.76 drag + wheel-зум;
  1.82–4.8 EXPLODE → 61 PARTS → сборка; 4.82–7.68 очередь — 8 выстрелов в четырёх
  ракурсах (акценты 5.1 / 5.95 / 6.55 / 7.42); 7.8 RELOAD; 9.12 «MORE ON THE SITE —
  6 FINISHES. 5 MODULES. / 4 views · 48s film · free in your browser»; 9.85 / 9.99 / 10.13
  три финальных выстрела; ~11.1 финальная карточка «MANTIS / your turn. / TRY IT → URL»;
  14.30 fade; 15.0 конец.
- **Финальная карточка:** «your turn.» + «TRY IT → npodgornyi.github.io/mantis-armory» +
  телефон + «original video: @azygod · built with @fortytwo Laser Blue»; видна ~11.1–14.3 с.
- **Проверка:** 30-кадровый contact sheet, 4 постера; отдельно просмотрены кадры 9.78–11.4
  (финальные выстрелы и переход к карточке); audio lag 0; 0 ошибок. Текст поста — `TWEET.md`.
- **Честно:** человеческая прослушка в headless не проводилась; громкость/пики/синхрон
  проверены инструментально (ebur128, корреляция).

## 8. Что осталось / ограничения

- **Браузеры:** проверено в Chrome (WebGPU и WebGL2 через `?webgl`). Safari/Firefox с WebGPU
  не проверялись; WebGL2-фолбэк требует немного больше времени на первый запуск.
- **Железо:** замеры FPS делались в headless Chrome на этой машине; на другом GPU цифры
  могут отличаться.
- **Тач:** drag/зум работают через Pointer Events (pinch предусмотрен движком), но реальный
  touch-девайс не тестировался; адаптив 390×844 проверен в viewport-эмуляции.
- **Разборка:** 61 группа; диаграмма плотная, несколько мелких деталей перекрывают крупные.
- **Ракурсы:** Muzzle/Receiver/Magazine — намеренные крупные планы с обрезкой силуэта.
- **Финал:** диагональный коллаж оригинала заменён строб-парадом шести финишей и финальной
  карточкой (осознанное отличие).
- **Звук:** аудио проверено аналитически (LUFS/peak/cues), человеческая прослушка в headless
  не проводилась; в записанном MP4 — только скор (SFX движка в него не микшировались,
  чтобы не дублировать акценты выстрелов; в браузерном фильме звучат и скор, и SFX).
- **Внешние сервисы:** не используются; всё работает офлайн.
