// MANTIS — a 48-second field film in six finishes.
// It is not a video: every frame is the real 3D rifle, driven through the same public API the armory uses.
// The score is 120 BPM, 24 bars; every cut lands on a cue.
import { FINISHES, SIGNATURE_LOADOUT } from './content.js';
import './film.css';

const DURATION = 48;
const pad = (n) => String(n).padStart(2, '0');
const fmt = (t) => `${pad(Math.floor(Math.min(DURATION, Math.max(0, t)) / 60))}:${pad(Math.floor(Math.min(DURATION, Math.max(0, t)) % 60))}`;
const mark = (() => {
  const rows = ['...#........#...', '..##........##..', '..#.#......#.#..', '..#..#....#..#..', '..#...####...#..', '...#..#..#..#...', '....#.####.#....', '....########....', '...#..####..#...', '...#..#..#..#...', '....#.#..#.#....', '.....######.....', '......####......', '.......##.......'];
  const w = rows[0].length, h = rows.length, d = rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
})();

export function createFilm({ getApi, audio, still = false, onEnter, onExit }) {
  let built = false, active = false, ended = false, raf = 0, next = 0, events = [], parts = 47;
  let startedAt = 0, audioSeen = false, fallback = false, lastT = 0, prevFocus = null, leaving = 0;
  let els = null;

  function build() {
    if (built) return; built = true;
    const d = document.createElement('div');
    d.className = 'film';
    d.id = 'film';
    d.hidden = true;
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-modal', 'true');
    d.setAttribute('aria-label', 'MANTIS — a field film in six finishes');
    d.innerHTML = `
      <div class="film-wash" aria-hidden="true"></div>
      <div class="film-flash" id="film-flash" aria-hidden="true"></div>

      <div class="film-prelude" id="film-prelude">
        <p class="fp-kicker"><span>MANTIS FIELD ARMORY</span><i></i><span>PRESENTS</span></p>
        <div class="fp-mark">${mark}</div>
        <h2 class="fp-title">A field film<br><em>in six finishes.</em></h2>
        <p class="fp-sub">M-07 MODULAR CARBINE <i>·</i> 6.8×43 SPC <i>·</i> 48 SECONDS <i>·</i> REAL-TIME PIXELS</p>
        <p class="fp-warn">Contains flashing light and rapid colour shifts.</p>
      </div>

      <header class="film-head">
        <div class="film-brand"><span class="film-mark">${mark}</span><span class="film-brand-words">MANTIS <small>FIELD FILM</small></span></div>
        <div class="film-meta"><span class="fm-live"><i></i> LIVE RENDER</span><span id="film-chapter">PROLOGUE</span></div>
        <button class="film-exit" id="film-exit" type="button">EXIT FILM <kbd>ESC</kbd></button>
      </header>

      <div class="film-card" id="film-card" aria-live="polite">
        <p class="fc-kicker" id="fc-kicker"></p>
        <h2 class="fc-title" id="fc-title"></h2>
        <p class="fc-sub" id="fc-sub"></p>
      </div>

      <div class="film-endcard" id="film-endcard">
        <div class="fe-inner">
          <p class="fe-kicker"><span>MANTIS FIELD ARMORY</span><i></i><span>M-07 MODULAR CARBINE</span></p>
          <span class="fe-mark">${mark}</span>
          <h2 class="fe-title">MANTIS</h2>
          <p class="fe-tag"><em>Find your finish.</em></p>
          <p class="fe-sub">SIX FINISHES · ONE INSTINCT · 6.8×43 SPC</p>
          <div class="fe-actions">
            <button class="fe-cta" id="film-explore" type="button"><span>EXPLORE THE ARMORY</span><svg viewBox="0 0 8 7" width="14" height="12" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 2h4V0h2v1h2v5H6V3H0z"/><path fill="currentColor" d="M2 4h4v2H2z"/></svg></button>
            <button class="fe-replay" id="film-replay" type="button">REPLAY FILM ↻</button>
          </div>
          <p class="fe-credit">A FIELD FILM IN SIX FINISHES · WRITTEN, DRAWN &amp; COMPOSED FOR THIS ARMORY · 2026</p>
        </div>
      </div>

      <footer class="film-foot">
        <span class="film-count"><b id="film-clock">00:00</b> <span>/ ${fmt(DURATION)}</span></span>
        <div class="film-progress" role="progressbar" aria-label="Film progress" aria-valuemin="0" aria-valuemax="48" aria-valuenow="0"><i id="film-progress"></i></div>
        <span class="film-hint"><i></i> M-07 · BUILT TO BE REMEMBERED</span>
      </footer>
    `;
    document.body.appendChild(d);
    els = {
      film: d, prelude: d.querySelector('#film-prelude'), card: d.querySelector('#film-card'),
      kicker: d.querySelector('#fc-kicker'), title: d.querySelector('#fc-title'), sub: d.querySelector('#fc-sub'),
      endcard: d.querySelector('#film-endcard'), chapter: d.querySelector('#film-chapter'),
      exit: d.querySelector('#film-exit'), explore: d.querySelector('#film-explore'), replay: d.querySelector('#film-replay'),
      progress: d.querySelector('#film-progress'), clock: d.querySelector('#film-clock'),
      progressBar: d.querySelector('.film-progress'), flash: d.querySelector('#film-flash'), markEls: [...d.querySelectorAll('.film-parts')],
    };
    els.exit.addEventListener('click', () => exit());
    els.explore.addEventListener('click', () => exit());
    els.replay.addEventListener('click', () => { if (leaving) return; replay(); });
    addEventListener('keydown', (e) => {
      if (!active) return;
      if (e.key === 'Escape') { e.preventDefault(); exit(); return; }
      if (ended && e.key === 'Tab') { // keep the keyboard inside the closing card
        const items = [els.explore, els.replay, els.exit];
        const i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    });
  }

  function call(name, ...args) {
    try { const api = getApi(); return api?.[name]?.(...args); } catch (err) { console.warn('[film]', name, err); return undefined; }
  }
  function accent(i) {
    const f = FINISHES[i] || FINISHES[0];
    const r = document.documentElement.style;
    r.setProperty('--accent', f.accent); r.setProperty('--accent-hi', f.hi); r.setProperty('--accent-deep', f.deep);
  }
  function flash(strength = .11, ms = 260) {
    if (still || !els?.flash) return;
    try { els.flash.animate([{ opacity: strength }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }); } catch { /* noop */ }
  }
  function kick() {
    if (still) return;
    flash(.06, 110);
    const cv = document.querySelector('canvas.flat');
    if (cv) {
      try { cv.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-2px,1px)' }, { transform: 'translate(2px,-1px)' }, { transform: 'translate(0,0)' }], { duration: 115, easing: 'steps(2)' }); } catch { /* noop */ }
    }
  }
  function card({ kicker, title, sub = '', center = false }) {
    if (!els) return;
    els.kicker.textContent = kicker;
    els.title.innerHTML = title;
    els.sub.innerHTML = sub;
    els.card.classList.toggle('is-center', !!center);
    els.card.classList.remove('is-visible');
    void els.card.offsetWidth;
    els.card.classList.add('is-visible');
  }
  function hideCard() { els?.card.classList.remove('is-visible'); }
  function setChapter(text) { if (els) els.chapter.textContent = text; }

  function burst(list, start, count, gap = .086) {
    for (let i = 0; i < count; i++) list.push({ t: start + i * gap, run: () => { call('fire'); kick(); } });
  }

  function buildTimeline() {
    parts = Number(getApi()?.state?.().parts) || 47;
    els.markEls.forEach((n) => { n.textContent = String(parts); });
    const list = [];
    const at = (t, run) => list.push({ t, run });

    at(1.66, () => { els.film.classList.remove('is-prelude'); });
    at(2.0, () => { setChapter('DISASSEMBLY'); card({ kicker: '00 — DISASSEMBLY', title: 'EVERY PART<br>HAS A PURPOSE.', sub: `<em>M-07 modular carbine · <span class="film-parts">${parts}</span> parts · 6.8×43 SPC.</em>` }); });
    at(3.72, hideCard);
    at(4.0, () => { call('apart', false); setChapter('ASSEMBLY'); card({ kicker: '01 — ASSEMBLY', title: `${parts} PARTS.`, sub: '<em>Every one of them earns its place.</em>' }); });
    at(5.25, () => { card({ kicker: '01 — ASSEMBLY', title: 'ONE INSTINCT.', sub: '<em>Toleranced to the hundredth. Built to disappear.</em>' }); });
    at(7.12, hideCard);
    at(7.58, () => { call('loadout', [], true); });
    at(7.86, () => { call('loadout', SIGNATURE_LOADOUT[0]); });

    const themeCard = (i, t) => at(t, () => {
      const f = FINISHES[i];
      setChapter(`FINISH ${pad(i + 1)} / 06`);
      card({ kicker: `FINISH ${pad(i + 1)} / 06 — ${f.kicker}`, title: f.name, sub: `<em>${f.tagline}</em>` });
    });
    themeCard(0, 8.0);
    at(11.3, () => { call('theme', 1); accent(1); });
    themeCard(1, 12.0);
    at(15.3, () => { call('theme', 2); accent(2); });
    themeCard(2, 16.0);
    at(19.3, () => { call('theme', 3); accent(3); });
    themeCard(3, 20.0);
    at(23.3, () => { call('theme', 4); accent(4); });
    themeCard(4, 24.0);
    at(27.3, () => { call('theme', 5); accent(5); });
    themeCard(5, 28.0);

    at(31.44, hideCard);
    at(31.68, () => { call('view', 2); });
    at(32.0, () => { setChapter('FIELD TEST'); flash(.06, 320); card({ kicker: 'FIELD TEST — LIVE ROUNDS', title: 'NO GLINT.', sub: '<em>720 rounds per minute. Hear the silence.</em>' }); });
    burst(list, 32.0, 3, .14);
    burst(list, 33.0, 2, .14);
    at(34.0, () => { call('view', 1); card({ kicker: 'FIELD TEST — LIVE ROUNDS', title: 'NO TRAIL.', sub: '<em>Thirty rounds into a palm, six hundred metres out.</em>' }); });
    burst(list, 34.0, 3, .14);
    burst(list, 35.0, 2, .14);
    at(36.0, () => { call('view', 0); card({ kicker: 'FIELD TEST — LIVE ROUNDS', title: 'NO SECOND CHANCE.', sub: '<em>3.18 kilograms. Zero excuses.</em>' }); });
    burst(list, 36.14, 4, .14);
    at(38.0, () => { call('view', 3); card({ kicker: 'M-07 — FIELD PROVEN', title: '600 METRES.', sub: '<em>3.18 kg · 720 rpm · 6.8×43 SPC. Unforgiving by design.</em>' }); });
    burst(list, 38.16, 3, .14);
    at(39.22, hideCard);
    at(39.66, () => { call('view', 0); call('apart', false, true); });

    // The finale: all six finishes in one breath, then the instrument resolves to MANTIS.
    at(40.0, () => {
      setChapter('THE FINALE');
      card({ kicker: 'THE FINALE', title: 'ALL COLOURS.', sub: '<em>One instinct.</em>', center: true });
      flash(.1, 420);
    });
    const cyc = still ? [0, 5, 0] : [0, 1, 2, 3, 4, 5, 0];
    cyc.forEach((th, i) => {
      const t = 40.0 + i * (still ? .95 : .43);
      at(t, () => { call('theme', th, true); accent(th); flash(.12, 190); });
    });
    at(42.92, () => { call('theme', 0, true); accent(0); setChapter('FIND YOUR FINISH'); card({ kicker: 'SIX FINISHES · ONE INSTRUMENT', title: 'FIND YOUR<br>FINISH.', sub: '<em>The M-07 is the same. The answer is yours.</em>', center: true }); });
    at(44.0, () => endCard());
    list.sort((a, b) => a.t - b.t);
    return list;
  }

  function endCard() {
    ended = true;
    hideCard();
    els.film.classList.add('is-ended');
    els.chapter.textContent = 'END';
    // leave the hero perfectly composed behind the card
    call('apart', false, true); call('view', 0); call('theme', 0, true); accent(0);
    setTimeout(() => { if (active && ended) els.explore.focus({ preventScroll: true }); }, 350);
  }

  function masterTime() {
    if (audio.snapshot().on) {
      const a = audio.filmTime();
      if (a > 0.035) audioSeen = true;
      if (audioSeen) return a;
      if (!fallback && performance.now() - startedAt > 950) fallback = true;
      if (!fallback) return 0;
    }
    return (performance.now() - startedAt) / 1000;
  }

  function loop() {
    if (!active) return;
    const t = Math.max(lastT, masterTime());
    lastT = t;
    while (next < events.length && t >= events[next].t) {
      const ev = events[next++];
      try { ev.run(); } catch (err) { console.warn('[film] event', err); }
    }
    const shown = Math.min(t, DURATION);
    els.progress.style.width = `${Math.min(100, (shown / DURATION) * 100)}%`;
    els.progressBar.setAttribute('aria-valuenow', String(Math.round(shown)));
    els.clock.textContent = fmt(shown);
    raf = requestAnimationFrame(loop);
  }

  function begin() {
    build();
    clearTimeout(leaving); leaving = 0;
    active = true; ended = false; next = 0; lastT = 0; audioSeen = false; fallback = false;
    events = buildTimeline();
    els.film.hidden = false;
    els.film.classList.add('is-on', 'is-prelude');
    els.film.classList.remove('is-ended');
    hideCard();
    els.chapter.textContent = 'PROLOGUE';
    els.progress.style.width = '0%'; els.clock.textContent = '00:00';
    // reset the stage to the exploded MANTIS
    accent(0);
    call('theme', 0, true);
    call('loadout', SIGNATURE_LOADOUT[0], true);
    call('apart', true, true);
    call('view', 0);
    startedAt = performance.now();
    audio.filmStart();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    els.exit.focus({ preventScroll: true });
    // refresh the parts count after the first state reads
    setTimeout(() => { const n = Number(getApi()?.state?.().parts); if (n) { parts = n; els.markEls.forEach((x) => { x.textContent = String(n); }); } }, 80);
  }

  function replay() {
    if (!active) return;
    els.film.classList.remove('is-ended');
    begin();
  }

  function start() {
    if (active) return Promise.resolve();
    build();
    prevFocus = document.activeElement;
    onEnter?.();
    const chrome = document.querySelector('.chrome'); if (chrome) chrome.inert = true;
    begin();
    return Promise.resolve();
  }

  function exit() {
    if (!active) return;
    active = false; ended = false;
    cancelAnimationFrame(raf);
    els.film.classList.remove('is-on', 'is-prelude', 'is-ended');
    els.film.hidden = true;
    hideCard();
    const chrome = document.querySelector('.chrome'); if (chrome) chrome.inert = false;
    audio.filmStop();
    onExit?.();
    try { prevFocus?.focus?.({ preventScroll: true }); } catch { /* noop */ }
  }

  return { get active() { return active; }, get ended() { return ended; }, start, exit, replay };
}
