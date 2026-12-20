// Turns a theme into an OpenCode theme file and selects it. The token tree in themes/opencode-base.json is OpenCode's own (MIT).
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const BASE = JSON.parse(readFileSync(new URL('../themes/opencode-base.json', import.meta.url)));
export const configDir = () => process.env.CB_OPENCODE_DIR || join(homedir(), '.config/opencode');
const bytes = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, part) => '#' + bytes(a).map((c, i) => Math.round(c + (bytes(b)[i] - c) * part).toString(16).padStart(2, '0')).join('');

export function build(t) {
  const { background: bg, foreground: fg } = t, [, red, green, yellow, blue, magenta, cyan, , quiet] = t.ansi;
  const ramp = c => ({ 100: mix(c, fg, .85), 200: mix(c, fg, .5), 300: mix(c, fg, .25), 400: c, 500: mix(bg, c, .5), 600: mix(bg, c, .3), 700: mix(bg, c, .18), 800: mix(bg, c, .1), 900: mix(bg, c, .04) });
  const gray = { 100: fg, 200: mix(quiet, fg, .5), 300: quiet, 400: mix(bg, fg, .33), 500: mix(bg, fg, .2), 600: mix(bg, fg, .14), 700: mix(bg, fg, .09), 800: mix(bg, fg, .05), 900: bg };
  const base = structuredClone(BASE);
  base.text.feedback.warning.base = yellow; base.border.base = mix(bg, fg, .38); base.scrollbar.base = mix(bg, fg, .45);
  base.diff = { text: { added: green, removed: red, context: quiet, hunkHeader: blue }, background: { added: mix(bg, green, .12), removed: mix(bg, red, .12), context: '$hue.neutral.700' },
    highlight: { added: mix(green, fg, .3), removed: mix(red, fg, .3) }, lineNumber: { text: mix(quiet, fg, .4), background: { added: mix(bg, green, .18), removed: mix(bg, red, .18) } } };
  base.syntax = { comment: quiet, keyword: magenta, function: blue, variable: fg, string: green, number: yellow, type: cyan, operator: fg, punctuation: fg };
  base.markdown = { text: fg, heading: yellow, link: blue, linkText: cyan, code: green, blockQuote: quiet, emphasis: cyan, strong: yellow, horizontalRule: quiet, listItem: blue, listEnumeration: blue, image: blue, imageText: cyan, codeBlock: fg };
  return { $schema: 'https://opencode.ai/theme.json', base, [t.mode === 'light' ? 'light' : 'dark']: { hue: { gray, red: ramp(red), orange: ramp(yellow), yellow: ramp(yellow), green: ramp(green), cyan: ramp(cyan), blue: ramp(blue), purple: ramp(magenta), accent: '$hue.blue', interactive: '$hue.blue', neutral: '$hue.gray' } } };
}
function save(path, value) { writeFileSync(path + '.new', JSON.stringify(value, null, 2) + '\n', { mode: 0o600 }); renameSync(path + '.new', path); }
export function install(themes, dir = configDir()) { mkdirSync(join(dir, 'themes'), { recursive: true }); for (const t of themes) save(join(dir, 'themes', `cb-${t.id}.json`), build(t)); }
const read = dir => existsSync(join(dir, 'cli.json')) ? JSON.parse(readFileSync(join(dir, 'cli.json'), 'utf8')) : {};
export const current = (dir = configDir()) => read(dir).theme ?? null;
/** Changes only the theme setting and leaves every other setting as it was. */
export function select(theme, dir = configDir()) { const c = read(dir); if (theme) c.theme = theme; else delete c.theme; save(join(dir, 'cli.json'), c); }
export const use = (t, dir = configDir()) => select({ ...(current(dir) ?? {}), name: `cb-${t.id}` }, dir);
