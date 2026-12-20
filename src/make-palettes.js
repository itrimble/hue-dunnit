// Searches for theme colours that stay apart for each kind of colour vision and stay readable. Same seed, same result.
import { writeFileSync } from 'node:fs';
import { fromOklch, inGamut, linearToHex, hexToLinear, simulate, oklab, contrast } from '../web/core.js';

const HUES = {
  'red-green': { red: [25, 62], green: [160, 225], yellow: [88, 112], blue: [245, 280], magenta: [305, 350], cyan: [190, 225] },
  'blue-yellow': { red: [12, 35], green: [138, 172], yellow: [75, 110], blue: [250, 290], magenta: [318, 358], cyan: [185, 215] },
  universal: { red: [20, 50], green: [155, 205], yellow: [85, 112], blue: [245, 285], magenta: [310, 350], cyan: [190, 225] },
};
const EYES = { 'red-green': ['typical', 'protan', 'deutan'], 'blue-yellow': ['typical', 'tritan'], universal: ['typical', 'protan', 'deutan', 'tritan'] };
const LABEL = { 'red-green': 'Red-Green', 'blue-yellow': 'Blue-Yellow', universal: 'Universal' };
const MODES = {
  dark: { bg: '#12161c', fg: '#dde3ea', grey: ['#2a313a', '#c5cdd6', '#8a95a3', '#ffffff'], min: 4.6, L: [0.55, 0.95] },
  light: { bg: '#fcfcfa', fg: '#1f252c', grey: ['#1f252c', '#5f6873', '#6b7480', '#3a424c'], min: 4.6, L: [0.25, 0.62] },
  'high-contrast': { bg: '#000000', fg: '#ffffff', grey: ['#333a44', '#dfe5ec', '#a3adba', '#ffffff'], min: 7, L: [0.62, 0.97] },
};
const NAMES = ['red', 'green', 'yellow', 'blue', 'magenta', 'cyan'], STATUS = new Set(['red', 'green', 'yellow']);
let seed = 1; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const clip = v => v.map(c => Math.min(1, Math.max(0, c)));

function views(hex, eyes) { const rgb = hexToLinear(hex); return eyes.map(e => oklab(clip(simulate(rgb, e)))); }
function score(p, eyes, fg) {
  let worst = Infinity; const v = p.map(c => views(c.hex, eyes)), text = views(fg, eyes);
  for (let e = 0; e < eyes.length; e++) for (let i = 0; i < 6; i++) {
    for (let j = 0; j < i; j++) {
      const d = Math.hypot(...v[i][e].map((x, k) => x - v[j][e][k]));
      worst = Math.min(worst, STATUS.has(NAMES[i]) && STATUS.has(NAMES[j]) ? d / 1.7 : d); // red, green and yellow carry meaning
    }
    if (STATUS.has(NAMES[i])) worst = Math.min(worst, Math.hypot(...v[i][e].map((x, k) => x - text[e][k])));
  }
  return worst;
}
function colour(L, C, h, mode) {
  while (C > 0.02 && !inGamut(fromOklch(L, C, h))) C -= 0.005;
  const hex = linearToHex(fromOklch(L, C, h));
  return C > 0.045 && contrast(hex, mode.bg) >= mode.min ? { L, C, h, hex } : null;
}
function search(family, mode) {
  const eyes = EYES[family], pick = n => { for (;;) { const [a, b] = HUES[family][n], c = colour(mode.L[0] + random() * (mode.L[1] - mode.L[0]), 0.06 + random() * 0.16, a + random() * (b - a), mode); if (c) return c; } };
  let best = null, bestScore = -1;
  for (let start = 0; start < 6; start++) {
    let now = NAMES.map(pick), s = score(now, eyes, mode.fg);
    for (let i = 0, N = 9000; i < N; i++) {
      const heat = 0.03 * (1 - i / N) ** 2, k = Math.floor(random() * 6), [a, b] = HUES[family][NAMES[k]], o = now[k], w = 0.15 + 0.85 * (1 - i / N);
      const c = random() < 0.05 ? pick(NAMES[k]) : colour(Math.min(mode.L[1], Math.max(mode.L[0], o.L + (random() - .5) * .25 * w)), Math.min(.24, Math.max(.05, o.C + (random() - .5) * .12 * w)), Math.min(b, Math.max(a, o.h + (random() - .5) * 40 * w)), mode);
      if (!c) continue;
      const next = now.with(k, c), t = score(next, eyes, mode.fg);
      if (t > s || random() < Math.exp((t - s) / (heat + 1e-6))) { now = next; s = t; if (s > bestScore) { bestScore = s; best = now; } }
    }
  }
  return best;
}
const towards = (hex, other, part) => linearToHex(hexToLinear(hex).map((c, i) => c + (hexToLinear(other)[i] - c) * part));

const themes = [];
for (const family of Object.keys(HUES)) for (const [modeName, mode] of Object.entries(MODES)) {
  const c = Object.fromEntries(search(family, mode).map((x, i) => [NAMES[i], x.hex])), bright = h => towards(h, mode.fg, modeName === 'light' ? 0.25 : 0.22), [black, white, brightBlack, brightWhite] = mode.grey;
  themes.push({
    id: `${family}-${modeName}`, name: `CB ${LABEL[family]} ${modeName === 'high-contrast' ? 'High Contrast' : modeName === 'dark' ? 'Dark' : 'Light'}`, family, mode: modeName,
    background: mode.bg, foreground: mode.fg, cursor: c.yellow, cursorText: mode.bg, selection: towards(mode.bg, c.blue, modeName === 'light' ? 0.22 : 0.16), selectionText: mode.fg,
    ansi: [black, ...NAMES.map(n => c[n]), white, brightBlack, ...NAMES.map(n => bright(c[n])), brightWhite],
  });
}
writeFileSync(new URL('../themes/themes.json', import.meta.url), JSON.stringify(themes, null, 1) + '\n');
console.log(`${themes.length} themes written`);
