import { launch, URL } from './browser.mjs';
const b = await launch();
for (const q of ['', '?webgl']) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs=[]; p.on('pageerror', e=>errs.push(String(e))); p.on('console', m=>{ if(m.type()==='error') errs.push(m.text()); });
  await p.addInitScript(() => { window.WebSocket = class { constructor() { throw new Error('hmr off'); } }; });
  await p.goto(URL + 'armory.html' + q);
  await p.waitForFunction(() => window.mantis?.ready, null, { timeout: 180000 });
  await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const c=document.querySelector('canvas.flat'); let wg=null, gl=null; try{wg=!!c.getContext('webgpu')}catch(e){wg=String(e)} try{gl=!!c.getContext('webgl2')}catch(e){gl=String(e)} return {engine:c.dataset.engine, wg, gl, err:null}; });
  console.log(JSON.stringify({q:q||'(normal)', r, errs:errs.length}));
  await p.close();
}
await b.close();
