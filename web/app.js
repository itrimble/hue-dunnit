import { AXES, BRIGHTNESS, Finder, plateColour, linearToHex } from './core.js';
const app = document.getElementById('app'), themes = await (await fetch('themes.json')).json();
const PLATES = 10, SIDES = ['up', 'left', 'down', 'right'], ARROWS = ['↑', '←', '↓', '→'], ANGLE = { right: 0, down: 90, left: 180, up: 270 };
const any = list => list[Math.floor(Math.random() * list.length)], shuffle = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const show = (...kids) => app.replaceChildren(...kids);

function plate(axis, shift, side) {
  const c = el('canvas', { width: 880, height: 880 }), g = c.getContext('2d'), dots = [], mid = 440;
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'A disc of dots with a C shape hidden in it');
  for (const [size, tries] of [[19, 900], [14, 2500], [9, 6000], [6, 9000]]) for (let i = 0; i < tries; i++) {
    const x = Math.random() * 880, y = Math.random() * 880;
    if (Math.hypot(x - mid, y - mid) + size > 436 || dots.some(d => (d.x - x) ** 2 + (d.y - y) ** 2 < (d.r + size + 2) ** 2)) continue;
    dots.push({ x, y, r: size });
  }
  for (const d of dots) {
    const dx = d.x - mid, dy = d.y - mid, r = Math.hypot(dx, dy), off = Math.abs(((Math.atan2(dy, dx) * 180 / Math.PI - ANGLE[side] + 540) % 360) - 180);
    const inC = r > 150 && r < 300 && !(off < 90 && Math.abs(ANGLE[side] % 180 ? dx : dy) < 75);
    const Y = BRIGHTNESS[0] + Math.random() * (BRIGHTNESS[1] - BRIGHTNESS[0]); // random brightness, so only colour gives the C away
    g.fillStyle = linearToHex(plateColour(axis, inC ? shift : 0, Y)); g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill();
  }
  return c;
}
const bar = (n, of) => { const p = el('progress', { value: n, max: of }); p.setAttribute('aria-label', 'Progress'); return p; };

function plates() {
  const finders = AXES.map(a => new Finder(a)), order = Array.from({ length: PLATES }, () => shuffle([0, 1, 2])).flat(); let n = 0;
  return new Promise(done => {
    let pick; const keys = e => { const i = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].indexOf(e.key); if (i >= 0 && !e.repeat) { e.preventDefault(); pick(SIDES[i]); } };
    addEventListener('keydown', keys);
    (function next() {
      if (n === order.length) { removeEventListener('keydown', keys); return done(Object.fromEntries(finders.map(f => [f.axis, f.threshold]))); }
      const f = finders[order[n]], shift = f.next(), side = any(SIDES);
      pick = answer => { f.answer(shift, answer === side); n++; next(); };
      const pad = el('div', { className: 'pad' }, ...SIDES.map((s, i) => { const b = el('button', { textContent: ARROWS[i], onclick: () => pick(s) }); b.setAttribute('aria-label', 'Gap ' + s); return b; }));
      show(bar(n, order.length + 9), el('p', { textContent: 'Where is the gap in the C? If you cannot see it, guess.' }), plate(f.axis, shift, side), pad, el('p', { className: 'small', textContent: `Arrow keys work too. ${n + 1} of ${order.length}` }));
    })();
  });
}
async function lines() {
  const out = [], set = shuffle(themes.filter(t => t.mode === 'dark').flatMap(t => [[1, 2], [2, 3], [1, 3]].map(p => [t, shuffle(p)]))); // red, green and yellow in pairs
  for (const [i, [t, [most, odd]]] of set.entries()) await new Promise(next => {
    const at = Math.floor(Math.random() * 4), box = el('div', { className: 'term' }); box.style.background = t.background;
    for (let k = 0; k < 4; k++) { const b = el('button', { textContent: `${k + 1}  src/session.js   build step finished`, onclick: () => { out.push({ family: t.family, correct: k === at }); next(); } }); b.style.color = t.ansi[k === at ? odd : most]; box.append(b); }
    show(bar(30 + i, 39), el('p', { textContent: 'One line is a different colour. Click it. If they all look the same, guess.' }), box, el('p', { className: 'small', textContent: `${i + 1} of ${set.length}` }));
  });
  return out;
}
const mode = () => new Promise(done => {
  const box = el('div', { className: 'modes' });
  for (const [id, label] of [['dark', 'Dark'], ['high-contrast', 'High contrast (black)'], ['light', 'Light']]) {
    const t = themes.find(x => x.family === 'universal' && x.mode === id), b = el('button', { onclick: () => done(id) }); b.style.cssText = `background:${t.background};color:${t.foreground}`;
    const row = (i, s) => { const d = el('div', { textContent: s }); d.style.color = t.ansi[i]; return d; };
    b.append(el('strong', { textContent: label }), row(2, '+ added line    passed'), row(1, '- removed line  failed'), row(3, '! warning'), row(8, '# quiet comment text')); box.append(b);
  }
  show(el('h1', { textContent: 'Last one: which is easiest to read?' }), box);
});
async function save(body) {
  try {
    const r = await fetch('result', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(await r.text());
    const x = await r.json(), t = themes.find(k => k.id === x.theme);
    const said = { typical: 'No clear colour weakness showed up in this short test.', 'red-green': 'Reds and greens were harder for you than expected.', 'blue-yellow': 'Blues and yellows were harder for you than expected.', universal: 'Both red-green and blue-yellow were harder for you than expected.' }[x.family];
    show(el('h1', { textContent: 'Saved' }), el('p', { textContent: said }), el('p', {}, 'Suggested theme: ', el('strong', { textContent: t.name })), el('p', { className: 'small', textContent: 'This helps pick a theme. It is not a medical diagnosis: an optician can test properly. You can close this tab.' }));
  } catch (e) { show(el('h1', { textContent: 'Not saved yet' }), el('p', { textContent: 'The test on this Mac did not answer: ' + e.message }), el('button', { className: 'go', textContent: 'Try saving again', onclick: () => save(body) })); }
}
show(el('h1', { textContent: 'Which colours work for you?' }), el('p', { textContent: 'About 40 quick looks. Your answers choose the terminal theme.' }),
  el('ul', {}, ...['Use the screen you code on, at your usual brightness.', 'Turn off Night Shift, True Tone and any colour filter. They change the result.', 'Wear your usual glasses, but not tinted ones.', 'Many plates are meant to be almost invisible. Guessing is right.'].map(t => el('li', { textContent: t }))),
  el('button', { className: 'go', textContent: 'Start', onclick: async () => { const thresholds = await plates(), l = await lines(); await save({ thresholds, lines: l, mode: await mode() }); } }));
