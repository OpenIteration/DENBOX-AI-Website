// Writes figure.glb, the made-up 3D model of the tests: a plain box with three fins and an eye, in the proportions of the drawing.
//   node test/media/make-figure.mjs
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const UNIT = 7.7, SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const box = ([x0, y0, z0], [x1, y1, z1]) => {
  const points = [], normals = [], index = [];
  for (const n of SIDES) {
    const a = n.findIndex(Boolean), [b, c] = [(a + 1) % 3, (a + 2) % 3], from = [x0, y0, z0], to = [x1, y1, z1], first = points.length / 3;
    for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const v = []; v[a] = n[a] > 0 ? to[a] : from[a]; v[b] = p ? to[b] : from[b]; v[c] = q ? to[c] : from[c]; points.push(...v); normals.push(...n); }
    index.push(...[0, 1, 2, 0, 2, 3].map((i) => first + i));
  }
  return { points, normals, index };
};
/** options.change(description) lets a test spoil the file. */
export function makeFigure({ change = () => {} } = {}) {
  const chunks = [], g = { asset: { version: '2.0', generator: 'made-up test figure' }, scene: 0, scenes: [{ nodes: [0, 5] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], cameras: [{ type: 'orthographic', orthographic: { xmag: 48 / UNIT, ymag: 48 / UNIT, znear: 0.1, zfar: 40 } }], animations: [{ channels: [], samplers: [] }] };
  let length = 0;
  const put = (data, type) => {
    const b = Buffer.from(data.buffer), n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type]; g.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: b.length }); chunks.push(b, Buffer.alloc((4 - b.length % 4) % 4)); length += b.length + (4 - b.length % 4) % 4;
    const a = { bufferView: g.bufferViews.length - 1, componentType: data instanceof Uint16Array ? 5123 : 5126, count: data.length / n, type };
    if (type === 'VEC3') { a.min = [0, 1, 2].map((k) => Math.min(...data.filter((_, i) => i % 3 === k))); a.max = [0, 1, 2].map((k) => Math.max(...data.filter((_, i) => i % 3 === k))); }
    if (type === 'SCALAR' && a.componentType === 5126) { a.min = [Math.min(...data)]; a.max = [Math.max(...data)]; }
    return g.accessors.push(a) - 1;
  };
  const mesh = (shape, color, glow = [0, 0, 0]) => { g.materials.push({ pbrMetallicRoughness: { baseColorFactor: [...color, 1] }, emissiveFactor: glow }); return g.meshes.push({ primitives: [{ attributes: { POSITION: put(new Float32Array(shape.points), 'VEC3'), NORMAL: put(new Float32Array(shape.normals), 'VEC3') }, indices: put(new Uint16Array(shape.index), 'SCALAR'), material: g.materials.length - 1 }] }) - 1; };
  const YELLOW = [0.93, 0.48, 0.01], half = 25 / UNIT, at = ([x, y]) => [(x - 48) / UNIT, (48 - y) / UNIT];
  g.nodes.push({ name: 'body', translation: [0, (48 - 63) / UNIT, 0], children: [1, 2, 3, 4], mesh: mesh(box([-half, -half, -half], [half, half, half]), YELLOW) });
  const fin = mesh(box([-0.55, 0, -0.25], [0.55, 4, 0.25]), YELLOW), turn = (d) => [0, 0, Math.sin(-d * Math.PI / 360), Math.cos(d * Math.PI / 360)], base = at([48, 63]);
  // Pivot, angle when unfolded, angle when folded, and when each fin moves
  const FINS = [['a', [35.3, 37.8], -5, -183, 0.17, 0.44], ['b', [49.7, 37.9], 35, 176, 0.22, 0.46], ['c', [61.5, 38], 68, 174, 0.53, 0.76]];
  for (const [name, pivot, awake, folded, from, to] of FINS) {
    const p = at(pivot), node = g.nodes.push({ name: `mascot-fin-${name}`, translation: [p[0] - base[0], p[1] - base[1], -half - 0.4], rotation: turn(awake), mesh: fin }) - 1, mid = (awake + folded) / 2;
    g.animations[0].samplers.push({ input: put(new Float32Array([0, from, (from + to) / 2, to, 1]), 'SCALAR'), output: put(new Float32Array([folded, folded, mid, awake, awake].flatMap(turn)), 'VEC4'), interpolation: 'LINEAR' }); g.animations[0].channels.push({ sampler: g.animations[0].samplers.length - 1, target: { node, path: 'rotation' } });
  }
  g.nodes.push({ name: 'eye', translation: [0, 0.25, half], mesh: mesh(box([-0.8, -0.8, 0], [0.8, 0.8, 0.1]), [0.01, 0.05, 0.06], [0.02, 0.6, 0.85]) });
  g.nodes.push({ name: 'camera', translation: [0, 0, 20], camera: 0 });
  g.animations[0].samplers.push({ input: put(new Float32Array([0, 0.3, 0.93, 1]), 'SCALAR'), output: put(new Float32Array([-25, -25, -15, -15].flatMap((y) => [0, y / UNIT, 0])), 'VEC3') }); g.animations[0].channels.push({ sampler: 3, target: { node: 0, path: 'translation' } });
  g.buffers = [{ byteLength: length }]; change(g);
  const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, fill)]), text = pad(Buffer.from(JSON.stringify(g)), 0x20), data = Buffer.concat(chunks), head = (n, kind) => { const b = Buffer.alloc(8); b.writeUInt32LE(n, 0); b.writeUInt32LE(kind, 4); return b; }, top = Buffer.alloc(12);
  top.write('glTF'); top.writeUInt32LE(2, 4); top.writeUInt32LE(28 + text.length + data.length, 8);
  return Buffer.concat([top, head(text.length, 0x4e4f534a), text, head(data.length, 0x004e4942), data]);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) writeFileSync(new URL('figure.glb', import.meta.url), makeFigure());
