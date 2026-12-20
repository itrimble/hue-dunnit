#!/usr/bin/env node
// A sample screen drawn with the terminal's own 16 colours, so it looks like whatever theme the window has.
// demo.js [title]            print it once
// demo.js [title] --hold F   print it, create F, and stay until F is deleted (used for the screenshots)
import { writeFileSync, existsSync } from 'node:fs';

const args = process.argv.slice(2), at = args.indexOf('--hold'), hold = at >= 0 ? args.splice(at, 2)[1] : null, title = args[0] ?? 'This terminal';
const NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];
const c = (n, s) => `\x1b[${n}m${s}\x1b[0m`, red = s => c(31, s), green = s => c(32, s), yellow = s => c(33, s), blue = s => c(34, s), magenta = s => c(35, s), cyan = s => c(36, s), quiet = s => c(90, s), bold = s => c(1, s);
const swatch = base => NAMES.map((_, i) => `\x1b[${base + 10 + i}m       \x1b[0m`).join(' ');
const label = base => NAMES.map((n, i) => (i === 0 && base === 30 ? n.padEnd(7) : c(base + i, n.padEnd(7)))).join(' ');
const rows = ['', bold(title), '', swatch(30), label(30), swatch(90), label(90), '',
  `${blue('~/projects/app')} $ npm test`,
  `${green('✓ passed')}   login remembers you`,
  `${green('✓ passed')}   search finds the right file`,
  `${red('✗ failed')}   checkout adds the tax`,
  `${yellow('! warning')}  config.json is out of date`, '',
  `${blue('~/projects/app')} $ git diff`,
  quiet('@@ checkout.js @@'),
  red('- const total = price;'),
  green('+ const total = price + tax;'), '',
  `${magenta('export function')} ${blue('greet')}(name) {  ${quiet('// a quiet comment')}`,
  `  ${magenta('return')} ${green('`Hello, ${')}name${green('}`')}.${cyan('repeat')}(${yellow('2')});`,
  '}', ''];
const text = rows.map(r => '  ' + r).join('\r\n');
if (!hold) console.log(text.replaceAll('\r', ''));
else {
  const draw = () => process.stdout.write('\x1b[2J\x1b[H' + text);
  process.stdout.write('\x1b]0;Hue Dunnit\x07\x1b[?1049h\x1b[?25l'); draw(); process.stdout.on('resize', draw);
  writeFileSync(hold, ''); const t = setInterval(() => { if (!existsSync(hold)) { clearInterval(t); process.stdout.write('\x1b[?25h\x1b[?1049l'); } }, 100);
}
