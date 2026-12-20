import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.CB_RESULT = join(mkdtempSync(join(tmpdir(), 'cb-')), 'result.json'); // never touches the real result
const { start } = await import('../src/serve.js');
const server = await start(0), port = server.address().port, here = `127.0.0.1:${port}`;
test.after(() => server.close());
const ask = (method, path, headers = {}, body) => new Promise((ok, no) => {
  const r = request({ host: '127.0.0.1', port, method, path, headers: { host: here, ...headers } }, res => { let t = ''; res.on('data', d => t += d).on('end', () => ok({ code: res.statusCode, text: t })); });
  r.on('error', no).end(body);
});
const good = { thresholds: { protan: .05, deutan: .09, tritan: .01 }, lines: [{ family: 'red-green', correct: true }, { family: 'universal', correct: true }], mode: 'dark' };
test('listens on this Mac only', () => assert.equal(server.address().address, '127.0.0.1'));
test('refuses bad answers, other sites, other hosts and other files, and saves nothing', async () => {
  const origin = `http://${here}`;
  assert.equal((await ask('POST', '/result', { origin }, '{}')).code, 400);
  assert.equal((await ask('POST', '/result', { origin }, JSON.stringify({ ...good, mode: '../x' }))).code, 400);
  assert.equal((await ask('POST', '/result', { origin: 'http://example.com' }, JSON.stringify(good))).code, 403);
  assert.equal((await ask('GET', '/', { host: 'example.com' })).code, 403);
  assert.equal((await ask('GET', '/../package.json')).code, 404);
  assert.ok(!existsSync(process.env.CB_RESULT));
});
test('saves a good result with the chosen theme', async () => {
  const r = await ask('POST', '/result', { origin: `http://${here}` }, JSON.stringify(good)); assert.equal(r.code, 200);
  const saved = JSON.parse(readFileSync(process.env.CB_RESULT)); assert.equal(saved.theme, 'red-green-dark'); assert.equal(saved.leaning, 'deutan');
});
