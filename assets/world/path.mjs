// The way of the camera through the one world, and what every chapter does along it. Only arithmetic: the same place on the page always gives the same picture.
// The world goes downwards. On top lie the mountains. Below them, in the gray, hang the two crystals, then the rings one above the other, and at the bottom stands the platform with the robot.
import { clamp, mix, smooth } from './gl.mjs';

export const PLACES = {
  dome: [0, 0, 0],
  crystals: [[0, -60, 0], [0, -76, 0]],
  rings: [{ y: -90.5, r: 5.0 }, { y: -103, r: 4.5 }, { y: -113, r: 4.0 }],
  robot: [0, -129.3, 0],
  floor: -132,
};
/** Where each chapter begins and ends on the way from 0 to 1, and the place at which it is best looked at. */
export const CHAPTERS = [
  { id: 'mountains', from: 0, to: 0.22, at: 0 },
  { id: 'crystals', from: 0.22, to: 0.44, at: 0.3 },
  { id: 'rings', from: 0.44, to: 0.68, at: 0.53 },
  { id: 'gathering', from: 0.68, to: 0.84, at: 0.72 },
  { id: 'robot', from: 0.84, to: 1, at: 0.94 },
];
const D = Math.PI / 180;
// p, then the point looked at (x, y, z), the distance to it, the angle around it, the angle from above, and the angle of the lens. All in units and degrees.
const KEYS = [
  [0.000, 0.55, 1.70, 0, 26.6, 0, 11.0, 28],
  [0.060, 0.45, 1.95, 0, 27.6, -2, 11.0, 28],
  [0.130, 0.20, 3.10, 0, 30.5, -9, 11.5, 28],
  [0.190, 0.00, 4.50, 0, 34.0, -15, 12.0, 29],
  [0.222, 0.00, 2.00, 0, 34.0, -17, 8.0, 30],
  [0.250, 0.00, -56.5, 0, 17.0, -18, 0.0, 30],
  [0.300, 0.00, -60.3, 0, 15.0, -12, 0.0, 30],
  [0.335, 0.00, -63.0, 0, 15.0, -7, 0.0, 30],
  [0.380, 0.00, -73.2, 0, 16.0, 2, 1.0, 30],
  [0.415, 0.00, -77.2, 0, 18.0, 7, 5.0, 30],
  [0.445, 0.00, -87.0, 0, 21.0, 12, 24.0, 30],
  [0.480, 0.00, -92.0, 0, 20.5, 18, 66.0, 30],
  [0.510, 0.00, -92.0, 0, 18.5, 26, 88.0, 30],
  [0.560, 0.00, -101.0, 0, 15.0, 40, 90.0, 30],
  [0.620, 0.00, -112.0, 0, 14.0, 60, 90.0, 30],
  [0.680, 0.00, -126.0, 0, 15.5, 84, 90.0, 30],
  [0.715, 0.00, -129.6, 0, 16.5, 100, 88.0, 30],
  [0.760, 0.00, -129.8, 0, 13.2, 128, 56.0, 30],
  [0.810, 0.00, -129.45, 0, 11.6, 160, 16.0, 30],
  [0.850, 0.00, -129.35, 0, 11.2, 176, 4.5, 30],
  [1.000, 0.00, -129.35, 0, 11.0, 184, 3.5, 30],
];
// A curve through all keys that never swings past them (Fritsch and Carlson).
const SLOPES = KEYS.map((k, i) => k.map((v, c) => {
  if (!c || !i || i === KEYS.length - 1) return 0;
  const a = (v - KEYS[i - 1][c]) / (k[0] - KEYS[i - 1][0]), b = (KEYS[i + 1][c] - v) / (KEYS[i + 1][0] - k[0]);
  if (a * b <= 0) return 0; const h = k[0] - KEYS[i - 1][0], g = KEYS[i + 1][0] - k[0], w = 2 * g + h, u = g + 2 * h; return (w + u) / (w / a + u / b);
}));
/** The camera at a place p of the way. */
export function camera(p) {
  p = clamp(p); let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= p) i++;
  const a = KEYS[i], b = KEYS[i + 1], h = b[0] - a[0], t = (p - a[0]) / h, t2 = t * t, t3 = t2 * t;
  const v = a.map((_, c) => a[c] * (2 * t3 - 3 * t2 + 1) + SLOPES[i][c] * h * (t3 - 2 * t2 + t) + b[c] * (3 * t2 - 2 * t3) + SLOPES[i + 1][c] * h * (t3 - t2));
  return { to: [v[1], v[2], v[3]], far: v[4], yaw: v[5] * D, down: v[6] * D, fov: v[7] * D };
}
/** What happens at a place p. Each is 0 to 1. */
export function moments(p) {
  const bump = (a, b, c, d) => smooth(a, b, p) * (1 - smooth(c, d, p));
  return {
    /** How far the dome has come apart. */
    release: smooth(0.045, 0.205, p),
    /** The bank of mist in front of the lens. At 1 nothing behind it can be seen; the camera sinks through the ground there. */
    mist: bump(0.165, 0.226, 0.240, 0.292),
    /** The short breaking of the picture at the crest of the change. */
    split: bump(0.186, 0.214, 0.236, 0.262) + 0.35 * bump(0.428, 0.444, 0.452, 0.474),
    /** 0 in the mountains, 1 in the gray below them. */
    below: smooth(0.220, 0.244, p),
    /** Of the way through each chapter. */
    crystals: clamp((p - 0.235) / 0.205), rings: clamp((p - 0.43) / 0.27), gather: smooth(0.695, 0.80, p), stage: smooth(0.79, 0.86, p),
    /** The gray becomes a round room with a floor. */
    room: smooth(0.66, 0.80, p),
  };
}
/** Farther away on a narrow screen, so that the whole object still fits across it. */
export function fit(far, aspect, p) {
  const wide = mix(mix(mix(1.08, 0.70, smooth(0.222, 0.245, p)), 0.95, smooth(0.42, 0.47, p)), 0.78, smooth(0.70, 0.76, p)), much = 0.92 - 0.37 * smooth(0.46, 0.51, p) * (1 - smooth(0.68, 0.73, p));
  return far * mix(1, Math.max(1, wide / aspect), much);
}
