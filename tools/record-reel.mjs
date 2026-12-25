// Records the 32-second 60 fps feature reel for the X/Twitter post.
// Real production build, real pointer gestures, scripted camera/API actions, custom kinetic titles,
// 32 s soundtrack edit (score 0-12 + 28-48), CDP screencast -> 1920x1080 60 fps.
//   node tools/record-reel.mjs
import { launch, URL as ROOT_URL } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, linkSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const ROOT = process.cwd(), CAP = join(ROOT, 'film', '_reel-capture'), FR = join(ROOT, 'film', '_reel-frames');
const FPS = 60, TOTAL = 32 * FPS, DURATION = 32.0;
rmSync(CAP, { recursive: true, force: true }); rmSync(FR, { recursive: true, force: true });
mkdirSync(CAP, { recursive: true }); mkdirSync(FR, { recursive: true });

const MARK = (() => {
  const rows = ['...#........#...', '..##........##..', '..#.#......#.#..', '..#..#....#..#..', '..#...####...#..', '...#..#..#..#...', '....#.####.#....', '....########....', '...#..####..#...', '...#..#..#..#...', '....#.#..#.#....', '.....######.....', '......####......', '.......##.......'];
  const w = rows[0].length, h = rows.length, d = rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
})();

const CSS = `
#reel-ui{--reel-ink:#efeee3;--reel-dim:rgba(239,238,227,.62);--reel-faint:rgba(239,238,227,.38);--reel-accent:var(--accent,#b9f07d);position:fixed;inset:0;z-index:1100;pointer-events:none;font-family:var(--mono,'IBM Plex Mono',monospace);color:var(--reel-ink);user-select:none;overflow:hidden}
#reel-ui i{font-style:normal}
#reel-ui .reel-open{position:fixed;inset:0;z-index:1200;background:#050705;display:flex;flex-direction:column;justify-content:space-between;padding:30px 44px 26px;box-sizing:border-box;transition:opacity .42s ease,visibility 0s .45s;overflow:hidden}
#reel-ui .reel-open.is-out{opacity:0;visibility:hidden}
#reel-ui .reel-open::before{content:'';position:absolute;inset:0;background-image:linear-gradient(rgba(239,238,227,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(239,238,227,.045) 1px,transparent 1px);background-size:36px 36px;-webkit-mask-image:radial-gradient(ellipse at 50% 48%,#000,transparent 72%);mask-image:radial-gradient(ellipse at 50% 48%,#000,transparent 72%)}
#reel-ui .reel-open::after{content:'';position:absolute;inset:0;background:radial-gradient(52% 48% at 50% 47%,color-mix(in srgb,var(--reel-accent) 13%,transparent),transparent 100%)}
#reel-ui .ro-top,#reel-ui .ro-bottom{position:relative;z-index:1;display:flex;justify-content:space-between;gap:16px;font:500 8px/1.4 var(--mono);letter-spacing:.2em;text-transform:uppercase;color:var(--reel-faint)}
#reel-ui .ro-top{padding-bottom:15px;border-bottom:1px solid rgba(239,238,227,.15)}
#reel-ui .ro-bottom{padding-top:15px;border-top:1px solid rgba(239,238,227,.15)}
#reel-ui .ro-core{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center;gap:13px}
#reel-ui .ro-kicker{display:flex;align-items:center;gap:11px;margin:0 0 6px;font:500 9px/1 var(--mono);letter-spacing:.24em;text-transform:uppercase;color:var(--reel-dim)}
#reel-ui .ro-kicker i{width:22px;height:1px;background:var(--reel-accent)}
#reel-ui .ro-mark{color:var(--reel-accent);filter:drop-shadow(0 0 26px color-mix(in srgb,var(--reel-accent) 35%,transparent));margin-top:4px}
#reel-ui .ro-mark svg{display:block;height:74px;width:auto}
#reel-ui .ro-name{font-family:var(--pixel,'Jersey 10',monospace);font-weight:400;font-size:clamp(150px,14vw,260px);line-height:.76;letter-spacing:.01em;color:var(--reel-ink);text-shadow:0 0 90px color-mix(in srgb,var(--reel-accent) 28%,transparent)}
#reel-ui .ro-tag{margin:0;font-family:var(--serif,'Instrument Serif',serif);font-style:italic;font-size:clamp(28px,2.7vw,44px);line-height:1.05;color:var(--reel-ink)}
#reel-ui .ro-meta{margin-top:8px;font:500 8.5px/1.8 var(--mono);letter-spacing:.22em;text-transform:uppercase;color:var(--reel-dim)}
#reel-ui .ro-meta i{color:var(--reel-accent);margin:0 7px}
#reel-ui .ro-rule{width:min(460px,62vw);height:2px;margin-top:16px;background:rgba(239,238,227,.14);position:relative;overflow:hidden}
#reel-ui .ro-rule::after{content:'';position:absolute;left:0;top:0;bottom:0;width:100%;background:var(--reel-accent);transform-origin:left;animation:reelRule 2.1s cubic-bezier(.2,.7,.2,1) both}
@keyframes reelRule{from{transform:scaleX(0)}to{transform:scaleX(1)}}

#reel-ui .reel-head{position:fixed;left:50%;top:84px;transform:translate(-50%,-10px);width:min(1400px,92vw);text-align:center;z-index:1120;opacity:0;transition:opacity .22s ease,transform .34s cubic-bezier(.2,.75,.2,1);text-shadow:0 2px 0 rgba(4,6,4,.35),0 0 36px rgba(4,6,4,.72)}
#reel-ui .reel-head.on{opacity:1;transform:translate(-50%,0)}
#reel-ui .rh-kick{display:flex;align-items:center;justify-content:center;gap:10px;margin:0 0 8px;font:600 9px/1.2 var(--mono);letter-spacing:.25em;text-transform:uppercase;color:var(--reel-accent)}
#reel-ui .rh-kick::before,#reel-ui .rh-kick::after{content:'';width:24px;height:1px;background:var(--reel-accent);opacity:.85}
#reel-ui .rh-title{margin:0;font-family:var(--pixel,'Jersey 10',monospace);font-weight:400;font-size:clamp(58px,6.1vw,116px);line-height:.8;letter-spacing:.01em;color:var(--reel-ink)}
#reel-ui .rh-sub{margin:9px auto 0;max-width:70ch;font-family:var(--serif,'Instrument Serif',serif);font-style:italic;font-size:clamp(20px,1.75vw,31px);line-height:1.1;color:var(--reel-ink)}

#reel-ui .reel-pill{position:fixed;left:50%;bottom:34px;transform:translate(-50%,8px);z-index:1140;display:flex;align-items:center;gap:9px;padding:10px 16px 9px;background:rgba(5,8,5,.86);border:1px solid var(--reel-accent);box-shadow:0 8px 30px rgba(0,0,0,.45),0 0 24px color-mix(in srgb,var(--reel-accent) 20%,transparent);font:600 9px/1 var(--mono);letter-spacing:.17em;text-transform:uppercase;color:var(--reel-ink);opacity:0;transition:opacity .25s,transform .3s cubic-bezier(.2,.75,.2,1);white-space:nowrap}
#reel-ui .reel-pill.on{opacity:1;transform:translate(-50%,0)}

#reel-ui .reel-flash{position:fixed;inset:0;z-index:1130;pointer-events:none;opacity:0;background:radial-gradient(circle at 52% 42%,#fff 0,color-mix(in srgb,var(--reel-accent) 65%,#fff) 35%,transparent 72%);mix-blend-mode:screen}
#reel-ui .reel-fade{position:fixed;inset:0;z-index:1400;background:#050705;opacity:0;transition:opacity .55s ease;pointer-events:none}
#reel-ui .reel-fade.on{opacity:1}

#reel-ui .reel-cursor{position:fixed;left:0;top:0;z-index:1350;width:28px;height:37px;opacity:0;pointer-events:none;transform:translate(-2px,-2px);filter:drop-shadow(0 3px 5px rgba(0,0,0,.65));transition:opacity .12s ease;scale:1}
#reel-ui .reel-cursor.vis{opacity:1}
#reel-ui .reel-cursor.down{scale:.8}
#reel-ui .reel-cursor svg{display:block;width:28px;height:37px}
#reel-ui .reel-ripple{position:fixed;z-index:1340;left:0;top:0;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid var(--reel-accent);border-radius:50%;pointer-events:none;animation:reelRipple .45s ease-out forwards}
@keyframes reelRipple{from{opacity:1;scale:.4}to{opacity:0;scale:3.6}}

#reel-ui .reel-end{position:fixed;inset:0;z-index:1180;display:flex;align-items:center;justify-content:center;gap:60px;padding:56px 76px;box-sizing:border-box;background:radial-gradient(60% 70% at 42% 46%,#101a12 0,#070b08 58%,#040604 100%);opacity:0;visibility:hidden;transition:opacity .45s ease,visibility 0s .45s}
#reel-ui .reel-end.on{opacity:1;visibility:visible;transition-delay:0s}
#reel-ui .reel-end::before{content:'';position:absolute;inset:0;background-image:linear-gradient(rgba(239,238,227,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(239,238,227,.04) 1px,transparent 1px);background-size:38px 38px;-webkit-mask-image:radial-gradient(ellipse at 44% 48%,#000,transparent 76%);mask-image:radial-gradient(ellipse at 44% 48%,#000,transparent 76%)}
#reel-ui .reel-end::after{content:'';position:absolute;inset:0;background:radial-gradient(48% 48% at 38% 44%,color-mix(in srgb,var(--reel-accent) 15%,transparent),transparent 100%);pointer-events:none}
#reel-ui .re-end-left{position:relative;z-index:1;flex:1;max-width:1130px;display:flex;flex-direction:column;align-items:flex-start;text-align:left}
#reel-ui .re-end-right{position:relative;z-index:1;flex:none}
#reel-ui .re-kicker{display:flex;align-items:center;gap:9px;margin:0 0 16px;font:600 9px/1.3 var(--mono);letter-spacing:.24em;text-transform:uppercase;color:var(--reel-accent)}
#reel-ui .re-kicker i{width:20px;height:1px;background:var(--reel-accent)}
#reel-ui .re-mark{color:var(--reel-accent);filter:drop-shadow(0 0 24px color-mix(in srgb,var(--reel-accent) 35%,transparent));margin-bottom:4px}
#reel-ui .re-mark svg{display:block;height:54px;width:auto}
#reel-ui .re-title{margin:6px 0 0;font-family:var(--pixel,'Jersey 10',monospace);font-weight:400;font-size:clamp(150px,15vw,240px);line-height:.76;letter-spacing:.01em;color:var(--reel-ink);text-shadow:0 0 90px color-mix(in srgb,var(--reel-accent) 22%,transparent)}
#reel-ui .re-tag{margin:12px 0 6px;font-family:var(--serif,'Instrument Serif',serif);font-style:italic;font-size:clamp(28px,2.5vw,44px);line-height:1.05;color:var(--reel-ink)}
#reel-ui .re-feats{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:8px 0 22px;font:600 8.5px/1 var(--mono);letter-spacing:.17em;color:var(--reel-dim)}
#reel-ui .re-feats i{color:var(--reel-accent)}
#reel-ui .re-url{display:inline-flex;align-items:center;gap:14px;background:var(--reel-accent);color:#0b0f09;padding:15px 22px 13px;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,12px 100%,0 calc(100% - 12px));margin-bottom:15px}
#reel-ui .re-url span{font:600 8px/1 var(--mono);letter-spacing:.18em;padding:6px 8px 5px;border:1px solid rgba(0,0,0,.35)}
#reel-ui .re-url b{font-family:var(--pixel,'Jersey 10',monospace);font-weight:400;font-size:clamp(27px,2.3vw,40px);line-height:.8;letter-spacing:.02em}
#reel-ui .re-url i{font-size:26px;line-height:1}
#reel-ui .re-meta{font:500 8px/1.8 var(--mono);letter-spacing:.2em;text-transform:uppercase;color:var(--reel-dim)}
#reel-ui .re-credit{margin-top:22px;font:400 7px/1.8 var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--reel-faint)}
#reel-ui .re-phone{width:262px;padding:8px;border:2px solid rgba(239,238,227,.26);border-radius:30px;background:#0c110c;box-shadow:0 34px 90px rgba(0,0,0,.65),0 0 0 1px rgba(0,0,0,.6);transform:rotate(3deg);animation:reelPhone .8s .15s cubic-bezier(.2,.8,.2,1) both}
#reel-ui .re-end.on .re-phone{animation:reelPhone .8s .15s cubic-bezier(.2,.8,.2,1) both}
@keyframes reelPhone{from{opacity:0;transform:translateY(34px) rotate(5deg) scale(.96)}to{opacity:1;transform:rotate(3deg)}}
#reel-ui .re-phone img{display:block;width:100%;height:auto;border-radius:22px}
#reel-ui .re-phone-cap{margin:10px 0 0;text-align:center;font:500 7px/1 var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--reel-faint)}
#reel-ui .re-phone-top{width:64px;height:5px;border-radius:3px;background:#1d251d;margin:2px auto 7px}
`;

const HTML = `
<div id="reel-ui">
  <div class="reel-open" id="reel-open">
    <div class="ro-top"><span>MANTIS FIELD ARMORY</span><span>FEATURE REEL · 00:32</span></div>
    <div class="ro-core">
      <div class="ro-kicker"><i></i>MANTIS FIELD ARMORY<i></i>FEATURE REEL<i></i>2026</div>
      <div class="ro-mark">${MARK}</div>
      <div class="ro-name">MANTIS</div>
      <div class="ro-tag">An interactive 3D pixel-art armory.</div>
      <div class="ro-meta">M-07 MODULAR CARBINE <i>·</i> SIX FINISHES <i>·</i> 61 PARTS <i>·</i> 32 SECONDS</div>
      <div class="ro-rule"></div>
    </div>
    <div class="ro-bottom"><span>DRAG · ZOOM · FIRE · EXPLODE · RECOLOUR</span><span>● LIVE 3D RENDER</span></div>
  </div>

  <div class="reel-head" id="reel-head">
    <div class="rh-kick" id="rh-kick"></div>
    <div class="rh-title" id="rh-title"></div>
    <div class="rh-sub" id="rh-sub"></div>
  </div>

  <div class="reel-pill" id="reel-pill"></div>

  <div class="reel-end" id="reel-end">
    <div class="re-end-left">
      <div class="re-kicker">MANTIS FIELD ARMORY <i>·</i> M-07 MODULAR CARBINE</div>
      <div class="re-mark">${MARK}</div>
      <h2 class="re-title">MANTIS</h2>
      <p class="re-tag">Six finishes. Sixty-one parts. One instinct.</p>
      <div class="re-feats"><span>6 FINISHES</span><i>·</i><span>61 PARTS</span><i>·</i><span>5 MODULES</span><i>·</i><span>4 VIEWS</span><i>·</i><span>48s FILM</span></div>
      <div class="re-url"><span>LIVE NOW</span><b>npodgornyi.github.io/mantis-armory</b><i>→</i></div>
      <div class="re-meta">FREE IN YOUR BROWSER · WEBGPU / WEBGL2 · DESKTOP + MOBILE · SOUND ON</div>
      <div class="re-credit">AFTER @AZYGOD'S MANTIS FILM · ENGINE: DOTTA-EXPERIMENTS (MIT) · 2026</div>
    </div>
    <div class="re-end-right">
      <div class="re-phone"><div class="re-phone-top"></div><img src="__MOBILE__" alt=""></div>
      <div class="re-phone-cap">390×844 · SAME ARMORY</div>
    </div>
  </div>

  <div class="reel-flash" id="reel-flash"></div>
  <div class="reel-fade" id="reel-fade"></div>
  <div class="reel-cursor" id="reel-cursor"><svg viewBox="0 0 18 24" aria-hidden="true"><path d="M2 1L2 20L7 15.5L10.5 23L14 21.5L10.5 14L17 14Z" fill="#f4f2e6" stroke="#0a0d09" stroke-width="1.7" stroke-linejoin="miter"/></svg></div>
</div>`;

const browser = await launch(['--autoplay-policy=no-user-gesture-required']);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(ROOT_URL);
await page.waitForFunction(() => window.mantis?.ready === true, null, { timeout: 180000 });
await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('is-ready'), null, { timeout: 30000 });
await page.waitForTimeout(2600);

// Mute the site's own audio (we mux the 32 s reel score separately) and snap to the hero pose.
await page.evaluate(() => {
  const a = window.__shell.audio;
  if (a.snapshot().pref) a.toggle();
  window.mantis.sound(false);
  window.mantis.theme(0, true);
  window.mantis.loadout(['laser'], true);
  window.mantis.apart(false, true);
  window.mantis.view(0);
});
await page.waitForTimeout(1100);

// inject the reel overlay + in-page timeline driven by the reel audio clock
const setup = await page.evaluate(({ css, html }) => {
  const st = document.createElement('style'); st.id = 'reel-style'; st.textContent = css; document.head.append(st);
  const host = document.createElement('div'); host.id = 'reel-host'; host.innerHTML = html; document.body.append(host);
  const ui = document.getElementById('reel-ui');
  const $ = (id) => document.getElementById(id);
  const open = $('reel-open'), head = $('reel-head'), hk = $('rh-kick'), ht = $('rh-title'), hs = $('rh-sub'), pill = $('reel-pill'), end = $('reel-end'), flashEl = $('reel-flash'), fade = $('reel-fade'), cur = $('reel-cursor');
  const audio = new Audio(new URL('audio/reel-score.wav', document.baseURI).href); audio.preload = 'auto'; audio.volume = 1;
  window.__reelAudio = audio;
  const R = window.__reel = { audio, cx: 960, cy: 520 };
  R.flash = (strength = .11, ms = 260) => { try { flashEl.animate([{ opacity: strength }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }); } catch {} };
  R.setHead = (k, t, s = '') => {
    hk.textContent = k; ht.innerHTML = t; hs.innerHTML = s;
    head.classList.remove('on'); void head.offsetWidth; head.classList.add('on');
    [hk, ht, hs].forEach((el, i) => { try { el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 330, delay: i * 28, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'backwards' }); } catch {} });
  };
  R.setSub = (s) => { hs.innerHTML = s; try { hs.animate([{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }], { duration: 230, easing: 'ease-out' }); } catch {} };
  R.hideHead = () => head.classList.remove('on');
  R.setPill = (t) => { pill.textContent = t; pill.classList.add('on'); };
  R.hidePill = () => pill.classList.remove('on');
  R.cursorShow = () => cur.classList.add('vis');
  R.cursorHide = () => cur.classList.remove('vis');
  addEventListener('pointermove', (e) => { R.cx = e.clientX; R.cy = e.clientY; cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'; cur.classList.add('vis'); }, true);
  addEventListener('pointerdown', (e) => {
    cur.classList.add('down');
    const r = document.createElement('i'); r.className = 'reel-ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; ui.append(r); setTimeout(() => r.remove(), 520);
  }, true);
  addEventListener('pointerup', () => cur.classList.remove('down'), true);

  const TL = [], at = (t, fn) => TL.push([t, fn]);
  const theme = (i) => { try { window.mantis.theme(i, true); } catch {} };
  const fire = () => { try { window.mantis.fire(); } catch {} };
  // pointer theatre (all in-page, driven by the same audio clock)
  R.moveTo = (x, y) => { R.cx = x; R.cy = y; cur.style.left = x + 'px'; cur.style.top = y + 'px'; cur.classList.add('vis'); };
  R.tweenCursor = (x, y, ms = 220) => { cur.classList.add('vis'); const x0 = R.cx, y0 = R.cy, st = performance.now(); const f = (now) => { const k = Math.min(1, (now - st) / Math.max(1, ms)), e = k * k * (3 - 2 * k); R.cx = x0 + (x - x0) * e; R.cy = y0 + (y - y0) * e; cur.style.left = R.cx + 'px'; cur.style.top = R.cy + 'px'; if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  R.cursorToSel = (sel, ms = 220) => { const r = document.querySelector(sel)?.getBoundingClientRect(); if (!r) return; R.tweenCursor(r.x + r.width / 2, r.y + r.height / 2, ms); };
  R.ripple = (x, y) => { const r = document.createElement('i'); r.className = 'reel-ripple'; r.style.left = x + 'px'; r.style.top = y + 'px'; ui.append(r); setTimeout(() => r.remove(), 520); };
  R.press = (sel) => { const el = document.querySelector(sel); if (!el) return; const r = el.getBoundingClientRect(); R.ripple(r.x + r.width / 2, r.y + r.height / 2); cur.classList.add('down'); setTimeout(() => cur.classList.remove('down'), 130); el.click(); };
  R.wheel = (dy) => { try { document.querySelector('canvas.flat').dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaX: 0, clientX: 960, clientY: 500, bubbles: true, cancelable: true })); } catch {} };
  R.scrollManual = (to, ms = 360) => { const el = document.getElementById('manual-scroll'); if (!el) return; const from = el.scrollTop, st = performance.now(); const f = (now) => { const k = Math.min(1, (now - st) / Math.max(1, ms)), e = k * k * (3 - 2 * k); el.scrollTop = from + (to - from) * e; if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  R.orbitDrag = () => {
    const cv = document.querySelector('canvas.flat'); if (!cv) return;
    try { cv.setPointerCapture = () => {}; } catch {}
    const x0 = 1005, y0 = 540, x1 = 1225, y1 = 600;
    R.moveTo(x0, y0); R.ripple(x0, y0); cur.classList.add('down');
    const mk = (type, x, y, buttons = 1) => new PointerEvent(type, { pointerId: 77, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, button: 0, buttons, bubbles: true, cancelable: true });
    cv.dispatchEvent(mk('pointerdown', x0, y0));
    const st = performance.now(), dur = 780;
    const step = (now) => { const k = Math.min(1, (now - st) / dur), e = k * k * (3 - 2 * k); const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e; cv.dispatchEvent(mk('pointermove', x, y)); R.cx = x; R.cy = y; cur.style.left = x + 'px'; cur.style.top = y + 'px'; if (k < 1) requestAnimationFrame(step); else { cv.dispatchEvent(mk('pointerup', x, y, 0)); cur.classList.remove('down'); } };
    requestAnimationFrame(step);
  };

  at(1.82, () => open.classList.add('is-out'));
  at(2.02, () => { R.setHead('MANTIS FIELD ARMORY — M-07', 'REAL-TIME 3D<br>PIXEL ART', 'An interactive armory you can touch.'); R.flash(.1, 300); });
  at(2.08, () => R.orbitDrag());
  at(2.72, () => R.setHead('01 — ORBIT', 'DRAG TO TURN IT.', 'Every pixel stays sharp at every angle.'));
  at(3.42, () => R.setHead('02 — ZOOM', 'SCROLL TO GET CLOSER.', 'Preview the whole instrument.'));
  at(3.46, () => R.wheel(-320));
  at(3.72, () => R.wheel(-240));
  at(4.0, () => { try { window.mantis.view(0); } catch {} });
  at(4.04, () => R.setHead('03 — DISASSEMBLY', '61 PARTS.', 'Every part has a purpose.'));
  at(4.25, () => R.cursorToSel('#act-explode', 250));
  at(4.52, () => R.press('#act-explode'));
  at(5.82, () => R.setHead('03 — ASSEMBLY', 'PUT IT BACK.', 'Toleranced to the hundredth.'));
  at(5.94, () => R.press('#act-explode'));
  at(7.30, () => R.cursorHide());
  at(8.0, () => { theme(0); R.setHead('04 — SIX FINISHES', 'SIX FINISHES.', '01 / MANTIS — VERDANT STANDARD'); R.flash(.13, 260); });
  at(8.5, () => { theme(1); R.setSub('02 / SCORCHED — DESERT ISSUE'); R.flash(.12, 180); });
  at(9.0, () => { theme(2); R.setSub('03 / BLACKOUT — NIGHT OPERATIONS'); R.flash(.12, 180); });
  at(9.5, () => { theme(3); R.setSub('04 / POLAR — ARCTIC ISSUE'); R.flash(.12, 180); });
  at(10.0, () => { theme(4); R.setSub('05 / ORCHID — CHROMATIC SERIES'); R.flash(.12, 180); });
  at(10.5, () => { theme(5); R.setSub('06 / GOLD — COMMANDER\'S EDITION'); R.flash(.12, 180); });
  at(11.0, () => { theme(0); R.setSub('01 / MANTIS — VERDANT STANDARD'); R.flash(.12, 220); });
  at(11.36, () => R.setSub('ONE INSTRUMENT. SIX ANSWERS.'));
  at(12.0, () => R.setHead('05 — LOADOUT', '5 MODULES.', 'Laser · Light · Suppressor · Prism · Drum'));
  at(12.42, () => R.cursorToSel('[data-load="suppressor"]', 210));
  at(12.72, () => R.press('[data-load="suppressor"]'));
  at(12.84, () => R.cursorToSel('[data-load="prism"]', 180));
  at(13.05, () => R.press('[data-load="prism"]'));
  at(13.17, () => R.cursorToSel('[data-load="drum"]', 180));
  at(13.38, () => R.press('[data-load="drum"]'));
  at(13.50, () => R.cursorToSel('[data-load="light"]', 180));
  at(13.71, () => R.press('[data-load="light"]'));
  at(14.17, () => R.cursorHide());
  at(14.25, () => { theme(5); try { window.mantis.loadout(['laser', 'light', 'suppressor', 'prism', 'drum'], true); } catch {} R.setHead('05 — LOADOUT', 'MAKE IT YOURS.', 'Every finish. Every module. Your rules.'); R.flash(.13, 320); });
  at(15.22, () => { try { window.mantis.view(2); } catch {} R.setHead('06 — FIELD TEST', '720 RPM.', '6.8×43 SPC. Zero hesitation.'); });
  at(16.0, () => { fire(); R.setHead('06 — FIELD TEST', 'NO GLINT.', '720 rounds per minute.'); });
  at(16.14, fire); at(16.28, fire);
  at(16.56, () => { try { window.mantis.view(1); } catch {} });
  at(17.0, () => { fire(); R.setHead('06 — FIELD TEST', 'NO TRAIL.', 'Every round leaves a mark.'); });
  at(17.14, fire);
  at(17.56, () => { try { window.mantis.view(0); } catch {} });
  at(18.0, () => { fire(); R.setHead('06 — FIELD TEST', 'NO SECOND CHANCE.', '3.18 kg. Zero excuses.'); });
  at(18.14, fire); at(18.28, fire);
  at(18.56, () => { try { window.mantis.view(3); } catch {} });
  at(19.0, () => { fire(); R.setHead('06 — FIELD TEST', '600 METRES.', 'Unforgiving by design.'); });
  at(19.42, () => { try { window.mantis.view(0); } catch {} });
  at(20.0, () => R.setHead('07 — RELOAD', 'SWAP THE DRUM.', '30 ↔ 60 rounds. Hit R.'));
  at(20.12, () => R.cursorToSel('#act-reload', 220));
  at(20.42, () => R.press('#act-reload'));
  at(20.86, () => R.cursorHide());
  at(21.0, () => R.setHead('08 — CAMERA', '4 VIEWS.', 'Hero · Receiver · Muzzle · Magazine'));
  [21.08, 21.42, 21.76, 22.10].forEach((t, i) => at(t, () => { try { document.querySelector(`[data-view="${(i + 1) % 4}"]`)?.click(); } catch {} }));
  at(22.4, () => R.setHead('09 — FIELD MANUAL', 'EVERY NUMBER.', '12 specs. 6 finishes. 12 keys.'));
  at(22.44, () => R.cursorToSel('#btn-manual', 250));
  at(22.73, () => R.press('#btn-manual'));
  at(22.96, () => R.hideHead());
  at(23.02, () => R.tweenCursor(960, 500, 220));
  at(23.20, () => R.scrollManual(470, 420));
  at(23.52, () => R.scrollManual(880, 360));
  at(23.62, () => R.press('#manual-close'));
  at(23.70, () => R.cursorToSel('#btn-film', 230));
  at(23.94, () => R.press('#btn-film'));
  at(24.04, () => R.cursorHide());
  at(24.02, () => { R.hideHead(); R.setPill('● INCLUDED — A 48-SECOND FIELD FILM'); });
  at(28.0, () => { R.hidePill(); R.hideHead(); try { window.mantis.theme(0, true); window.mantis.loadout(['laser'], true); } catch {} end.classList.add('on'); R.cursorHide(); });
  at(31.42, () => fade.classList.add('on'));

  TL.sort((a, b) => a[0] - b[0]);
  R.duration = 32.0;
  R.start = async () => {
    try { await audio.play(); } catch (e) { console.warn('reel play', e); }
    let next = 0; const t0 = performance.now();
    const tick = () => {
      const t = audio.currentTime || 0;
      while (next < TL.length && t >= TL[next][0]) { try { TL[next][1](); } catch (e) { console.warn('reel tl', e); } next++; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return true;
  };
  return { ok: true, audioReady: audio.readyState };
}, { css: CSS, html: HTML.replace('__MOBILE__', new URL('reel-mobile.jpg', ROOT_URL).href) });

await page.waitForFunction(() => window.__reel?.audio?.readyState >= 3, null, { timeout: 30000 });
console.log('overlay ready; audio readyState', await page.evaluate(() => window.__reel.audio.readyState));

// helpers
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let cur = [960, 520];
async function glide(x, y, ms = 280, steps = 16) {
  const [x0, y0] = cur;
  for (let i = 1; i <= steps; i++) { const t = i / steps; await page.mouse.move(Math.round(x0 + (x - x0) * t), Math.round(y0 + (y - y0) * t)); await sleep(ms / steps); }
  cur = [x, y];
}
async function centerOf(sel) { return page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel); }
async function until(t) {
  if (t <= 0) return;
  try { await page.waitForFunction((tt) => (window.__reelAudio?.currentTime || 0) >= tt, t, { timeout: 65000, polling: 20 }); } catch { console.log('timeline wait timed out at', t); }
}
async function clickAt(p) { await page.mouse.move(p[0], p[1]); await sleep(35); await page.mouse.down(); await sleep(45); await page.mouse.up(); cur = [p[0], p[1]]; }

// CDP screencast
const cdp = await page.context().newCDPSession(page);
const frames = []; let wrote = 0;
cdp.on('Page.screencastFrame', (ev) => {
  const i = frames.length; frames.push({ i, ts: ev.metadata.timestamp });
  try { writeFileSync(join(CAP, `f_${String(i).padStart(5, '0')}.jpg`), Buffer.from(ev.data, 'base64')); wrote++; } catch (e) { console.error('frame write', e.message); }
  cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
const clickEpoch = Date.now() / 1000;
await page.evaluate(() => window.__reel.start());
await page.waitForFunction(() => (window.__reelAudio?.currentTime || 0) > 0.12, null, { timeout: 20000 });
const m1 = await page.evaluate(() => ({ epoch: Date.now() / 1000, ct: window.__reelAudio.currentTime }));
const audioStart = m1.epoch - m1.ct;
console.log('reel audio started; click->audio', (audioStart - clickEpoch).toFixed(3), 's; frames', frames.length);

// Everything in the reel is driven by the in-page audio clock; just let the outro play.
await until(31.96); await sleep(240);

await cdp.send('Page.stopScreencast').catch(() => {});
await sleep(250);
console.log('capture done: frames', frames.length, 'wrote', wrote, 'errors', errs.length, errs.slice(0, 3));

// exact 60 fps timeline
let j = 0, mapped = 0;
for (let i = 0; i < TOTAL; i++) {
  const target = audioStart + i / FPS;
  while (j + 1 < frames.length && frames[j + 1].ts <= target + 0.0005) j++;
  const src = join(CAP, `f_${String(frames[j].i).padStart(5, '0')}.jpg`);
  const dst = join(FR, `f_${String(i).padStart(5, '0')}.jpg`);
  try { linkSync(src, dst); } catch { copyFileSync(src, dst); }
  mapped++;
}
const span = frames.length ? frames[frames.length - 1].ts - frames[0].ts : 0;
const rec = { audioStart, clickEpoch, frames: frames.length, captureSpan: +span.toFixed(3), captureFps: +(frames.length / Math.max(0.01, span)).toFixed(2), mapped, fps: FPS, width: 1920, height: 1080, duration: DURATION, errors: errs, recordedAt: new Date().toISOString() };
writeFileSync(join(ROOT, 'film', 'reel-recording.json'), JSON.stringify(rec, null, 2));

const out = join(ROOT, 'film', 'mantis-armory-reel.mp4');
console.log('encoding', out, '...');
execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error',
  '-framerate', String(FPS), '-i', join(FR, 'f_%05d.jpg'),
  '-i', join(ROOT, 'film', 'reel-score.wav'),
  '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p',
  '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-t', String(DURATION), '-shortest', out], { stdio: 'inherit' });

for (const [t, name] of [[8.85, 'reel-poster-mantis.jpg'], [14.8, 'reel-poster-gold.jpg'], [16.25, 'reel-poster-fire.jpg'], [29.2, 'reel-poster-end.jpg']]) {
  const idx = Math.min(TOTAL - 1, Math.round(t * FPS));
  copyFileSync(join(FR, `f_${String(idx).padStart(5, '0')}.jpg`), join(ROOT, 'film', name));
}
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size,bit_rate:stream=codec_name,width,height,r_frame_rate,avg_frame_rate,channels,sample_rate,bit_rate,pix_fmt', '-of', 'json', out]).toString());
const sha = createHash('sha256').update(readFileSync(out)).digest('hex');
rec.output = { ...probe, sha256: sha, bytes: statSync(out).size };
writeFileSync(join(ROOT, 'film', 'reel-recording.json'), JSON.stringify(rec, null, 2));
console.log('done:', out, (statSync(out).size / 1048576).toFixed(1), 'MB', 'sha256', sha.slice(0, 16));
rmSync(CAP, { recursive: true, force: true }); rmSync(FR, { recursive: true, force: true });
await browser.close();
