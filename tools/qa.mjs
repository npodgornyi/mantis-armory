// Full functional + visual QA for MANTIS FIELD ARMORY (dev build, Chrome with WebGPU).
//   node tools/qa.mjs
// Writes screenshots to screenshots/ and a machine-readable report to docs/qa-results.json.
import { launch, URL as ROOT_URL } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = ROOT_URL;
const OUT = 'screenshots'; mkdirSync(OUT, { recursive: true });
const results = { at: new Date().toISOString(), viewport: '1920x1080', checks: [], errors: [], screenshots: [], stats: {} };
let failed = 0;
const check = (name, ok, detail = '') => { results.checks.push({ name, ok: !!ok, detail: detail == null ? '' : String(detail) }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? ' — ' + detail : ''}`); };
const settleTheme = async (p) => { await p.waitForFunction(() => window.__flat?.state?.().dyeK >= 1, null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(380); };
const shot = async (p, name) => { const path = `${OUT}/${name}.png`; await p.screenshot({ path, timeout: 60000 }); results.screenshots.push(path); return path; };

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.addInitScript(() => { window.WebSocket = class { constructor() { throw new Error('hmr off'); } }; });
page.on('console', (m) => { if (m.type() === 'error') results.errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => results.errors.push('pageerror: ' + String(e)));

try {
  await page.goto(BASE);
  await page.waitForFunction(() => window.mantis?.ready === true, null, { timeout: 180000 });
  await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('is-ready'), null, { timeout: 30000 });
  await page.waitForTimeout(3000); // loader fade + hero settle
  check('scene ready + shell revealed', await page.evaluate(() => window.mantis.ready && document.querySelector('#app').dataset.ready === 'true'));
  const s0 = await page.evaluate(() => window.mantis.state());
  results.stats.initial = s0;
  check('initial finish is MANTIS', s0.themeName === 'MANTIS', s0.themeName);
  check('61-part explode groups reported', s0.parts > 20, s0.parts);
  check('four camera views exposed', s0.views.length === 4, JSON.stringify(s0.views));
  await shot(page, '01-hero-mantis-1920');
  // lock the hero angle for the finish gallery so every shot is comparable
  await page.locator('[data-view="0"]').click(); await page.waitForTimeout(900);

  // ---- pointer orbit + wheel zoom (the scene's own controls, not the shell's)
  const az0 = await page.evaluate(() => window.mantis.state().az);
  await page.mouse.move(960, 480); await page.mouse.down(); await page.mouse.move(1100, 520, { steps: 12 }); await page.mouse.up();
  await page.waitForTimeout(650);
  const az1 = await page.evaluate(() => ({ az: window.mantis.state().az, view: window.mantis.state().view }));
  check('drag orbits the rifle', az1.az !== az0, `${az0}° -> ${az1.az}° (view ${az1.view})`);
  await page.locator('[data-view="0"]').click(); await page.waitForTimeout(1000);
  const z0 = await page.evaluate(() => window.mantis.state().zoom);
  await page.mouse.move(960, 500); await page.mouse.wheel(0, -320); await page.waitForTimeout(650);
  const z1 = await page.evaluate(() => window.mantis.state().zoom);
  check('wheel zooms the rifle', z1 > z0 + 0.01, `zoom ${z0} -> ${z1}`);
  await page.locator('[data-view="0"]').click(); await page.waitForTimeout(1000);

  // ---- six finishes
  const names = ['MANTIS', 'SCORCHED', 'BLACKOUT', 'POLAR', 'ORCHID', 'GOLD'];
  for (let i = 0; i < 6; i++) {
    if (i) {
      await page.locator(`[data-finish="${i}"]`).click();
      await settleTheme(page);
    }
    const st = await page.evaluate(() => ({ ...window.mantis.state(), accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), title: document.querySelector('#hero-title').textContent, checked: document.querySelector('.finish[aria-checked="true"]')?.dataset.finish }));
    check(`finish ${i + 1} ${names[i]} active + copy + chip`, st.themeName === names[i] && st.title === names[i] && st.checked === String(i), JSON.stringify({ theme: st.themeName, title: st.title, loadout: st.loadout, accent: st.accent }));
    check(`finish ${i + 1} has a signature loadout`, st.loadout.length > 0, JSON.stringify(st.loadout));
    if (i) { const sp = await page.evaluate(() => window.__flat.state()); check(`finish ${i + 1} wall crossfade completed`, sp.dyeK === 1 && sp.spillWall >= 0.99, JSON.stringify({ dyeK: sp.dyeK, spillWall: sp.spillWall })); }
    if (i) await shot(page, `0${i + 1}-${names[i].toLowerCase()}-1920`);
    if (i === 1) results.stats.scorchedLoadout = st.loadout;
    if (i === 2) results.stats.blackoutLoadout = st.loadout;
    if (i === 5) results.stats.goldLoadout = st.loadout;
  }
  // back to MANTIS
  await page.locator('[data-finish="0"]').click(); await settleTheme(page);
  check('back to MANTIS', (await page.evaluate(() => window.mantis.state().themeName)) === 'MANTIS');

  await page.keyboard.press(']'); await settleTheme(page);
  check('keyboard ] cycles to the next finish', (await page.evaluate(() => window.mantis.state().themeName)) === 'SCORCHED');
  await page.keyboard.press('['); await settleTheme(page);
  check('keyboard [ cycles back', (await page.evaluate(() => window.mantis.state().themeName)) === 'MANTIS');

  // ---- explode / assemble
  await page.locator('#act-explode').click(); await page.waitForTimeout(1800);
  let st = await page.evaluate(() => ({ apart: window.mantis.state().apart, label: document.querySelector('#act-explode .tool-label').textContent, pressed: document.querySelector('#act-explode').getAttribute('aria-pressed') }));
  check('explode: apart true + button becomes ASSEMBLE', st.apart && st.pressed === 'true' && st.label === 'ASSEMBLE', JSON.stringify(st));
  await shot(page, '07-exploded-1920');
  await page.keyboard.press('e'); await page.waitForTimeout(1800);
  st = await page.evaluate(() => ({ apart: window.mantis.state().apart, label: document.querySelector('#act-explode .tool-label').textContent }));
  check('keyboard E reassembles', st.apart === false && st.label === 'EXPLODE', JSON.stringify(st));

  // ---- loadout chips
  const before = (await page.evaluate(() => window.mantis.state().loadout)).slice();
  await page.locator('[data-load="laser"]').click(); await page.waitForTimeout(450);
  let after = await page.evaluate(() => window.mantis.state().loadout);
  check('loadout chip toggles the laser off', before.includes('laser') && !after.includes('laser') && after.includes('holo'), `${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
  await page.locator('[data-load="laser"]').click(); await page.waitForTimeout(450);
  after = await page.evaluate(() => window.mantis.state().loadout);
  check('loadout chip toggles the laser back on', after.includes('laser'), JSON.stringify(after));
  await page.locator('[data-load="suppressor"]').click(); await page.waitForTimeout(1000);
  after = await page.evaluate(() => window.mantis.state().loadout);
  check('suppressor chip fits the can', after.includes('suppressor'), JSON.stringify(after));
  // remove it again from the DOM (Playwright's scroll-into-view actionability can stall while the can is arriving)
  await page.evaluate(() => document.querySelector('[data-load="suppressor"]').click()); await page.waitForTimeout(900);
  after = await page.evaluate(() => window.mantis.state().loadout);
  check('suppressor chip removes the can', !after.includes('suppressor'), JSON.stringify(after));

  // ---- views
  await page.locator('[data-view="2"]').click(); await page.waitForTimeout(900);
  st = await page.evaluate(() => ({ view: window.mantis.state().view, pressed: document.querySelector('[data-view="2"]').getAttribute('aria-pressed'), name: document.querySelector('#view-name').textContent }));
  check('view 3 (Muzzle) chosen from the view strip', st.view === 2 && st.pressed === 'true' && st.name === 'MUZZLE', JSON.stringify(st));
  await page.locator('[data-view="0"]').click(); await page.waitForTimeout(900);

  // ---- firing (dev hooks let us freeze a moment for the screenshot)
  await page.evaluate(() => window.__flat.after(0.055));
  await page.waitForTimeout(80);
  st = await page.evaluate(() => { const s = window.__flat.state(); return { shells: s.shells, puffs: s.puffs, heat: s.heat }; });
  check('a shot produces casings + smoke', st.shells > 0 && st.puffs > 0, JSON.stringify(st));
  await shot(page, '08-fire-1920');
  await page.evaluate(() => window.mantis.view(0)); await page.waitForTimeout(700);

  // ---- reload
  await page.keyboard.press('r'); await page.waitForTimeout(300);
  st = await page.evaluate(() => window.__flat.state());
  check('R starts a magazine change', st.swap > 0 && st.swap < 90, `swap=${st.swap}`);
  await page.waitForTimeout(2000);

  // ---- sound toggle
  let a = await page.evaluate(() => window.__shell.audio.snapshot());
  await page.locator('#btn-sound').click(); await page.waitForTimeout(200);
  let b = await page.evaluate(() => ({ snap: window.__shell.audio.snapshot(), pressed: document.querySelector('#btn-sound').getAttribute('aria-pressed') }));
  check('sound button turns sound off', a.on !== b.snap.on, `${a.on} -> ${b.snap.on}`);
  await page.locator('#btn-sound').click(); await page.waitForTimeout(250);
  let c = await page.evaluate(() => ({ snap: window.__shell.audio.snapshot(), pressed: document.querySelector('#btn-sound').getAttribute('aria-pressed') }));
  check('sound button turns sound back on', c.snap.on === true && c.pressed === 'true', JSON.stringify({ on: c.snap.on, pressed: c.pressed }));

  // ---- manual
  await page.locator('#btn-manual').click(); await page.waitForTimeout(650);
  let man = await page.evaluate(() => ({ open: !document.querySelector('#manual').hidden && document.querySelector('#manual').classList.contains('is-open'), focusInside: document.querySelector('#manual').contains(document.activeElement), title: document.querySelector('#manual-title').textContent, h: document.querySelector('.manual-sheet').getBoundingClientRect().height }));
  check('field manual opens, focused, with content', man.open && man.focusInside && /instrument/i.test(man.title), JSON.stringify(man));
  await shot(page, '09-manual-1920');
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  check('Escape closes the manual', await page.evaluate(() => document.querySelector('#manual').hidden === true));
  // finish row inside manual switches finish and closes
  await page.locator('#btn-manual').click(); await page.waitForTimeout(400);
  await page.locator('[data-set-theme="3"]').click(); await settleTheme(page);
  st = await page.evaluate(() => ({ name: window.mantis.state().themeName, manualHidden: document.querySelector('#manual').hidden }));
  check('manual finish row switches to POLAR and closes', st.name === 'POLAR' && st.manualHidden, JSON.stringify(st));
  await page.locator('[data-finish="0"]').click(); await settleTheme(page);

  // ---- film start / exit (full run is in tools/record-film.mjs)
  await page.locator('#btn-film').click(); await page.waitForTimeout(2300);
  let film = await page.evaluate(() => ({ hidden: document.querySelector('#film').hidden, on: document.querySelector('#film').classList.contains('is-on'), chromeInert: document.querySelector('.chrome').inert, clock: document.querySelector('#film-clock').textContent, ch: document.querySelector('#film-chapter').textContent }));
  check('field film starts full-screen, chrome inert, clock running', !film.hidden && film.on && film.chromeInert && film.clock >= '00:01', JSON.stringify(film));
  await shot(page, '10-film-opening-1920');
  await page.keyboard.press('Escape'); await page.waitForTimeout(700);
  film = await page.evaluate(() => ({ hidden: document.querySelector('#film').hidden, inert: document.querySelector('.chrome').inert, ready: document.querySelector('#app').classList.contains('is-ready'), theme: window.mantis.state().themeName }));
  check('Escape exits film and restores the armory', film.hidden && film.inert === false && film.ready && film.theme === 'MANTIS', JSON.stringify(film));

  // ---- accessibility basics
  const a11y = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
    const unnamed = btns.filter((b) => !(b.getAttribute('aria-label') || b.title || b.textContent.trim())).map((b) => b.id || b.className);
    const radio = [...document.querySelectorAll('.finish')].every((b) => b.getAttribute('role') === 'radio' && b.getAttribute('aria-checked'));
    const live = [...document.querySelectorAll('[aria-live]')].length;
    const h1 = document.querySelectorAll('h1').length;
    return { visibleButtons: btns.length, unnamed, radio, live, h1, lang: document.documentElement.lang };
  });
  check('all visible buttons have accessible names', a11y.unnamed.length === 0, JSON.stringify(a11y.unnamed));
  check('finish rail is an aria radiogroup, h1 present, live regions', a11y.radio && a11y.h1 === 1 && a11y.live >= 2, JSON.stringify(a11y));

  // ---- responsive
  await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(1100); await shot(page, '11-hero-1440');
  await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForTimeout(1100); await shot(page, '12-hero-1280');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(1200);
  const mob = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight, hero: document.querySelector('.hero-title').getBoundingClientRect(), finishDock: document.querySelector('.finish-dock').getBoundingClientRect(), btn: document.querySelector('#btn-film').getBoundingClientRect(), overflowX: document.documentElement.scrollWidth > innerWidth + 1 }));
  check('390×844: no horizontal overflow, film button on-screen, finish dock at bottom', !mob.overflowX && mob.btn.right <= 390 && mob.btn.left >= 0 && mob.finishDock.bottom <= 845 && mob.hero.top >= 60, JSON.stringify(mob));
  await shot(page, '13-mobile-390');
  await page.locator('#btn-manual').click(); await page.waitForTimeout(600);
  const mm = await page.evaluate(() => ({ open: !document.querySelector('#manual').hidden && document.querySelector('#manual').classList.contains('is-open'), w: document.querySelector('.manual-sheet').getBoundingClientRect().width, h: document.querySelector('.manual-sheet').getBoundingClientRect().height, vw: innerWidth, vh: innerHeight }));
  check('390×844: manual opens and fits the screen', mm.open && mm.w <= mm.vw + 1 && mm.h <= mm.vh + 1, JSON.stringify(mm));
  await shot(page, '13b-mobile-manual');
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  check('390×844: manual closes with Escape', await page.evaluate(() => document.querySelector('#manual').hidden === true));
  await page.setViewportSize({ width: 1920, height: 1080 }); await page.waitForTimeout(1200);

  // ---- measured frame time
  const ms = await page.evaluate(() => window.__flat.time(90));
  results.stats.msPerFrame = +ms.toFixed(2);
  check('measured frame cost < 6 ms', ms < 6, `${ms.toFixed(2)} ms/frame`);
  await page.evaluate(() => window.mantis.view(0)); await page.waitForTimeout(500);

  check('no console/page errors during the whole session', results.errors.length === 0, results.errors.slice(0, 5).join(' | '));
} catch (e) {
  results.errors.push('fatal: ' + String(e));
  console.log('FATAL', e);
  try { await page.screenshot({ path: `${OUT}/_qa-fatal.png` }); } catch { /* noop */ }
}
if (results.errors.length) failed = Math.max(failed, 1);
results.failed = failed;
writeFileSync('docs/qa-results.json', JSON.stringify(results, null, 2));
console.log(`\n${failed === 0 ? 'ALL PASS' : failed + ' FAILED'} — ${results.checks.length} checks, ${results.errors.length} errors`);
await browser.close();
process.exit(failed === 0 ? 0 : 1);
