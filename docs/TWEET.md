# Пост в X / Twitter — один пост, без треда

Медиа: [`film/mantis-armory-reel.mp4`](../film/mantis-armory-reel.mp4) — **24 с, 1920×1080, 60 fps, со звуком**.
Постеры: [`film/reel-poster-end.jpg`](../film/reel-poster-end.jpg), [`fire`](../film/reel-poster-fire.jpg),
[`gold`](../film/reel-poster-gold.jpg), [`mantis`](../film/reel-poster-mantis.jpg).

## Текст поста (рекомендуемый)

```text
kept seeing Opus 5.6 game dev posts, so i tried our api.

inspired by @azygod's MANTIS video (https://x.com/azygod/status/2136104291253244014), i rebuilt it as a playable 3D site.
try it: https://npodgornyi.github.io/mantis-armory/

188m tokens ≈ $3.57 at our current prices.
Laser Blue release: https://laser.fortytwo.network/
```

**275/280 символов по счётчику X** (каждая ссылка = 23; проверено на 29.12.2026).
Всё в одном посте, без треда:

- одна строка про Opus 5.6 → «tried our api»;
- автор и его видео: **@azygod** + ссылка на оригинальный твит;
- «i rebuilt it as a playable 3D site» → **try it** + ссылка на сайт;
- **188m tokens ≈ $3.57 at our current prices**;
- **Laser Blue release** → ссылка на релиз модели.

## Alt-text к видео

> 24-second demo of MANTIS FIELD ARMORY: a playable 3D pixel-art rifle with a blue laser. It turns, comes apart into 61 parts, changes between 6 finishes, fires, reloads, fits attachments, opens a field manual and plays a 48-second film. Ends with the link npodgornyi.github.io/mantis-armory and a phone mockup.

## Откуда $3.57

Ровно 188m не бывает — это округление: **187 866 882 токена** (лог DSH, 446 вызовов, 2 субагента).
По текущему прайсу [`fortytwo/laser-blue`](https://docs.fortytwo.network/docs/pricing) на 29.12.2026:

| | Токенов | Цена / 1M | Стоимость |
|---|---:|---:|---:|
| Input (не кэш) | 8 347 599 | $0.225 | $1.878210 |
| Cached input | 178 429 312 | $0.004 | $0.713717 |
| Output (вкл. reasoning) | 1 089 971 | $0.90 | $0.980974 |
| **Итого** | **187 866 882** | | **$3.572901 → $3.57** |

95% объёма — cached input по $0.004/M; поэтому 188M стоят $3.57, а не $42.
Подробности и исходная разбивка — [`PRICING.md`](PRICING.md), [`token-usage.json`](token-usage.json).

## Ссылки внутри поста

- Оригинальное видео: https://x.com/azygod/status/2136104291253244014
- Сайт (try it): https://npodgornyi.github.io/mantis-armory/
- Релиз Laser Blue: https://laser.fortytwo.network/
- Прайс (не в посте): https://docs.fortytwo.network/docs/pricing

## Перед публикацией

- Загрузить `film/mantis-armory-reel.mp4` (38,6 МиБ, 1920×1080, 60 fps, H.264/AAC).
- Проверить превью ссылки: `og:image` = `https://npodgornyi.github.io/mantis-armory/og.jpg` (1200×630).
- Ничего не публиковалось автоматически.
