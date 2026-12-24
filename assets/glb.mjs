// Reads a 3D model in the GLB format and works out where its parts are at a given moment. Only arithmetic, no page, no network.
// It takes the simple part of the format: triangles with plain colors, nodes, one flat camera and the movement from folded to unfolded. Everything else is refused.
export const MOST = { bytes: 1_500_000, triangles: 60_000, nodes: 200 };
const KINDS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDTH = { SCALAR: 1, VEC3: 3, VEC4: 4 };
const check = (ok, words) => { if (!ok) throw new Error(`3D model: ${words}`); };

export function read(buffer) {
  check(buffer.byteLength >= 20 && buffer.byteLength <= MOST.bytes, 'size'); const view = new DataView(buffer), u32 = (at) => view.getUint32(at, true);
  check(u32(0) === 0x46546c67 && u32(4) === 2 && u32(8) === buffer.byteLength, 'not a GLB file'); check(u32(16) === 0x4e4f534a && 20 + u32(12) <= buffer.byteLength, 'no description');
  const g = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, u32(12)))), start = 28 + u32(12);
  check(start < buffer.byteLength && u32(start - 4) === 0x004e4942, 'no data');
  check(!g.extensionsRequired?.length, 'needs extensions'); check(!g.images?.length && !g.textures?.length && !g.skins?.length, 'pictures or skins'); check(g.buffers?.length === 1 && g.buffers[0].uri === undefined, 'data outside the file');
  const numbers = (i) => {
    const a = g.accessors?.[i], b = g.bufferViews?.[a?.bufferView], Kind = KINDS[a?.componentType], wide = WIDTH[a?.type]; check(a && b && Kind && wide && !a.sparse && !a.normalized && Number.isInteger(a.count) && a.count > 0, 'numbers');
    const size = Kind.BYTES_PER_ELEMENT, step = b.byteStride ?? wide * size, at = start + (b.byteOffset ?? 0) + (a.byteOffset ?? 0); check(at >= start && step >= wide * size && at + step * (a.count - 1) + wide * size <= buffer.byteLength, 'data ends too early');
    const all = new Kind(a.count * wide), get = { 1: 'getUint8', 2: 'getUint16', 4: Kind === Float32Array ? 'getFloat32' : 'getUint32' }[size];
    for (let n = 0; n < a.count; n++) for (let k = 0; k < wide; k++) all[n * wide + k] = view[get](at + n * step + k * size, true);
    return all;
  };
  let triangles = 0;
  const meshes = (g.meshes ?? []).map((m) => m.primitives.map((p) => {
    check((p.mode ?? 4) === 4 && p.attributes.NORMAL !== undefined && p.indices !== undefined, 'only triangles with normals and an index');
    const points = numbers(p.attributes.POSITION), normals = numbers(p.attributes.NORMAL), index = numbers(p.indices), material = g.materials?.[p.material] ?? {};
    check(points instanceof Float32Array && normals.length === points.length && points.length % 3 === 0 && index.length % 3 === 0 && !(index instanceof Float32Array) && index.every((i) => i < points.length / 3), 'corners');
    triangles += index.length / 3; const strength = material.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
    return { points, normals, index, color: (material.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1]).slice(0, 3), glow: (material.emissiveFactor ?? [0, 0, 0]).map((v) => Math.min(1, v * strength)) };
  }));
  check(triangles > 0 && triangles <= MOST.triangles, `${triangles} triangles`); check(g.nodes?.length <= MOST.nodes, 'too many parts');
  const nodes = g.nodes.map((n) => { check(!n.matrix, 'fixed matrix'); return { name: n.name ?? '', parent: -1, move: n.translation ?? [0, 0, 0], turn: n.rotation ?? [0, 0, 0, 1], size: n.scale ?? [1, 1, 1], mesh: n.mesh ?? -1, camera: n.camera }; });
  g.nodes.forEach((n, i) => { for (const c of n.children ?? []) { check(nodes[c] && nodes[c].parent < 0 && c !== i, 'parts'); nodes[c].parent = i; } });
  // Parents before children. A circle would never get into the list.
  const order = []; while (order.length < nodes.length) { const next = nodes.flatMap((n, i) => (!order.includes(i) && (n.parent < 0 || order.includes(n.parent)) ? [i] : [])); check(next.length, 'parts in a circle'); order.push(...next); }
  const eye = nodes.findIndex((n) => g.cameras?.[n.camera]?.type === 'orthographic'); check(eye >= 0, 'no flat camera'); check(nodes[eye].turn.slice(0, 3).every((v) => Math.abs(v) < 1e-3), 'the camera must look straight from the front');
  // Blender writes one movement for each part. They all run together, from folded to unfolded.
  const tracks = (g.animations ?? []).flatMap((a) => a.channels.map((c) => {
    const s = a.samplers[c.sampler], path = { translation: 'move', rotation: 'turn', scale: 'size' }[c.target.path]; check(path && nodes[c.target.node] && ['LINEAR', 'STEP', undefined].includes(s.interpolation), 'kind of movement');
    const times = numbers(s.input), values = numbers(s.output); check(values.length === times.length * (path === 'turn' ? 4 : 3), 'movement'); return { node: c.target.node, path, times, values, step: s.interpolation === 'STEP' };
  }));
  check(tracks.length, 'no movement');
  return { meshes, nodes, order, eye, camera: g.cameras[nodes[eye].camera].orthographic, tracks, length: Math.max(...tracks.map((t) => t.times.at(-1))), triangles };
}

/** Column by column, as WebGL wants it. */
export const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const place = ([x, y, z], [i, j, k, w], [a, b, c]) => new Float32Array([(1 - 2 * (j * j + k * k)) * a, 2 * (i * j + k * w) * a, 2 * (i * k - j * w) * a, 0, 2 * (i * j - k * w) * b, (1 - 2 * (i * i + k * k)) * b, 2 * (j * k + i * w) * b, 0, 2 * (i * k + j * w) * c, 2 * (j * k - i * w) * c, (1 - 2 * (i * i + j * j)) * c, 0, x, y, z, 1]);
function sample({ times: t, values, path, step }, now) {
  const n = path === 'turn' ? 4 : 3, at = (i) => values.subarray(i * n, i * n + n); if (now <= t[0]) return at(0); if (now >= t.at(-1)) return at(t.length - 1);
  let i = 0; while (t[i + 1] <= now) i++; const a = at(i), b = at(i + 1), f = step ? 0 : (now - t[i]) / (t[i + 1] - t[i]);
  const side = path === 'turn' && a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, mix = [...a].map((v, k) => v * (1 - f) + side * b[k] * f);
  if (path !== 'turn') return mix; const long = Math.hypot(...mix); return mix.map((v) => v / long);
}
/** Where every part is. part: 0 folded, 1 unfolded. */
export function pose(model, part) {
  const now = Math.min(1, Math.max(0, part)) * model.length, set = model.nodes.map((n) => ({ move: n.move, turn: n.turn, size: n.size })), world = [];
  for (const t of model.tracks) set[t.node][t.path] = sample(t, now);
  for (const i of model.order) { const own = place(set[i].move, set[i].turn, set[i].size), up = model.nodes[i].parent; world[i] = up < 0 ? own : times(world[up], own); }
  return world;
}
/** The corners of the box around each part, once for a model. */
const boxes = (model) => (model.boxes ??= model.nodes.map((n) => {
  if (n.mesh < 0) return []; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const { points } of model.meshes[n.mesh]) for (let i = 0; i < points.length; i++) { const k = i % 3; if (points[i] < lo[k]) lo[k] = points[i]; if (points[i] > hi[k]) hi[k] = points[i]; }
  return [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1 ? hi[0] : lo[0], c & 2 ? hi[1] : lo[1], c & 4 ? hi[2] : lo[2]]);
}));
const corners = (model, world) => boxes(model).flatMap((b, i) => b.map(([x, y, z]) => { const m = world[i]; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }));
const least = (model, world) => corners(model, world).reduce((v, p) => Math.min(v, p[1]), Infinity), smooth = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
/** The room he needs from folded to unfolded and at every angle: rings, each with its distance from the upright axis and its height. The floor is a little below the lowest point he ever reaches. */
export function extent(model) {
  const all = Array.from({ length: 21 }, (_, i) => corners(model, pose(model, i / 20))), lowest = (points) => points.reduce((v, p) => Math.min(v, p[1]), Infinity), first = all[0], every = all.flat(), top = every.reduce((v, p) => Math.max(v, p[1]), -Infinity), least_ = lowest(every), low = least_ - (top - least_) * 0.02, rest = lowest(first);
  const body = [0, 2].map((k) => first.reduce((v, p) => Math.max(v, Math.abs(p[k])), 0)), rings = Array.from({ length: 24 }, () => [0, Infinity, -Infinity]), room = { top, low, rest, body, wide: 0, rings };
  // Folded he stands lower than in the file, see floor(). Both heights count.
  all.forEach((points, i) => { const lift = floor(model, room, pose(model, i / 20), i / 20).lift; for (const [x, y, z] of points) for (const h of [y, y + lift]) { const r = Math.hypot(x, z), g = rings[Math.min(23, Math.max(0, Math.floor((h - low) / (top - low) * 24)))]; g[0] = Math.max(g[0], r); g[1] = Math.min(g[1], h); g[2] = Math.max(g[2], h); room.wide = Math.max(room.wide, r); } });
  rings.push([Math.hypot(...body) * 1.25, low, low]); return room;
}
/** How far he is moved up or down, and how high he then hovers. Folded he stands on the floor. While he unfolds he rises, and he never goes through it. */
export function floor(model, room, world, part) { const here = least(model, world), lift = Math.max((room.low - room.rest) * (1 - smooth(part * 2)), room.low - here); return { lift, gap: here + lift - room.low }; }
/** Turns him about his upright axis and moves him up. */
export const turned = (angle, up) => { const c = Math.cos(angle), s = Math.sin(angle); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, up, 0, 1]); };
/** A camera in front, a little above him, as near as the whole room allows. eye is what WebGL wants, from is where it stands. */
export function camera({ wide, top, low, rings }, aspect) {
  const middle = (top + low) / 2, far = (top - low) * 4.5, down = 0.2, c = Math.cos(down), s = Math.sin(down); let across = 0, above = 0, below = 0;
  for (const [r, ...heights] of rings) for (const h of heights) for (let i = 0; r && i < 24; i++) { const a = i * Math.PI / 12, y = h - middle, z = r * Math.cos(a), deep = far - (y * s + z * c), v = (y * c - z * s) / deep; across = Math.max(across, Math.abs(r * Math.sin(a)) / deep); above = Math.max(above, v); below = Math.max(below, -v); }
  const tall = Math.max((above + below) / 2, across / aspect) * 1.06, shift = (above - below) / 2 / tall, near = far - wide * 3, end = far + wide * 3;
  const lens = new Float32Array([1 / (tall * aspect), 0, 0, 0, 0, 1 / tall, 0, 0, 0, shift, (end + near) / (near - end), -1, 0, 0, 2 * end * near / (near - end), 0]), back = new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, -middle * c, -middle * s - far, 1]);
  return { eye: times(lens, back), from: [0, middle + far * s, far * c] };
}
/** The number of the fin a part belongs to, or -1. Their names have fin-a, fin-b or fin-c in them. */
export function finOf(model, i) { for (; i >= 0; i = model.nodes[i].parent) { const f = /(?:^|-)fin-([abc])(?![a-z])/.exec(model.nodes[i].name); if (f) return 'abc'.indexOf(f[1]); } return -1; }
