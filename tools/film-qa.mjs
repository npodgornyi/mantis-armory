// End-to-end watch of the 48 s film against the real scene: screenshots + state at every beat.
import { launch, URL as ROOT_URL } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('screenshots', { recursive: true });
const b = await launch(); const page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e)));
await page.addInitScript(() => { window.WebSocket = class { constructor() { throw new Error('hmr off'); } }; });
await page.goto(ROOT_URL);
await page.waitForFunction(() => window.mantis?.ready === true, null, { timeout: 180000 });
await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('is-ready'), null, { timeout: 30000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: 'screenshots/film-00-armory.png' });
await page.click('#btn-film');
const beats = [[0.55,'prelude'],[2.75,'exploded'],[4.7,'assemble-1'],[6.2,'assemble-2'],[8.7,'mantis'],[12.7,'scorched'],[16.7,'blackout'],[20.7,'polar'],[24.7,'orchid'],[28.7,'gold'],[31.9,'action-0'],[32.55,'action-1'],[34.5,'action-2'],[36.5,'action-3'],[38.5,'action-4'],[40.8,'finale-a'],[41.9,'finale-b'],[43.4,'find-finish'],[45.2,'endcard'],[47.8,'tail']];
const log = [];
for (const [t, name] of beats) {
  await page.waitForFunction((tt) => (window.__shell?.audio?.score?.currentTime || 0) >= tt, t, { timeout: 70000, polling: 50 }).catch(() => {});
  const s = await page.evaluate(() => ({
    ct: +(window.__shell?.audio?.score?.currentTime || 0).toFixed(2),
    state: window.mantis.state(),
    film: !document.querySelector('#film').hidden,
    cls: document.querySelector('#film').className,
    chapter: document.querySelector('#film-chapter')?.textContent,
    kicker: document.querySelector('#fc-kicker')?.textContent,
    title: document.querySelector('#fc-title')?.textContent,
    clock: document.querySelector('#film-clock')?.textContent,
    ended: document.querySelector('#film').classList.contains('is-ended'),
  }));
  log.push({ t, name, ...s });
  await page.screenshot({ path: `screenshots/film-${String(t).replace('.', '_')}-${name}.png` });
  console.log(`${t.toFixed(2)} ${name.padEnd(11)} | ct=${s.ct} theme=${s.state.themeName.padEnd(8)} apart=${s.state.apart} view=${s.state.view} | ${s.chapter} | ${(s.title || '').replace(/\n/g, ' ').slice(0, 45)}`);
}
writeFileSync('docs/film-qa.json', JSON.stringify({ beats: log, errors }, null, 2));
console.log('\nerrors:', errors.length, errors.slice(0, 4));
await b.close();
