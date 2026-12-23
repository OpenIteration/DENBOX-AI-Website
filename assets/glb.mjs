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
  const eye = nodes.findIndex((n) => g.cameras?.[n.camera]?.type === 'orthographic'); check(eye >= 0, 'no flat camera');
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
/** What the camera sees, in the form WebGL wants. The camera only turns and moves, so its inverse is simple. */
export function look(model, world) {
  const m = world[model.eye], { xmag, ymag, znear, zfar } = model.camera, back = new Float32Array(16);
  for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) back[c * 4 + r] = m[r * 4 + c]; back[12 + r] = -(m[r * 4] * m[12] + m[r * 4 + 1] * m[13] + m[r * 4 + 2] * m[14]); }
  back[15] = 1;
  return times(new Float32Array([1 / xmag, 0, 0, 0, 0, 1 / ymag, 0, 0, 0, 0, 2 / (znear - zfar), 0, 0, 0, (zfar + znear) / (znear - zfar), 1]), back);
}
/** The number of the fin a part belongs to, or -1. Their names have fin-a, fin-b or fin-c in them. */
export function finOf(model, i) { for (; i >= 0; i = model.nodes[i].parent) { const f = /(?:^|-)fin-([abc])(?![a-z])/.exec(model.nodes[i].name); if (f) return 'abc'.indexOf(f[1]); } return -1; }
