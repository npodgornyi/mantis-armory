# Пост в X / Twitter — один пост, без треда

Медиа: [`film/mantis-armory-teaser.mp4`](../film/mantis-armory-teaser.mp4) — **15 с, 1920×1080, 60 fps, без музыки: только выстрелы и звуки механики**.
Постеры: [`teaser-poster-end.jpg`](../film/teaser-poster-end.jpg), [`hero`](../film/teaser-poster-hero.jpg),
[`explode`](../film/teaser-poster-explode.jpg), [`fire`](../film/teaser-poster-fire.jpg) ·
контакт-лист: [`teaser-contact-sheet.jpg`](../film/teaser-contact-sheet.jpg).

## Вариант A — твой текст после редактуры (X Premium, 356 символов)

```text
i've seen some hype about scene generation and game dev recently, so i decided to experiment and create something with the @fortytwo API.

inspired by @azygod's MANTIS video (https://x.com/azygod/status/2136104291253244014), i rebuilt it as a playable 3D site.
try it: https://npodgornyi.github.io/mantis-armory/

188m tokens ≈ $3.57 at our current prices.
Laser Blue release: https://laser.fortytwo.network/
```

Что поправлено: `have seen` → `i've seen`, `gamedev` → `game dev`, `expiriment` → `experiment`,
`@fortytwo api` → `the @fortytwo API`, `and decided` → `, so i decided`. Смысл и ссылки твои.

**356 символов** — в обычный лимит X (280) не влезает; это вариант для X Premium / long post.

## Вариант B — под обычный лимит, 279/280

```text
i've seen some hype about scene generation and game dev, so i tried the @fortytwo API.

inspired by @azygod's MANTIS video, i rebuilt it as a playable 3D site.
try it: https://npodgornyi.github.io/mantis-armory/

188m tokens ≈ $3.57 at our current prices.
Laser Blue release: https://laser.fortytwo.network/
```

Здесь нет ссылки на исходный твит (но `@azygod` на месте) — иначе 280 не хватает.
Если аккаунт с X Premium, лучше брать вариант A: там и автор, и видео по ссылке.

## Alt-text к видео

> 15-second teaser for MANTIS FIELD ARMORY: a playable 3D pixel-art rifle with a blue laser. The green MANTIS rifle turns, breaks into 61 parts and snaps back together, fires across four camera views, and reloads. No music — only gunshots and mechanical sounds. Ends with: your turn. try it at npodgornyi.github.io/mantis-armory.

## Ссылки внутри поста

- Оригинальное видео: https://x.com/azygod/status/2136104291253244014
- Сайт (try it): https://npodgornyi.github.io/mantis-armory/
- Релиз Laser Blue: https://laser.fortytwo.network/
- Прайс (не в посте): https://docs.fortytwo.network/docs/pricing

## Откуда $3.57

187 866 882 токена (≈188m), 446 вызовов, 2 субагента. По прайсу
[`fortytwo/laser-blue`](https://docs.fortytwo.network/docs/pricing) на 29.12.2026:
8 347 599 input × $0.225/M = $1.878210; 178 429 312 cached input × $0.004/M = $0.713717;
1 089 971 output × $0.90/M = $0.980974. Итого **$3.572901 → $3.57**.
95% объёма — cached input, поэтому 188m стоят $3.57, а не $42.
Подробности — [`PRICING.md`](PRICING.md), [`token-usage.json`](token-usage.json).

## Перед публикацией

- Загрузить именно `film/mantis-armory-teaser.mp4` (21,7 МиБ, 15 с, 1920×1080, 60 fps, H.264/AAC).
- Если у аккаунта нет X Premium — бери вариант B (279/280). С вариантом A X попросит сократить.
- Проверить превью ссылки: `og:image` = `https://npodgornyi.github.io/mantis-armory/og.jpg` (1200×630).
- Ничего не публиковалось автоматически.
