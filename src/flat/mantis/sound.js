// The sounds of the gun. The files are made by tools/gun-sounds.py out of recordings; this plays them, never the same one twice in a row and each a hair higher or lower.
const FILES = import.meta.glob('./sounds/*.ogg', { query: '?url', import: 'default', eager: true });

// `files`: the sounds of another scene, as import.meta.glob gives them
export function createSound(key, files = FILES) {
  let on = true, c = null, out = null, before = -1; try { on = localStorage.getItem(key) !== '0'; } catch { /* private window */ }
  const takes = {}, last = {}, playing = {}; // name: its takes, in order
  const reader = new OfflineAudioContext(1, 1, 48000); // reads them before the first press, so that the first shot is heard
  for (const [path, url] of Object.entries(files)) { const [, name, n] = /([a-zA-Z0-9]+)-(\d+)\.ogg$/.exec(path); takes[name] ||= []; fetch(url).then((r) => r.arrayBuffer()).then((b) => reader.decodeAudioData(b)).then((b) => { takes[name][n] = b; }).catch(() => {}); }
  const build = () => { try { c = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } out = c.createDynamicsCompressor(); out.threshold.value = -5; out.knee.value = 4; out.ratio.value = 8; out.attack.value = 0.002; out.release.value = 0.09; out.connect(c.destination); };
  build(); // right at the start, silent: made at the first press it cost that shot a few frames
  const wake = () => { if (on && c?.state === 'suspended') c.resume().catch(() => {}); }; // a page may only sound after a press
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
  // the last one of this name goes down to a part of its loudness
  const fade = (name, long = 0.08, to = 0) => { const p = playing[name]; if (!p || !c) return; const now = c.currentTime; p.g.gain.cancelScheduledValues(now); p.g.gain.setValueAtTime(p.gain, now); p.g.gain.linearRampToValueAtTime(p.gain * to, now + long); delete playing[name]; };
  // pan: where it is, -1 left to 1 right, or [from, to] and in how many seconds it goes there; choke: the one before it dies away quickly, so that many in a row stay clear
  // k: from 0 to 1 picks a take, for sounds whose takes go from one kind to another; without it any other than the last
  const at = (wait, name, { k = null, gain = 1, pan = 0, choke = false } = {}) => {
    const all = takes[name]; if (!on || !c || !all?.length) return; let n = k === null ? Math.floor(Math.random() * all.length) : Math.min(all.length - 1, Math.floor(k * all.length)); if (k === null && all.length > 1 && n === last[name]) n = (n + 1) % all.length; last[name] = n; if (!all[n]) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = all[n]; s.playbackRate.value = 0.97 + Math.random() * 0.06; g.gain.value = gain; const now = c.currentTime + wait; let end = g; if (pan) { const p = c.createStereoPanner(), [a, b, long] = Array.isArray(pan) ? pan : [pan, pan, 0]; p.pan.setValueAtTime(Math.max(-1, Math.min(1, a)), now); if (long) p.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, b)), now + long); g.connect(p); end = p; } if (choke) fade(name, 0.09, 0.3); playing[name] = { g, gain }; s.connect(g); end.connect(out); s.start(now);
  };
  return {
    play: (name, o) => at(0, name, o), late: (name, wait, o) => at(wait, name, o), fade, get on() { return on; },
    tick(name, k) { const now = performance.now(); if (now - before < 30) return; before = now; at(0, name, { k, gain: 0.75 + Math.random() * 0.35 }); }, // many parts at once stay a rattle and do not become a roar
    set(to) { on = to; try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* private window */ } if (on) { wake(); at(0, 'fit'); } else c?.suspend().catch(() => {}); },
    stop() { removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); c?.close().catch(() => {}); },
  };
}
