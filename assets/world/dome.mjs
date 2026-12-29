// The dome of ice blocks. Every block has its own shape, its own place, its own turning point and its own turn in the order.
import { TAU, add, clamp, dice, dot, mesh, mix, place, program, qmul, scale, smooth, texture, turn, unit } from './gl.mjs';
import { ALL, FRAME } from './glsl.mjs';
import { spaceNoise } from './noise.mjs';

const R = 3, WALL = 1.55, THICK = 0.56, WAY = 0.86, way = [Math.cos(WAY), 0, Math.sin(WAY)], across = [-way[2], 0, way[0]];
/** The entrance: the middle of its threshold, and the direction it looks. */
export const DOOR = { at: [way[0] * 4.85, 0.05, way[2] * 4.85], way };
// The outline of the dome from the ground (0) to the top, by its length: a wall that leans in a little, then a round roof.
const ROOF = 1.03 * R * Math.PI / 2, LONG = WALL + ROOF;
function outline(s, r = R) { const lean = 0.03 * WALL; if (s < WALL) return { r: r + lean - s * 0.03, y: s, out: [1, 0.03] }; const a = (s - WALL) / ROOF * Math.PI / 2; return { r: r * Math.cos(a), y: WALL + r * 1.06 * Math.sin(a), out: [Math.cos(a), Math.sin(a) / 1.06] }; }
/** From the own directions of a dome block (along, up, outward) to a place. */
const onDome = (angle, s) => (a, b, c) => { const m = outline(clamp(s + b, 0, LONG)), t = angle + a, o = unit([m.out[0], m.out[1], 0]), r = Math.max(0.001, m.r + o[0] * c), y = m.y + o[1] * c; return { at: [Math.cos(t) * r, y, Math.sin(t) * r], frame: [[-Math.sin(t), 0, Math.cos(t)], [-o[1] * Math.cos(t), o[0], -o[1] * Math.sin(t)], [o[0] * Math.cos(t), o[1], o[0] * Math.sin(t)]] }; };
// The entrance is a short vault: two legs and a half circle, drawn along the way out.
const LEG = 0.86, INNER = 1.10, VAULT = LEG * 2 + Math.PI * INNER;
const onVault = (from, s0, wide) => (a, b, c) => {
  const s = s0 + b; let x, y, o; if (s < LEG) { x = INNER; y = s; o = [1, 0]; } else if (s > VAULT - LEG) { x = -INNER; y = VAULT - s; o = [-1, 0]; } else { const t = (s - LEG) / INNER; x = INNER * Math.cos(t); y = LEG + INNER * Math.sin(t); o = [Math.cos(t), Math.sin(t)]; }
  x = (x + o[0] * c) * wide; y += o[1] * c; const f = from + a, u = [-o[1], o[0]]; return { at: [way[0] * f + across[0] * x, y, way[2] * f + across[2] * x], frame: [way, [across[0] * u[0], u[1], across[2] * u[0]], [across[0] * o[0], o[1], across[2] * o[0]]] };
};
function blocks() {
  const next = dice(41), all = []; let s = 0; const rows = [0.98, 0.90, 0.98, 0.96, 0.92, 0.86], rest = LONG - rows.reduce((a, b) => a + b, 0); rows.push(rest);
  rows.forEach((high, row) => {
    const middle = s + high / 2, m = outline(middle), last = row === rows.length - 1, n = last ? 1 : Math.max(5, Math.round(TAU * m.r / (row < 2 ? 1.78 : 1.62))); let angle = (row % 2) * Math.PI / n + row * 0.7;
    if (last) { all.push({ row, angle: 0, cap: true, half: [high, high, THICK / 2], map: (a, b, c) => { const q = Math.hypot(a, b), t = Math.atan2(b, a), m2 = onDome(t, LONG - q)(0, 0, c); return { at: m2.at, frame: [[Math.cos(t) * 0 + 1, 0, 0], [0, 0, 1], [0, 1, 0]] }; }, size: [rest * 0.97, rest * 0.97, THICK / 2] }); s += high; return; }
    const parts = Array.from({ length: n }, () => 0.84 + next() * 0.32), whole = parts.reduce((a, b) => a + b, 0);
    for (const p of parts) {
      const w = p / whole * TAU, at = angle + w / 2; angle += w; const here = onDome(at, middle), c = here(0, 0, 0).at, side = Math.abs(dot(c, across)), ahead = dot(c, way);
      if (ahead > 0 && side < 0.98 && c[1] < 1.75) continue;
      all.push({ row, angle: at, half: [w / 2 * m.r, high / 2, THICK / 2], size: [w / 2, high / 2, THICK / 2], map: here });
    }
    s += high;
  });
  // Two rows of blocks around the entrance. The outer one is a little larger and stands in front.
  [[2.60, 0.86, 0.46, 1], [3.50, 0.94, 0.50, 1], [4.44, 0.92, 0.58, 1.05]].forEach(([from, long, thick, wide], ring) => {
    const list = ring === 1 ? [0.70, 1.05, 0.95, 0.95, 1.05, 0.70] : [0.86, 0.80, 0.86, 0.95, 0.86, 0.80, 0.86], whole = list.reduce((a, b) => a + b, 0); let v = 0;
    list.forEach((p, i) => { const h = p / whole * VAULT; all.push({ row: 8 + ring, arch: true, ring, order: i / list.length, half: [long / 2, h / 2, thick / 2], size: [long / 2, h / 2, thick / 2], map: onVault(from, v + h / 2, wide), lift: thick / 2 }); v += h; });
  });
  return all.map((b, id) => {
    const m = b.map(0, 0, b.lift ?? 0), top = b.arch ? (b.row === 10 ? 0.35 : 0.8) : 1 - b.row / 6, chance = [next(), next(), next(), next(), next()], out = m.frame[2], along = m.frame[0];
    // Lower rows stay where they are. The higher a block sits, the earlier and the farther it goes.
    const go = b.arch ? (b.row === 10 && Math.abs(b.order - 0.43) < 0.3 ? 0.5 : 0) : [0, 0.05, 0.30, 0.70, 0.95, 1, 1][b.row] ?? 0;
    return { ...b, id, pivot: m.at, out, along, chance, go, start: clamp(top * 0.62 + (chance[0] - 0.5) * 0.22), axis: unit([chance[1] - 0.5, chance[2] - 0.5, chance[3] - 0.5]), turnBy: (chance[4] - 0.5) * 3.4, far: 0.35 + chance[2] ** 2 * 3.1 };
  });
}
/** Where a block is and how bright it is inside, for one moment. Only the place on the way and the time count, so everything can run backwards. */
export function pose(b, release, time, out) {
  const s = smooth(b.start, b.start + 0.52, release * 1.14) * b.go, k = s * s * (3 - 2 * s); let lift = 0, twist = 0, light = 0;
  // Every 11 seconds a few blocks of the crown loosen one after another. Then a seam of light goes down through one row and fades. In between it is quiet.
  const calm = 1 - smooth(0.02, 0.35, release), round = Math.floor(time / 11), t = time - round * 11, pick = (n) => { const v = Math.sin((b.id * 12.9898 + round * 78.233 + n * 37.7)) * 43758.5453; return v - Math.floor(v); };
  if (calm > 0) {
    if (!b.arch && b.row >= 2) { const share = [0, 0, 0.12, 0.34, 0.5, 0.75, 1][b.row]; if (pick(1) < share) { const at = 0.7 + (6 - b.row) * 0.45 + pick(2) * 0.9, g = smooth(at, at + 1.1, t) * (1 - smooth(at + 2.0 + pick(3) * 0.8, at + 3.5 + pick(3) * 0.8, t)); lift += g * (0.10 + 0.20 * pick(4)); twist += g * (pick(5) - 0.5) * 0.34; light = Math.max(light, g * 0.95); } }
    const line = 2 + (round * 2 + 1) % 3, around = ((b.angle ?? 0) + WAY + TAU * 2) % TAU / TAU, front = smooth(5.4, 9.2, t) * 1.5 - 0.15; if (!b.arch && Math.abs(b.row - line) < 1.5) { const near = Math.exp(-(((around - front + (line - b.row) * 0.04) / 0.13) ** 2)) * (b.row === line ? 1 : 0.55) * smooth(5.2, 5.8, t) * (1 - smooth(9.0, 10.0, t)); light = Math.max(light, near); lift += near * 0.035; }
    if (b.arch && b.row === 10) { const g = Math.exp(-(((t - 1.6 - b.order * 1.8) / 0.55) ** 2)); lift += g * 0.05; light = Math.max(light, 0.35 + g * 0.6); }
    lift *= calm; twist *= calm; light *= calm;
  }
  if (b.arch && b.row === 10) light = Math.max(light, 0.3);
  const sway = k * (0.5 + 0.5 * b.chance[3]), bob = Math.sin(time * (0.45 + b.chance[1] * 0.4) + b.chance[2] * 6.28) * 0.16 * sway, high = b.pivot[1] > 2.2 ? 1 : 0.35;
  const away = k * b.far + lift, spin = k * b.turnBy + twist + k * Math.sin(time * 0.31 + b.chance[0] * 6.28) * 0.24, arc = Math.sin(k * 1.9) * (b.chance[1] - 0.42) * b.far * 0.9;
  const at = [0, 1, 2].map((i) => b.pivot[i] + b.out[i] * away * (0.75 + 0.35 * (i === 1 ? 0 : 1)) + b.along[i] * arc); at[1] += k * b.far * 0.62 * high + bob;
  place(at, turn(b.axis, spin), 1, out.data, b.id * 16); out.data[b.id * 16 + 3] = clamp(Math.max(light, smooth(0, 0.10, k) * 1.0, smooth(0.10, 0.6, release) * (b.go > 0.03 && b.row > 1 ? 0.8 : b.row > 0 ? 0.34 : 0.12))); out.data[b.id * 16 + 7] = k; return k;
}
// The lines of points on a side of a block lie closer together at its edges, where it is round and chipped.
const LINES = [-1, -0.955, -0.89, -0.8, -0.5, -0.17, 0.17, 0.5, 0.8, 0.89, 0.955, 1], N = LINES.length;
function shape(b, put) {
  const e = b.half, round = Math.min(0.085, e[2] * 0.4), seam = b.arch ? 0.012 : 0.018, k = b.id * 7.31; const sides = [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]];
  for (const [u, v, w, way_] of sides) {
    const first = put.count; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q = [0, 0, 0]; q[u] = LINES[i]; q[v] = LINES[j]; q[w] = way_; const p = q.map((x, c) => x * (e[c] - seam)), core = p.map((x, c) => clamp(x, -(e[c] - seam - round), e[c] - seam - round)), d = unit(p.map((x, c) => x - core[c])); let at = core.map((x, c) => x + d[c] * round);
      // Chips along the edges, dents on the faces.
      const edge = q.filter((x) => Math.abs(x) > 0.87).length - 1, rough = spaceNoise(at[0] * 2.3 + k, at[1] * 2.3, at[2] * 2.3) * 0.5 + spaceNoise(at[0] * 6.1, at[1] * 6.1 + k, at[2] * 6.1) * 0.3, chip = Math.max(0, spaceNoise(at[0] * 3.7 - k, at[1] * 3.7, at[2] * 3.7 + k) - 0.22) * edge * 0.17; at = at.map((x, c) => x + d[c] * (rough * 0.075 - chip));
      if (b.cap) { const l = Math.max(Math.abs(q[0]), Math.abs(q[1])), g = Math.hypot(q[0], q[1]) || 1; at[0] *= l / g; at[1] *= l / g; }
      const m = b.map(at[0] / e[0] * b.size[0] || 0, at[1] / (b.cap ? b.half[1] : e[1]) * b.size[1] || 0, at[2] + (b.lift ?? 0)), f = m.frame, n = unit(add(add(scale(f[0], d[0]), scale(f[1], d[1])), scale(f[2], d[2])));
      put.at.push(m.at[0] - b.pivot[0], m.at[1] - b.pivot[1], m.at[2] - b.pivot[2]); put.n.push(n[0], n[1], n[2]); put.how.push(b.id, clamp(at[2] / e[2] * 0.5 + 0.5), b.chance[0]); put.count++;
    }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = first + j * N + i; put.index.push(a, a + 1, a + N, a + N, a + 1, a + N + 1); }
  }
}
const MOVE = `uniform highp sampler2D uBlocks; mat4 block(float id, out vec2 how){ int r=int(id); vec4 a=texelFetch(uBlocks,ivec2(0,r),0),b=texelFetch(uBlocks,ivec2(1,r),0),c=texelFetch(uBlocks,ivec2(2,r),0),d=texelFetch(uBlocks,ivec2(3,r),0); how=vec2(a.w,b.w); a.w=0.; b.w=0.; return mat4(a,b,c,d); }
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aN; layout(location=2) in vec3 aHow;`;
const VERTEX = `${FRAME}${MOVE} out vec3 vAt, vN, vRest, vRestN; out vec4 vHow;
void main(){ vec2 h; mat4 m=block(aHow.x,h); vAt=(m*vec4(aAt,1.)).xyz; vN=mat3(m)*aN; vRest=aAt+aHow.z*31.; vRestN=aN; vHow=vec4(h,aHow.yz); gl_Position=uViewProj*vec4(vAt,1.); }`;
const FRAGMENT = `${ALL} in vec3 vAt, vN, vRest, vRestN; in vec4 vHow; out vec4 o; uniform vec4 uDoor, uDoorWay;
void main(){
  vec3 g=normalize(vRestN), n=normalize(vN), before=g, v=normalize(uEye.xyz-vAt); vec4 a=grain(uStone,vRest,g,.26,.85), b=grain(uSnow,vRest,g,.42,.80); grain(uSnow,vRest+5.,g,1.4,.45); n=normalize(n+(g-before)*1.0);
  float tone=.80+.38*vHow.w, high=a.b*.65+b.b*.35; vec3 color=mix(vec3(.105,.108,.130),vec3(.255,.260,.295),smoothstep(.28,.70,high))*tone; color=mix(color,vec3(.40,.405,.45),smoothstep(.35,.95,n.y)*smoothstep(.42,.60,b.b)*.62);
  float s=shadeAt(vAt,normalize(vN)), foot=mix(.45,1.,smoothstep(-.05,.85,vAt.y)), open=foot*mix(.55,1.,smoothstep(.25,.62,high));
  vec3 c=lit(color,n,v,.66,s,open);
  // Inside it is bright. The light reaches the inner face and the sides, and it thins out towards the outer face.
  float inner=clamp(1.-vHow.z,0.,1.); vec3 to=vec3(0.,1.6,0.)-vAt; float face=max(dot(n,normalize(to)),0.); float d2=dot(to,to);
  vec3 cold=vec3(.86,.94,1.12); float shine=vHow.x*(pow(inner,1.35)*1.55+face*2.1/(1.+d2*.06)); c+=cold*shine*(.55+.55*high)*(1.-.25*vHow.y);
  // A block that floats lets some of that light through, brightest at its thin edges.
  c+=cold*vHow.y*(.10+.95*max(dot(n,normalize(to)),0.))*(.5+.6*high);
  vec2 q=vAt.xz-uDoor.xz; float along=dot(q,uDoorWay.xz); vec3 inside=vec3(uDoor.x,.9,uDoor.z)-vec3(uDoorWay.x,0.,uDoorWay.z)*1.4-vAt; if(along>-2.6){ float k=max(dot(n,normalize(inside)),0.)/(1.+dot(inside,inside)*.75); c+=cold*k*3.0*uDoorWay.w*smoothstep(-2.6,-1.2,along)*(.6+.5*high); }
  o=vec4(fogged(c,vAt),farness(vAt));
}`;
// Behind the blocks lies a thin shell. Closed it is dark mortar. Where a block has left it is light, and shows the lines of the mesh that waits for it.
const SHELL_V = `${FRAME}${MOVE} out vec3 vAt, vN; out vec4 vHow; uniform vec4 uOpen; void main(){ vec2 h; block(aHow.x,h); vAt=aAt; vN=aN; vHow=vec4(h,aHow.yz); gl_Position=uViewProj*vec4(aAt,1.); }`;
const SHELL_F = `${ALL} in vec3 vAt, vN; in vec4 vHow; out vec4 o; uniform vec4 uOpen;
void main(){ vec3 n=normalize(vN), v=normalize(uEye.xyz-vAt); float edge=max(dot(n,v),0.), glow=vHow.x; bool back=dot(n,v)<0.;
  vec2 q=vHow.zw; vec2 w=fwidth(q)*1.1; float wire=0.; { vec2 g=abs(fract(q*vec2(2.,2.)+.5)-.5)/max(w*2.,1e-4); wire=max(1.-min(g.x,1.),1.-min(g.y,1.)); float diag=abs(fract(q.x*2.+q.y*2.+.5)-.5)/max((w.x+w.y)*2.,1e-4); wire=max(wire,(1.-min(diag,1.))*.7); }
  float haze=texture(uNoise,vAt.xy*.13+vAt.z*.11+uTime*.012).r; vec3 light=vec3(.95,1.04,1.24)*mix(.42,1.55,haze)*(back?1.5:.55+.9*pow(1.-edge,1.5));
  float gone=smoothstep(.25,.9,vHow.y); vec3 c=mix(vec3(.02,.022,.03),light,glow); c=mix(c,light*(back?.95:.30+.55*pow(1.-edge,1.6))*smoothstep(-.6,3.6,vAt.y+haze*1.4),gone); c+=vec3(.85,.95,1.15)*wire*gone*.75;
  o=vec4(fogged(c,vAt),farness(vAt)); }`;
const SHADOW = `${FRAME}${MOVE} void main(){ vec2 h; mat4 m=block(aHow.x,h); gl_Position=uShadowProj*(m*vec4(aAt,1.)); }`;
export default function* dome({ gl }) {
  const list = blocks(), put = { at: [], n: [], how: [], index: [], count: 0 }, shell = { at: [], n: [], how: [], index: [], count: 0 }; for (const b of list) { shape(b, put); yield; }
  for (const b of list) { const M = 7, first = shell.count, deep = b.arch ? (b.lift ?? 0) * 0.9 : -THICK * 0.30; for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { let x = i / M * 2 - 1, y = j / M * 2 - 1; if (b.cap) { const l = Math.max(Math.abs(x), Math.abs(y)), g = Math.hypot(x, y) || 1; x *= l / g; y *= l / g; } const over = b.cap ? 1.08 : 1.0, m = b.map(x * b.size[0] * over, y * b.size[1] * over, deep); shell.at.push(...m.at); shell.n.push(...m.frame[2]); shell.how.push(b.id, i / M, j / M); shell.count++; } for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = first + j * (M + 1) + i; shell.index.push(a, a + 1, a + M + 1, a + M + 1, a + 1, a + M + 2); } }
  const make = (p) => mesh(gl, [[0, 3, new Float32Array(p.at)], [1, 3, new Float32Array(p.n)], [2, 3, new Float32Array(p.how)]], new Uint32Array(p.index)), body = make(put), skin = make(shell);
  const paint = program(gl, VERTEX, FRAGMENT, 'dome'), inner = program(gl, SHELL_V, SHELL_F, 'shell'), dark = program(gl, SHADOW, 'out vec4 o; void main(){ o=vec4(1.); }', 'dome shadow');
  const table = { data: new Float32Array(list.length * 16) }, places = texture(gl, 4, list.length, { kind: 'float' });
  const door = (at, f) => { gl.uniform4f(at.uDoor, DOOR.at[0], DOOR.at[1], DOOR.at[2], 0); gl.uniform4f(at.uDoorWay, way[0], 0, way[2], 0.92 + 0.08 * Math.sin(f.time * 0.9)); };
  return {
    blocks: list, visible: (f) => f.moments.below < 0.6,
    step(f) { for (const b of list) pose(b, f.moments.release, f.time, table); places.fill(table.data); },
    cast: () => ({ middle: [0.8, 2.2, 0.6], reach: 8.5 }),
    shadow() { const at = dark.use(); places.bind(4); gl.uniform1i(at.uBlocks, 4); body.draw(); },
    draw(f) { let at = paint.use(); places.bind(4); gl.uniform1i(at.uBlocks, 4); door(at, f); body.draw(); at = inner.use(); gl.uniform1i(at.uBlocks, 4); gl.uniform4f(at.uOpen, f.moments.release, 0, 0, 0); skin.draw(); },
    free() { body.free(); skin.free(); places.free(); [paint, inner, dark].forEach((p) => p.free()); },
  };
}
