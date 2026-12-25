import { launch, URL } from './browser.mjs';
const b = await launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(URL); await p.waitForFunction(() => window.mantis?.ready === true, null, { timeout: 180000 });
await p.waitForFunction(() => document.querySelector('#app')?.classList.contains('is-ready'), null, { timeout: 30000 });
await p.waitForTimeout(3500);
for (let k=0;k<3;k++) {
  const fps = await p.evaluate(() => new Promise((res) => { let n=0; const t0=performance.now(); const f=(t)=>{n++; if(t-t0<1800) requestAnimationFrame(f); else res(+(n*1000/(t-t0)).toFixed(1));}; requestAnimationFrame(f); }));
  console.log('steady rAF fps', fps);
  await p.waitForTimeout(400);
}
await b.close();
