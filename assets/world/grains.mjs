// The robot as a living sculpture of grains. The grains lie on the surfaces of his real model and hang on its real joints.
// The same grains are the bright cloud that is seen from far above through the rings. His movement is worked out from the time alone, so any moment can be drawn again, also the one a little earlier that some grains still lag behind in.
import { about, moment, mul, part, place, qmul, readModel, through } from '../model.mjs';
import { clamp, dice, mesh, mix, program, smooth, TAU, texture } from './gl.mjs';
import { AIR, DEPTH, FRAME, LIGHT } from './glsl.mjs';

let model = null;
/** Loads the model before the part is made. */
export async function ready(address) {
  if (model) return; const answer = await fetch(address, { credentials: 'omit', redirect: 'error' }); if (!answer.ok) throw new Error('3D figure: not there'); model = readModel(await answer.arrayBuffer());
}
const D = Math.PI / 180, SIZE = 0.312, FRONT = 182, ABOVE = 0.44, DELAYS = [0, 0.1, 0.28, 0.6], KINDS = ['Enamel', 'Graphite', 'Ivory', 'Titanium', 'Cavity', 'Iris', 'IrisCore', 'Dots'];
/** The two small lamps below his window are lit, so they are told apart from the other metal. */
const kindOf = (s) => (s.joint === model.by.body && s.material === 'Titanium' ? 7 : KINDS.indexOf(s.material));

// ---- What both the grains and the solid body know: the joints, and how far the grains are lifted while he wakes.
const BODY = `
uniform sampler2D uJoints; uniform vec4 uWake; uniform vec4 uEyeAt; uniform vec4 uHow, uMiddle; // uMiddle: the middle of his body. uWake: seconds since he was woken. uEyeAt: the eye and its light. uHow: gathered, awake, size of a grain, pixels for one unit at distance one
#define ACROSS vec3(uView[0].x,uView[1].x,uView[2].x)
#define UP vec3(uView[0].y,uView[1].y,uView[2].y)
#define BACK vec3(uView[0].z,uView[1].z,uView[2].z)
vec3 hang(vec3 p,float w,int j,int row){ vec4 q=vec4(p,w); return vec3(dot(texelFetch(uJoints,ivec2(j*3,row),0),q),dot(texelFetch(uJoints,ivec2(j*3+1,row),0),q),dot(texelFetch(uJoints,ivec2(j*3+2,row),0),q)); }
/** The light sees his flat sides a little rounder than they are, so every side has a soft slope of light. */
vec3 soft(vec3 n,vec3 at){ vec3 a=at-uMiddle.xyz; return normalize(n+a*.62); }
/** Towards the light he is brighter, away from it he sinks into slate. */
float fall(vec3 at){ return mix(.48,1.08,smoothstep(-1.15,1.0,dot(at-uMiddle.xyz,uSun.xyz))); }
/** x: how bare the shell is here, y: the ripple that runs out from the eye. */
vec2 waking(vec3 at){ float s=uWake.x; if(s<0.||s>7.) return vec2(0.); float t=s-.25-distance(at,uEyeAt.xyz)*.42; return vec2(smoothstep(0.,.45,t)*(1.-smoothstep(1.25,2.7,t)),smoothstep(-.10,.04,t)*(1.-smoothstep(.04,.42,t))); }
`;
const GRAINS = `${FRAME}${BODY}
layout(location=0) in vec3 aAt; layout(location=1) in vec4 aNormal; layout(location=2) in uvec4 aTag; layout(location=3) in vec4 aDice;
uniform vec4 uCenter; uniform vec4 uTouch, uTrail; uniform float uDark;
out vec3 vAt, vNormal; out vec4 vHow; out vec3 vBase; flat out float vKind;
float shadow(vec3 at,vec3 n){ vec4 q=uShadowProj*vec4(at+n*.045,1.); vec3 s=q.xyz/q.w*.5+.5; if(any(lessThan(s.xy,vec2(.004)))||any(greaterThan(s.xy,vec2(.996)))) return 1.;
  float sum=0.; for(int i=0;i<6;i++){ float a=aDice.x*6.28+float(i)*2.4,r=sqrt(float(i)+.4)*.0024; sum+=step(s.z-.0016,textureLod(uShade,s.xy+vec2(cos(a),sin(a))*r,0.).r); } return sum/6.; }
void main(){
  int j=int(aTag.x); vec4 d=aDice; float t=uTime;
  // Most grains sit where they belong. A few follow late, some of them very late.
  float late=aTag.y>4u?0.:3.*pow(d.x,18.); int row=min(int(late),2); vec3 at=late<.03?hang(aAt,1.,j,0):mix(hang(aAt,1.,j,row),hang(aAt,1.,j,row+1),late-float(row));
  vec3 n=normalize(hang(aNormal.xyz,0.,j,0)), l=uSun.xyz; float away=smoothstep(.25,-.45,dot(n,l));
  at+=n*(d.y-.5)*.016;
  // Loose ones leave the shaded side, drift in a small eddy and come home.
  float turn=fract(t/(6.+7.*d.y)+d.z*9.), loose=smoothstep(.975-.13*away,1.,d.w)*smoothstep(0.,.3,turn)*(1.-smoothstep(.45,1.,turn));
  vec3 eddy=vec3(sin(at.y*2.7+t*.8+d.z*6.),sin(at.z*2.3+t*.6+d.x*6.)*.7+.35,cos(at.x*2.9-t*.7+d.y*6.));
  at+=(n*.09+eddy*.15)*loose;
  vec2 wake=waking(at); float bare=wake.x*uHow.x, few=step(.84,d.y);
  at+=n*wake.y*.075+(n*(.10+.5*d.z)+eddy*.16+vec3(0.,.12,0.))*bare*mix(.35,1.,few);
  // The cloud: it always swirls, and its edge is a slow uneven star.
  float a=d.x*6.2832, spin=t*(.16+.42*d.z), far=pow(d.y,.80), star=textureLod(uNoise,vec2(cos(a+spin),sin(a+spin))*.21+vec2(t*.008,-t*.006),0.).r, spike=textureLod(uNoise,vec2(cos(a+spin),sin(a+spin))*.83+vec2(-t*.011,t*.009),0.).g;
  float r=uCenter.w*far*(.42+.62*star+1.1*max(0.,spike-.5)*far); r*=.84+.36*d.w*d.w+.5*step(.955,d.w)*d.x; a+=spin+.35*sin(t*.31+far*4.);
  vec3 cloud=uCenter.xyz+vec3(cos(a)*r,(d.z-.5)*1.7*sqrt(max(0.,1.-far*far*.8))+.12*sin(t*.7+d.w*6.28),sin(a)*r);
  // Seen from above the outline comes first, then the height.
  float g=uHow.x, side=smoothstep(d.w*.24,d.w*.24+.28,g), high=smoothstep(.14+d.w*.36,.56+d.w*.36,g);
  vec2 flatAt=mix(cloud.xz-uCenter.xz,at.xz-uCenter.xz,side); float w=(1.-side)*side*(d.z-.2)*2.6; flatAt=mat2(cos(w),sin(w),-sin(w),cos(w))*flatAt;
  at=vec3(uCenter.x+flatAt.x,mix(cloud.y,at.y,high),uCenter.z+flatAt.y);
  vec4 c=uViewProj*vec4(at,1.);
  // The pointer pushes a small patch aside.
  vec2 here=c.xy/c.w*vec2(uScreen.x/uScreen.y,1.), p=here-uTouch.xy, q=here-uTrail.xy; float k=exp(-dot(p,p)*130.)*uTouch.z, m=exp(-dot(q,q)*130.)*uTrail.z*.6;
  vec2 push=p*k+q*m; float much=(k+m)*g*(.35+.65*d.z);
  at+=(ACROSS*push.x+UP*push.y)*g*2.6*(.3+.7*d.z)+n*much*.10+eddy*much*.05; c=uViewProj*vec4(at,1.);
  vAt=at; vNormal=soft(n,at); vKind=float(aTag.y); float open=aNormal.w*2.;
  float size=uHow.z*(.80+.46*d.z)*mix(1.,mix(0.,.8,few),smoothstep(.1,.8,bare)); if(aTag.y==4u) size*=.8;
  float px=size*uHow.w/c.w; gl_PointSize=size<uHow.z*.12?0.:max(px,1.35*uScreen.w); gl_Position=c;
  if(size<uHow.z*.12) gl_Position=vec4(2.,2.,2.,1.);
  if(uDark>.5){ gl_Position=uShadowProj*vec4(at,1.); gl_PointSize=5.; return; }
  float bright=1.-high; int kind=int(aTag.y);
  vec3 base=kind==0?vec3(.395,.412,.475):kind==1?vec3(.15,.158,.195):kind==2?vec3(.56,.578,.64):kind==3?vec3(.33,.34,.39):kind==4?vec3(.018,.021,.028):kind==5?vec3(.07,.47,.80):vec3(.6,.95,1.);
  float gold=float(aTag.z)/255.*mix(.46,.70,uHow.y); base=mix(base,vec3(.62,.37,.075),gold);
  base*=.92+.15*d.w+step(.994,d.y)*1.2; vBase=base; 
  // Far away the cloud is one bright core. From near it falls apart into single grains, some of them dark.
  float near=smoothstep(34.,15.,c.w), core=mix(1.5+1.2*(1.-far),.26+1.25*d.w*d.w*(1.-.3*side)+.5*(1.-far)*(1.-side),near);
  vHow=vec4(mix(shadow(at,n),1.,bright),(open*.55+.10)*mix(.42,1.,smoothstep(-1.25,.75,at.y-uMiddle.y)),bright,mix(wake.y*g+loose*.12+bare*.16,core,bright));
}`;
const GRAIN = `${FRAME}${AIR}${LIGHT}${DEPTH}${BODY}
in vec3 vAt, vNormal; in vec4 vHow; in vec3 vBase; flat in float vKind; uniform float uDark; out vec4 o;
void main(){
  vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float r=dot(q,q); if(r>1.) discard; if(uDark>.5){ o=vec4(0.); return; }
  vec3 round_=ACROSS*q.x+UP*q.y+BACK*sqrt(1.-r), v=normalize(uEye.xyz-vAt), n=normalize(vNormal*1.35+round_); vec3 c;
  if(vKind>4.5) c=vBase*(.35+1.5*uEyeAt.w)*(1.-r*.4); else {
    c=lit(vBase,n,v,.55,vHow.x,clamp(vHow.y,0.,1.)); c*=(1.-.30*r*r)*fall(vAt);
    vec3 e=vAt-uEyeAt.xyz; c+=vec3(.02,.22,.36)*exp(-dot(e,e)*6.)*uEyeAt.w*max(0.,dot(n,normalize(-e+BACK*.4)))*.55;
    c+=vec3(.55,.62,.72)*vHow.w*.8*(1.-vHow.z);
  }
  c=mix(c,vec3(.93,1.,1.12)*vHow.w*(1.-.45*r),vHow.z);
  float d=max(0.,distance(vAt,uEye.xyz)-uFog.y), f=1.-exp(-d*uFog.x-d*d*uFog.x*uFog.x*.6); f*=1.-.55*vHow.z; if(f>.003) c=mix(c,airHere(),f);
  o=vec4(c,farness(vAt));
}`;
const SOLID = `${FRAME}${BODY}
layout(location=0) in vec3 aAt; layout(location=1) in vec4 aNormal; layout(location=2) in uvec4 aTag; uniform float uDark; out vec3 vAt, vNormal, vOwn; out float vOpen; flat out int vKind;
void main(){ int j=int(aTag.x); vKind=int(aTag.y); vec3 n=normalize(hang(aNormal.xyz,0.,j,0)), at=hang(aAt,1.,j,0); if(vKind<5&&uDark<.5) at-=n*.022*(1.-waking(at).x); vOwn=aAt; vAt=at; vNormal=n; vOpen=clamp(aNormal.w*2.,0.,1.); gl_Position=(uDark>.5?uShadowProj:uViewProj)*vec4(at,1.); }`;
const SHELL = `${FRAME}${AIR}${LIGHT}${DEPTH}${BODY}
in vec3 vAt, vNormal, vOwn; in float vOpen; flat in int vKind; uniform float uDark; out vec4 o;
void main(){
  if(uDark>.5){ o=vec4(0.); return; }
  // While the grains arrive the body below them closes in small patches.
  float cover=smoothstep(.55,.97,uHow.x); if(cover<1.&&fract(sin(dot(floor(vOwn*9.),vec3(12.99,78.23,37.72)))*43758.5)>cover) discard;
  vec3 n=normalize(vNormal), v=normalize(uEye.xyz-vAt); if(dot(n,v)<0.) n=-n; float bare=waking(vAt).x; n=normalize(mix(soft(n,vAt),n,bare)); vec3 c;
  if(vKind==7) c=vec3(.62,.80,.95)*(.30+.85*uEyeAt.w); else if(vKind>4){ float up=smoothstep(-1.,.9,vOwn.y); c=(vKind==5?mix(vec3(.04,.36,.72),vec3(.12,.62,.92),up):vec3(.75,1.,1.))*(.25+1.35*uEyeAt.w); }
  else {
    float shade=shadeAt(vAt,n), open=vOpen; vec3 r=reflect(-v,n);
    vec3 dark=vKind==4?vec3(.006,.007,.010):vKind==1?vec3(.06,.064,.082):vec3(.165,.172,.21), real=vKind==0?vec3(.90,.47,.035):vKind==1?vec3(.03,.034,.042):vKind==2?vec3(.88,.84,.74):vKind==3?vec3(.55,.52,.47):vec3(.006,.007,.010);
    c=lit(mix(dark,real,bare),n,v,mix(.8,.34,bare),shade,open)*mix(fall(vAt),1.,bare);
    float lamp=smoothstep(.55,.95,dot(r,uSun.xyz)), sky=smoothstep(-.2,.9,r.y), f=.05+.5*pow(1.-max(dot(n,v),0.),5.);
    c+=(vec3(.30,.32,.38)*sky+vec3(1.,.97,.9)*lamp)*(vKind==3?real*.6:vec3(f))*open*bare;
    // The window stays glass.
    if(vKind==4){ float s=vOwn.x*.62-vOwn.y+1.05; c+=vec3(.30,.33,.40)*(.02+.30*pow(1.-max(dot(n,v),0.),4.)+.035*smoothstep(0.,.05,s)*(1.-smoothstep(.62,.7,s)))*open; }
  }
  o=vec4(fogged(c,vAt),farness(vAt));
}`;
// Soft light around the eye, and around the cloud.
const HALO = `${FRAME}${BODY} uniform vec4 uPlace; out vec2 vQ; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=q; gl_Position=uViewProj*vec4(uPlace.xyz+(ACROSS*q.x+UP*q.y)*uPlace.w,1.); }`;
const SHINE = `in vec2 vQ; uniform vec4 uLight; out vec4 o; void main(){ float r=dot(vQ,vQ), a=max(0.,1.-r); o=vec4(uLight.rgb*uLight.a*a*a*(.35+.65*exp(-r*7.)),0.); }`;

/** The shade in the file was measured on the folded fins. Unfolded they stand in the open. */
const air = (s) => (model.joints[s.joint].name.startsWith('fin_blade') ? 0.45 : 0);
/** Even places on all surfaces. Two grains never come closer than they must, so the skin looks dense and not spotted. */
function* scatter(n) {
  const roll = dice(4242), tri = []; let total = 0;
  for (const s of model.solids) { const kind = kindOf(s); if (kind < 0 || kind === 7) continue; const { points: p, shade, index, size } = s;
    for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i], index[i + 1], index[i + 2]], u = [0, 1, 2].map((k) => (p[b * 3 + k] - p[a * 3 + k]) * size), v = [0, 1, 2].map((k) => (p[c * 3 + k] - p[a * 3 + k]) * size);
      const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2, open = Math.max(air(s), (shade[a] + shade[b] + shade[c]) / 381);
      total += area * (kind === 4 ? 0.4 : 1) * (0.12 + 0.88 * smooth(0.06, 0.34, open)); tri.push({ s, a, b, c, kind, to: total }); } yield; }
  const tries = Math.round(n * 2.1), near = Math.sqrt(total * 0.56 / n), table = new Int32Array(1 << 18).fill(-1), next = new Int32Array(n), at = new Float32Array(n * 3), normal = new Int8Array(n * 4), tag = new Uint8Array(n * 4), luck = new Uint16Array(n * 4), left = []; let count = 0, k = 0;
  const cell = (x, y, z, j) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(j, 2654435)) & 262143;
  const keep = (t, e, f, x, y, z) => { const i = count++, { s, a, b, c, kind } = t, g = 1 - e - f, N = s.normals, m = [0, 1, 2].map((q) => N[a * 3 + q] * g + N[b * 3 + q] * e + N[c * 3 + q] * f), l = Math.hypot(...m) || 1;
    at.set([x, y, z], i * 3); normal.set([m[0] / l * 127, m[1] / l * 127, m[2] / l * 127, Math.max(air(s) * 127, s.shade[a] * g + s.shade[b] * e + s.shade[c] * f)], i * 4);
    // Gold shows where the shell bends: there the normal leaves the three main directions.
    const most = Math.max(...m.map(Math.abs)) / l; tag.set([s.joint, kind, kind === 0 ? 255 * (1 - smooth(0.76, 0.93, most)) : 0, 0], i * 4); for (let q = 0; q < 4; q++) luck[i * 4 + q] = roll() * 65535; return i; };
  for (let i = 0; i < tries; i++) {
    if (!(i & 511)) yield;
    const want = (i + roll()) / tries * total; while (k < tri.length - 1 && tri[k].to < want) k++; const t = tri[k], P = t.s.points, z = t.s.size; let e = roll(), f = roll(); if (e + f > 1) { e = 1 - e; f = 1 - f; } const g = 1 - e - f, A = t.a * 3, B = t.b * 3, C = t.c * 3;
    const x = (P[A] * g + P[B] * e + P[C] * f) * z, y = (P[A + 1] * g + P[B + 1] * e + P[C + 1] * f) * z, w = (P[A + 2] * g + P[B + 2] * e + P[C + 2] * f) * z, X = Math.floor(x / near), Y = Math.floor(y / near), Z = Math.floor(w / near), j = t.s.joint; let free = count < n;
    for (let q = 0; free && q < 27; q++) for (let o = table[cell(X + q % 3 - 1, Y + (q / 3 | 0) % 3 - 1, Z + (q / 9 | 0) - 1, j)]; o >= 0; o = next[o]) if ((at[o * 3] - x) ** 2 + (at[o * 3 + 1] - y) ** 2 + (at[o * 3 + 2] - w) ** 2 < near * near && tag[o * 4] === j) { free = false; break; }
    if (free) { const c = cell(X, Y, Z, j), o = keep(t, e, f, x, y, w); next[o] = table[c]; table[c] = o; } else if (left.length < n * 6) left.push(k, e, f, x, y, w);
  }
  const some = left.length / 6; for (let i = 0, need = n - count; i < need && some; i++) { if (!(i & 511)) yield; const o = Math.floor(i / need * some) * 6; keep(tri[left[o]], left[o + 1], left[o + 2], left[o + 3], left[o + 4], left[o + 5]); }
  return { count, at, normal, tag, luck };
}
/** All solid parts as one mesh. */
function whole() {
  const list = model.solids.filter((s) => KINDS.includes(s.material)), n = list.reduce((a, s) => a + s.points.length / 3, 0), at = new Float32Array(n * 3), normal = new Int8Array(n * 4), tag = new Uint8Array(n * 4), index = []; let c = 0;
  for (const s of list) { for (const i of s.index) index.push(i + c); for (let i = 0; i < s.points.length / 3; i++, c++) { for (let k = 0; k < 3; k++) { at[c * 3 + k] = s.points[i * 3 + k] * s.size; normal[c * 4 + k] = s.normals[i * 3 + k]; } normal[c * 4 + 3] = Math.max(air(s) * 127, s.shade[i]); tag.set([s.joint, kindOf(s), 0, 0], c * 4); } }
  return { at, normal, tag, index: new Uint32Array(index) };
}

// ---- His movement. Every rhythm has its own length, so they never fall together.
const wave = (t, long, from = 0) => Math.sin((t / long + from) * TAU), ease = (x) => smooth(0, 1, x), hump = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
const chance = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const ring = (t, speed, calm) => (t < 0 ? 0 : Math.sin(t * speed) * Math.exp(-t * calm));
// Three calm poses, one for each place that can be chosen. Degrees at the joints.
const POSES = [
  { shoulderR: 0, elbowR: 0, shoulderL: 0, elbowL: 0, splayR: 6, splayL: 6, finA: 0, finC: 0, roll: 0, pitch: 0, yaw: 0, brow: 0, lids: 0 },
  { shoulderR: -52, elbowR: -20, shoulderL: 8, elbowL: 4, splayR: 12, splayL: 4, finA: -7, finC: -9, roll: 5, pitch: -4, yaw: -10, brow: 5, lids: 3 },
  { shoulderR: -20, elbowR: 6, shoulderL: -26, elbowL: 8, splayR: 2, splayL: 2, finA: 9, finC: 12, roll: -7, pitch: 7, yaw: 9, brow: -6, lids: 1 },
];
const ACTS = ['tilt', 'wave', 'belly', 'proud', 'tilt', 'stretch'], ROUND = 27, BEAT = 4.7;
/** One slow turn, slow while his face is seen and quicker behind. From -PI to PI. */
const around = (t) => { const m = t / ROUND, x = m - Math.round(m); return Math.abs(x) > 0.4999 ? Math.PI : 2 * Math.atan(0.36 * Math.tan(Math.PI * x)); };
/** After he was called he turns to the visitor, stays a while, and begins a new round from there. */
function facing(t, call) { if (!call) return around(t); if (t < call.t) return facing(t, call.before); const u = t - call.t; return u < call.hold ? call.from * (1 - ease(u / 1.5)) : around(u - call.hold); }

export default function* robot({ gl, small, places }) {
  if (!model) return null;
  const { joints, clips, by } = model, first = joints.map((j) => [j.move, j.turn]), other = joints.map((j, i) => by[j.name.replace(/([LR])([ab]?)$/, (_, s, f) => (f ? s + f : s === 'L' ? 'R' : 'L'))] ?? i);
  const grainsOf = yield* scatter(small ? 32000 : 90000), bodyOf = whole(), grains = mesh(gl, [[0, 3, grainsOf.at], [1, 4, grainsOf.normal, { whole: true }], [2, 4, grainsOf.tag, { raw: true }], [3, 4, grainsOf.luck, { whole: true }]]), body = mesh(gl, [[0, 3, bodyOf.at], [1, 4, bodyOf.normal, { whole: true }], [2, 4, bodyOf.tag, { raw: true }]], bodyOf.index), none = gl.createVertexArray();
  const pGrain = program(gl, GRAINS, GRAIN, 'grains'), pBody = program(gl, SOLID, SHELL, 'body'), pHalo = program(gl, HALO, SHINE, 'halo');
  const wide = joints.length * 3, numbers = new Float32Array(wide * 4 * DELAYS.length), hung = texture(gl, wide, DELAYS.length, { kind: 'float', data: numbers }), world = joints.map(() => new Float32Array(16)), scratch = new Float32Array(16);
  const weights = [1, 0, 0], touch = [0, 0, 0], trail = [0, 0, 0], look = [0, 0]; let call = null, greeted = null, woken = null, unfolded = null, posed = null, eye = [0, 0, 0, 0], base = 0, middle = [0, 0, 0], gather = 0, last = 0;

  /** The place of every part at a time t. Everything that is not known from the time is in now. */
  function pose(t, now) {
    const moves = first.map((r) => r[0]), turns = first.map((r) => r[1]), k = {}; for (const n in POSES[0]) k[n] = weights.reduce((a, w, i) => a + w * POSES[i][n], 0);
    const turn = (name, axis, a) => { if (a) turns[by[name]] = qmul(turns[by[name]], about(axis, a)); };
    const layer = (name, at, much, mirror) => { const c = clips[name]; if (much > 0.001) for (const r of c.tracks) { const q = moment(r, clamp(at, 0, c.length) / c.length * (c.frames - 1), c.frames), [m0, t0] = first[r.joint], j = mirror ? other[r.joint] : r.joint;
      if (r.path === 'move') moves[j] = moves[j].map((x, i) => x + (q[i] - m0[i]) * much * (mirror && !i ? -1 : 1)); else { let d = qmul([-t0[0], -t0[1], -t0[2], t0[3]], q); if (mirror && !joints[j].name.startsWith('fin')) d = [d[0], -d[1], -d[2], d[3]]; turns[j] = qmul(turns[j], part(d, much)); } } };
    // Folded into his cube and out again. While he folds, the other gestures rest.
    const u = now.unfold === null ? 99 : t - now.unfold, open = u < 0 ? 1 : u < 0.6 ? 1 - ease(u / 0.6) : clamp((u - 0.95) / 1.7), apart = smooth(0.85, 1, open), out = u < 0 ? 0 : u - 2.35;
    if (open < 1) for (const r of clips.unfold.tracks) { const q = moment(r, open * (clips.unfold.frames - 1), clips.unfold.frames); if (r.path === 'move') moves[r.joint] = q; else turns[r.joint] = q; }
    const s = now.wake === null ? -1 : t - now.wake, tip = hump(s, 0.15, 0.95, 2.6, 4.4) * apart, busy = apart * (1 - hump(s, -0.4, 0.2, 3.5, 5)) * (u < 5 ? smooth(3, 5, u) : 1);
    // Every second beat he reaches for something, once with the left arm, once with the right one. Between them comes another small act.
    const beat = Math.floor(t / BEAT), x = t - beat * BEAT, half = beat >> 1, right = half % 2 === 0; let reach = 0;
    // In a pose with a raised arm the other gestures stay small, so that no arm goes through him.
    const free = 0.3 + 0.7 * weights[0];
    if (beat % 2 === 0) reach = hump(x, 0.5, 1.7, 2.7, 3.9) * busy * free; else { const name = ACTS[((half % ACTS.length) + ACTS.length) % ACTS.length], c = clips[name]; layer(name, (x - 0.6) * 0.8, hump(x, 0.55, 0.95, 0.35 + c.length / 0.8, 0.75 + c.length / 0.8) * busy * free * 0.9, right); }
    const pinch = reach * (0.5 + 0.5 * Math.sin((x - 1.6) * 7)) * smooth(1.5, 1.8, x);
    for (const side of ['L', 'R']) { const mine = (side === 'R') === right ? reach : 0, sign = side === 'R' ? 1 : -1, hang = wave(t, 5.3, side === 'R' ? 0.1 : 0.45), glad = ring(out, 7, 1.7) * 9;
      turn('splay' + side, 1, sign * (k['splay' + side] * apart - mine * 4)); turn('shoulder' + side, 0, (k['shoulder' + side] + 3 * hang - 46 * mine - 14 * tip + glad) * apart); turn('elbow' + side, 0, (k['elbow' + side] - 3 * hang - 34 * mine + glad) * apart); turn('wrist' + side, 0, (5 * wave(t, 4.1, 0.3) * sign + 14 * mine) * apart); }
    if (right) { turn('fingerRa', 0, 16 * pinch); turn('fingerRb', 0, -16 * pinch); }
    // The fins, one after another, like a breath that runs through them.
    const f = t / 6.3, w = (f - Math.floor(f)) * 6.3, fin = (i) => ring(w - 0.4 - i * 0.24, 5.2, 1.25) + ring(out - i * 0.14, 6, 1.1) * 1.3, sway = wave(t, 3.7) * 1.6;
    turn('finA', 2, -(k.finA + sway - 9 * fin(0) - 5 * tip) * apart); turn('finB', 2, 1.6 * fin(1) * apart); turn('finC', 2, -(k.finC - sway - 13 * fin(2) - 6 * tip) * apart);
    const lids = k.lids + 1.3 + 1.3 * wave(t, 7.7) + 3.5 * tip + 4 * Math.max(0, ring(out, 5, 1.2)); turn('lidL', 2, lids * apart); turn('lidR', 2, -(lids + 0.8 * wave(t, 5.9)) * apart);
    turn('brow_link', 0, (-4 * wave(t, 8.3) - 7 * tip) * apart); turn('brow_level', 0, (4 * wave(t, 8.3) + 7 * tip) * apart); turn('brow', 2, -(k.brow + 2.5 * wave(t, 9.1)) * apart);
    // The whole of him: the turn, the lift, and a small tilt that follows its own clock.
    const face = now.turn ?? facing(t, call) / D, seen = smooth(110, 40, Math.abs(face)), yaw = face + (now.turn === null ? k.yaw + 5 * wave(t, 11.3) + look[0] * 9 * seen : 0), lift = 0.09 * wave(t, 6.1) + 0.035 * wave(t, 4.3, 0.2) + 0.10 * tip + 0.12 * hump(u, 0.7, 1.5, 2.2, 3.4);
    const pitch = k.pitch + 2.6 * wave(t, 7.9, 0.3) + 15 * tip + 3 * reach - look[1] * 5 * seen, roll = k.roll + 3.2 * wave(t, 10.7) + (right ? 4 : -4) * reach;
    // The eye looks at the visitor as long as it can, jumps aside for a moment, and blinks at uneven times.
    const n = Math.floor(t / 3.1), b = t - n * 3.1 - 0.3 - 1.9 * chance(n), blink = Math.max(hump(b, 0, 0.07, 0.10, 0.24), chance(n + 0.5) > 0.7 ? hump(b, 0.3, 0.37, 0.40, 0.54) : 0), g = Math.floor(t / 4.3), dart = hump(t - g * 4.3, 1.2, 1.28, 2.1, 2.18) * (chance(g + 0.2) - 0.5) * 1.5 * (1 - tip);
    const iris = by.iris, gaze = by.gaze; if (open >= 1) moves[gaze] = [first[gaze][0][0] + clamp(0.35 - yaw / 34 + look[0] * 0.8 + dart, -0.9, 1.25), first[gaze][0][1] + clamp(0.05 + look[1] * 0.3 + 0.2 * dart, -0.28, 0.3), first[gaze][0][2]];
    const seeing = smooth(0.94, 1, open), size = [1.12 * (1 + 0.14 * blink) * Math.max(0.001, seeing), Math.max(0.001, (now.awake * 0.12 + 1) * seeing * (1 - 0.93 * blink)), 1];
    const root = mul(mul(place([places.robot[0], base + lift, places.robot[2]], about(1, FRONT + yaw), [SIZE, SIZE, SIZE]), place([0, 2.5, tip * 0.5], qmul(about(0, pitch), about(2, -roll)))), place([0, -2.5, 0], [0, 0, 0, 1]));
    joints.forEach((j, i) => mul(j.parent < 0 ? root : world[j.parent], place(moves[i], turns[i], i === iris ? size : undefined, scratch), world[i]));
    return { lift, face, light: seeing * (1 - 0.6 * blink) };
  }
  const now = { wake: null, unfold: null, awake: 0, turn: 0 };
  // The lowest point of the calm figure, so that he floats at the right height above the disc.
  pose(0, now); let low = 9; for (const s of model.solids) for (let i = 0; i < s.points.length; i += 9) low = Math.min(low, through(world[s.joint], [s.points[i] * s.size, s.points[i + 1] * s.size, s.points[i + 2] * s.size])[1]); base = places.floor + ABOVE - low;
  const calling = (t, hold) => { const from = facing(t, call); call = { t, hold, from, before: call && { ...call, before: null } }; };

  const me = {
    lift: 0, facing: 0, visible: (frame) => frame.p > 0.425,
    step(frame) {
      const { time: t, still } = frame, dt = clamp(frame.step ?? 0, 0, 0.1), go = (speed) => (still ? 1 : 1 - Math.exp(-dt * speed)); gather = frame.moments.gather;
      // If the clock was set back, what came later has not happened yet.
      if (t < last - 0.05) { call = null; if (woken > t) woken = null; if (unfolded > t) unfolded = null; }
      const wake = frame.wake?.[0] ?? null, unfold = frame.unfold?.[0] ?? null; const fresh = (is, was) => is !== was && is !== null && t >= is && t - is < 8;
      const hello = frame.hello ?? null; if (fresh(hello, greeted)) calling(hello, 9); greeted = hello; if (frame.wake?.[1] && fresh(wake, woken)) calling(wake, 7); if (fresh(unfold, unfolded)) calling(unfold, 7); if (!(wake > t)) woken = wake; if (!(unfold > t)) unfolded = unfold;
      const want = clamp(Math.round(frame.pose ?? 0), 0, 2); if (posed !== null && want !== posed && !still) calling(t, 5); posed = want; for (let i = 0; i < 3; i++) weights[i] += ((i === want ? 1 : 0) - weights[i]) * go(3.2);
      now.wake = frame.wake?.[1] ? wake : null; now.unfold = unfold; now.turn = frame.turn ?? null; now.awake = !frame.wake ? 0 : frame.wake[1] ? smooth(0, 1.3, t - wake) : 1 - smooth(0, 1.6, t - wake);
      const [x, y, s = 0] = frame.pointer ?? [0, 0, 0], on = still ? 0 : s; if (on > 0.01) { const X = x * frame.aspect; if (touch[2] < 0.02) { touch[0] = trail[0] = X; touch[1] = trail[1] = y; } for (const [a, v] of [[touch, 14], [trail, 3.2]]) { a[0] += (X - a[0]) * go(v); a[1] += (y - a[1]) * go(v); } }
      touch[2] += (on - touch[2]) * go(on > touch[2] ? 9 : 2.2); trail[2] += (on - trail[2]) * go(on > trail[2] ? 5 : 1.6); look[0] += (x * on - look[0]) * go(3); look[1] += (y * on - look[1]) * go(3);
      let is = null; for (let row = DELAYS.length; row--;) { is = pose(t - DELAYS[row], now); world.forEach((m, j) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) numbers[(row * wide + j * 3 + r) * 4 + c] = m[c * 4 + r]; }); } hung.fill(numbers);
      middle = through(world[by.body], [0, 0.2, 0]); eye = [...through(world[by.gaze], [0, 0, 0]), mix(0.5, 1, now.awake) * is.light * smooth(0.7, 1, gather)]; me.lift = 0.2 + is.lift; me.facing = is.face; last = t;
    },
    shadow(frame) { if (gather < 0.03) return; if (gather < 0.999) { set(pGrain, frame, 1); grains.draw(gl.POINTS); } else { set(pBody, frame, 1); body.draw(); } },
    cast: () => ({ middle: places.robot, reach: 4.5 }),
    draw(frame) { if (gather > 0.55) { set(pBody, frame, 0); body.draw(); } set(pGrain, frame, 0); grains.draw(gl.POINTS); },
    glow(frame) {
      const at = pHalo.use(); gl.bindVertexArray(none); const cloud = 1 - gather, front = Math.max(0, Math.cos(me.facing * D)); gl.disable(gl.DEPTH_TEST);
      if (cloud > 0.01) { gl.uniform4f(at.uPlace, ...places.robot, 3.4); gl.uniform4f(at.uLight, 0.62, 0.70, 0.82, 0.5 * cloud); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (eye[3] * front > 0.01) { gl.uniform4f(at.uPlace, eye[0], eye[1], eye[2], 1.0); gl.uniform4f(at.uLight, 0.03, 0.22, 0.38, eye[3] * front * 0.17); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.enable(gl.DEPTH_TEST);
    },
    free() { grains.free(); body.free(); hung.free(); gl.deleteVertexArray(none); [pGrain, pBody, pHalo].forEach((p) => p.free()); },
  };
  function set(p, frame, dark) {
    const at = p.use(); hung.bind(4); gl.uniform4f(at.uMiddle, ...middle, 0); gl.uniform1i(at.uJoints, 4); gl.uniform1f(at.uDark, dark); gl.uniform4f(at.uWake, now.wake === null ? -1 : frame.time - now.wake, 0, 0, 0); gl.uniform4f(at.uEyeAt, ...eye);
    gl.uniform4f(at.uHow, gather, now.awake, small ? 0.036 : 0.0245, frame.h / 2 / Math.tan(frame.fov / 2)); if (at.uCenter) { gl.uniform4f(at.uCenter, ...places.robot, 1.9); gl.uniform4f(at.uTouch, ...touch, 0); gl.uniform4f(at.uTrail, ...trail, 0); }
  }
  return me;
}
