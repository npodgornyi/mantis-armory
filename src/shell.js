// The armory around the gun: top bar, finish rail, manual, loader, keyboard and sound.
// The scene exposes window.mantis; the shell drives it, listens to it, and never draws the gun itself.
import { FINISHES, SIGNATURE_LOADOUT, LOADOUT_LABELS, DEFAULT_VIEWS, SPECS, MANUAL } from './content.js';
import { createAudio } from './audio.js';
import { createFilm } from './film.js';

const pad = (n) => String(n).padStart(2, '0');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Pixel icons, written as rows so every one stays on the same square grid as the wall.
const RAW = {
  apart: ['.########....', '.########....', '.............', '....#######..', '.............', '..########...', '..########...', '..###........', '..###...##...', '..###...##...', '.............', '..###........', '..###........'],
  target: ['####.....####', '#...........#', '#...........#', '......#......', '.....###.....', '....##.##....', '.....###.....', '......#......', '#...........#', '#...........#', '####.....####'],
  mag: ['.#######.', '.#######.', '.#.....#.', '.#.###.#.', '.#.....#.', '.#.###.#.', '.#.....#.', '.#.###.#.', '.#.....#.', '.#######.', '#########', '#########'],
  back: ['....#####.#..', '...########..', '..##....###..', '.##....####..', '##...........', '##...........', '##.........##', '##.........##', '.##.......##.', '..##.....##..', '...#######...', '....#####....'],
  inspect: ['...#######...', '..#.......#..', '.#.........#.', '#...#####...#', '#..##...##..#', '#..#..#..#..#', '#..##...##..#', '#...#####...#', '.#.........#.', '..#.......#..', '...#######...'],
  sound: ['......#......', '.....##...#..', '....###....#.', '#######.#..#.', '#######..#.##', '#######..#.##', '#######..#.##', '#######.#..#.', '....###....#.', '.....##...#..', '......#......'],
  close: ['#.....#', '##...##', '.##.##.', '..###..', '.##.##.', '##...##', '#.....#'],
  arrow: ['...#...', '..##...', '.#####.', '#######', '.#####.', '..##...', '...#...'],
};
const ICON = Object.fromEntries(Object.entries(RAW).map(([k, rows]) => {
  const w = Math.max(...rows.map((r) => r.length));
  const d = rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return [k, `<svg viewBox="0 0 ${w} ${rows.length}" width="${w}" height="${rows.length}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`];
}));

const finishButtons = FINISHES.map((f, i) => `
  <button class="finish" type="button" role="radio" aria-checked="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-finish="${i}" style="--c1:${f.swatch};--c2:${f.swatch2}">
    <span class="finish-top"><span class="finish-num">${pad(i + 1)}</span><span class="finish-swatch" aria-hidden="true"></span></span>
    <span class="finish-name">${f.name}</span>
    <span class="finish-kind">${f.kicker}</span>
  </button>`).join('');

const manualFinishes = FINISHES.map((f, i) => `
  <button class="manual-finish" type="button" data-set-theme="${i}" style="--c1:${f.swatch};--c2:${f.swatch2}">
    <span class="manual-swatch" aria-hidden="true"></span>
    <span class="manual-finish-name">${f.name}</span>
    <span class="manual-finish-kicker">${f.kicker}</span>
    <span class="manual-finish-tag"><em>${f.tagline}</em></span>
  </button>`).join('');

const loadoutButtons = Object.entries(LOADOUT_LABELS).map(([id, m]) => `
  <button class="load-chip" type="button" data-load="${id}" aria-pressed="false" title="${m.title}">${m.label}</button>`).join('');

const specRows = SPECS.map(([k, v]) => `<div class="spec-row"><dt>${k}</dt><dd>${v}</dd></div>`).join('');

const controls = [
  ['DRAG', 'Orbit the rifle'],
  ['SCROLL', 'Zoom in / out'],
  ['CLICK · SPACE', 'Fire — hold for auto'],
  ['E', 'Explode / assemble'],
  ['R', 'Change magazine'],
  ['1 — 4', 'Switch camera view'],
  ['0', 'Reset view'],
  ['[ · ]', 'Previous / next finish'],
  ['F', 'Play the field film'],
  ['S', 'Sound on / off'],
  ['M', 'This field manual'],
  ['ESC', 'Close / leave'],
];
const controlRows = controls.map(([k, v]) => `<div class="control-row"><kbd>${k}</kbd><span>${v}</span></div>`).join('');

const manualNotes = MANUAL.notes.map(([n, title, body]) => `
  <div class="manual-note"><span class="manual-note-no">${n}</span><div><b>${title}</b><p>${body}</p></div></div>`).join('');

const loaderLines = ['FORGING THE M-07', 'MILLING THE HANDGUARD', 'CUTTING THE M-LOK SLOTS', 'ALIGNING THE OPTICS', 'THREADING THE MUZZLE', 'LOADING SIX FINISHES'];

export function mountShell({ still = false } = {}) {
  const host = document.getElementById('app') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'app' });
  host.dataset.ready = 'false';
  host.dataset.theme = '0';

  const audio = createAudio();
  let api = null, ready = false, attached = false, manualOpen = false, film = null, saved = null;
  let state = { theme: 0, apart: false, view: 0, loadout: [], views: [...DEFAULT_VIEWS], parts: null, az: null, zoom: null };
  let manualReturnFocus = null;
  let toastTimer = 0, pollTimer = 0;
  let loaderPct = 0, loaderStart = performance.now(), loaderDone = false;

  host.innerHTML = `
    <div class="atmo" aria-hidden="true"><i class="atmo-left"></i><i class="atmo-bottom"></i><i class="atmo-top"></i></div>
    <div class="grain" aria-hidden="true"></div>
    <div class="scanlines" aria-hidden="true"></div>

    <div class="chrome">
      <header class="topbar">
        <div class="brand" aria-label="Mantis Field Armory — M-07">
          <span class="brand-mark" aria-hidden="true">${markSVG()}</span>
          <span class="brand-words"><span class="brand-name">MANTIS</span><span class="brand-sub">FIELD ARMORY</span></span>
        </div>
        <div class="topbar-meta" aria-hidden="true">
          <span class="live-dot"></span><span>M-07</span><i>/</i><span>MODULAR CARBINE</span><i>/</i><span>6.8×43 SPC</span>
        </div>
        <nav class="topbar-actions" aria-label="Armory">
          <button class="tb-btn tb-manual" id="btn-manual" type="button" aria-haspopup="dialog" title="Field manual (M)">
            <span class="tb-ico">${ICON.inspect}</span><span class="tb-label">FIELD MANUAL</span><span class="tb-key">M</span>
          </button>
          <button class="tb-btn tb-sound" id="btn-sound" type="button" aria-pressed="false" title="Sound (S)" data-sound-toggle>
            <span class="tb-ico">${ICON.sound}</span><span class="tb-label">SOUND</span><span class="sound-led" aria-hidden="true"></span><span class="tb-key">S</span>
          </button>
          <button class="tb-btn tb-film" id="btn-film" type="button" title="Play the field film (F)">
            <span class="tb-ico tb-play" aria-hidden="true"><svg viewBox="0 0 8 10" width="8" height="10" shape-rendering="crispEdges"><path fill="currentColor" d="M0 0h2v10H0zM2 1h2v8H2zM4 2h2v6H4zM6 3h2v4H6z"/></svg></span>
            <span class="tb-label"><span class="tb-long">WATCH THE </span>FILM</span><span class="tb-key">F</span>
          </button>
        </nav>
      </header>

      <section class="hero-copy" aria-labelledby="hero-title">
        <p class="eyebrow"><span class="eb-num" id="hero-index">01</span><span class="eb-rule" aria-hidden="true"></span><span class="eb-kicker" id="hero-kicker">VERDANT STANDARD</span><span class="eb-of">/ 06</span></p>
        <h1 class="hero-title" id="hero-title">MANTIS</h1>
        <p class="hero-tagline" id="hero-tagline"><em>${FINISHES[0].tagline}</em></p>
        <p class="hero-desc" id="hero-desc">${FINISHES[0].desc}</p>
      </section>

      <dl class="hero-stats" aria-label="Specifications">
        <div><dt>OVERALL</dt><dd>840<small>mm</small></dd></div>
        <div><dt>DRY MASS</dt><dd>3.18<small>kg</small></dd></div>
        <div><dt>CYCLIC</dt><dd>720<small>rpm</small></dd></div>
      </dl>

      <aside class="side-actions" aria-label="Weapon controls">
        <div class="side-cap"><span>OPERATOR</span><i></i></div>
        <button class="tool" id="act-explode" type="button" aria-pressed="false" title="Explode or assemble (E)">
          <span class="tool-ico">${ICON.apart}</span><span class="tool-label">EXPLODE</span><kbd>E</kbd>
        </button>
        <button class="tool" id="act-fire" type="button" title="Fire (Space)">
          <span class="tool-ico">${ICON.target}</span><span class="tool-label">FIRE</span><kbd>SPACE</kbd>
        </button>
        <button class="tool" id="act-reload" type="button" title="Change magazine (R)">
          <span class="tool-ico">${ICON.mag}</span><span class="tool-label">RELOAD</span><kbd>R</kbd>
        </button>
        <button class="tool" id="act-reset" type="button" title="Reset view (0)">
          <span class="tool-ico">${ICON.back}</span><span class="tool-label">RESET</span><kbd>0</kbd>
        </button>
        <div class="side-cap side-cap-sub"><span>VIEW</span><i></i><small id="view-name">HERO</small></div>
        <div class="views" id="views" role="group" aria-label="Camera views"></div>
        <div class="side-cap side-cap-sub"><span>LOADOUT</span><i></i><small>TUNE</small></div>
        <div class="loadout" id="loadout" role="group" aria-label="Attachments">${loadoutButtons}</div>
      </aside>

      <div class="orbit-hint" aria-hidden="true">
        <span><b>DRAG</b> ORBIT</span><i></i><span><b>SCROLL</b> ZOOM</span><i></i><span><b>CLICK</b> FIRE</span>
      </div>

      <footer class="bottombar">
        <div class="finish-dock">
          <div class="finish-head">
            <span class="finish-cap">SELECT FINISH</span>
            <span class="finish-count"><b id="finish-now">01</b> <span>/ 06</span></span>
            <span class="finish-keys" aria-hidden="true"><kbd>[</kbd><kbd>]</kbd></span>
          </div>
          <div class="finishes" id="finishes" role="radiogroup" aria-label="Finish">${finishButtons}</div>
        </div>
        <div class="telemetry" aria-hidden="true">
          <div class="tel-item"><span>AZIMUTH</span><b id="tel-az">014°</b></div>
          <div class="tel-item"><span>ZOOM</span><b id="tel-zoom">1.00×</b></div>
          <div class="tel-item"><span>FRAME</span><b id="tel-fps">60</b></div>
          <div class="tel-live"><i></i>LIVE</div>
        </div>
      </footer>

      <div class="toast" id="toast" role="status" aria-live="polite"></div>
      <div class="sr-only" id="live" aria-live="polite"></div>
    </div>

    <div class="loader" id="loader" aria-live="polite">
      <div class="loader-top"><span>MANTIS FIELD ARMORY</span><span>EST. 2026</span><span>M-07 / MODULAR CARBINE</span></div>
      <div class="loader-core">
        <span class="loader-mark" aria-hidden="true">${markSVG()}</span>
        <div class="loader-name">MANTIS</div>
        <div class="loader-tag"><em>For the half-second before anything happens.</em></div>
        <div class="loader-bar"><i id="ld-bar"></i></div>
        <div class="loader-status"><span id="ld-msg">FORGING THE M-07</span><span><b id="ld-pct">00</b>%</span></div>
      </div>
      <div class="loader-bottom"><span>6.8×43 SPC</span><span>REAL-TIME 3D PIXEL ART</span><span>SN 0026</span></div>
    </div>

    <div class="manual" id="manual" role="dialog" aria-modal="true" aria-labelledby="manual-title" hidden>
      <div class="manual-veil" data-close-manual></div>
      <article class="manual-sheet" tabindex="-1">
        <header class="manual-top">
          <div class="manual-brand">${markSVG()}<span>MANTIS <small>FIELD MANUAL</small></span></div>
          <button class="manual-close" id="manual-close" type="button" aria-label="Close field manual">${ICON.close}</button>
        </header>
        <div class="manual-scroll" id="manual-scroll">
          <section class="manual-hero">
            <p class="eyebrow"><span class="eb-rule" aria-hidden="true"></span><span class="eb-kicker">${MANUAL.eyebrow}</span></p>
            <h2 id="manual-title">The <em>instrument.</em></h2>
            <p class="manual-lede">${MANUAL.lede}</p>
          </section>
          <div class="manual-grid">
            <section class="manual-section">
              <h3><span>01</span> SPECIFICATION</h3>
              <dl class="spec-list">${specRows}</dl>
            </section>
            <section class="manual-section">
              <h3><span>02</span> THE FINISHES</h3>
              <div class="manual-finishes">${manualFinishes}</div>
              <p class="manual-body">${MANUAL.body}</p>
            </section>
            <section class="manual-section">
              <h3><span>03</span> OPERATION</h3>
              <div class="control-list">${controlRows}</div>
            </section>
            <section class="manual-section">
              <h3><span>04</span> FIELD NOTES</h3>
              <div class="manual-notes">${manualNotes}</div>
            </section>
          </div>
          <footer class="manual-foot">
            <p>${MANUAL.disclaimer}<br><span class="manual-credit">${MANUAL.credit}</span></p>
            <span>MANTIS FIELD ARMORY · M-07 · REV. 04</span>
          </footer>
        </div>
      </article>
    </div>
  `;

  function markSVG() {
    // A mantis head cut in square pixels: two antennae, a shield of a face, two cut-out eyes.
    const rows = [
      '...#........#...',
      '..##........##..',
      '..#.#......#.#..',
      '..#..#....#..#..',
      '..#...####...#..',
      '...#..#..#..#...',
      '....#.####.#....',
      '....########....',
      '...#..####..#...',
      '...#..#..#..#...',
      '....#.#..#.#....',
      '.....######.....',
      '......####......',
      '.......##.......',
    ];
    const w = rows[0].length, h = rows.length;
    const d = rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges"><path fill="currentColor" d="${d}"/></svg>`;
  }

  // ---------------------------------------------------------------- refs
  const el = {
    loader: $('#loader'), ldBar: $('#ld-bar'), ldPct: $('#ld-pct'), ldMsg: $('#ld-msg'),
    heroCopy: $('.hero-copy'), heroIndex: $('#hero-index'), heroKicker: $('#hero-kicker'), heroTitle: $('#hero-title'), heroTag: $('#hero-tagline'), heroDesc: $('#hero-desc'),
    finishes: $('#finishes'), finishNow: $('#finish-now'), loadout: $('#loadout'), views: $('#views'),
    btnExplode: $('#act-explode'), btnFire: $('#act-fire'), btnReload: $('#act-reload'), btnReset: $('#act-reset'),
    btnManual: $('#btn-manual'), btnSound: $('#btn-sound'), btnFilm: $('#btn-film'),
    manual: $('#manual'), manualSheet: $('.manual-sheet'), manualClose: $('#manual-close'), manualScroll: $('#manual-scroll'),
    toast: $('#toast'), live: $('#live'), telAz: $('#tel-az'), telZoom: $('#tel-zoom'), telFps: $('#tel-fps'),
    app: host,
  };

  // ---------------------------------------------------------------- little helpers
  function announce(text) { el.live.textContent = ''; requestAnimationFrame(() => { el.live.textContent = text; }); }
  function toast(text, ms = 1500) {
    el.toast.textContent = text; el.toast.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.remove('is-on'), ms);
  }
  function setAudioUI(s) {
    el.btnSound.classList.toggle('is-on', !!s.on);
    el.btnSound.setAttribute('aria-pressed', String(!!s.on));
    el.btnSound.setAttribute('aria-label', s.on ? 'Sound on' : 'Sound off');
  }
  let introDone = false;

  // ---------------------------------------------------------------- loader
  function loaderTick(now) {
    if (loaderDone) return;
    const elapsed = now - loaderStart;
    loaderPct = Math.max(loaderPct, Math.min(94, Math.round(100 * (1 - Math.exp(-elapsed / 3300)))));
    el.ldBar.style.width = `${loaderPct}%`;
    el.ldPct.textContent = pad(loaderPct);
    el.ldMsg.textContent = loaderLines[Math.min(loaderLines.length - 1, Math.floor((loaderPct / 94) * loaderLines.length))];
    requestAnimationFrame(loaderTick);
  }
  requestAnimationFrame(loaderTick);

  function finishLoader() {
    if (loaderDone) return;
    loaderDone = true;
    loaderPct = 100;
    el.ldBar.style.width = '100%'; el.ldPct.textContent = '100'; el.ldMsg.textContent = 'READY';
    setTimeout(() => {
      el.loader.classList.add('is-done');
      el.app.dataset.ready = 'true';
      el.app.classList.add('is-ready');
      setTimeout(() => { el.loader.setAttribute('aria-hidden', 'true'); }, 900);
      ready = true;
    }, 380);
  }
  function fail(message) {
    loaderDone = true;
    el.loader.classList.add('is-error');
    el.ldMsg.textContent = 'UNABLE TO ARM';
    el.ldBar.style.width = '100%'; el.ldBar.style.background = '#ff665b';
    el.ldPct.textContent = '!!';
    let note = el.loader.querySelector('.loader-error');
    if (!note) { note = document.createElement('p'); note.className = 'loader-error'; el.loader.querySelector('.loader-core').append(note); }
    note.textContent = message || 'The graphics device did not wake up. Try Chrome or Edge with hardware acceleration, or reload.';
    console.error('[Mantis Armory]', message || 'scene failed to start');
  }

  // ---------------------------------------------------------------- theme / copy
  function paintTheme(i, { animate = true } = {}) {
    const f = FINISHES[i] || FINISHES[0];
    host.dataset.theme = String(i);
    document.documentElement.style.setProperty('--accent', f.accent);
    document.documentElement.style.setProperty('--accent-hi', f.hi);
    document.documentElement.style.setProperty('--accent-deep', f.deep);

    el.heroIndex.textContent = pad(i + 1);
    el.heroKicker.textContent = f.kicker;
    el.heroTitle.textContent = f.name;
    el.heroTag.innerHTML = `<em>${f.tagline}</em>`;
    el.heroDesc.textContent = f.desc;
    el.finishNow.textContent = pad(i + 1);

    $$('.finish', el.finishes).forEach((b, n) => {
      const on = n === i;
      b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
    });
    $$('.manual-finish').forEach((b, n) => { b.classList.toggle('is-current', n === i); b.setAttribute('aria-current', n === i ? 'true' : 'false'); });

    if (animate && !still) {
      const parts = [el.heroIndex, el.heroKicker, el.heroTitle, el.heroTag, el.heroDesc];
      parts.forEach((p, n) => {
        try { p.animate([{ opacity: 0, transform: 'translateY(9px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 430, delay: n * 38, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'backwards' }); } catch { /* older browser */ }
      });
      try { el.heroCopy.animate([{ filter: 'brightness(1.35)' }, { filter: 'brightness(1)' }], { duration: 520, easing: 'ease-out' }); } catch { /* noop */ }
    }
    announce(`Finish ${i + 1} of 6: ${f.name}. ${f.kicker}. ${f.tagline}`);
  }

  function changeTheme(i, { apply = true, instant = false } = {}) {
    i = Math.max(0, Math.min(FINISHES.length - 1, +i || 0));
    const changed = i !== state.theme;
    state.theme = i;
    paintTheme(i, { animate: changed });
    if (apply) {
      // signature loadout is applied by the scene's theme(); reflect it at once, sync() will confirm
      state.loadout = [...(SIGNATURE_LOADOUT[i] || [])];
      paintLoadout();
      try { api?.theme?.(i, instant); } catch (e) { console.warn(e); }
      if (api?.state) syncFromApi();
    }
  }

  function cycleTheme(d) {
    const next = (state.theme + d + FINISHES.length) % FINISHES.length;
    changeTheme(next);
  }

  function paintLoadout() {
    const on = new Set(state.loadout || []);
    $$('.load-chip', el.loadout).forEach((b) => {
      const active = on.has(b.dataset.load);
      b.setAttribute('aria-pressed', String(active));
      b.classList.toggle('is-on', active);
    });
  }

  function changeLoadout(next) {
    state.loadout = [...new Set(next)];
    paintLoadout();
    try { api?.loadout?.(state.loadout); } catch (e) { console.warn(e); }
  }
  function toggleLoadout(id) {
    const s = new Set(state.loadout || []);
    if (s.has(id)) s.delete(id); else s.add(id);
    changeLoadout([...s]);
    const m = LOADOUT_LABELS[id]; if (m) toast(`${m.title.toUpperCase()} ${s.has(id) ? 'ON' : 'OFF'}`, 1100);
  }

  // ---------------------------------------------------------------- views
  function paintViews() {
    const views = (state.views && state.views.length ? state.views : DEFAULT_VIEWS).slice(0, 4);
    if (state.view >= views.length) state.view = 0;
    el.views.innerHTML = views.map((name, i) => `<button type="button" class="view-btn" data-view="${i}" aria-pressed="${i === state.view}" aria-label="${name} view (${i + 1})" title="${name} (${i + 1})"><span>${pad(i + 1)}</span></button>`).join('');
    const vn = $('#view-name'); if (vn) vn.textContent = state.view < 0 ? 'AUTO' : String(views[state.view] || 'HERO').toUpperCase();
  }
  function changeView(i) {
    i = Math.max(0, Math.min(3, +i || 0));
    state.view = i;
    paintViews();
    try { api?.view?.(i); } catch (e) { console.warn(e); }
    const name = (state.views || DEFAULT_VIEWS)[i] || DEFAULT_VIEWS[i];
    announce(`View: ${name}.`);
  }
  function resetView() {
    state.view = 0; state.apart = false;
    paintViews(); paintApart();
    try { api?.reset?.(); } catch (e) { console.warn(e); }
    toast('VIEW RESET', 1100);
  }
  function paintApart() {
    host.classList.toggle('is-apart', !!state.apart);
    el.btnExplode.setAttribute('aria-pressed', String(!!state.apart));
    el.btnExplode.classList.toggle('is-on', !!state.apart);
    el.btnExplode.querySelector('.tool-label').textContent = state.apart ? 'ASSEMBLE' : 'EXPLODE';
  }
  function toggleApart(force) {
    const on = force === undefined ? !state.apart : !!force;
    state.apart = on; paintApart();
    try { api?.apart?.(on); } catch (e) { console.warn(e); }
    toast(on ? 'EXPLODED VIEW' : 'ASSEMBLY COMPLETE', 1200);
    announce(on ? 'Exploded view.' : 'Assembled.');
  }
  function fire() { try { api?.fire?.(); } catch (e) { console.warn(e); } }
  function reload() { try { api?.reload?.(); } catch (e) { console.warn(e); } toast('CHANGING MAGAZINE', 1000); }
  function resetAll() {
    state.apart = false; state.view = 0; paintApart(); paintViews();
    try { api?.reset?.(); } catch (e) { console.warn(e); }
  }

  // ---------------------------------------------------------------- manual
  const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
  function openManual() {
    if (manualOpen || !attached) return;
    manualOpen = true; manualReturnFocus = document.activeElement;
    el.manualScroll.scrollTop = 0; // always open the field manual at its title
    el.manual.hidden = false;
    requestAnimationFrame(() => el.manual.classList.add('is-open'));
    host.classList.add('is-manual');
    const focus = el.manual.querySelector('.manual-finish.is-current') || el.manualClose;
    setTimeout(() => (focus || el.manualSheet).focus?.(), 60);
    announce('Field manual opened.');
  }
  function closeManual() {
    if (!manualOpen) return;
    manualOpen = false;
    el.manual.classList.remove('is-open');
    host.classList.remove('is-manual');
    setTimeout(() => { if (!manualOpen) el.manual.hidden = true; }, 260);
    if (manualReturnFocus?.focus) manualReturnFocus.focus();
    announce('Field manual closed.');
  }
  function trapFocus(e) {
    if (!manualOpen || e.key !== 'Tab') return;
    const items = $$(FOCUSABLE, el.manual).filter((b) => b.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === el.manualSheet)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // ---------------------------------------------------------------- film
  function ensureFilm() {
    if (film) return film;
    film = createFilm({
      getApi: () => api,
      audio,
      still,
      getSoundOn: () => audio.snapshot().on,
      onEnter: () => {
        saved = { theme: state.theme, loadout: [...(state.loadout || [])], apart: !!state.apart, view: state.view };
        host.classList.add('is-filming');
        el.manual.hidden = true; manualOpen = false; host.classList.remove('is-manual');
        announce('The MANTIS field film has started.');
      },
      onExit: () => {
        host.classList.remove('is-filming');
        const s = saved || { theme: 0, loadout: SIGNATURE_LOADOUT[0], apart: false, view: 0 };
        state.theme = s.theme; state.view = s.view; state.apart = s.apart; state.loadout = [...s.loadout];
        paintTheme(s.theme, { animate: false }); paintViews(); paintApart(); paintLoadout();
        try { api?.theme?.(s.theme, true); api?.loadout?.(s.loadout, true); api?.apart?.(s.apart, true); api?.view?.(s.view); } catch (e) { console.warn(e); }
        syncFromApi();
        announce('Back in the armory.');
      },
    });
    return film;
  }
  function startFilm() {
    if (!attached || !ready) return;
    closeManual();
    const f = ensureFilm();
    f.start().catch((e) => { console.error(e); toast('FILM UNAVAILABLE', 1800); host.classList.remove('is-filming'); });
  }

  // ---------------------------------------------------------------- state sync
  function readApiState() {
    if (!api?.state) return null;
    try { return api.state() || null; } catch { return null; }
  }
  function syncFromApi() {
    if (!api) return;
    const st = readApiState(); if (!st) return;
    if (typeof st.theme === 'number' && st.theme !== state.theme) {
      state.theme = st.theme; paintTheme(st.theme, { animate: true });
    }
    if (typeof st.apart === 'boolean' && st.apart !== state.apart) { state.apart = st.apart; paintApart(); }
    if (Array.isArray(st.loadout)) {
      const cur = new Set(state.loadout || []), nxt = new Set(st.loadout);
      if (cur.size !== nxt.size || [...cur].some((x) => !nxt.has(x))) { state.loadout = [...st.loadout]; paintLoadout(); }
    }
    if (Array.isArray(st.views) && st.views.length && st.views.join('|') !== state.views.join('|')) { state.views = st.views.slice(0, 4); paintViews(); }
    if (typeof st.view === 'number' && st.view !== state.view) { state.view = st.view; paintViews(); }
    if (typeof st.parts === 'number' && st.parts !== state.parts) { state.parts = st.parts; $$('[data-parts]').forEach((n) => { n.textContent = st.parts; }); }
    if (typeof st.az === 'number') state.az = st.az;
    if (typeof st.zoom === 'number') state.zoom = st.zoom;
    if (state.az !== null) el.telAz.textContent = `${String(Math.round(state.az)).padStart(3, '0')}°`;
    if (state.zoom !== null) el.telZoom.textContent = `${(state.zoom || 1).toFixed(2)}×`;
  }

  // ---------------------------------------------------------------- attach
  function attach(a) {
    api = a; attached = true;
    audio.attach(api);
    syncFromApi();
    // first paint, in case the scene carries a remembered finish
    const first = Number.isFinite(state.theme) ? state.theme : 0;
    paintTheme(first, { animate: false });
    paintViews(); paintApart(); paintLoadout();
    finishLoader();

    window.addEventListener('mantis-change', syncFromApi);
    pollTimer = setInterval(syncFromApi, 220);
    setAudioUI(audio.snapshot());
  }

  // ---------------------------------------------------------------- events
  el.finishes.addEventListener('click', (e) => {
    const b = e.target.closest('[data-finish]'); if (!b) return;
    changeTheme(+b.dataset.finish);
  });
  el.finishes.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
    const next = (state.theme + d + FINISHES.length) % FINISHES.length;
    changeTheme(next);
    const b = el.finishes.querySelector(`[data-finish="${next}"]`); b?.focus();
  });
  el.loadout.addEventListener('click', (e) => {
    const b = e.target.closest('[data-load]'); if (b) toggleLoadout(b.dataset.load);
  });
  el.views.addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]'); if (b) changeView(+b.dataset.view);
  });
  el.btnExplode.addEventListener('click', () => toggleApart());
  el.btnFire.addEventListener('click', () => fire());
  el.btnReload.addEventListener('click', () => reload());
  el.btnReset.addEventListener('click', () => resetView());
  el.btnManual.addEventListener('click', () => openManual());
  el.btnFilm.addEventListener('click', () => startFilm());
  el.btnSound.addEventListener('click', () => {
    const s = audio.snapshot();
    if (!s.live && s.pref) audio.arm(); else audio.toggle();
    setAudioUI(audio.snapshot());
    toast(audio.snapshot().on ? 'SOUND ON' : 'SOUND OFF', 1000);
  });
  el.manualClose.addEventListener('click', closeManual);
  el.manual.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-manual]')) closeManual();
    const t = e.target.closest('[data-set-theme]');
    if (t) { changeTheme(+t.dataset.setTheme); closeManual(); }
  });

  // pointerdown: unlock sound for the normal gestures (not the sound button, not the film button: they handle sound themselves)
  addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('[data-sound-toggle], #btn-film')) return;
    audio.arm();
    setAudioUI(audio.snapshot());
  }, { capture: true, passive: true });

  // keyboard: one place for the whole armory
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (film?.active) return; // film handles its own keys
    if (manualOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeManual(); return; }
      trapFocus(e); return;
    }
    if (!ready) return;
    const k = e.key.toLowerCase();
    const tag = e.target?.tagName;
    if (k === ' ' && tag === 'BUTTON') return; // let a focused button take Space
    if (k === 'escape') return;
    if (k === ' ') { e.preventDefault(); if (!e.repeat) fire(); return; }
    if (e.repeat) return;
    switch (k) {
      case 'e': case 'd': e.preventDefault(); toggleApart(); break;
      case 'r': e.preventDefault(); reload(); break;
      case '0': e.preventDefault(); resetView(); break;
      case '1': case '2': case '3': case '4': e.preventDefault(); changeView(+k - 1); break;
      case '[': e.preventDefault(); cycleTheme(-1); break;
      case ']': case 't': e.preventDefault(); cycleTheme(1); break;
      case 'f': e.preventDefault(); startFilm(); break;
      case 'm': e.preventDefault(); openManual(); break;
      case 's': e.preventDefault(); el.btnSound.click(); break;
    }
  });

  // a soft tactile tick under every button (only once sound is armed)
  host.addEventListener('click', (e) => { if (e.target.closest('button')) audio.tap(); });

  // audio state to the sound button
  audio.on(setAudioUI);

  // live telemetry: a light, honest frame-rate read; azimuth/zoom come from the scene when it exposes them
  let frames = 0, fpsT = performance.now();
  (function fpsLoop(t) {
    frames++;
    if (t - fpsT > 600) {
      el.telFps.textContent = Math.round((frames * 1000) / (t - fpsT));
      frames = 0; fpsT = t;
    }
    requestAnimationFrame(fpsLoop);
  })(performance.now());

  if (still) host.classList.add('is-calm');

  return { attach, fail, audio, changeTheme, openManual, closeManual, startFilm, get state() { return state; }, get api() { return api; } };
}
