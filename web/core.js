// Colour maths and test logic, shared by the test page, the theme maker and the unit tests. No dependencies.
export const toLinear = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
export const toGamma = c => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
export const hexToLinear = h => [1, 3, 5].map(i => toLinear(parseInt(h.slice(i, i + 2), 16) / 255));
export const linearToHex = rgb => '#' + rgb.map(c => Math.round(255 * toGamma(Math.min(1, Math.max(0, c)))).toString(16).padStart(2, '0')).join('');
export const inGamut = rgb => rgb.every(c => c >= -1e-4 && c <= 1.0001);
const times = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);

export const luminance = rgb => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
export const contrast = (a, b) => { const [x, y] = [luminance(hexToLinear(a)), luminance(hexToLinear(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// Full-strength simulations on linear RGB. Red and green: Machado, Oliveira and Fernandes (2009). Blue: Brettel, Vienot and
// Mollon (1997), constants from the public-domain libDaltonLens, because the 2009 model is not accurate for missing blue cones.
const SIM = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
};
const TRITAN = { side: [0.03901, -0.02788, -0.01113],
  one: [[1.01277, 0.13548, -0.14826], [-0.01243, 0.86812, 0.14431], [0.07589, 0.80500, 0.11911]],
  two: [[0.93678, 0.18979, -0.12657], [0.06154, 0.81526, 0.12320], [-0.37562, 1.12767, 0.24796]] };
const tritan = v => times(times([TRITAN.side], v)[0] >= 0 ? TRITAN.one : TRITAN.two, v);
export function simulate(rgb, kind, strength = 1) {
  if (kind === 'typical') return rgb;
  const seen = kind === 'mono' ? Array(3).fill(luminance(rgb)) : kind === 'tritan' ? tritan(rgb) : times(SIM[kind], rgb);
  return rgb.map((c, i) => c + (seen[i] - c) * strength);
}

export function oklab(rgb) {
  const [l, m, s] = times([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], rgb).map(Math.cbrt);
  return times([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]], [l, m, s]);
}
export function fromOklch(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const lms = times([[1, 0.3963377774, 0.2158037573], [1, -0.1055613458, -0.0638541728], [1, -0.0894841775, -1.2914855480]], [L, a, b]).map(x => x ** 3);
  return times([[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.7076147010]], lms);
}
/** How different two colours look to someone with this vision. About 2 is barely visible side by side. */
export const difference = (a, b, kind = 'typical', strength = 1) => {
  const clip = v => v.map(c => Math.min(1, Math.max(0, c)));
  const [p, q] = [a, b].map(h => oklab(clip(simulate(hexToLinear(h), kind, strength))));
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

// ---- Dot plates. A ring with a gap, coloured along one line of colours that a given colour blindness confuses.
const XYZ = [[0.4123908, 0.3575843, 0.1804808], [0.2126390, 0.7151687, 0.0721923], [0.0193308, 0.1191948, 0.9505322]];
const RGB = [[3.2409699, -1.5373832, -0.4986108], [-0.9692436, 1.8759675, 0.0415551], [0.0556301, -0.2039770, 1.0569715]];
export const GREY = [0.1977, 0.4689];
const CONFUSION = { protan: [0.678, 0.501], deutan: [-1.217, 0.782], tritan: [0.257, 0] };
export const AXES = ['protan', 'deutan', 'tritan'];
export const BRIGHTNESS = [0.11, 0.27];
export function plateColour(axis, shift, Y) {
  const [cu, cv] = CONFUSION[axis], d = Math.hypot(cu - GREY[0], cv - GREY[1]);
  const u = GREY[0] + shift * (cu - GREY[0]) / d, v = GREY[1] + shift * (cv - GREY[1]) / d;
  return times(RGB, [Y * 9 * u / (4 * v), Y, Y * (12 - 3 * u - 20 * v) / (4 * v)]);
}
export function chromaticity(rgb) { const [X, Y, Z] = times(XYZ, rgb), s = X + 15 * Y + 3 * Z; return [4 * X / s, 9 * Y / s]; }
/** The strongest colour this axis can show on an ordinary sRGB screen at every brightness used. */
export function strongest(axis) {
  let s = 0;
  while (s < 0.12 && BRIGHTNESS.every(Y => inGamut(plateColour(axis, s + 0.001, Y)))) s += 0.001;
  return s;
}

/** Finds the faintest colour someone can see on one axis in few trials, by keeping the odds of every possible threshold. */
export class Finder {
  constructor(axis) {
    this.axis = axis; this.max = strongest(axis); this.trials = 0;
    this.grid = Array.from({ length: 40 }, (_, i) => 0.002 * (0.3 / 0.002) ** (i / 39));
    this.odds = this.grid.map(() => 1 / 40);
  }
  static chance(shift, threshold) { return 0.25 + 0.72 * (1 - Math.exp(-((shift / threshold) ** 3))); }
  get threshold() { return Math.exp(this.grid.reduce((s, t, i) => s + Math.log(t) * this.odds[i], 0)); }
  next() { return this.trials === 0 ? this.max : Math.min(this.max, Math.max(0.002, this.threshold * 1.1)); }
  answer(shift, correct) {
    this.trials++;
    const o = this.odds.map((p, i) => p * (correct ? Finder.chance(shift, this.grid[i]) : 1 - Finder.chance(shift, this.grid[i])));
    const sum = o.reduce((a, b) => a + b, 0); this.odds = o.map(p => p / sum);
  }
}

// Twice the Cambridge Colour Test's upper limits for normal vision (0.010, 0.010, 0.015 in u'v'), as this is a short test at home.
export const LIMIT = { redGreen: 0.02, blueYellow: 0.03 };
/** A guide for choosing a theme, not a diagnosis. */
export function classify(t) {
  const rg = Math.max(t.protan, t.deutan) > LIMIT.redGreen, by = t.tritan > LIMIT.blueYellow;
  const leaning = !rg ? null : t.protan > 1.4 * t.deutan ? 'protan' : t.deutan > 1.4 * t.protan ? 'deutan' : null;
  return { family: rg && by ? 'universal' : rg ? 'red-green' : by ? 'blue-yellow' : 'typical', leaning };
}
/** The dot plates choose; the real terminal lines can overrule them only when the evidence is clear. */
export function recommend(thresholds, lines) {
  const seen = classify(thresholds), misses = {};
  for (const l of lines) misses[l.family] = (misses[l.family] || 0) + (l.correct ? 0 : 1);
  let family = seen.family === 'typical' ? 'universal' : seen.family, overruled = false;
  if ((misses[family] || 0) >= 2) {
    const better = ['universal', 'red-green', 'blue-yellow'].find(f => f !== family && misses[f] === 0);
    if (better) { family = better; overruled = true; }
  }
  return { ...seen, recommended: family, overruled, misses };
}
