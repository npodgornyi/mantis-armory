// MANTIS FIELD ARMORY — boot: mount the shell and its loader first, then wake the real-time scene.
import '@fontsource/jersey-10/latin-400.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/instrument-serif/400-italic.css';
import './style.css';
import './shell.css';
import { mountShell } from './shell.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
root.style.setProperty('--page', '#060806');
const shell = mountShell({ still });
window.__shell = shell;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForApi(limitMs = 180000) {
  const start = performance.now();
  while (performance.now() - start < limitMs) {
    if (window.mantis?.ready) return window.mantis;
    await sleep(40);
  }
  throw new Error('The scene did not arm within three minutes.');
}

(async () => {
  try {
    // The scene reads `chrome` and `keys`: the armory already owns its own furniture and keyboard.
    const mod = await import('./flat/mantis/index.js');
    const flat = mod.default({ still, solo: true, chrome: false, keys: false });
    window.__flatInstance = flat;
    const api = await waitForApi();
    shell.attach(api);
    window.__mantis = api;
  } catch (err) {
    console.error('[Mantis Armory] boot failed', err);
    shell.fail(err?.message || String(err));
  }
})();

addEventListener('unhandledrejection', (e) => { console.error('[Mantis Armory] unhandled', e.reason); if (!window.mantis?.ready) shell.fail(e.reason?.message || String(e.reason)); });
window.addEventListener('error', (e) => { if (!window.mantis?.ready && e.error) { console.error('[Mantis Armory] error', e.error); shell.fail(e.error.message || String(e.error)); } });
addEventListener('pagehide', () => { try { window.__flatInstance?.stop?.(); } catch { /* noop */ } }, { once: true });
