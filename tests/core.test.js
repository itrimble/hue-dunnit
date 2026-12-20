import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Finder, AXES, plateColour, simulate, chromaticity, classify, recommend, strongest, contrast, difference, hexToLinear, linearToHex, inGamut, BRIGHTNESS } from '../web/core.js';

let seed = 7; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
/** A pretend person: sees the gap when the colours still differ after their colour vision is applied. */
function sit(kind, strength, sharpness = 0.006, trials = 10) {
  const t = {};
  for (const axis of AXES) {
    const f = new Finder(axis);
    for (let i = 0; i < trials; i++) {
      const shift = f.next(), [a, b] = [shift, 0].map(s => chromaticity(simulate(plateColour(axis, s, 0.18), kind, strength)));
      f.answer(shift, random() < Finder.chance(Math.hypot(a[0] - b[0], a[1] - b[1]), sharpness));
    }
    t[axis] = f.threshold;
  }
  return classify(t);
}
const rate = (kind, strength, family) => { let n = 0; for (let i = 0; i < 300; i++) n += sit(kind, strength).family === family; return n / 300; };

test('plates stay inside what an ordinary screen can show', () => {
  for (const a of AXES) { const s = strongest(a); assert.ok(s > 0.04, `${a} ${s}`); for (const Y of BRIGHTNESS) assert.ok(inGamut(plateColour(a, s, Y))); }
});
for (const [who, kind, strength, want] of [['typical vision', 'typical', 1, 'typical'], ['no red cones', 'protan', 1, 'red-green'], ['no green cones', 'deutan', 1, 'red-green'],
  ['weak red', 'protan', 0.8, 'red-green'], ['weak green', 'deutan', 0.8, 'red-green'], ['no blue cones', 'tritan', 1, 'blue-yellow']])
  test(`pretend people with ${who} get the right answer`, () => { const r = rate(kind, strength, want); console.log(`   ${who}: ${(100 * r).toFixed(0)}% of 300`); assert.ok(r >= 0.9, String(r)); });
test('someone who guesses every time is not told they have typical vision', () => {
  let n = 0; for (let i = 0; i < 300; i++) n += sit('typical', 1, 9).family === 'typical'; assert.ok(n / 300 < 0.02, String(n));
});
test('clear misses on real terminal lines overrule the plates', () => {
  const line = (family, correct) => ({ family, correct }), t = { protan: .05, deutan: .09, tritan: .01 };
  assert.equal(recommend(t, [line('red-green', true), line('universal', true)]).recommended, 'red-green');
  assert.equal(recommend(t, [line('red-green', false), line('red-green', false), line('universal', true)]).recommended, 'universal');
});

const themes = JSON.parse(readFileSync(new URL('../themes/themes.json', import.meta.url)));
const eyes = { 'red-green': ['typical', 'protan', 'deutan'], 'blue-yellow': ['typical', 'tritan'], universal: ['typical', 'protan', 'deutan', 'tritan'] };
test('hex survives a round trip', () => { for (const t of themes) for (const c of t.ansi) assert.equal(linearToHex(hexToLinear(c)), c); });
for (const t of themes) test(`${t.name}: readable, and red, green and yellow stay apart`, () => {
  const need = t.mode === 'high-contrast' ? 7 : 4.5;
  for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) assert.ok(contrast(t.ansi[i], t.background) >= need, `colour ${i} contrast ${contrast(t.ansi[i], t.background).toFixed(2)}`);
  assert.ok(contrast(t.foreground, t.selection) >= 4.5);
  const status = [], all = [];
  for (const e of eyes[t.family]) for (let i = 1; i < 7; i++) for (let j = 1; j < i; j++) { const d = difference(t.ansi[i], t.ansi[j], e); all.push(d); if (i < 4) status.push(d); }
  console.log(`   ${t.name}: closest of red/green/yellow ${Math.min(...status).toFixed(1)}, closest of all six ${Math.min(...all).toFixed(1)}`);
  assert.ok(Math.min(...status) >= 12, 'status colours too close'); assert.ok(Math.min(...all) >= 6, 'two colours too close');
});
