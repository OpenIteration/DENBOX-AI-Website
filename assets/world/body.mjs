// The body that sleeps folded in his box: chest, belly, hips, arms with real hands, legs and feet. Everything is made of soft edged tubes, worked out here. No file is loaded for it.
// One unit is one unit of the world. Every part hangs down from its joint, along -y. z is to the front, x to his left.
/** The joints in the order in which the movement fills them. */
export const LIMBS = ['hips', 'belly', 'chest', 'neck', ...['l', 'r'].flatMap((s) => ['thigh', 'shin', 'foot', 'upper', 'fore', 'hand', 'f1', 'g1', 'f2', 'g2', 'f3', 'g3', 'f4', 'g4'].map((n) => n + s))];
/** How long things are. */
export const LONG = { hip: 0.175, thigh: 0.53, shin: 0.53, ankle: 0.165, belly: 0.13, chest: 0.27, neck: 0.50, head: 0.05, shoulder: [0.405, 0.385], upper: 0.40, fore: 0.37, hand: 0.055, step: 0.20 };
/** Where the fingers begin in the hand, how long their first part is, and how they lean. The last one is the thumb. */
export const FINGERS = [[0.066, 0.176, 0.078, 7], [0.004, 0.188, 0.086, 0], [-0.060, 0.172, 0.076, -8], [0.088, 0.070, 0.072, 58]];
const TAU = Math.PI * 2, STEPS = 28;

/** Rings along y: [y, half width, half depth, how round the corners are (0 to 1), aside, to the front]. */
function tube(rings, steps = STEPS) {
  const at = [], index = [], ring = ([y, w, d, round, x = 0, z = 0]) => {
    const r = Math.min(w, d) * round, a = w - r, b = d - r;
    for (let i = 0; i < steps; i++) { const t = (i + 0.5) / steps * TAU, c = Math.cos(t), s = Math.sin(t); at.push(x + Math.sign(c) * a + c * r, y, z + Math.sign(s) * b + s * r); }
  };
  const [first, last] = [rings[0], rings.at(-1)], end = (r) => { at.push(r[4] ?? 0, r[0], r[5] ?? 0); return at.length / 3 - 1; };
  rings.forEach(ring); for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < steps; i++) { const j = (i + 1) % steps, p = k * steps; index.push(p + i, p + steps + i, p + j, p + j, p + steps + i, p + steps + j); }
  const top = end(first), low = end(last), p = (rings.length - 1) * steps; for (let i = 0; i < steps; i++) { const j = (i + 1) % steps; index.push(top, i, j, low, p + j, p + i); }
  return { at, index };
}
/** A closed shell with worn edges: the ends bend in before they stop. */
const shell = (rings, edge = 0.018) => { const [a, b] = [rings[0], rings.at(-1)], s = Math.sign(b[0] - a[0]), less = (r, k, y) => [r[0] + y, Math.max(0.004, r[1] - k), Math.max(0.004, r[2] - k), r[3], r[4] ?? 0, r[5] ?? 0]; return tube([less(a, edge, 0), less(a, edge * 0.3, s * edge * 0.3), less(a, 0, s * edge), ...rings.slice(1, -1), less(b, 0, -s * edge), less(b, edge * 0.3, -s * edge * 0.3), less(b, edge, 0)]); };
const ball = (r, flat = 1) => tube(Array.from({ length: 11 }, (_, i) => { const a = (i + 0.35) / 10.7 * Math.PI, k = Math.max(0.003, Math.sin(a)) * r; return [Math.cos(a) * r * flat, k, k, 1]; }), 20);
/** A round disc across the joint, with a groove and a cap, as on the knees and elbows. */
const wheel = (r, half) => tube([[half, r * 0.30, r * 0.30, 1], [half, r * 0.52, r * 0.52, 1], [half - 0.010, r * 0.56, r * 0.56, 1], [half - 0.010, r * 0.74, r * 0.74, 1], [half, r * 0.78, r * 0.78, 1], [half - 0.004, r * 0.95, r * 0.95, 1], [half - 0.016, r, r, 1], [0.016 - half, r, r, 1], [0.004 - half, r * 0.95, r * 0.95, 1], [-half, r * 0.78, r * 0.78, 1], [0.010 - half, r * 0.74, r * 0.74, 1], [0.010 - half, r * 0.56, r * 0.56, 1], [-half, r * 0.52, r * 0.52, 1], [-half, r * 0.30, r * 0.30, 1]], 24);
/** Lays a part on its side (x), or down to the front (z), and moves it. */
const lay = (part, to, [x, y, z] = [0, 0, 0]) => { const p = part.at; for (let i = 0; i < p.length; i += 3) { const [a, b, c] = [p[i], p[i + 1], p[i + 2]], q = to === 'x' ? [b, -a, c] : to === 'z' ? [a, -c, b] : [a, b, c]; p[i] = q[0] + x; p[i + 1] = q[1] + y; p[i + 2] = q[2] + z; } return part; };

/** All parts: [joint, material, shape, how open it lies (0 to 1)]. */
function* parts() {
  // Chest: broad shoulders, a waist, a plate in front, a collar.
  yield ['chest', 'Enamel', shell([[0.475, 0.205, 0.150, 0.55, 0, -0.005], [0.440, 0.300, 0.195, 0.55], [0.330, 0.335, 0.222, 0.50, 0, 0.008], [0.200, 0.305, 0.215, 0.50, 0, 0.012], [0.070, 0.225, 0.175, 0.55, 0, 0.004], [0.020, 0.205, 0.160, 0.6]], 0.022)];
  yield ['chest', 'Graphite', shell([[0.500, 0.135, 0.115, 0.9], [0.455, 0.150, 0.125, 0.9]], 0.010), 0.7];
  yield ['chest', 'Enamel', lay(shell([[0.020, 0.135, 0.070, 0.45], [-0.010, 0.150, 0.082, 0.45]], 0.010), 'z', [0, 0.235, 0.232])];
  for (const x of [-0.205, 0.205]) { yield ['chest', 'Titanium', lay(tube([[0.012, 0.017, 0.017, 1], [0.010, 0.024, 0.024, 1], [-0.02, 0.026, 0.026, 1]], 16), 'z', [x, 0.365, 0.226])]; }
  yield ['chest', 'Graphite', shell([[0.030, 0.185, 0.145, 0.6], [-0.030, 0.165, 0.130, 0.7]], 0.012), 0.6];
  // Three soft rings, so that he can bend.
  for (let i = 0; i < 4; i++) { const y = 0.128 - i * 0.043, w = 0.158 - 0.006 * Math.abs(i - 1.4); yield ['belly', i % 2 ? 'Cavity' : 'Graphite', shell([[y + 0.022, w - 0.014, w * 0.80 - 0.014, 0.8], [y, w, w * 0.80, 0.8], [y - 0.022, w - 0.014, w * 0.80 - 0.014, 0.8]], 0.008), 0.6]; }
  yield ['hips', 'Enamel', shell([[0.075, 0.190, 0.150, 0.6], [0.030, 0.232, 0.172, 0.55], [-0.030, 0.205, 0.165, 0.55], [-0.105, 0.110, 0.130, 0.6], [-0.135, 0.070, 0.105, 0.7]], 0.018)];
  yield ['hips', 'Graphite', lay(wheel(0.075, 0.245), 'x', [0, 0, 0]), 0.6];
  yield ['neck', 'Graphite', shell([[0.075, 0.105, 0.105, 1], [0.050, 0.088, 0.088, 1], [0.028, 0.100, 0.100, 1], [0.004, 0.086, 0.086, 1], [-0.018, 0.098, 0.098, 1], [-0.050, 0.088, 0.088, 1]], 0.008), 0.55];
  for (const [side, s] of [['l', 1], ['r', -1]]) {
    const T = LONG.thigh, S = LONG.shin;
    yield ['thigh' + side, 'Graphite', ball(0.098), 0.6]; yield ['thigh' + side, 'Titanium', shell([[-0.04, 0.050, 0.050, 1], [-T, 0.046, 0.046, 1]], 0.006), 0.5];
    yield ['thigh' + side, 'Enamel', shell([[-0.055, 0.092, 0.098, 0.7, s * 0.006], [-0.150, 0.112, 0.120, 0.6, s * 0.006, 0.006], [-0.290, 0.105, 0.112, 0.6, 0, 0.006], [-0.420, 0.084, 0.090, 0.7]], 0.016)];
    yield ['shin' + side, 'Graphite', lay(wheel(0.088, 0.086), 'x'), 0.8]; yield ['shin' + side, 'Titanium', shell([[0, 0.044, 0.044, 1], [-S, 0.044, 0.044, 1]], 0.006), 0.5];
    yield ['shin' + side, 'Enamel', shell([[-0.085, 0.092, 0.090, 0.6, 0, 0.010], [-0.150, 0.118, 0.122, 0.5, 0, 0.006], [-0.300, 0.128, 0.134, 0.5], [-0.420, 0.120, 0.124, 0.5], [-0.462, 0.108, 0.110, 0.55]], 0.018)];
    yield ['shin' + side, 'Graphite', shell([[-0.250, 0.1295, 0.1355, 0.5], [-0.262, 0.1300, 0.1360, 0.5]], 0.003), 0.5];
    // A shoe with a dark sole, a toe that bends down and a flap over the instep.
    const low = LONG.ankle; yield ['foot' + side, 'Graphite', lay(wheel(0.066, 0.092), 'x'), 0.7];
    yield ['foot' + side, 'Enamel', lay(tube([[-0.135, 0.070, 0.030, 0.5, 0, 0.085], [-0.128, 0.098, 0.058, 0.5, 0, 0.082], [-0.105, 0.112, 0.074, 0.5, 0, 0.075], [0.030, 0.122, 0.078, 0.45, 0, 0.072], [0.130, 0.128, 0.060, 0.45, 0, 0.090], [0.215, 0.124, 0.046, 0.5, 0, 0.104], [0.262, 0.106, 0.032, 0.55, 0, 0.116], [0.276, 0.080, 0.018, 0.6, 0, 0.122]]), 'z')];
    yield ['foot' + side, 'Graphite', shell([[0.022 - low, 0.118, 0.196, 0.55, 0, 0.066], [0.0005 - low, 0.126, 0.204, 0.55, 0, 0.066]], 0.006), 0.7];
    // Shoulder, upper arm, elbow, the broad sleeve, the wrist.
    const U = LONG.upper, F = LONG.fore;
    yield ['upper' + side, 'Titanium', ball(0.092), 0.8]; yield ['upper' + side, 'Graphite', lay(wheel(0.070, 0.098), 'x'), 0.8]; yield ['upper' + side, 'Titanium', shell([[-0.02, 0.040, 0.040, 1], [-U, 0.038, 0.038, 1]], 0.005), 0.5];
    yield ['upper' + side, 'Enamel', shell([[-0.075, 0.062, 0.066, 0.7, s * 0.008], [-0.130, 0.076, 0.080, 0.6, s * 0.008], [-0.250, 0.070, 0.074, 0.6, s * 0.004], [-0.300, 0.058, 0.060, 0.7]], 0.014)];
    yield ['fore' + side, 'Graphite', lay(wheel(0.070, 0.070), 'x'), 0.8]; yield ['fore' + side, 'Titanium', shell([[0, 0.036, 0.036, 1], [-F, 0.036, 0.036, 1]], 0.005), 0.5];
    yield ['fore' + side, 'Enamel', shell([[-0.070, 0.064, 0.066, 0.6], [-0.125, 0.088, 0.092, 0.45], [-0.250, 0.100, 0.104, 0.42], [-0.330, 0.098, 0.102, 0.42]], 0.018)];
    yield ['fore' + side, 'Cavity', shell([[-0.318, 0.080, 0.084, 0.6], [-0.334, 0.076, 0.080, 0.6]], 0.004), 0.4];
    yield ['hand' + side, 'Graphite', ball(0.050), 0.6];
    yield ['hand' + side, 'Enamel', shell([[-0.030, 0.034, 0.052, 0.6], [-0.075, 0.042, 0.086, 0.5], [-0.140, 0.041, 0.096, 0.45], [-0.176, 0.034, 0.090, 0.5]], 0.012)];
    yield ['hand' + side, 'Graphite', shell([[-0.095, 0.046, 0.050, 0.5, -s * 0.002], [-0.150, 0.045, 0.054, 0.5, -s * 0.002]], 0.010), 0.7];
    for (const [i, [, , long]] of FINGERS.entries()) { const n = i + 1, r = n === 4 ? 0.031 : 0.0275, tip = long * 0.92;
      yield [`f${n}${side}`, 'Graphite', ball(r * 0.96), 0.7]; yield [`f${n}${side}`, 'Enamel', shell([[-0.016, r * 0.84, r * 0.84, 0.8], [-0.034, r, r, 0.7], [-long + 0.014, r, r, 0.7]], 0.007)];
      yield [`g${n}${side}`, 'Graphite', ball(r * 0.92), 0.7]; yield [`g${n}${side}`, 'Enamel', shell([[-0.014, r * 0.80, r * 0.80, 0.8], [-0.030, r * 0.95, r * 0.95, 0.75], [-tip * 0.72, r * 0.90, r * 0.90, 0.85], [-tip, r * 0.60, r * 0.60, 1]], 0.008)]; }
  }
}
/** The same kind of solids that the model file gives. from: the number of the first joint. fine: how much smaller the numbers are written, so that the grains lie as close as on the box. */
export function solids(from, fine) {
  const out = [];
  for (const [name, material, { at, index }, open = 1] of parts()) {
    // Large faces decide the direction, so flat sides stay flat and only the edges are round.
    const n = at.length / 3, sum = new Float32Array(n * 3), normals = new Int8Array(n * 3); let way = 0; const mid = [0, 1, 2].map((k) => { let s = 0; for (let i = k; i < at.length; i += 3) s += at[i]; return s / n; });
    for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3], u = [0, 1, 2].map((k) => at[b + k] - at[a + k]), v = [0, 1, 2].map((k) => at[c + k] - at[a + k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; way += m[0] * (at[a] - mid[0]) + m[1] * (at[a + 1] - mid[1]) + m[2] * (at[a + 2] - mid[2]); for (const p of [a, b, c]) for (let k = 0; k < 3; k++) sum[p + k] += m[k]; }
    for (let i = 0; i < n; i++) { const l = (Math.hypot(sum[i * 3], sum[i * 3 + 1], sum[i * 3 + 2]) || 1) * Math.sign(way || 1); for (let k = 0; k < 3; k++) normals[i * 3 + k] = Math.round(sum[i * 3 + k] / l * 127); }
    out.push({ joint: from + LIMBS.indexOf(name), material, size: fine, points: Float32Array.from(at), normals, shade: new Uint8Array(n).fill(Math.round(open * 120)), index });
  }
  return out;
}
