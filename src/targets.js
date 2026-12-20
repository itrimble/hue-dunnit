// The three places a theme can go. Every place has install, look (what is set now), use and undo.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as oc from './opencode.js';

const root = fileURLToPath(new URL('..', import.meta.url));
export const guid = t => { const h = createHash('sha256').update('cb-theme ' + t.id).digest('hex').toUpperCase(); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`; };
const part = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); return { 'Red Component': r, 'Green Component': g, 'Blue Component': b, 'Alpha Component': 1, 'Color Space': 'sRGB' }; };
export function itermProfiles(themes, parent) {
  return { Profiles: themes.map(t => {
    const c = { Foreground: t.foreground, Background: t.background, Bold: t.foreground, Link: t.ansi[4], Selection: t.selection, 'Selected Text': t.selectionText, Cursor: t.cursor, 'Cursor Text': t.cursorText, ...Object.fromEntries(t.ansi.map((x, i) => [`Ansi ${i}`, x])) };
    const colors = {}; for (const [k, v] of Object.entries(c)) for (const m of ['', ' (Light)', ' (Dark)']) colors[`${k} Color${m}`] = part(v);
    return { Name: t.name, Guid: guid(t), 'Dynamic Profile Parent Name': parent, Tags: ['Colourblind'], ...colors };
  }) };
}
const iterm = job => JSON.parse(execFileSync(join(root, '.venv/bin/python'), [join(root, 'src/iterm.py')], { input: JSON.stringify(job), encoding: 'utf8', timeout: 60000, stdio: ['pipe', 'pipe', 'pipe'] }));
function terminal(job) {
  const dir = mkdtempSync(join(tmpdir(), 'cb-')); try { writeFileSync(join(dir, 'job.json'), JSON.stringify(job)); return JSON.parse(execFileSync('/usr/bin/osascript', ['-l', 'JavaScript', join(root, 'src/terminal.jxa.js'), join(dir, 'job.json')], { encoding: 'utf8', timeout: 60000 })); } finally { rmSync(dir, { recursive: true }); }
}
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

export const TARGETS = {
  iterm: { label: 'iTerm',
    look: () => { const s = iterm({ do: 'status', colors: true }); return { default: s.default, sessions: s.sessions }; },
    install(themes) {
      const now = iterm({ do: 'status' }), dir = join(homedir(), 'Library/Application Support/iTerm2/DynamicProfiles'); mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'Colourblind Themes.json'), JSON.stringify(itermProfiles(themes, now.names[now.default]), null, 1));
      for (let i = 0; i < 20; i++) { const n = iterm({ do: 'status' }).names; if (themes.every(t => n[guid(t)])) return; wait(300); } throw new Error('iTerm did not pick up the themes');
    },
    use: t => { const s = iterm({ do: 'use', guid: guid(t), theme: t }); return `new windows, and ${s.count - s.failed} of ${s.count} open ones`; }, undo: was => { iterm({ do: 'undo', was }); } },
  terminal: { label: 'Terminal',
    look: () => { const { default: d, startup, tabs } = terminal({ do: 'look' }); return { default: d, startup, tabs }; },
    install(themes) {
      const now = terminal({ do: 'look' }), missing = themes.filter(t => !now.sets.includes(t.name)); if (!missing.length) return;
      const dir = mkdtempSync(join(tmpdir(), 'cb-terminal-'));
      try {
        terminal({ do: 'files', themes: missing, like: now.default, dir });
        for (const t of missing) execFileSync('/usr/bin/open', ['-g', '-a', 'Terminal', join(dir, t.name + '.terminal')]); // Terminal's own import, which opens a window each
        let s; for (let i = 0; i < 40; i++) { s = terminal({ do: 'look' }); if (missing.every(t => s.sets.includes(t.name)) && s.windows.length >= now.windows.length + missing.length) break; wait(400); }
        terminal({ do: 'close', keep: now.windows, names: missing.map(t => t.name) });
        if (!missing.every(t => s.sets.includes(t.name))) throw new Error('Terminal did not import every theme');
      } finally { rmSync(dir, { recursive: true }); }
    },
    use: t => { const s = terminal({ do: 'use', name: t.name }); return `new windows, and ${Object.keys(s.tabs).length} open`; }, undo: was => { terminal({ do: 'undo', was }); } },
  opencode: { label: 'OpenCode', look: () => ({ theme: oc.current() }), install: themes => oc.install(themes), use: t => { oc.use(t); return 'from its next start'; }, undo: was => oc.select(was.theme) },
};
