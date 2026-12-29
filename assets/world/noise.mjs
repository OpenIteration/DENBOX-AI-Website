// Smooth chance numbers for shapes: hills, chips and cracks. The same place always gives the same number.
const P = new Uint8Array(512); { let s = 90210; const q = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i; i--) { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; const j = (s >>> 8) % (i + 1); [q[i], q[j]] = [q[j], q[i]]; } for (let i = 0; i < 512; i++) P[i] = q[i & 255]; }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), G = Float32Array.from({ length: 512 }, (_, i) => (i & 1 ? Math.sin : Math.cos)((i >> 1) / 256 * Math.PI * 2));
/** -1 to 1 */
export function flatNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), X = xi & 255, Y = yi & 255, fx = x - xi, fy = y - yi, u = fade(fx), v = fade(fy), a = P[P[X] + Y] << 1, b = P[P[X + 1] + Y] << 1, c = P[P[X] + Y + 1] << 1, d = P[P[X + 1] + Y + 1] << 1;
  const n = G[a] * fx + G[a + 1] * fy, m = G[b] * (fx - 1) + G[b + 1] * fy, o = G[c] * fx + G[c + 1] * (fy - 1), p = G[d] * (fx - 1) + G[d + 1] * (fy - 1), k = n + u * (m - n); return (k + v * (o + u * (p - o) - k)) * 1.5;
}
export function sum(x, y, n) { let t = 0, a = 0.5, f = 1; for (let i = 0; i < n; i++) { t += a * flatNoise(x * f + i * 17.3, y * f - i * 9.1); f *= 2.03; a *= 0.5; } return t; }
/** Sharp crests with fine arms, 0 to about 1. */
export function crests(x, y, n) { let t = 0, a = 0.5, f = 1, w = 1; for (let i = 0; i < n; i++) { let r = 1 - Math.abs(flatNoise(x * f + i * 31.7, y * f + i * 11.9)); r *= r * w; w = Math.min(1, Math.max(0, r * 1.7)); t += a * r; f *= 2.07; a *= 0.5; } return t; }
const hash = (x, y, z) => P[P[P[x & 255] + (y & 255)] + (z & 255)] / 127.5 - 1;
/** -1 to 1 in space. */
export function spaceNoise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
}
