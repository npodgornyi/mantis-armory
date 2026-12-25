// Record the 48-second field film from the real WebGPU scene at 1920x1080 / 60 fps.
// Video: CDP Page.startScreencast (JPEG frames, real timestamps) -> 60 fps H.264.
// Audio: the original 48 s score.wav (the browser's audio clock drives the film; engine SFX are
// muted for the take so the delivered soundtrack is the composed score with its own shot accents).
//   node tools/record-film.mjs [--keep]
import { launch, URL as ROOT_URL } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, linkSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const KEEP = process.argv.includes('--keep');
const ROOT = process.cwd();
const CAP = join(ROOT, 'film', '_capture'), FR = join(ROOT, 'film', '_frames');
rmSync(CAP, { recursive: true, force: true }); rmSync(FR, { recursive: true, force: true });
mkdirSync(CAP, { recursive: true }); mkdirSync(FR, { recursive: true }); mkdirSync(join(ROOT, 'film'), { recursive: true });

const b = await launch();
const page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await page.addInitScript(() => { window.WebSocket = class { constructor() { throw new Error('hmr off'); } }; });
page.on('pageerror', (e) => console.error('pageerror', String(e).slice(0, 300)));
await page.goto(ROOT_URL);
await page.waitForFunction(() => window.mantis?.ready === true, null, { timeout: 180000 });
await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('is-ready'), null, { timeout: 30000 });
await page.waitForTimeout(2600);

const cdp = await page.context().newCDPSession(page);
const frames = [];
let writing = 0;
cdp.on('Page.screencastFrame', (ev) => {
  const i = frames.length; frames.push({ i, ts: ev.metadata.timestamp });
  try { writeFileSync(join(CAP, `f_${String(i).padStart(5, '0')}.jpg`), Buffer.from(ev.data, 'base64')); writing++; } catch (e) { console.error('frame write', e.message); }
  cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
});

await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
const clickEpoch = Date.now() / 1000;
await page.click('#btn-film');
// the composed score is the delivered audio; mute engine SFX just for this take (score keeps its own shot hits)
await page.evaluate(() => window.mantis.sound(false));
await page.waitForTimeout(1400);
const t1 = await page.evaluate(() => ({ epoch: Date.now() / 1000, ct: window.__shell.audio.score.currentTime, paused: window.__shell.audio.score.paused, dur: window.__shell.audio.score.duration }));
const audioStart = t1.epoch - t1.ct;
console.log('capture started; click->audio', (audioStart - clickEpoch).toFixed(3), 's; frames so far', frames.length);

// wait for the score to finish
const deadline = Date.now() + 70000;
let lastCt = 0;
while (Date.now() < deadline) {
  await page.waitForTimeout(400);
  const t = await page.evaluate(() => ({ ct: window.__shell.audio.score.currentTime || 0, ended: window.__shell.audio.score.ended }));
  lastCt = t.ct;
  if (lastCt >= 47.95 || t.ended) break;
}
await page.waitForTimeout(350);
await cdp.send('Page.stopScreencast').catch(() => {});
await page.waitForTimeout(200);
console.log('capture done: frames', frames.length, 'score ct', lastCt.toFixed(2), 'writing', writing);

// build exact 60 fps timeline from the capture timestamps
const FPS = 60, TOTAL = 48 * 60;
let j = 0, mapped = 0;
for (let i = 0; i < TOTAL; i++) {
  const target = audioStart + i / FPS;
  while (j + 1 < frames.length && frames[j + 1].ts <= target + 0.0005) j++;
  const src = join(CAP, `f_${String(frames[j].i).padStart(5, '0')}.jpg`);
  const dst = join(FR, `f_${String(i).padStart(5, '0')}.jpg`);
  try { linkSync(src, dst); } catch { copyFileSync(src, dst); }
  mapped++;
}
const captureSpan = frames.length ? frames[frames.length - 1].ts - frames[0].ts : 0;
const captureFps = frames.length / Math.max(0.01, captureSpan);
writeFileSync(join(ROOT, 'film', 'recording.json'), JSON.stringify({ audioStart, clickEpoch, frames: frames.length, captureSpan: +captureSpan.toFixed(3), captureFps: +captureFps.toFixed(2), mapped, fps: FPS, width: 1920, height: 1080, scoreStart: t1, recordedAt: new Date().toISOString() }, null, 2));

if (frames.length < 200) throw new Error('screencast captured too few frames: ' + frames.length);
const out = join(ROOT, 'film', 'mantis-field-film.mp4');
console.log('encoding', out, '...');
execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error',
  '-framerate', String(FPS), '-i', join(FR, 'f_%05d.jpg'),
  '-i', join(ROOT, 'public', 'audio', 'score.wav'),
  '-vf', 'fade=t=out:st=47.55:d=0.45,scale=in_range=full:out_range=tv,format=yuv420p',
  '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-t', '48.0', '-shortest', out], { stdio: 'inherit' });

// stills for README / poster: 8.9 s (MANTIS hero card) and 28.6 s (GOLD)
for (const [t, name] of [[8.9, 'poster-mantis.jpg'], [28.6, 'poster-gold.jpg'], [41.0, 'poster-finale.jpg']]) {
  const idx = Math.min(TOTAL - 1, Math.round(t * FPS));
  copyFileSync(join(FR, `f_${String(idx).padStart(5, '0')}.jpg`), join(ROOT, 'film', name));
}

const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size,bit_rate:stream=codec_name,width,height,r_frame_rate,avg_frame_rate,channels,sample_rate', '-of', 'json', out]).toString());
const sha = createHash('sha256').update(readFileSync(out)).digest('hex');
writeFileSync(join(ROOT, 'film', 'recording.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(ROOT, 'film', 'recording.json'))), output: { ...probe, sha256: sha, bytes: statSync(out).size } }, null, 2));
console.log('done:', out, (statSync(out).size / 1048576).toFixed(1), 'MB', 'sha256', sha.slice(0, 16));
if (!KEEP) { rmSync(CAP, { recursive: true, force: true }); rmSync(FR, { recursive: true, force: true }); }
await b.close();
