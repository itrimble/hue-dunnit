// Serves the colour test on this Mac only and saves the result next to the themes.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { classify, recommend, AXES } from '../web/core.js';

const root = fileURLToPath(new URL('..', import.meta.url)), out = process.env.CB_RESULT || root + 'result.json';
const FILES = { '/': ['web/index.html', 'text/html'], '/app.js': ['web/app.js', 'text/javascript'], '/core.js': ['web/core.js', 'text/javascript'], '/themes.json': ['themes/themes.json', 'application/json'] };
const FAMILIES = ['red-green', 'blue-yellow', 'universal'], MODES = ['dark', 'light', 'high-contrast'];

export function check(body) {
  const t = body?.thresholds, l = body?.lines;
  if (!t || !AXES.every(a => Number.isFinite(t[a]) && t[a] > 0 && t[a] < 1)) throw new Error('thresholds missing');
  if (!Array.isArray(l) || l.length > 60 || !l.every(x => FAMILIES.includes(x.family) && typeof x.correct === 'boolean')) throw new Error('line answers missing');
  if (!MODES.includes(body.mode)) throw new Error('mode missing');
  const thresholds = Object.fromEntries(AXES.map(a => [a, +t[a].toFixed(4)])), lines = l.map(({ family, correct }) => ({ family, correct }));
  const r = recommend(thresholds, lines);
  return { taken: new Date().toISOString(), thresholds, lines, mode: body.mode, plates: classify(thresholds), ...r, theme: `${r.recommended}-${body.mode}` };
}
export function start(port, saved = () => {}) {
  const server = createServer(async (req, res) => {
    const send = (code, type, body) => { res.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store' }); res.end(body); };
    const here = `127.0.0.1:${server.address().port}`;
    if (req.headers.host !== here) return send(403, 'text/plain', 'wrong host');
    try {
      if (req.method === 'GET' && FILES[req.url]) return send(200, FILES[req.url][1], await readFile(root + FILES[req.url][0]));
      if (req.method === 'POST' && req.url === '/result') {
        if (req.headers.origin !== `http://${here}`) return send(403, 'text/plain', 'wrong origin');
        let text = ''; for await (const part of req) { text += part; if (text.length > 20000) return send(413, 'text/plain', 'too large'); }
        const result = check(JSON.parse(text)); await writeFile(out, JSON.stringify(result, null, 1) + '\n');
        console.log('RESULT SAVED', result.theme); send(200, 'application/json', JSON.stringify(result)); return saved();
      }
      send(404, 'text/plain', 'not found');
    } catch (e) { send(400, 'text/plain', e.message); }
  });
  return new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', () => ok(server)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await start(Number(process.env.PORT ?? 47615), () => setTimeout(() => process.exit(0), 1500)); // done once the result is saved
  console.log(`Colour test: http://127.0.0.1:${s.address().port}/`); }
