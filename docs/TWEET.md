# Пост в X / Twitter — готовые тексты

Медиа: [`film/mantis-armory-reel.mp4`](../film/mantis-armory-reel.mp4) — **32 с, 1920×1080, 60 fps, звук**.
Ссылка: **https://npodgornyi.github.io/mantis-armory/** (OG-картинка `public/og.jpg` уже в разметке).
Постер: [`film/reel-poster-end.jpg`](../film/reel-poster-end.jpg), [`film/reel-poster-fire.jpg`](../film/reel-poster-fire.jpg),
[`film/reel-poster-mantis.jpg`](../film/reel-poster-mantis.jpg), [`film/reel-poster-gold.jpg`](../film/reel-poster-gold.jpg).

---

## 1. Основной твит (рекомендуемый)

```text
I rebuilt the MANTIS pixel-art weapon film as a playable 3D armory — and then some.

61 parts. 6 finishes. 5 modules. 4 camera views. A 48s film, a 32s reel, an original score.

Live, free, in your browser:
npodgornyi.github.io/mantis-armory

Sound on. 32s ↓
```

_(≈ 237 символов; ссылка отдельной строкой, чтобы X сам подтянул OG-карточку.)_

**Alt-text к видео:**
> 32-секундный обзор MANTIS FIELD ARMORY: разобранная винтовка из 61 детали собирается обратно, шесть цветовых финишей сменяют друг друга, модули (лазер, фонарь, подавитель, призма, барабан) устанавливаются кликами, очередь с гильзами и дымом, перезарядка, четыре ракурса, Field Manual, кадры 48-секундного фильма и финальная карточка с адресом npodgornyi.github.io/mantis-armory.

## 2. Ветка с прайсом в токенах (пин)

```text
Price in tokens for a build like this: 175M all-in.

Actual spend: 151M tokens · 398 model calls · 2 subagents.
Includes: interactive 3D armory + 48s film + 32s reel + original score + QA + free GitHub Pages deploy.

Want one for your product? DM.
```

> «175M all-in» — рекомендуемый прайс; «151M» — фактический объём по логу DSH на момент финализации.
> Разбивка и методика — в [`PRICING.md`](PRICING.md). Если считать только новые input+output без cache-read,
> цифры другие — там же обе метрики. Поправьте цену перед публикацией, если хотите другую маржу.

## 3. Тред: что внутри (по желанию)

```text
What's inside:

— real 3D pixel art in WebGPU, not a video
— 61 individually animated parts
— 6 finishes, each with its own palette, backdrop, giant word + signature loadout
— 5 modules, 4 views, 720 rpm with casings, recoil, smoke and heat
— Field Manual + keyboard shortcuts + mobile layout
— a 48s scored field film and this 32s reel — both cut from the real render
— 60 fps, 49 automated QA checks, 0 console errors

Free. No signup. Sound on.
```

## 4. Ветка с кредами

```text
Original pixel-art MANTIS film: @azygod
x.com/azygod/status/2136104291253244014

Engine/skill that started it: @dottermon's dotta-experiments (MIT)
github.com/aimrdy/dotta-experiments

Geometry, UI, film, score, copy & code for this build: made from scratch for this armory.
```

## 5. Русская версия (если нужна)

```text
Пересобрал пиксельный ролик MANTIS в живую 3D-витрину — и пошёл дальше.

61 деталь. 6 финишей. 5 модулей. 4 ракурса. 48-секундный фильм, 32-секундный рил, оригинальный скор.

Бесплатно, прямо в браузере:
npodgornyi.github.io/mantis-armory

Звук включи. 32с ↓
```

Пин-ответ:

```text
Прайс в токенах за такой заказ: 175M all-in.
Фактический расход: 151M токенов · 398 вызовов модели · 2 субагента.
Внутри: 3D-витрина + 48с фильм + 32с рил + партитура + QA + бесплатный деплой на GitHub Pages.

Нужен такой под ваш продукт — в личку.
```

---

### Перед публикацией

- Загрузить именно `film/mantis-armory-reel.mp4` (53,3 МиБ, 1920×1080, 60 fps, H.264/AAC);
  проверить, что X не пережал звук и `60 fps` (загружать файл, а не GIF).
- Проверить карточку ссылки: https://cards-dev.twitter.com/validator (или любой preview):
  `og:image` = `https://npodgornyi.github.io/mantis-armory/og.jpg`, 1200×630.
- Закрепить ветку с прайсом. Если не хотите публиковать цену — замените `175M` на свою.
- Ничего не публиковалось автоматически: это только заготовки.
