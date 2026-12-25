// The 2D stage: the studio of studio.js seen straight on, a flat grey wall with hairline tiles.
// A scene may also lay one huge word into the wall: chunky cells on the same tile grid as the
// rest of the backdrop, dithered at the rim and lit unevenly so it reads as printed, not typed.
import { STUDIO } from '../studio.js';

const TILE = 9; // art pixels: one square of the graph-paper wall (18 CSS px at 1080p)
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16));
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const mod = (n, m) => ((n % m) + m) % m;
const hash = (x, y = 0, z = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 362437); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// A 5 x 7 square-pixel alphabet, made for the wall. Only the letters the six finish names need.
const GLYPHS = {
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
};

function paintWord(d, w, h, text, inkHex) {
  const word = String(text).toUpperCase().replace(/[^A-Z]/g, ''); if (!word) return;
  const cols = word.length * 6 - 1, rows = 7;
  // width fits the window almost edge to edge; cells snap to the tile grid so the whole wall stays one lattice
  const cw = Math.max(TILE, Math.round((w * 0.88 / cols) / TILE) * TILE);
  const ch = Math.min(Math.max(TILE, Math.round((h * 0.46 / rows) / TILE) * TILE), cw * 2); // never let a narrow screen turn the letters into bars
  const totalW = cols * cw, totalH = rows * ch, cx = Math.floor(w / 2), cy = Math.floor(h * 0.48);
  const x0 = cx - Math.round(totalW / 2 / TILE) * TILE, y0 = cy - Math.round(totalH / 2 / TILE) * TILE;
  const ink = rgb(inkHex || '#8fbf7c');
  const mask = new Uint8Array((cols + 2) * (rows + 2)); // one empty cell of padding all round for the dither
  for (let i = 0; i < word.length; i++) {
    const g = GLYPHS[word[i]]; if (!g) continue;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '1') mask[(r + 1) * (cols + 2) + i * 6 + c + 1] = 1;
  }
  const at = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : mask[(r + 1) * (cols + 2) + c + 1]);

  for (let r = -1; r <= rows; r++) for (let c = -1; c <= cols; c++) {
    const on = at(c, r); let a = 0, bright = 1;
    if (on) {
      const u = (c + 0.5) / cols - 0.5, v = (r + 0.5) / rows - 0.5;
      bright = 0.94 - 0.28 * Math.min(1, Math.hypot(u * 1.12, v * 0.95));
      bright *= 0.84 + 0.16 * Math.sin(r * 0.77 + c * 0.11 + 1.1);
      a = 0.54 + 0.30 * bright;
    } else {
      let n = 0; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (at(c + dc, r + dr)) n++;
      if (n) { const hh = hash(c, r, 7); if (hh < (n > 3 ? 0.36 : 0.18)) { a = 0.13 + 0.20 * hh; bright = 1.05; } }
    }
    if (a <= 0) continue;
    const px0 = x0 + c * cw, py0 = y0 + r * ch;
    for (let y = Math.max(0, py0); y < Math.min(h, py0 + ch); y++) for (let x = Math.max(0, px0); x < Math.min(w, px0 + cw); x++) {
      const k = (y * w + x) * 4;
      // every tile gets its own print density, so the letters are made of visible cells instead of a flat fill
      const ts = 0.86 + 0.22 * hash(Math.floor((x - cx + 9000) / TILE), Math.floor((y - cy + 9000) / TILE), 17);
      const edge = x === px0 || x === px0 + cw - 1 || y === py0 || y === py0 + ch - 1;
      const aa = Math.min(0.95, a + (edge ? 0.045 : 0));
      for (let q = 0; q < 3; q++) d[k + q] = Math.round(d[k + q] * (1 - aa) + ink[q] * bright * ts * aa);
    }
  }
}

// look: what one scene wants otherwise than the studio, for example { floor, far, line, lineStrength }.
// Optional: word (for example 'MANTIS') and wordInk ('#...'), the big block type on the wall.
export function paintBackdrop(w, h, look = {}) {
  const S = { ...STUDIO, ...look };
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = cv.getContext('2d');
  const img = g.createImageData(w, h), d = img.data, near = rgb(S.floor), far = rgb(S.far), line = rgb(S.line);
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
    const dx = (x - cx) / (w / 2), dy = (y - cy) / (h / 2), r = Math.hypot(dx * 0.82, dy * 0.9);
    const away = Math.exp(-r * r * 1.5), vig = 1 + (S.vignette - 1) * smooth(0.7, 1.5, r), grain = ((x * 7 + y * 13 + ((x * y) % 5)) % 16) / 16;
    for (let c = 0; c < 3; c++) { let v = far[c] + (near[c] - far[c]) * away; d[k + c] = Math.floor(v * vig + grain); }
    d[k + 3] = 255;
  }
  if (S.word) paintWord(d, w, h, S.word, S.wordInk);
  // Graph-paper hairlines over everything, including the letters: one lattice for wall, word and silhouette.
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
    if (mod(x - cx, TILE) && mod(y - cy, TILE)) continue;
    const dx = (x - cx) / (w / 2), dy = (y - cy) / (h / 2), r = Math.hypot(dx * 0.82, dy * 0.9), away = Math.exp(-r * r * 1.5);
    const l = S.lineStrength * (0.3 + 0.7 * away);
    for (let c = 0; c < 3; c++) d[k + c] = Math.round(d[k + c] * (1 - l) + line[c] * l);
  }
  g.putImageData(img, 0, 0);
  return cv;
}
