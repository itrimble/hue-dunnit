#!/usr/bin/env node
// Shows how a picture looks with a full-strength colour vision deficiency, using the same maths the themes are tested with.
// simulate.js protan|deutan|tritan in.png out.png     Needs ImageMagick ("magick").
import { execFileSync } from 'node:child_process';
import { simulate, toLinear, toGamma } from '../web/core.js';

const [kind, from, to] = process.argv.slice(2);
if (!['protan', 'deutan', 'tritan'].includes(kind) || !from || !to) { console.error('simulate.js protan|deutan|tritan in.png out.png'); process.exit(1); }
const size = execFileSync('magick', ['identify', '-format', '%wx%h', from], { encoding: 'utf8' });
const px = execFileSync('magick', [from, '-depth', '8', 'rgba:-'], { maxBuffer: 2 ** 30 }), seen = new Map();
for (let i = 0; i < px.length; i += 4) {
  const key = px[i] << 16 | px[i + 1] << 8 | px[i + 2];
  if (!seen.has(key)) seen.set(key, simulate([px[i], px[i + 1], px[i + 2]].map(c => toLinear(c / 255)), kind).map(c => Math.round(255 * toGamma(Math.min(1, Math.max(0, c))))));
  const c = seen.get(key); px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
execFileSync('magick', ['-size', size, '-depth', '8', 'rgba:-', to], { input: px, maxBuffer: 2 ** 30 });
