// Sound for the armory: a quiet ambient bed, the scene's own mechanical SFX, and the 48 s field film.
// Browsers only unlock audio after a gesture, so `arm()` is called from the first pointerdown.
// The preference (sound on / off) survives reloads; the browser's gesture requirement does not.

export function createAudio() {
  const KEY = 'mantis-sound';
  let pref = true;
  try { pref = localStorage.getItem(KEY) !== '0'; } catch { /* private window */ }
  let live = false; // audio context unlocked by a gesture
  let mode = 'armory'; // armory | film
  let filmPaused = false;
  let api = null;
  const listeners = new Set();

  const asset = (p) => new URL(p, document.baseURI).href;
  const score = new Audio(asset('audio/score.mp3'));
  score.preload = 'auto';
  score.volume = 0.94;
  const click = new Audio(asset('audio/ui-click.wav'));
  click.preload = 'auto'; click.volume = 0.42;
  const ambient = new Audio(asset('audio/ambient.mp3'));
  ambient.preload = 'auto';
  ambient.loop = true;
  ambient.volume = 0.255;

  const snapshot = () => ({ pref, live, on: pref && live, mode, filmPaused, filmTime: score.currentTime || 0 });
  const emit = () => { const s = snapshot(); for (const f of listeners) { try { f(s); } catch { /* listener error */ } } };
  const setSfx = () => { try { api?.sound?.(pref && live); } catch { /* engine may not expose sound yet */ } };
  const playAmbient = () => { if (!(pref && live) || mode !== 'armory') return; ambient.play().catch(() => {}); };
  const pauseAmbient = () => { try { ambient.pause(); } catch { /* noop */ } };

  function arm() { // first gesture: unlock everything that is allowed to make sound
    if (live) return;
    live = true; setSfx();
    if (pref && mode === 'armory') playAmbient();
    emit();
  }
  function attach(a) { api = a; setSfx(); }
  function tap() { if (!(pref && live) || mode !== 'armory') return; const n = click.cloneNode(); n.volume = 0.42; n.play().catch(() => {}); }

  function toggle() {
    pref = !pref;
    try { localStorage.setItem(KEY, pref ? '1' : '0'); } catch { /* private window */ }
    if (pref) {
      live = true; setSfx();
      if (mode === 'film') { if (!filmPaused) score.play().catch(() => {}); } else playAmbient();
    } else {
      pauseAmbient(); score.pause(); setSfx();
    }
    emit();
    return snapshot();
  }

  function filmStart() {
    live = true; // the click on "watch the film" is itself the gesture
    mode = 'film'; filmPaused = false;
    setSfx(); pauseAmbient();
    try { score.currentTime = 0; } catch { /* not loaded yet */ }
    if (pref) score.play().catch(() => {});
    emit();
  }
  function filmStop() {
    score.pause();
    try { score.currentTime = 0; } catch { /* noop */ }
    mode = 'armory'; filmPaused = false;
    if (pref) playAmbient();
    emit();
  }
  function filmSetPaused(paused) {
    filmPaused = !!paused;
    if (filmPaused) score.pause(); else if (pref) score.play().catch(() => {});
    emit();
  }
  function filmTime() { return score.currentTime || 0; }

  // No listener plumbing is forced onto the caller: the shell polls snapshot() and reacts.
  const on = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  addEventListener('pointerdown', () => { if (!live) arm(); }, { capture: true, passive: true, once: true });
  addEventListener('keydown', () => { if (!live) arm(); }, { capture: true, passive: true, once: true });

  return { score, ambient, snapshot, on, attach, arm, toggle, tap, filmStart, filmStop, filmSetPaused, filmTime };
}
