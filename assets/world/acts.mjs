// How he wakes and how he lives. First he is a box, then the box has hands and feet, then he stands up and walks about.
// Everything follows from the time alone: the same moment always gives the same picture. Lengths are units of the world, turns are degrees.
import { about, place, qmul } from '../model.mjs';
import { clamp, mix, smooth, TAU } from './gl.mjs';
import { FINGERS, LIMBS, LONG } from './body.mjs';

const D = Math.PI / 180, hump = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t)), wave = (t, long, from = 0) => Math.sin((t / long + from) * TAU);
/** A little too far, and back. */
const over = (x) => { const u = clamp(x) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };
/** When things happen after he was called, in seconds: the eye, hands and feet, the shaking, a greeting, standing up, his own life. again: the short way, without dust. */
export const PLAN = { eye: 0.25, out: 1.25, outTo: 2.2, shake: 2.45, shaken: 4.5, greet: 4.6, up: 5.95, stand: 7.0, live: 7.5 };
const AGAIN = { out: 0.35, outTo: 1.2, up: 1.9, stand: 2.9, live: 3.4 };

// ---- His life on the platform, a round of 48 seconds.
export const ROUND = 48; const BEAT = 0.34, WIDE = LONG.step;
const WAY = [[0, 0, 0], [9.2, 0, 0], [11.4, -0.98, 0.24], [15.6, -0.98, 0.24], [19.4, 0.98, 0.30], [25.2, 0.98, 0.30], [27.4, 0, 0], [ROUND, 0, 0]], F = 0.16;
const even = (u) => (u < F ? u * u / (2 * F * (1 - F)) : u > 1 - F ? 1 - (1 - u) ** 2 / (2 * F * (1 - F)) : (u - F / 2) / (1 - F));
/** Where he is at a moment of the round, where he looks to, and how much he walks. */
function way(t) {
  t = clamp(t, 0, ROUND - 1e-3); let i = 0; while (WAY[i + 1][0] <= t) i++; const [a, x, z] = WAY[i], [b, X, Z] = WAY[i + 1], u = even((t - a) / (b - a)), far = Math.abs(X - x); let yaw = 0, go = 0;
  for (let k = 0; k + 1 < WAY.length; k++) { const d = WAY[k + 1][1] - WAY[k][1]; if (!d) continue; const on = hump(t, WAY[k][0] - 0.15, WAY[k][0] + 0.35, WAY[k + 1][0] - 0.45, WAY[k + 1][0] + 0.15); yaw += Math.sign(d) * 62 * on; go += on; }
  return { x: mix(x, X, u), z: mix(z, Z, u) + (far > 1.5 ? 0.24 * Math.sin(u * Math.PI) : 0), yaw, go };
}
/** Every step of the round, worked out once: a foot stands still until the other one has landed. */
const STEPS = (() => {
  const out = [[], []], at = [[WIDE, 0, 0], [-WIDE, 0, 0]];
  for (let k = 0; k * BEAT < ROUND - 1; k++) { const s = k % 2, sign = s ? -1 : 1, w = way(k * BEAT + BEAT * 1.5), a = w.yaw * D, to = [w.x + Math.cos(a) * WIDE * sign, w.z - Math.sin(a) * WIDE * sign, w.yaw], f = at[s]; if (Math.hypot(to[0] - f[0], to[1] - f[1]) > 0.025 || Math.abs(to[2] - f[2]) > 5) { out[s].push({ t: k * BEAT, from: f, to }); at[s] = to; } }
  return out;
})();
function foot(s, t) { let e = null; for (const x of STEPS[s]) { if (x.t > t) break; e = x; } if (!e) return { x: s ? -WIDE : WIDE, z: 0, yaw: 0, up: 0, tip: 0 }; const u = clamp((t - e.t) / BEAT), k = smooth(0, 1, u); return { x: mix(e.from[0], e.to[0], k), z: mix(e.from[1], e.to[1], k), yaw: mix(e.from[2], e.to[2], k), up: 0.085 * Math.sin(Math.PI * u), tip: u < 1 ? 24 * Math.sin(TAU * u) * (1 - u * 0.4) : 0 }; }

// An arm: raised to the side, swung to the front, turned around itself, bent, the hand turned, tipped, the fingers closed (0 to 1).
const REST = [9, 3, 0, 18, 0, 0, 0.32], blend = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
const still = () => ({ x: 0, z: 0, yaw: 0, hop: 0, down: 0, lean: 0, side: 0, twist: 0, sway: 0, look: [0, 0, 0], arms: [REST, REST], feet: null, wide: 1 });
/** One moment of his life. arms and feet: first his left one, that is the right one in the picture. */
export function life(time) {
  const t = ((time % ROUND) + ROUND) % ROUND, w = way(t), p = still(), phase = t / BEAT * Math.PI, breath = wave(time, 3.9); p.x = w.x; p.z = w.z; p.yaw = w.yaw; p.feet = [foot(0, t), foot(1, t)];
  const act = (a, b, soft = 0.45) => hump(t, a, a + soft, b - soft, b), arm = (s, to, k) => { p.arms[s] = blend(p.arms[s], to, k); }, head = (yaw, pitch, roll, k) => { p.look = blend(p.look, [yaw, pitch, roll], k); };
  p.down = 0.012 + 0.010 * breath; p.lean = 1.5 + 0.8 * breath; p.sway = 0.018 * wave(time, 6.7); p.side = 1.2 * wave(time, 6.7); p.look = [5 * wave(time, 7.3), 2 * wave(time, 5.1), 3 * wave(time, 9.7)];
  for (const s of [0, 1]) p.arms[s] = p.arms[s].map((x, i) => x + [1.6 * breath, 2 * wave(time, 4.7, s * 0.4), 0, 3 * wave(time, 5.9, s * 0.3), 0, 4 * wave(time, 4.4, s * 0.3), 0.06 * wave(time, 3.3, s * 0.5)][i]);
  // Walking: the arms swing against the legs, he bobs twice with every pair of steps, and his head stays with the visitor.
  if (w.go > 0) { const g = w.go, c = Math.cos(phase - 0.3); p.down += g * (0.030 + 0.018 * Math.cos(phase * 2)); p.sway += g * 0.028 * Math.sin(phase); p.side += g * 2.5 * Math.sin(phase); p.lean += 4 * g; p.twist += 9 * g * c; arm(0, [13, 26 * c, 0, 34 + 10 * c, 0, 0, 0.5], g); arm(1, [13, -26 * c, 0, 34 - 10 * c, 0, 0, 0.5], g); head(-w.yaw * (0.35 + 0.25 * wave(t, 2.4)), 2, 4 * Math.sin(phase), g * 0.85); }
  { const k = act(0.7, 4.6), a = Math.sin((t - 1.2) * 8.2); arm(1, [82, 0, 88, 92 + 17 * a, 0, 0, 0.02], k); arm(0, [16, 6, 0, 26, 0, 0, 0.3], k); head(-5, -3, -9, k); p.side -= 3.5 * k; p.sway += 0.03 * k; }
  { const k = act(5.0, 9.1); head(26 * hump(t, 5.2, 5.6, 6.3, 6.7) - 30 * hump(t, 6.5, 7.0, 7.9, 8.4), -8 * hump(t, 7.2, 7.7, 8.4, 8.8), 5, k); }
  { const k = act(11.9, 15.3, 0.6); p.lean += 24 * k; p.down += 0.07 * k; arm(0, [30, -30, 0, 22, 0, 0, 0.2], k); arm(1, [74, 48, 60, 118, 0, 16, 0.12], k); head(-18 + 22 * smooth(13.2, 14, t), 13, 6, k); p.yaw -= 16 * k; }
  { const jump = (a) => { const u = t - a; if (u < -0.35 || u > 0.95) return; p.down += 0.15 * hump(u, -0.32, -0.06, 0.0, 0.08) + 0.12 * hump(u, 0.52, 0.60, 0.64, 0.92); if (u > 0 && u < 0.56) p.hop += 2.35 * u * (0.56 - u) * 2.1; }, k = act(20.3, 24.3, 0.35), a = Math.sin(t * 13); jump(21.0); jump(22.15); arm(0, [142, 12, 20, 24 + 8 * a, 0, 0, 0.05], k); arm(1, [142, 12, 20, 24 - 8 * a, 0, 0, 0.05], k); head(0, -9, 5 * a, k); }
  { const k = act(28.6, 35.0, 0.5), a = Math.sin((t - 28.6) * 5.6), b = Math.cos((t - 28.6) * 5.6), n = Math.abs(a); p.sway += 0.085 * a * k; p.side += 7 * a * k; p.twist += 14 * b * k; p.down += (0.035 + 0.05 * (1 - n)) * k; arm(0, [46 + 34 * a, 20, 50, 96, 0, 12 * b, 0.6], k); arm(1, [46 - 34 * a, 20, 50, 96, 0, -12 * b, 0.6], k); head(8 * b, 3, -11 * a, k); p.feet[0].up += 0.075 * Math.max(0, -a - 0.25) * k; p.feet[1].up += 0.075 * Math.max(0, a - 0.25) * k; }
  { const k = act(35.7, 39.4, 0.7), l = hump(t, 37.0, 37.5, 38.6, 39.0); arm(0, [158, 6, 0, 16, 0, 0, 0.0], k); arm(1, [158, 6, 0, 26, 0, 0, 0.0], k); p.lean -= 9 * k; p.down -= 0.012 * k; head(0, -14, 8 * wave(t, 1.7) * l, k); p.side += 8 * wave(t, 1.7) * l; }
  { const k = act(40.0, 44.6, 0.5); arm(1, [22, 52, -34, 122, 0, 10, 0.55], k); arm(0, [16, 32, -62, 96, 0, 0, 0.4], k); head(-14 + 10 * wave(t, 3.4), -6, -10, k); p.side += 2 * k; p.sway -= 0.03 * k; }
  { const k = act(45.0, 47.2, 0.4); arm(0, [30, 24, -78, 74, 0, -14, 0.05], k); arm(1, [30, 24, -78, 74, 0, -14, 0.05], k); head(0, 3, 9, k); p.down += 0.02 * k; }
  return p;
}
/** From the first shiver of the box to his first step. w: seconds since he was called. */
function waking(w) {
  const p = still(), s = hump(w, PLAN.shake - 0.15, PLAN.shake + 0.25, PLAN.shaken - 0.7, PLAN.shaken), q = (w - PLAN.shake) * TAU, g = hump(w, PLAN.greet, PLAN.greet + 0.35, PLAN.up - 0.35, PLAN.up + 0.05), u = hump(w, PLAN.up - 0.1, PLAN.up + 0.45, PLAN.stand + 0.1, PLAN.live + 0.5), stir = hump(w, 0.75, 0.95, 1.15, 1.35);
  p.wide = 1.5; p.side = 2.4 * Math.sin(w * 52) * stir + 6.5 * Math.sin(q * 1.55 + 0.6) * s + 4 * g; p.yaw = 13 * Math.sin(q * 2.9) * s - 6 * g; p.hop = 0.10 * hump(w, PLAN.out - 0.05, PLAN.out + 0.22, PLAN.out + 0.30, PLAN.out + 0.55) + 0.05 * Math.abs(Math.sin(q * 1.45)) * s;
  const a = Math.sin(q * 1.45), b = Math.cos(q * 1.45); p.arms = [[38, 6, 0, 22, 0, 0, 0.25], [38, 6, 0, 22, 0, 0, 0.25]];
  p.arms[0] = blend(p.arms[0], [74 + 26 * a, 26 * b, 40, 34 + 30 * b, 0, 20 * a, 0.12], s); p.arms[1] = blend(p.arms[1], [86 - 30 * a, 22 * a, 70, 78 - 34 * b, 0, -20 * a, 0.12], s);
  p.arms[1] = blend(p.arms[1], [84, 0, 88, 86 + 15 * Math.sin((w - PLAN.greet) * 8.5), 0, 0, 0.02], g); p.arms[0] = blend(p.arms[0], [50, 8, 0, 14, 0, 0, 0.2], g);
  p.arms[0] = blend(p.arms[0], [66, 10, 20, 16, 0, -12, 0.06], u); p.arms[1] = blend(p.arms[1], [66, 10, 20, 16, 0, -12, 0.06], u); p.down = 0.16 * hump(w, PLAN.up - 0.35, PLAN.up, PLAN.up + 0.1, PLAN.stand); p.lean = 9 * hump(w, PLAN.up, PLAN.up + 0.4, PLAN.stand - 0.2, PLAN.stand + 0.3);
  p.look = [0, 7 * u, 3 * Math.sin(w * 3) * u]; const pat = (at) => 0.07 * Math.sin(Math.PI * clamp((w - at) / 0.24)); p.feet = [{ x: WIDE, z: 0, yaw: 0, up: pat(PLAN.stand - 0.25) + 0.05 * Math.max(0, a) * s, tip: 0 }, { x: -WIDE, z: 0, yaw: 0, up: pat(PLAN.stand + 0.02) + 0.05 * Math.max(0, -a) * s, tip: 0 }]; return p;
}
const both = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const o = {}; for (const n of ['x', 'z', 'yaw', 'hop', 'down', 'lean', 'side', 'twist', 'sway', 'wide']) o[n] = mix(a[n], b[n], k); o.look = blend(a.look, b.look, k); o.arms = [0, 1].map((i) => blend(a.arms[i], b.arms[i], k)); o.feet = [0, 1].map((i) => { const f = {}; for (const n of ['x', 'z', 'yaw', 'up', 'tip']) f[n] = mix(a.feet[i][n], b.feet[i][n], k); return f; }); return o; };

/** What became of him. state: { kind: 'box' | 'wake' | 'again' | 'rest', t, was }. was: the moment at which he had to stop. out: hands and feet, 0 to 1. up: how far he stands, 0 to 1. eye: how open it is. */
export function stage(state, time) {
  const box = { out: 0, up: 0, eye: 0, pose: waking(0), clean: 0, age: -1 }; if (!state || state.kind === 'box') return box; const w = time - state.t; if (w < 0) return state.was ?? box;
  if (state.kind === 'wake') return { out: over((w - PLAN.out) / (PLAN.outTo - PLAN.out)), up: over((w - PLAN.up) / (PLAN.stand - PLAN.up)), eye: smooth(PLAN.eye, PLAN.eye + 0.75, w), pose: both(waking(w), life(w - PLAN.live), smooth(PLAN.live - 0.35, PLAN.live + 0.35, w)), clean: 1, age: w };
  const a = state.was, much = a.up * 0.95 + a.out * 0.75, up = a.up * (1 - smooth(0, 0.95 * a.up + 0.01, w)), out = a.out * (1 - smooth(0.95 * a.up - 0.1, much + 0.01, w));
  if (state.kind === 'rest' || w < much + 0.35) return { out, up, eye: state.kind === 'rest' ? a.eye * (1 - smooth(much - 0.3, much + 0.25, w)) : 1, pose: both(a.pose, { ...waking(0), arms: waking(PLAN.outTo).arms }, smooth(0, much * 0.8 + 0.01, w)), clean: a.clean, age: state.kind === 'rest' ? -1 : 99, sleep: state.kind === 'rest' ? w - much + 0.5 : 0, before: a.age };
  const v = w - much - 0.35; return { out: over((v - AGAIN.out) / (AGAIN.outTo - AGAIN.out)), up: over((v - AGAIN.up) / (AGAIN.stand - AGAIN.up)), eye: 1, pose: both(both(waking(PLAN.outTo), waking(PLAN.up + v - AGAIN.up), smooth(AGAIN.outTo, AGAIN.up, v)), life(v - AGAIN.live), smooth(AGAIN.live - 0.35, AGAIN.live + 0.35, v)), clean: 1, age: 99 };
}

const spin = ([x, y, z, w], [a, b, c]) => { const p = 2 * (y * c - z * b), q = 2 * (z * a - x * c), r = 2 * (x * b - y * a); return [a + w * p + y * r - z * q, b + w * q + z * p - x * r, c + w * r + x * q - y * p]; }, plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** A limb between two places: it hangs down from the first one, and its front looks to front. */
function between(a, b, front, long, thick, fine, o) {
  const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1e-6, y = [0, 1, 2].map((i) => (a[i] - b[i]) / l), d = y[0] * front[0] + y[1] * front[1] + y[2] * front[2], z = [0, 1, 2].map((i) => front[i] - y[i] * d), n = Math.hypot(...z) || 1e-6; for (let i = 0; i < 3; i++) z[i] /= n;
  const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], s = thick / fine, h = l / long / fine; o.set([x[0] * s, x[1] * s, x[2] * s, 0, y[0] * h, y[1] * h, y[2] * h, 0, z[0] * s, z[1] * s, z[2] * s, 0, a[0], a[1], a[2], 1]); return o;
}
/** The three sizes of the box: folded, with hands and feet, and as a head. */
const SIZES = [0.300, 0.262, 0.170];
/** All places of one moment. low: the lowest point of the box, folded and open, in its own units, from its middle. fine: as in solids(). more: turns of the head from the page, and the arm that points to a door. */
export function figure(s, low, fine, more = {}) {
  const { out, up } = s, p = s.pose, U = clamp(up), O = clamp(out), size = mix(mix(SIZES[0], SIZES[1], out), SIZES[2], up), tall = Math.max(0.001, smooth(0.04, 0.72, up)) * mix(1, up, smooth(0.9, 1, U)), arm = Math.max(0.001, mix(1.5, 1, U) * out), leg = Math.max(0.001, out), limbs = {}, q = (y, x, z) => qmul(about(1, y), qmul(about(2, z), about(0, x)));
  const point = more.point ?? [0, 0], arms = [blend(p.arms[0], [80, 16, 0, 10, 0, 0, 0.5], point[0] * U), blend(p.arms[1], [80, 16, 0, 10, 0, 0, 0.5], point[1] * U)], side = p.side + (point[1] - point[0]) * 5 * U;
  const high = mix(0.36, LONG.ankle + (LONG.thigh + LONG.shin) * 0.992, up) - p.down * mix(0.5, 1, U) + p.hop, hipsTurn = q(p.yaw, p.lean * 0.3, side * 0.35), chestTurn = q(p.yaw + p.twist, p.lean, side), at = [p.x + p.sway * U, high, p.z];
  limbs.hips = [at, hipsTurn, tall]; const belly = plus(at, spin(hipsTurn, [0, LONG.belly * tall, 0])); limbs.belly = [belly, q(p.yaw + p.twist * 0.5, p.lean * 0.65, side * 0.7), tall]; const chest = plus(belly, spin(chestTurn, [0, (LONG.chest - LONG.belly) * tall, 0])); limbs.chest = [chest, chestTurn, tall]; const neck = plus(chest, spin(chestTurn, [0, LONG.neck * tall, 0]));
  const [yaw, pitch, roll] = [p.look[0] + (more.look?.[0] ?? 0) * 24, p.look[1] - (more.look?.[1] ?? 0) * 13, p.look[2]], headTurn = q(p.yaw + p.twist * 0.4 + yaw * mix(0.35, 1, U), p.lean * mix(1, 0.35, U) + pitch, side * mix(1, 0.4, U) + roll); limbs.neck = [neck, q(p.yaw + p.twist * 0.7 + yaw * 0.4, p.lean * 0.7 + pitch * 0.4, side * 0.6 + roll * 0.4), tall];
  // The box: it rests on the platform, then on its own feet, then it is his head.
  const under = -mix(low[0], low[1], O) * size, sits = plus([p.x, mix(p.hop, high - 0.03, O), p.z], spin(headTurn, [0, under, 0])), sat = plus(neck, spin(headTurn, [0, LONG.head + under, 0])), middle = [0, 1, 2].map((i) => mix(sits[i], sat[i], up)), box = place(middle, headTurn, [size, size, size]);
  const world = {}, set = (n, m) => { world[n] = m; }; for (const n of ['hips', 'belly', 'chest', 'neck']) { const [a, t, k] = limbs[n]; set(n, place(a, t, [k / fine, k / fine, k / fine])); }
  [['l', 1], ['r', -1]].forEach(([n, sign], i) => {
    // Legs: the foot knows where it stands, the knee finds its own place.
    const f = p.feet[i], wide = mix(0.36, WIDE, U), feet = { x: p.x * (1 - U) + (f.x - sign * WIDE) * U + sign * wide, z: f.z }, turn = qmul(about(1, f.yaw + sign * mix(4, 9, U)), about(0, f.tip * U)), long = mix(0.115, 1, up), ankle = [feet.x, LONG.ankle * mix(1.45, 1, U) + f.up + p.hop, feet.z - 0.02], hip = plus(at, spin(hipsTurn, [sign * mix(0.33, LONG.hip, U), 0, 0]));
    const a = LONG.thigh * long, b = LONG.shin * long, way_ = [ankle[0] - hip[0], ankle[1] - hip[1], ankle[2] - hip[2]], real = Math.hypot(...way_) || 1e-6, l = Math.min(real, (a + b) * 0.9995), dir = way_.map((x) => x / real), along = (a * a - b * b + l * l) / (2 * l), bend = Math.sqrt(Math.max(0, a * a - along * along)), front = spin(qmul(about(1, mix(p.yaw, f.yaw, 0.5)), about(1, sign * 9)), [0, 0, 1]), d = dir[0] * front[0] + dir[1] * front[1] + dir[2] * front[2], ahead = front.map((x, k) => x - dir[k] * d), m = Math.hypot(...ahead) || 1, knee = hip.map((x, k) => x + dir[k] * along + ahead[k] / m * bend), end = hip.map((x, k) => x + dir[k] * l), thick = leg * mix(1.15, 1, U);
    set('thigh' + n, between(hip, knee, front, LONG.thigh, thick, fine, new Float32Array(16))); set('shin' + n, between(knee, end, front, LONG.shin, thick, fine, new Float32Array(16))); const k = Math.max(0.001, leg * mix(1.45, 1, U)) / fine; set('foot' + n, place(mix3([hip[0], high, hip[2]], end, O), turn, [k, k, k]));
    // Arms: from the sides of the box to the shoulders.
    const [raise, swing, twist, elbow, handTurn, handTip, curl] = arms[i], [sx, sy] = LONG.shoulder, from = mix3(plus(middle, spin(headTurn, [sign * size * mix(2.6, 3.02, O), -0.12, 0])), plus(chest, spin(chestTurn, [sign * sx * tall, sy * tall, 0])), up), base = mixTurn(headTurn, chestTurn, U);
    const upper = qmul(base, qmul(about(2, sign * raise), qmul(about(0, -swing), about(1, sign * twist)))), A = arm / fine; set('upper' + n, place(from, upper, [A, A, A])); const fore = qmul(upper, about(0, -elbow)), e = plus(from, spin(upper, [0, -LONG.upper * arm, 0])); set('fore' + n, place(e, fore, [A, A, A]));
    const hand = qmul(fore, qmul(about(1, sign * handTurn), about(0, -handTip))), h = plus(e, spin(fore, [0, -(LONG.fore - 0.005) * arm, 0])); set('hand' + n, place(h, hand, [A, A, A]));
    FINGERS.forEach(([z, y, len, lean], j) => { const thumb = j === 3, c = clamp(curl + (thumb ? 0 : (j - 1) * 0.05), -0.1, 1), t1 = qmul(hand, qmul(about(0, -lean), about(2, -sign * (thumb ? 8 + 26 * c : 6 + 62 * c)))), p1 = plus(h, spin(hand, [0, -y * arm, z * arm])); set(`f${j + 1}${n}`, place(p1, t1, [A, A, A])); const t2 = qmul(t1, about(2, -sign * (thumb ? 10 + 30 * c : 8 + 74 * c))); set(`g${j + 1}${n}`, place(plus(p1, spin(t1, [0, -len * arm, 0])), t2, [A, A, A])); });
  });
  return { box, middle, size, limbs: LIMBS.map((n) => world[n]), hip: at };
}
const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], mixTurn = (a, b, k) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, o = a.map((x, i) => mix(x, b[i] * s, k)), l = Math.hypot(...o) || 1; return o.map((x) => x / l); };
