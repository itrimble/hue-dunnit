import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'cb-')); process.env.CB_STATE = join(dir, 'state.json'); // never touches real settings
const { themes, ordered, screen, use, undo } = await import('../src/cli.js'), oc = await import('../src/opencode.js'), { itermProfiles } = await import('../src/targets.js'), { contrast } = await import('../web/core.js');

const follow = (theme, mode, v, n = 0) => { if (n > 9) throw new Error('loop ' + v); if (!String(v).startsWith('$')) return v;
  const path = v.slice(1).split('.'); let o = path[0] === 'hue' ? theme[mode].hue : theme.base[path[0]]; for (const k of path.slice(1)) { if (typeof o === 'string') o = theme[mode].hue[o.split('.')[1]]; o = o[k]; } return follow(theme, mode, typeof o === 'object' ? o.base : o, n + 1); };
for (const t of themes) test(`OpenCode ${t.id}: every colour resolves and text is readable`, () => {
  const o = oc.build(t), mode = t.mode === 'light' ? 'light' : 'dark', at = v => follow(o, mode, v), need = t.mode === 'high-contrast' ? 7 : 4.5;
  (function walk(x) { for (const [k, v] of Object.entries(x)) if (typeof v === 'object' && !Array.isArray(v)) walk(v); else if (typeof v === 'string') assert.match(at(v), /^(#[0-9a-f]{6}|transparent)$/, k); })(o.base);
  for (const v of [...Object.values(o.base.syntax), ...Object.values(o.base.markdown), o.base.text.base, o.base.text.muted, ...Object.values(o.base.text.feedback).map(x => x.base)]) assert.ok(contrast(at(v), t.background) >= need, `${v} ${contrast(at(v), t.background).toFixed(2)}`);
  for (const k of ['added', 'removed']) { assert.ok(contrast(at(o.base.diff.text[k]), at(o.base.diff.background[k])) >= 3.9, `${k} ${contrast(at(o.base.diff.text[k]), at(o.base.diff.background[k])).toFixed(2)}`); assert.ok(contrast(t.foreground, at(o.base.diff.background[k])) >= 7); assert.ok(contrast(at(o.base.diff.lineNumber.text), at(o.base.diff.lineNumber.background[k])) >= 4.5); }
});
test('OpenCode keeps every other setting, and undo puts the old theme back', () => {
  const d = mkdtempSync(join(tmpdir(), 'cb-')), before = { plugins: ['x'], theme: { name: 'aura', mode: 'dark' }, tabs: { layout: 'horizontal' } }; writeFileSync(join(d, 'cli.json'), JSON.stringify(before));
  const was = oc.current(d); oc.install(themes, d); oc.use(themes[0], d); const now = JSON.parse(readFileSync(join(d, 'cli.json')));
  assert.equal(now.theme.name, 'cb-' + themes[0].id); assert.deepEqual({ ...now, theme: 0 }, { ...before, theme: 0 }); assert.equal(readdirSync(join(d, 'themes')).length, 9);
  oc.select(was, d); assert.deepEqual(JSON.parse(readFileSync(join(d, 'cli.json'))), before);
});
test('iTerm profiles are separate ones that set every colour for light and dark', () => {
  const p = itermProfiles(themes, 'Default').Profiles; assert.equal(new Set(p.map(x => x.Guid)).size, 9); for (const x of p) assert.equal(Object.keys(x).filter(k => k.includes('Color')).length, 72);
});
test('undo returns to your own colours after several themes, and one failure does not stop the rest', () => {
  let now = 'mine'; const T = { a: { label: 'A', look: () => now, use: t => { now = t.id; return 'ok'; }, undo: w => { now = w; } }, b: { label: 'B', look: () => { throw new Error('closed'); }, use() {}, undo() {} } };
  assert.match(use(themes[0], T, ['a', 'b']).join(), /A: on.*B: FAILED, closed/); use(themes[1], T, ['a']); assert.equal(now, themes[1].id); undo(T); assert.equal(now, 'mine'); assert.deepEqual(undo(T), ['Nothing to undo']);
});
test('the tested theme comes first and the screen fits a small window', () => {
  const r = { theme: 'red-green-high-contrast', recommended: 'red-green' }, l = ordered(r); assert.equal(l[0].id, r.theme); assert.equal(l[1].family, 'red-green');
  const lines = screen(l, 0, { a: { label: 'iTerm', on: true } }, r).split('\r\n'); assert.ok(lines.length <= 32, String(lines.length)); assert.ok(lines.every(x => x.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').length <= 80));
});
