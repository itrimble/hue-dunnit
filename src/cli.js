#!/usr/bin/env node
// hue-dunnit: pick a colourblind-friendly theme for iTerm, Terminal and OpenCode.
import { readFileSync, writeFileSync, existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = fileURLToPath(new URL('..', import.meta.url)), STATE = process.env.CB_STATE || root + 'state.json';
export const themes = JSON.parse(readFileSync(root + 'themes/themes.json'));
const load = p => existsSync(p) ? JSON.parse(readFileSync(p)) : null, result = () => load(root + 'result.json');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(';'), RESET = '\x1b[0m';
export const ordered = r => [...themes].sort((a, b) => (b.id === r?.theme) - (a.id === r?.theme) || (b.family === r?.recommended) - (a.family === r?.recommended));

export function preview(t, width = 58) {
  const line = (...parts) => { const n = parts.reduce((s, [, x]) => s + x.length, 0); return `\x1b[48;2;${rgb(t.background)}m ` + parts.map(([c, x]) => `\x1b[38;2;${rgb(c)}m${x}`).join('') + ' '.repeat(Math.max(0, width - n - 1)) + RESET; };
  const [, red, green, yellow, blue, magenta, cyan, , quiet] = t.ansi, fg = t.foreground;
  return [line([fg, '']), line([blue, '~/projects '], [fg, '$ npm test']), line([green, '✓ passed  '], [fg, '22 checks']), line([red, '✗ failed  '], [fg, '1 check']), line([yellow, '! warning '], [fg, 'old config']),
    line([red, '- const theme = "old"']), line([green, '+ const theme = "new"']), line([magenta, 'return '], [cyan, 'String'], [fg, '(name) '], [quiet, '// quiet comment']), line([fg, ''])];
}
export function screen(list, at, on, r, message = '') {
  const t = list[at], rows = list.map((x, i) => `${i === at ? '\x1b[7m ▸ ' : '   '}${x.name.padEnd(30)}${x.id === r?.theme ? 'from your test' : '              '} ${RESET}`);
  const where = Object.entries(on).map(([k, v], i) => `${i + 1} [${v.on ? 'x' : ' '}] ${v.label}`).join('   ');
  return ['', '  \x1b[1mColourblind themes\x1b[0m', '', ...rows, '', ...preview(t).map(x => '  ' + x), '', `  Use in:  ${where}`, '', '  ↑↓ choose   Enter use it   1 2 3 places   u undo   q quit', message && '  ' + message, ''].join('\r\n');
}
/** Remembers how things were before the first change, so undo goes back to your own colours and not to another of these themes. */
export function use(t, TARGETS, places, state = load(STATE) ?? { was: {} }) {
  const said = [];
  for (const k of places) try {
    if (!state.was[k]) { state.was[k] = TARGETS[k].look(); writeFileSync(STATE, JSON.stringify(state, null, 1), { mode: 0o600 }); }
    said.push(`${TARGETS[k].label}: on (${TARGETS[k].use(t)})`);
  } catch (e) { said.push(`${TARGETS[k].label}: FAILED, ${why(e)}`); }
  return said;
}
export function undo(TARGETS, state = load(STATE) ?? { was: {} }) {
  const said = [];
  for (const k of Object.keys(state.was)) try { TARGETS[k].undo(state.was[k]); delete state.was[k]; said.push(`${TARGETS[k].label}: your own colours are back`); } catch (e) { said.push(`${TARGETS[k].label}: FAILED, ${why(e)}`); }
  writeFileSync(STATE, JSON.stringify(state, null, 1), { mode: 0o600 }); return said.length ? said : ['Nothing to undo'];
}
const why = e => String(e.stderr || e.message).trim().split('\n').pop().slice(0, 200);

async function pick(TARGETS) {
  const r = result(), list = ordered(r), on = Object.fromEntries(Object.entries(TARGETS).map(([k, v]) => [k, { label: v.label, on: true }])), { stdin, stdout } = process; let at = 0, message = '';
  const draw = () => stdout.write('\x1b[H' + screen(list, at, on, r, message).replaceAll('\r\n', '\x1b[K\r\n') + '\x1b[J');
  stdin.setRawMode(true); stdout.write('\x1b[?1049h\x1b[?25l'); const leave = () => stdout.write('\x1b[?25h\x1b[?1049l'); process.on('exit', leave); draw();
  for await (const key of stdin.setEncoding('utf8')) {
    if (key === 'q' || key === '\x03' || key === '\x1b') break;
    if (key === '\x1b[A' || key === 'k') at = (at + list.length - 1) % list.length; else if (key === '\x1b[B' || key === 'j') at = (at + 1) % list.length;
    else if ('123'.includes(key)) { const k = Object.keys(on)[key - 1]; on[k].on = !on[k].on; }
    else if (key === '\r' || key === 'u') { message = 'Working…'; draw(); message = (key === 'u' ? undo(TARGETS) : use(list[at], TARGETS, Object.keys(on).filter(k => on[k].on))).join('\r\n  ') || 'Choose at least one place'; }
    else continue;
    draw();
  }
  process.exit(0);
}
async function main([cmd, id, flag, only]) {
  if (cmd === 'test') return spawn('node', [root + 'src/serve.js'], { stdio: 'inherit' }).once('spawn', () => setTimeout(() => spawn('open', ['http://127.0.0.1:47615/']), 700));
  const { TARGETS } = await import('./targets.js'), places = flag === '--only' ? only.split(',') : Object.keys(TARGETS);
  if (places.some(p => !TARGETS[p])) throw new Error(`places are ${Object.keys(TARGETS).join(', ')}`);
  if (cmd === 'install') { for (const [, v] of Object.entries(TARGETS)) try { v.install(themes); console.log(`${v.label}: ${themes.length} themes installed`); } catch (e) { console.log(`${v.label}: FAILED, ${why(e)}`); process.exitCode = 1; } return; }
  if (cmd === 'list') return ordered(result()).forEach(t => console.log(t.id.padEnd(28) + t.name + (t.id === result()?.theme ? '  (from your test)' : '')));
  if (cmd === 'use') { const t = themes.find(x => x.id === id); if (!t) throw new Error('no such theme; try: hue-dunnit list'); const said = use(t, TARGETS, places); console.log(said.join('\n')); if (said.some(x => x.includes('FAILED'))) process.exitCode = 1; return; }
  if (cmd === 'undo') return console.log(undo(TARGETS).join('\n'));
  if (cmd || !process.stdin.isTTY) return console.log('hue-dunnit            open the picker\nhue-dunnit list       show the themes\nhue-dunnit use NAME   use one everywhere (add --only iterm,terminal,opencode to choose)\nhue-dunnit undo       go back to your own colours\nhue-dunnit test       take the colour test again\nhue-dunnit install    add the themes again');
  return pick(TARGETS);
}
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
