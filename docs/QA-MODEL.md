> _Внутренний отчёт инженера сцены (финальный прогон). Часть упомянутых здесь scratch-скриншотов
> из `shots/` удалена при уборке; итоговые снимки — в `screenshots/`, сводка — в `../docs/QA.md`._

# MANTIS M-07 — scene QA (gun-engineer, final)

## Final framing (measured from projected visible vertices, `__flat.bbox()`)
| view | bbox | width | centre |
|---|---|---|---|
| 1920×1080 `__flat.at(4)` | x 425–1577, y 260–835 | 60.0vw | 52.2vw |
| 1440×900 `__flat.at(4)` | x 320–1184, y 241–671 | 60.0vw | 52.2vw |
| 1280×720 live after 1.5 s | x 281–1055, y 172–555 | 60.4vw | 52.2vw |
| 390×844 live after 1.5 s | x 25–379, y 336–512 | 90.6vw | 51.8vw |
| 1920×1080 exploded (`apart(true,true)`) | x 491–1640, y 201–939 | 59.8vw | 55.5vw |

Right edge is 1577/1593 at 1920 (controls start ~1695); 60% wide. Exploded clears the left copy block (x≥491) and right controls.

## Checks (1920×1080, `shots/qa-report.json`)
- drag: pose quaternion changed (`drag.moved = true`); wheel: zoom → 2.41; reset: zoom 1, view −1.
- theme animated MANTIS→SCORCHED: `dyeK=1`, wall texture + word crossfaded (now 2D canvas blend); instant path still works.
- loadout: `['prism','laser']` → holo off/prism on; back to `['holo','laser']`.
- apart API: p 1 / apart true, then 0 / false. E key toggles via `want`; apartP 0.19 → 0.81 after toggle-back.
- fire: shells 0→1; Space: 1→2; reload: `swap=0.057`, charging handle `open=-0.68`; burst(3,.09): shells 0→3.
- sound getter/setter: true→false→true; mantis-change events: 29.
- `__flat.time(90)`: **2.31 ms/frame**.
- Console/page errors: **0** across screenshot, QA, and 1280/390 runs.
- `npm run build`: exit 0.
- `create({chrome:false, keys:false})` on `tools/qa-blank.html`: 0 bars/dots/switch, 1 canvas; Space did not fire (shells 0); theme/apart/view/fire API all worked.

## Files
- Scene: `src/flat/mantis/{model,index,look,themes,kit,post,meta}.js` (`post.js` only exposes a debug `peek()`; no render change).
- Shots: `shots/model-{hero,scorched,blackout,polar,orchid,gold,exploded,fire,closeup}.png`; 1280/390: `model-hero-{1280,390}{,-live}.png`; `model-report.json`; `qa-report.json`.
- Scratch tools: `tools/{final-shots,fit-check,qa-mantis,qa-chrome-off,qa-blank.html,bbox,diag*,probe,mobile-probe}.mjs`.

## API deltas
- `create({still, solo, chrome=true, keys=true})`; chrome=false skips dots/kit/views; keys=false skips keydown/keyup (pointer drag/wheel still work).
- `window.mantis`: `theme(n,instant=false)`, `loadout(ids,instant=false)` (accepts `suppressor`→can, `drum`→mag), `apart(on,instant=false)`, `fire()`, `burst(n=6,gap=.085)`, `view(n)` (snaps if paused), `reset()`, `reload()`, `sound(on?)`, `setPose(az,el,zoom)`, `state()`.
- `state()`: `{ready, theme, themeName, loadout, apart, view, views:['Hero','Receiver','Muzzle','Magazine'], parts:61, az, zoom, sound}`. `loadout` uses UI names and includes `holo` when fitted.
- Events: `mantis-ready` after first frame; `mantis-change` on theme/loadout/apart/sound/view changes.
- `__flat`: `theme(n)` (instant+loadout), `wear(list, open)`, `play(what,t)`, `shot(n,when,after)`, `after(t)`, `hot(k)`, `at(t,pose)`, `time(n)`, `cover(size)`, debug `bbox()`, `peek()`, `wallFix()`, `state()` (adds `dyeK`, `spillWall`, `spillReach`).

## Known weaknesses
- Exploded diagram is dense; a few small pieces overlap large parts (holo/rail, pins) though every one of the 61 groups is in the explode list. Timing is lively and readable at 1920.
- Muzzle/Receiver/Magazine views are deliberate close-ups (some silhouette crops at the view edge); Hero resets the 60vw composition.
- Stock is a stylized skeleton, not a mechanical twin; can is a simple fluted tube; no shell collision physics.
- The live auto-turn means width varies slightly over time (60% at hero, ≤~66% near full side view); hero screenshots use `at(4)`.
