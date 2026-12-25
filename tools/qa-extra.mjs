// Extra checks: WebGL2 fallback (no WebGPU) and prefers-reduced-motion.
import { launch, URL as ROOT_URL } from './browser.mjs';
const results = { webgl: {}, reduced: {}, errors: [] };
const b = await launch();

// ---- 1) WebGL fallback via ?webgl
{
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { window.WebSocket = class { constructor() { throw new Error('hmr off'); } }; });
  const t0 = Date.now();
  await p.goto(ROOT_URL + '?webgl');
  await p.waitForFunction(() => window.mantis?.ready === true, null, { timeout: 180000 });
  await p.waitForFunction(() => document.querySelector('#app')?.classList.contains('is-ready'), null, { timeout: 30000 });
  await p.waitForTimeout(2600);
  results.webgl = await p.evaluate(() => ({ engine: document.querySelector('canvas.flat')?.dataset.engine, state: window.mantis.state(), ms: Math.round(performance.now()) }));
  results.webgl.loadMs = Date.now() - t0; results.webgl.errors = errs;
  await p.screenshot({ path: 'screenshots/14-webgl-fallback-1280.png' });
  console.log('WEBGL', JSON.stringify(results.webgl));
  await p.close();
}

// ---- 2) prefers-reduced-motion: reduce
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { window.WebSocket = class { constructor() { throw new Error('hmr off'); } }; });
  await p.goto(ROOT_URL);
  await p.waitForFunction(() => window.mantis?.ready === true, null, { timeout: 180000 });
  await p.waitForFunction(() => document.querySelector('#app')?.classList.contains('is-ready'), null, { timeout: 30000 });
  await p.waitForTimeout(1800);
  results.reduced = await p.evaluate(() => ({ matches: matchMedia('(prefers-reduced-motion: reduce)').matches, calm: document.querySelector('#app').classList.contains('is-calm'), state: window.mantis.state() }));
  await p.screenshot({ path: 'screenshots/15-reduced-motion.png' });
  await p.click('#btn-film'); await p.waitForTimeout(2600);
  results.reduced.film = await p.evaluate(() => ({ hidden: document.querySelector('#film').hidden, clock: document.querySelector('#film-clock').textContent, cls: document.querySelector('#film').className }));
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  results.reduced.errors = errs;
  console.log('REDUCED', JSON.stringify(results.reduced));
  await ctx.close();
}
results.ok = results.webgl.errors.length === 0 && results.reduced.errors.length === 0 && results.reduced.matches && results.reduced.calm;
import { writeFileSync } from 'node:fs';
writeFileSync('docs/qa-extra.json', JSON.stringify(results, null, 2));
console.log('EXTRA OK?', results.ok);
await b.close();
