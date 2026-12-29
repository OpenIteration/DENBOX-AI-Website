// The two crystals that hang in the gray below the mountains: a broad one that ends in a point, and a tall dark slab. They turn, tilt and float by the clock alone.
// Each is a body cut by planes. The mesh gets chips and notches; the shader follows the bent ray of view through the planes, so what is seen inside changes with every turn.
import { TAU, add, clamp, cross, dice, dot, mesh, mix, place, program, qmul, scale, smooth, sub, turn, unit } from './gl.mjs';
import { ALL, FRAME } from './glsl.mjs';
import { PLACES, camera } from './path.mjs';

const MOST = 16;
// cut: direction and distance of every plane. bites: balls taken out of the outline (x, y, z, radius). rock: a side that is broken rough (x, y, z, radius). inner: planes of old breaks inside.
const BODIES = [
  {
    cut: [[.05, 1, .12, 2.28], [-.72, .62, .2, 2.02], [.8, .5, -.15, 2.02], [-1, .02, .12, 1.62], [1, -.06, .18, 1.66], [-.30, .10, 1, 1.26], [.42, .02, .95, 1.32], [-.05, -.42, .92, 1.42], [-.86, -.55, .12, 1.46], [.82, -.58, .1, 1.56], [.15, .1, -1, 1.24], [-.6, .05, -.8, 1.42], [.55, -.1, -.85, 1.44], [.1, -.55, -.85, 1.5], [.2, .7, .7, 1.95], [.85, .15, .55, 1.60]],
    bites: [[-1.80, .80, .35, .72], [-1.45, -1.72, .75, .52], [1.95, 1.75, .5, .62], [.55, 2.95, .9, .86], [1.15, -2.05, .7, .55], [1.25, 1.85, -1.35, .85], [-1.70, -.55, -1.05, .62], [2.2, -.3, -.7, .8]],
    rock: [1.45, -.15, .55, 1.15], inner: [[.55, .25, .8, .12], [-.75, .5, .42, -.28], [.2, -.8, .56, .55]], flute: 0, dark: 0,
  },
  {
    cut: [[-1, .05, .1, 1.92], [1, .06, .15, 1.98], [-.35, .03, 1, 1.42], [.60, .02, .85, 1.56], [.1, 0, -1, 1.35], [-.7, 0, -.75, 1.74], [.7, .04, -.7, 1.80], [.42, 1, -.1, 4.15], [-.60, 1, .15, 3.62], [.05, 1, .5, 4.02], [.1, -1, .1, 4.25], [-.7, -1, .3, 3.95], [.75, -1, -.2, 4.0], [0, -.75, -.7, 3.4], [-.1, -.5, .9, 2.75]],
    bites: [[-1.5, 4.3, 1.1, 1.15], [.25, 5.1, .4, 1.1], [-.35, 4.6, -1.3, .85], [2.5, 2.2, .8, .9], [-2.45, .4, .6, .78], [1.5, -3.6, 1.35, .8], [-1.4, -3.1, 1.5, .75], [2.0, -1.1, -1.5, .85]],
    rock: [-.1, 4.4, .2, 1.5], inner: [[.86, .12, .5, .1], [-.55, .22, .8, .22], [.3, .75, -.58, 1.4]], flute: 1, dark: 1,
  },
].map((b) => ({ ...b, cut: b.cut.map(([x, y, z, d]) => [...unit([x, y, z]), d]), inner: b.inner.map(([x, y, z, d]) => [...unit([x, y, z]), d]) }));

// Smooth chance numbers in space. The page needs them without a graphics card too, for the ends of its lines.
const chance = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const line = (b, c) => mix(chance(i, j + b, k + c), chance(i + 1, j + b, k + c), u); return mix(mix(line(0, 0), line(1, 0), v), mix(line(0, 1), line(1, 1), v), w);
}
const ridge = (x, y, z) => 1 - Math.abs(noise(x, y, z) * 2 - 1);
/** Takes the chips and notches out of a point on the flat body. Depends on the place alone, so neighbours stay together. Gives back the new place and how rough it is there. */
function carve(b, at) {
  let first = 9, second = 9, one = b.cut[0], two = one, n = [0, 0, 0];
  for (const c of b.cut) { const d = Math.max(0, c[3] - dot(c, at)), w = Math.exp(-d * 9); n = [n[0] + c[0] * w, n[1] + c[1] * w, n[2] + c[2] * w]; if (d < first) { second = first; two = one; first = d; one = c; } else if (d < second) { second = d; two = c; } }
  // A sharp edge breaks more easily than a flat one.
  n = unit(n); const [x, y, z] = at, s = b.flute ? 0.4 : 1, edge = Math.exp(-second * 8) * smooth(0.05, 0.85, 1 - dot(one, two)), near = smooth(b.rock[3], b.rock[3] * 0.35, Math.hypot(x - b.rock[0], y - b.rock[1], z - b.rock[2]) + (noise(x * 2.3, y * 2.3, z * 2.3) - 0.5) * 0.9);
  const chip = smooth(0.42, 0.78, noise(x * 3.1 + 5, y * 3.1 * s, z * 3.1)) * 0.75 + ridge(x * 9, y * 9 * s, z * 9) * 0.25, lump = ridge(x * 2.7, y * 2.7, z * 2.7 + 9) * 0.5 + ridge(x * 6.1, y * 6.1 + 3, z * 6.1) * 0.3 + ridge(x * 13, y * 13, z * 13) * 0.2;
  const groove = b.flute * smooth(0.36, 0.66, noise(x * 0.9 + 3, y * 0.28, z * 0.9)) * (0.10 * ridge(x * 2.1, y * 0.16, z * 2.1) ** 3 + 0.05 * ridge(x * 6.3, y * 0.3, z * 6.3) ** 2), deep = edge * chip * 0.24 + edge * 0.02 + near * (0.03 + lump * 0.26) + groove; let q = sub(at, scale(n, deep)), rough = clamp(edge * chip * 1.5 + near);
  for (const [i, j, k, r] of b.bites) {
    // From the place towards the middle, until the ball is left behind.
    const o = sub(q, [i, j, k]), c = dot(o, o) - (r * (0.72 + 0.56 * noise(x * 1.9 + r, y * 1.9, z * 1.9))) ** 2; if (c >= 0) continue; const to = unit([-q[0], clamp(q[1], -2.6, 2.6) * 0.72 - q[1], -q[2]]), h = dot(o, to), t = -h + Math.sqrt(h * h - c);
    q = add(q, scale(to, t * (0.93 + 0.07 * ridge(x * 5, y * 5, z * 5)))); rough = Math.max(rough, 0.42 * smooth(0, 0.05, t));
  }
  return [q, rough];
}
/** The flat body as faces, each face as its row of corners. */
function faces(b) {
  return b.cut.map((c, i) => {
    const side = unit(cross(Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], c)), up = cross(c, side), mid = scale(c, c[3]);
    let row = [[-9, -9], [9, -9], [9, 9], [-9, 9]].map(([u, v]) => add(mid, add(scale(side, u), scale(up, v))));
    b.cut.forEach((d, j) => { if (i === j) return; const next = []; row.forEach((p, k) => { const q = row[(k + 1) % row.length], a = d[3] - dot(d, p), e = d[3] - dot(d, q); if (a >= 0) next.push(p); if (a * e < 0) next.push(add(p, scale(sub(q, p), a / (a - e)))); }); row = next; });
    return row;
  }).filter((r) => r.length > 2);
}
const CORNERS = BODIES.map((b) => faces(b).flat());
/** The fine mesh. Every side longer than `most` is halved. The same side is halved for both of its neighbours, so no gap opens. */
function* build(b, most) {
  const at = [], known = new Map(), spot = (p) => { const k = p.map((v) => Math.round(v * 2e4)).join(); let i = known.get(k); if (i === undefined) { i = at.length; at.push(p); known.set(k, i); } return i; };
  let tri = []; for (const r of faces(b)) { const m = spot(scale(r.reduce(add), 1 / r.length)), ids = r.map(spot); ids.forEach((i, k) => { const j = ids[(k + 1) % ids.length]; if (i !== j) tri.push([m, i, j]); }); }
  const halves = new Map(), half = (i, j) => { const a = at[i], c = at[j]; if (Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) <= most) return -1; const k = i < j ? i * 1e6 + j : j * 1e6 + i; let m = halves.get(k); if (m === undefined) { m = at.length; at.push(scale(add(a, c), 0.5)); halves.set(k, m); } return m; };
  for (let more = true, turns = 0; more && turns < 14; turns++) {
    more = false; const next = [];
    for (let [a, c, d] of tri) {
      if (!(next.length & 255)) yield;
      let x = half(a, c), y = half(c, d), z = half(d, a); if (x < 0 && y < 0 && z < 0) { next.push([a, c, d]); continue; } more = true;
      // Turned until the first side is one that is halved and the last is not, if there is one that is not.
      for (let i = 0; i < 2 && !(x >= 0 && (z < 0 || y >= 0)); i++) { [a, c, d] = [c, d, a]; [x, y, z] = [y, z, x]; }
      if (y >= 0 && z >= 0) next.push([a, x, z], [x, c, y], [z, y, d], [x, y, z]); else if (y >= 0) next.push([a, x, d], [x, y, d], [x, c, y]); else if (z >= 0) next.push([a, x, z], [x, c, d], [x, d, z]); else next.push([a, x, d], [x, c, d]);
    }
    tri = next;
  }
  const spots = new Float32Array(at.length * 3), bent = new Float32Array(at.length * 3), out = new Int16Array(at.length * 4), index = new Uint32Array(tri.length * 3), rough = [];
  for (let i = 0; i < at.length; i++) { const [q, r] = carve(b, at[i]); spots.set(q, i * 3); rough.push(r); if (!(i & 127)) yield; }
  for (let k = 0; k < tri.length; k++) { const t = tri[k]; index.set(t, k * 3); const [p, q, r] = t.map((i) => spots.subarray(i * 3, i * 3 + 3)), n = cross(sub(q, p), sub(r, p)); for (const i of t) for (let c = 0; c < 3; c++) bent[i * 3 + c] += n[c]; if (!(k & 255)) yield; }
  rough.forEach((r, i) => { const n = unit(bent.subarray(i * 3, i * 3 + 3)); out.set([n[0] * 32767, n[1] * 32767, n[2] * 32767, r * 32767], i * 4); });
  return [spots, out, index];
}

/** Where a crystal is and how it is turned. It turns more slowly while a broad side faces the front. */
function pose(i, time, p, pointer) {
  const w = i ? -TAU / 58 : TAU / 46, a = time * w + (i ? 0.35 : -0.25), much = (pointer?.[2] ?? 0) * (i ? 0.07 : 0.12), yaw = camera(p).yaw;
  const spin = turn([0, 1, 0], a - 0.27 * Math.sin(2 * a)), tilt = qmul(turn([0, 0, 1], (i ? 0.035 : 0.085) * Math.sin(time * (i ? 0.31 : 0.43) + i)), turn([1, 0, 0], (i ? 0.03 : 0.07) * Math.sin(time * (i ? 0.23 : 0.34) + 1.3)));
  const lean = qmul(turn([Math.cos(yaw), 0, -Math.sin(yaw)], -(pointer?.[1] ?? 0) * much), turn([0, 1, 0], (pointer?.[0] ?? 0) * much));
  // The first stays a little with the camera when it leaves, the second comes a little towards it. So both are in the picture for a moment.
  const y = i ? 1.3 * (1 - smooth(0.335, 0.385, p)) : -0.45 - 1.2 * smooth(0.308, 0.350, p), [x, h, z] = PLACES.crystals[i];
  return { at: [x + 0.07 * Math.sin(time * 0.27 + i * 2), h + y + 0.13 * Math.sin(time * (i ? 0.47 : 0.61) + i), z], turn: qmul(lean, qmul(tilt, spin)) };
}
const spun = (q, v) => { const t = scale(cross(q, v), 2); return add(add(v, scale(t, q[3])), cross(q, t)); };
const HOLDS = [[{ way: [-0.62, 0.78] }, { side: 1, y: 0.35 }, { side: 1, y: -1.5 }], [{ way: [-0.50, 0.86] }, { side: 1, y: 1.7 }, { side: -1, y: -0.9 }]];
function hold(time, p, pointer) {
  const yaw = camera(p).yaw, right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  return HOLDS.flatMap((list, i) => {
    const { at, turn: q } = pose(i, time, p, pointer), home = [-q[0], -q[1], -q[2], q[3]], b = BODIES[i];
    return list.map((h) => {
      let from, to;
      if (h.way) { // The corners that lie farthest that way, weighed softly: from one to the next it is a way, not a leap.
        const d = spun(home, add(scale(right, h.way[0]), [0, h.way[1], 0])); let sum = 0, mid = [0, 0, 0]; const far = Math.max(...CORNERS[i].map((c) => dot(c, d)));
        for (const c of CORNERS[i]) { const w = Math.exp((dot(c, d) - far) * 9); sum += w; mid = add(mid, scale(c, w)); } from = [0, 0, 0]; to = scale(mid, 1 / sum);
      } else { from = [0, h.y, 0]; to = spun(home, scale(right, h.side)); }
      let t = 99; for (const c of b.cut) { const d = dot(c, to); if (d > 1e-4) t = Math.min(t, (c[3] - dot(c, from)) / d); }
      return { crystal: i, at: add(at, spun(q, carve(b, add(from, scale(to, t)))[0])) };
    });
  });
}

/** Places on the outline for the lines that the page draws: a high corner on the left, then places at the side. They glide over the turning body and never jump: each is the middle of its places within a second. */
export function points(time, p, pointer) {
  const all = [-3, -2, -1, 0, 1, 2, 3].map((k) => hold(time + k * 0.16, p, pointer)); return all[0].map(({ crystal }, i) => ({ crystal, at: scale(all.reduce((sum, list) => add(sum, list[i].at), [0, 0, 0]), 1 / all.length) }));
}

const ROOM = `
/** The studio around the crystals, seen in a direction of the camera: the air, a broad soft light high on the right, a narrow one on the left, and dark boards that give the glass its shapes. */
vec3 room(vec3 d){
  float low=smoothstep(-.9,.7,d.y); vec3 c=mix(uAirB.rgb*.82,uAirA.rgb*1.06,low); c=mix(c,uAirC.rgb,.55*smoothstep(-.2,1.2,d.x*.7+d.y*.7));
  c*=mix(1.,.60,smoothstep(-.55,.75,d.z));
  float a=smoothstep(.20,.92,dot(d,normalize(vec3(-.52,-.30,-.62)))), b=smoothstep(.48,.90,dot(d,normalize(vec3(.55,-.62,.25)))), e=smoothstep(.26,.05,abs(d.x*.8+d.y*.35-.16))*smoothstep(.95,.2,abs(d.y+.1));
  c*=1.-.70*a; c*=1.-.58*b; c*=1.-.56*e;
  float k=smoothstep(.70,.95,dot(d,normalize(vec3(.60,.66,.40)))), s=smoothstep(.15,.03,abs(d.x+.74))*smoothstep(.95,.35,abs(d.y-.15)), u=smoothstep(.55,.95,d.y);
  // Soft shapes behind it, small enough that a thin wedge of ice already shows several of them.
  vec2 q=d.xy*.30+vec2(uTime*.0035,-uTime*.0024); float n=texture(uNoise,q).r*.65+texture(uNoise,q*2.3+.3).b*.35, w=smoothstep(.53,.68,n); c*=mix(vec3(.46,.485,.56),vec3(1.14),smoothstep(.36,.60,n));
  return c+vec3(1.02,1.03,1.06)*(k*1.25+s*.42+u*.16+w*.34);
}
`;
const VERTEX = `layout(location=0) in vec3 aAt; layout(location=1) in vec4 aNormal; out vec3 vLocal, vWorld; out vec4 vNormal; uniform mat4 uPlace; ${FRAME}
void main(){ vLocal=aAt; vNormal=aNormal; vec4 w=uPlace*vec4(aAt,1.); vWorld=w.xyz; gl_Position=uViewProj*w; }`;
const ICE = (small) => `in vec3 vLocal, vWorld; in vec4 vNormal; out vec4 o; uniform mat4 uPlace; uniform vec4 uCut[${MOST}], uInner[3], uLamp, uHow; ${ALL}${ROOM}
#define BOUNCES ${small ? 2 : 3}
#define STEPS ${small ? 3 : 5}
float cloud(vec3 q){ return texture(uNoise,q.xy+q.z*vec2(.37,-.21)).r*.6+texture(uNoise,q.zy*1.7+q.x*vec2(-.43,.29)).g*.4; }
/** A soft push in any direction, for surfaces that are not quite flat. */
vec3 push(vec3 q){ return texture(uNoise,q.xy+q.z*vec2(.37,-.21)).rgb*.6+texture(uNoise,q.zy*1.3+q.x*vec2(-.43,.29)).brg*.4-.5; }
/** Split colors only where a ray leaves the glass. */
vec3 leave(mat3 m, vec3 r, vec3 n, float wide){
  vec3 c=vec3(0.); vec3 a=refract(r,n,1.31-wide), b=refract(r,n,1.31), d=refract(r,n,1.31+wide); if(dot(b,b)<.01) b=r; if(wide<.001){ c=room(m*b); return c*1.2/(1.+c*c*.75); } if(dot(a,a)<.01) a=b; if(dot(d,d)<.01) d=b;
  c.r=room(m*a).r; c.g=room(m*b).g; c.b=room(m*d).b; c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.48); return c*1.2/(1.+c*c*.75);
}
void main(){
  mat3 turn=mat3(uPlace), m=mat3(uView)*turn; vec3 eye=(uEye.xyz-uPlace[3].xyz)*turn, v=normalize(eye-vLocal), n=normalize(vNormal.xyz), sun=uSun.xyz*turn; float rough=vNormal.w, flute=uHow.x;
  // The two nearest planes tell how near the next edge is.
  float one=9., two=9.; vec3 na=n, nb=n; for(int i=0;i<${MOST};i++){ float d=uCut[i].w-dot(uCut[i].xyz,vLocal); if(d<one){ two=one; nb=na; one=d; na=uCut[i].xyz; } else if(d<two){ two=d; nb=uCut[i].xyz; } }
  float rim=smoothstep(.030,.0,two-one)*(1.-smoothstep(.02,.10,one))*smoothstep(.40,.62,cloud(vLocal*.9+.2));
  vec3 chip=normalize(cross(dFdx(vLocal),dFdy(vLocal))); if(dot(chip,v)<0.) chip=-chip; n=normalize(mix(n,chip,.55*smoothstep(.25,.8,rough)));
  vec3 tall=mix(vec3(1.),vec3(1.,.055,1.),flute), wave=mix(vec3(.42),vec3(.42,.07,.42),flute);
  // Where the surface is smooth like glass, and where frost lies on it.
  float big=cloud(vLocal*.17+uHow.z), mid=cloud(vLocal*.46*mix(vec3(1.),vec3(1.,.35,1.),flute)+uHow.z*2.); float frost=smoothstep(.44,.56,big*.62+mid*.38+rough*.20), hard=smoothstep(.35,.85,rough);
  vec3 g=n; vec4 fine=grain(uSnow,vLocal*tall+uHow.z,g,mix(.27,.36,flute),1.5); vec3 g2=n; vec4 broken=grain(uStone,vLocal*mix(vec3(1.),vec3(1.,.3,1.),flute)+uHow.z,g2,.40,1.4);
  vec3 soft=normalize(n+push(vLocal*.31+.3)*vec3(1.,mix(1.,.2,flute),1.)*mix(.26,.40,flute));
  vec3 s=normalize(soft+(g-n)*(mix(.05,.62,frost))+(g2-n)*hard*.6); s=normalize(mix(s,normalize(na+nb),rim*.22*(1.-hard)));
  if(dot(s,v)<.04) s=normalize(s+v*(.06-dot(s,v)));
  // Into the ice, and from plane to plane.
  vec3 r=refract(-v,s,1./1.31), a=vLocal, sum=vec3(0.); float left=1., way=0., grit=hash1(dot(gl_FragCoord.xy,vec2(.0671,.1583))); vec3 mist=vec3(0.); float open=1.;
  for(int b=0;b<BOUNCES;b++){
    float t=20.; vec3 w=n; for(int i=0;i<${MOST};i++){ float d=dot(uCut[i].xyz,r); if(d>1e-4){ float q=max(0.,(uCut[i].w-dot(uCut[i].xyz,a))/d); if(q<t){ t=q; w=uCut[i].xyz; } } }
    // Old breaks inside: thin sheets that catch the light only from some sides.
    for(int i=0;i<3;i++){ float d=dot(uInner[i].xyz,r), q=(uInner[i].w-dot(uInner[i].xyz,a))/(abs(d)<1e-3?1e-3:d); if(q>.03&&q<t){ vec3 h=a+r*q; float c=cloud(h*.33+float(i)*.31), on=smoothstep(.49,.64,c)*smoothstep(1.9,.7,length(h*vec3(1.,mix(1.,.45,flute),1.)));
      vec3 bent=normalize(uInner[i].xyz+push(h*.8)*.5), back=reflect(r,bent); float f=.10+.90*pow(1.-abs(dot(r,bent)),3.); vec3 thin=.5+.5*cos(6.283*(c*5.+abs(d)*1.6+vec3(0.,.33,.67)));
      float line=smoothstep(.028,.0,abs(c-.525))*.35; mist+=open*on*(room(m*back)*f*.85*mix(vec3(1.),thin,.12)+line*.16); open*=1.-on*(f*.55+line*.4); } }
    // Clouds of small bubbles, and the light that wanders through the inside.
    if(b==0){ float each=min(t,3.4)/float(STEPS); for(int i=0;i<STEPS;i++){ vec3 h=a+r*each*(float(i)+.45+grit*.1); float c=cloud(h*.36*mix(vec3(1.),vec3(1.,.3,1.),flute)+uHow.z*3.), e=cloud(h*1.5+c); float thick=(smoothstep(.50,.80,c)*(.35+.65*smoothstep(.3,.7,e))+.02)*each*.8;
      vec3 l=uLamp.xyz-h; float shine=uLamp.w/(1.+dot(l,l)*3.2); vec3 glow=mix(uAirB.rgb,uAirC.rgb,.5+.5*dot(normalize(h+1e-4),sun))*.92+vec3(.86,.93,1.)*shine*2.2; thick=clamp(thick,0.,1.); mist+=open*glow*thick; open*=1.-thick; } }
    vec3 l=uLamp.xyz-a; float along=clamp(dot(l,r),0.,t), off=length(l-r*along); mist+=open*left*vec3(.80,.90,1.)*uLamp.w*.42/(1.+off*off*12.);
    a+=r*t; way+=t; vec3 far=normalize(w+push(a*wave)*mix(.20,.42,flute)); if(dot(far,r)<.02) far=w;
    float c=dot(far,r), k=1.-1.7161*(1.-c*c), f=k<=0.?1.:.02+.98*pow(1.-sqrt(k),5.); if(b==BOUNCES-1) f=0.;
    vec3 gone=exp(-way*mix(vec3(.115,.10,.08),mix(vec3(.35,.355,.35),vec3(.42,.37,.29),smoothstep(.34,.66,big)),uHow.y)); if(f<.995) sum+=left*(1.-f)*gone*leave(m,r,-far,left*(1.-f)>.3?.030+rim*.05:0.);
    left*=f; if(left<.02) break; r=reflect(r,far); a-=w*1e-3;
  }
  vec3 inside=(sum*open+mist)*(.80+.42*dot(s,sun)+.30*dot(na,sun))*(1.12-.36*uHow.y)+vec3(.030,.034,.050)*(1.-exp(-way*.5));
  // The outer side: what it mirrors, the glint of the light, frost and broken places.
  float nv=max(dot(s,v),0.), f=.035+.965*pow(1.-nv,5.); vec3 mirror=room(m*reflect(-v,s)), h=normalize(sun+v); float glint=pow(max(dot(s,h),0.),mix(420.,34.,max(frost,hard)))*mix(3.4,.42,max(frost,hard));
  vec3 c=mix(inside,mirror,clamp(f*mix(1.,.6,frost)+.03,0.,1.))+glint*uSun.w*vec3(1.,1.02,1.05);
  c+=rim*(1.-hard)*(.30*pow(max(dot(normalize(na+nb),h),0.),6.));
  vec3 solid=lit(mix(vec3(.50,.52,.57),vec3(.34,.355,.40),broken.a*.6+uHow.y*.4)*(.55+.75*fine.b),turn*normalize(mix(g,g2,.5+.3*hard)),turn*v,.72,1.,.45+.65*broken.b);
  c=mix(c,solid,frost*.12+hard*.42);
  o=vec4(fogged(c,vWorld),farness(vWorld));
}`;
// Splinters and dust fly around a crystal. All of it follows from the number of the piece and the time.
const FLY = `uniform vec4 uAround, uSize; ${FRAME}
vec3 fly(vec4 s, float quick, float out1, float out2){ float a=s.x*6.283+uTime*quick*(.5+s.y)*uSize.w, r=mix(out1,out2,s.z*s.z)+.18*sin(uTime*.31+s.w*20.); float y=(s.w*2.-1.)*uSize.y+.35*sin(uTime*(.17+.2*s.y)+s.x*30.); float in1=sqrt(max(.12,1.-y*y/(uSize.y*uSize.y*1.7))); return uAround.xyz+vec3(cos(a)*(uSize.x*in1+r),y,sin(a)*(uSize.x*in1+r)*.85); }
`;
const BIT = `layout(location=0) in vec3 aAt; layout(location=1) in vec4 aSeed; out vec3 vWorld; ${FLY}
void main(){ vec3 c=fly(aSeed,.16,.15,1.5); float a=uTime*(.3+aSeed.y*.9)+aSeed.x*40., b=uTime*(.2+aSeed.z*.6)+aSeed.w*30.; vec3 q=aAt*(.022+.085*pow(fract(aSeed.x*7.7+aSeed.w*3.1),3.)); q.xy*=mat2(cos(a),sin(a),-sin(a),cos(a)); q.yz*=mat2(cos(b),sin(b),-sin(b),cos(b)); vWorld=c+q; gl_Position=uViewProj*vec4(vWorld,1.); }`;
const BITS = `in vec3 vWorld; out vec4 o; ${ALL}${ROOM}
void main(){ vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld))), v=normalize(uEye.xyz-vWorld); if(dot(n,v)<0.) n=-n; mat3 m=mat3(uView); float f=.06+.94*pow(1.-max(dot(n,v),0.),4.); vec3 c=room(m*refract(-v,n,.66)); c=mix(c,room(m*reflect(-v,n)),f); c=mix(c,airHere()*1.15,.35)+pow(max(dot(n,normalize(uSun.xyz+v)),0.),60.)*1.3; o=vec4(fogged(c,vWorld),farness(vWorld)); }`;
const DUST = `layout(location=0) in vec4 aSeed; out float vBright; ${FLY}
void main(){ vec3 c=fly(aSeed,.10,.02,1.9); gl_Position=uViewProj*vec4(c,1.); float near=1./max(gl_Position.w,.5); gl_PointSize=clamp(uScreen.y*near*(.022+.035*aSeed.y*aSeed.y),1.5,7.); vBright=(.20+.55*aSeed.z)*(.55+.45*sin(uTime*(.6+aSeed.w*1.7)+aSeed.x*50.)); }`;
const SPECK = 'in float vBright; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; o=vec4(vec3(.92,.95,1.)*vBright*smoothstep(1.,.1,d),0.); }';

export default function* crystals({ gl, small }) {
  const ice = program(gl, VERTEX, ICE(small), 'crystal'), bit = program(gl, BIT, BITS, 'splinter'), dust = program(gl, DUST, SPECK, 'crystal dust'), roll = dice(71), pieces = small ? 16 : 34, specks = small ? 90 : 240;
  const bodies = []; for (const [i, b] of BODIES.entries()) { const [spots, normals, index] = yield* build(b, (small ? 0.11 : 0.062) * (i ? 1.25 : 1)), cut = new Float32Array(MOST * 4); for (let k = 0; k < MOST; k++) cut.set(b.cut[k] ?? [0, 1, 0, 99], k * 4); bodies.push({ ...b, planes: cut, inside: new Float32Array(b.inner.flat()), mesh: mesh(gl, [[0, 3, spots], [1, 4, normals, { whole: true }]], index) }); }
  // One splinter: a flat, long body of eight sides.
  const tip = [[.25, 1.3, 0], [.62, -.35, .12], [-.08, -.15, .34], [-.38, .55, -.05], [.1, .2, -.28], [-.2, -.9, .05]], sides = []; for (let i = 0; i < 4; i++) { const a = tip[1 + i], c = tip[1 + ((i + 1) % 4)]; sides.push(...tip[0], ...a, ...c, ...tip[5], ...c, ...a); }
  const seeds = (n) => Float32Array.from({ length: n * 4 }, roll), shard = mesh(gl, [[0, 3, new Float32Array(sides)], [1, 4, seeds(pieces), { each: 1 }]]), cloud = mesh(gl, [[0, 4, seeds(specks)]]), where = new Float32Array(16); let shown = [];
  const around = (at, i, pos) => { gl.uniform4f(at.uAround, ...pos, 1); gl.uniform4f(at.uSize, i ? 2.0 : 1.7, i ? 4.6 : 2.7, 0, i ? -1 : 1); };
  return {
    visible(f) {
      if (f.p < 0.225 || f.p > 0.462) return false; const wide = Math.tan(f.fov / 2);
      shown = [0, 1].map((i) => ({ i, ...pose(i, f.time, f.p, f.pointer) })).filter(({ i, at }) => { const d = sub(at, f.eye), far = -dot(d, f.back), big = i ? 5.6 : 3.8; return far > -big && Math.abs(dot(d, f.up)) < Math.max(far, 0) * wide + big; }); return shown.length > 0;
    },
    draw(f) {
      const at = ice.use(); gl.enable(gl.CULL_FACE);
      for (const { i, at: pos, turn: q } of shown) {
        const b = bodies[i], t = f.time / (i ? 8.3 : 7) + i * 0.4, s = t - Math.floor(t), y = mix(-1.15, 1.15, s) * (i ? 4.2 : 2.3) * (Math.floor(t) % 2 ? -1 : 1);
        gl.uniformMatrix4fv(at.uPlace, false, place(pos, q, 1, where)); gl.uniform4fv(at.uCut, b.planes); gl.uniform4fv(at.uInner, b.inside); gl.uniform4f(at.uHow, b.flute, b.dark, i * 0.37 + 0.11, 0);
        gl.uniform4f(at.uLamp, 0.55 * Math.sin(t * 5.1), y, 0.45 * Math.cos(t * 3.7), smooth(0, 0.22, s) * (1 - smooth(0.72, 1, s))); b.mesh.draw();
      }
      gl.disable(gl.CULL_FACE); const to = bit.use(); for (const { i, at: pos } of shown) { around(to, i, pos); shard.copies(pieces); }
    },
    glow() { const at = dust.use(); for (const { i, at: pos } of shown) { around(at, i, pos); cloud.draw(gl.POINTS); } },
    free() { bodies.forEach((b) => b.mesh.free()); shard.free(); cloud.free(); [ice, bit, dust].forEach((p) => p.free()); },
  };
}
