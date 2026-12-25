// Smoke test against the production build served by `vite preview` (no __flat dev hooks).
import { launch, URL } from './browser.mjs';
import { writeFileSync } from 'node:fs';
const b = await launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = []; p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); p.on('pageerror', e => errors.push(String(e)));
const out = { url: URL, errors, checks: {} };
const check = (k, ok, d) => { out.checks[k] = { ok: !!ok, detail: d == null ? '' : String(d) }; console.log(`${ok ? 'PASS' : 'FAIL'} ${k}${d ? ' — ' + d : ''}`); };
try {
  await p.goto(URL);
  await p.waitForFunction(() => window.mantis?.ready === true, null, { timeout: 180000 });
  await p.waitForFunction(() => document.querySelector('#app')?.classList.contains('is-ready'), null, { timeout: 30000 });
  await p.waitForTimeout(2800);
  check('production: window.mantis ready (deterministic hooks also bundled)', await p.evaluate(() => window.mantis?.ready === true), await p.evaluate(() => JSON.stringify({ flat: typeof window.__flat, m: typeof window.mantis })));
  const s0 = await p.evaluate(() => window.mantis.state()); out.initial = s0;
  check('production: MANTIS default / 61 parts', s0.themeName === 'MANTIS' && s0.parts === 61);
  await p.screenshot({ path: 'screenshots/16-production-hero-1920.png', timeout: 60000 });
  await p.locator('[data-finish="1"]').click(); await p.waitForTimeout(1500);
  const s1 = await p.evaluate(() => window.mantis.state()); out.scorched = s1;
  check('production: SCORCHED switch + loadout', s1.themeName === 'SCORCHED' && s1.loadout.includes('prism'), JSON.stringify(s1.loadout));
  await p.screenshot({ path: 'screenshots/17-production-scorched-1920.png', timeout: 60000 });
  await p.locator('#btn-manual').click(); await p.waitForTimeout(600);
  check('production: manual opens', await p.evaluate(() => !document.querySelector('#manual').hidden));
  await p.keyboard.press('Escape'); await p.waitForTimeout(450);
  await p.locator('#btn-film').click(); await p.waitForTimeout(2500);
  check('production: film starts', await p.evaluate(() => !document.querySelector('#film').hidden && document.querySelector('#film').classList.contains('is-on')));
  await p.screenshot({ path: 'screenshots/18-production-film-1920.png', timeout: 60000 });
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  check('production: film exits, armory restored', await p.evaluate(() => document.querySelector('#film').hidden && !document.querySelector('.chrome').inert));
  const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = (t) => { n++; if (t - t0 < 1600) requestAnimationFrame(f); else res(+(n * 1000 / (t - t0)).toFixed(1)); }; requestAnimationFrame(f); }));
  out.fps = fps; console.log('measured rAF fps', fps);
  check('production: no console/page errors', errors.length === 0, errors.slice(0, 4).join(' | '));
} catch (e) { out.error = String(e); console.error(e); }
writeFileSync('docs/prod-smoke.json', JSON.stringify(out, null, 2));
await b.close();
console.log('prod smoke:', Object.values(out.checks).every(c => c.ok) ? 'ALL PASS' : 'FAILED');
