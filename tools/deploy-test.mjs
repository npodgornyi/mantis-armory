// Verifies the public GitHub Pages deployment: boot, audio via subpath, theme + film, console clean.
import { launch } from './browser.mjs';
import { writeFileSync } from 'node:fs';
const LIVE = 'https://npodgornyi.github.io/mantis-armory/';
const b = await launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [], failed = [];
p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
p.on('pageerror', e => errors.push(String(e)));
p.on('requestfailed', r => failed.push(r.url() + ' :: ' + (r.failure()?.errorText || '')));
const out = { url: LIVE, errors, failed, checks: {} };
const check = (k, ok, d) => { out.checks[k] = { ok: !!ok, detail: d == null ? '' : String(d) }; console.log(`${ok ? 'PASS' : 'FAIL'} ${k}${d ? ' — ' + d : ''}`); };
try {
  await p.goto(LIVE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction(() => window.mantis?.ready === true, null, { timeout: 180000 });
  await p.waitForFunction(() => document.querySelector('#app')?.classList.contains('is-ready'), null, { timeout: 30000 });
  await p.waitForTimeout(2800);
  const info = await p.evaluate(() => ({ url: location.href, score: window.__shell.audio.score.src, ambient: window.__shell.audio.ambient.src, og: document.querySelector('meta[property="og:image"]')?.content, state: window.mantis.state(), title: document.title }));
  out.info = info;
  check('live: boot on GitHub Pages subpath', info.state.ready && info.state.themeName === 'MANTIS' && info.state.parts === 61);
  check('live: audio URLs resolve under /mantis-armory/', info.score.includes('/mantis-armory/audio/score.mp3') && info.ambient.includes('/mantis-armory/audio/ambient.mp3'), info.score);
  await p.screenshot({ path: 'screenshots/22-live-github-pages-1280.png', timeout: 60000 });
  await p.locator('[data-finish="1"]').click();
  await p.waitForFunction(() => window.__flat?.state?.().dyeK >= 1, null, { timeout: 9000 }).catch(() => {});
  await p.waitForTimeout(450);
  const st = await p.evaluate(() => window.mantis.state());
  check('live: finish switch works', st.themeName === 'SCORCHED' && st.loadout.includes('prism'), JSON.stringify(st.loadout));
  await p.locator('#btn-film').click(); await p.waitForTimeout(2600);
  const film = await p.evaluate(() => ({ hidden: document.querySelector('#film').hidden, clock: document.querySelector('#film-clock').textContent, ct: +window.__shell.audio.score.currentTime.toFixed(2), paused: window.__shell.audio.score.paused }));
  check('live: film plays with score from subpath', !film.hidden && film.ct > 1.2 && film.paused === false, JSON.stringify(film));
  await p.screenshot({ path: 'screenshots/23-live-film-1280.png', timeout: 60000 });
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  check('live: no console/page errors', errors.length === 0, errors.slice(0, 4).join(' | '));
  check('live: no failed network requests', failed.length === 0, failed.slice(0, 4).join(' | '));
} catch (e) { out.fatal = String(e); console.error(e); }
out.ok = Object.values(out.checks).every(c => c.ok) && errors.length === 0 && failed.length === 0;
writeFileSync('docs/deploy-test.json', JSON.stringify(out, null, 2));
console.log('LIVE DEPLOY:', out.ok ? 'ALL PASS' : 'CHECK FAILED');
await b.close();
