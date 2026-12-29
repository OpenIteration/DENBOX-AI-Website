// The tunnel of rings. Three stations hang one below the other. Each has an outer ring of thick frozen blocks, and broken arcs inside it.
// The blocks come tilted and scattered out of the fog, find their places one after another, and when a ring has closed, light runs along its inner lip.
import { TAU, add, clamp, dice, mesh, program, qmul, scale, smooth, turn, unit } from './gl.mjs';
import { ALL, FRAME } from './glsl.mjs';

// from and to: the part of the way on which the outer ring closes. arcs: [radius, half width, half height, depth below the ring, tilt at first, tilt that stays, turns per second, lengths in degrees with the gaps between them].
const STATIONS = [
  { from: 0.440, to: 0.494, seed: 7, parts: [58, 32, 57, 47, 62, 38, 66], arcs: [
    [0.425, 0.072, 0.074, 0.9, 0.95, 0.20, 0.046, [172, 34, 24, 24, 44, 30]],
    [0.235, 0.040, 0.050, 2.1, 1.25, 0.34, -0.070, [118, 26, 40, 22, 62, 24, 22, 40]]] },
  { from: 0.512, to: 0.556, seed: 23, parts: [46, 61, 37, 52, 64, 41, 59], arcs: [
    [0.500, 0.066, 0.070, 0.7, 0.80, 0.10, -0.040, [96, 20, 46, 14, 38, 16, 44, 14, 24, 12, 40, 18]]] },
  { from: 0.564, to: 0.604, seed: 41, parts: [55, 39, 48, 60, 36, 50, 35, 37], arcs: [
    [0.560, 0.044, 0.056, 0.8, 0.90, 0.07, 0.036, [74, 22, 40, 18, 58, 24, 30, 16, 52, 26]]] },
];
// The edge of a block: across the face, down the side, the turn of the normal in degrees, how open it is, how much of a ridge it is. A rounded shoulder, a narrow step, a second smaller shoulder.
const EDGE = [[-.27, 0, 0, 1, 0], [-.195, -.010, 16, 1, .4], [-.128, -.034, 38, 1, 1], [-.088, -.076, 64, .85, 1], [-.070, -.122, 82, .30, .6], [-.066, -.122, 12, .30, .6], [-.040, -.128, 16, .85, .8], [-.012, -.148, 48, 1, 1], [0, -.195, 80, 1, .5], [0, -.28, 90, 1, 0]];
// The end of a block: how much smaller, how far from the end, turn of the normal, open, ridge.
const END = [[0, -.27, 0, 1, 0], [.010, -.195, 16, 1, .4], [.040, -.142, 42, 1, 1], [.080, -.112, 70, .8, 1], [.116, -.104, 84, .25, .5], [.117, -.102, 6, .25, .5], [.134, -.060, 10, .75, .6], [.156, -.016, 45, 1, .8], [.205, 0, 84, .8, .3]];
const D = Math.PI / 180;

/** One block for all: the shape of its section and its ends. The shader gives it size and bends it around the ring. */
function block(steps) {
  const loop = [], sec = [], end = [], nor = [], how = [], index = [], rows = [];
  for (const [sx, sy, back] of [[1, 1, 0], [1, -1, 1], [-1, -1, 0], [-1, 1, 1]]) for (const e of back ? [...EDGE].reverse() : EDGE) loop.push([sx, e[0], sy, e[1], sx * Math.sin(e[2] * D), sy * Math.cos(e[2] * D), e[3], e[4]]);
  for (const e of [...END].reverse()) rows.push([-2, ...e]); for (let i = 1; i < steps; i++) rows.push([i / steps * 2 - 1, 0, 0, 0, 1, 0]); for (const e of END) rows.push([2, ...e]);
  const n = loop.length, put = (l, r) => { const c = Math.cos(r[3] * D), s = Math.sin(r[3] * D) * Math.sign(r[0]); sec.push(l[0], l[1], l[2], l[3]); end.push(r[0], r[2], r[1]); nor.push(l[4] * c, l[5] * c, s); how.push(Math.min(l[6], r[4]), Math.max(l[7], r[5])); };
  for (const r of rows) for (const l of loop) put(l, r);
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; index.push(a, b, a + n, b, b + n, a + n); }
  for (const r of [rows[0], rows.at(-1)]) { const flat = [r[0], .205, 0, 90, .8, 0], at = sec.length / 4; for (const l of loop) put([...l.slice(0, 6), 1, 0], flat); put([0, 0, 0, 0, 0, 0, 1, 0], flat); for (let i = 0; i < n; i++) index.push(at + i, at + (i + 1) % n, at + n); }
  return [[0, 4, new Float32Array(sec)], [1, 3, new Float32Array(end)], [2, 3, new Float32Array(nor)], [3, 2, new Float32Array(how)], new Uint16Array(index)];
}

const TURN = 'vec3 turned(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }\n';
// The light that runs around a ring. Everything that is lit by it asks here, so that lip, haze and mesh move together. on.x: how far it has spread, on.y: strength.
const WAVE = `
uniform vec4 uOn[3];
float wave(float a, float t, vec4 on){
  float d=abs(mod(a-on.z+PI,2.*PI)-PI), lit=smoothstep(0.,.9,on.x*4.1-d);
  float w=.5+.5*cos(a-t*.62-on.w), u=.5+.5*cos(a*2.+t*.41+on.w*2.), v=.5+.5*cos(a*3.-t*1.05);
  return lit*on.y*(.58+.62*w*w*w+.24*u*u+.10*v);
}
float clear(vec3 at){ float d=max(0.,distance(at,uEye.xyz)-uFog.y); return exp(-d*uFog.x-d*d*uFog.x*uFog.x*.6); }
`;
const BLOCK_V = `
layout(location=0) in vec4 aSec; layout(location=1) in vec3 aEnd; layout(location=2) in vec3 aNor; layout(location=3) in vec2 aHow;
layout(location=4) in vec4 iAt; layout(location=5) in vec4 iTurn; layout(location=6) in vec4 iShape; layout(location=7) in vec4 iKind;
centroid out vec3 vAt, vLocal, vNor, vRing; centroid out vec2 vHow; flat out vec4 fTurn, fShape, fKind; flat out float fLoose; ${FRAME}${TURN}
void main(){
  float b=iKind.x, r=iShape.x, less=aEnd.z*b, a=aSec.x*(iShape.z+aSec.y*b-less), h=aSec.z*(iShape.w+aSec.w*b-less);
  float turn=abs(aEnd.x)>1.5?sign(aEnd.x)*(iShape.y+aEnd.y*b/r):aEnd.x*(iShape.y-.27*b/r);
  // Chips: here and there an edge is broken away.
  vec2 q=vec2(turn*r*.21+iKind.y*.37,aSec.x*.31+aSec.z*.17+aEnd.x*.05+iKind.y*.71);
  float chip=smoothstep(.645,.76,textureLod(uNoise,q,0.).b)*aHow.y, dent=(textureLod(uNoise,q*2.7,0.).r-.5)*aHow.y;
  a-=aSec.x*(chip*.075+dent*.013)*b; h-=aSec.z*(chip*.065+dent*.011)*b;
  float c=cos(turn), s=sin(turn); vec3 at=vec3((r+a)*c-r,h,-(r+a)*s);
  vNor=vec3(aNor.x*c-aNor.z*s,aNor.y,-aNor.x*s-aNor.z*c); vLocal=at+vec3(iKind.y*1.7,iKind.y*.9,iKind.y*2.3); vRing=vec3(a,h,turn); vHow=vec2(aHow.x,chip);
  vAt=turned(iTurn,at)+iAt.xyz; fTurn=iTurn; fShape=iShape; fKind=iKind; fLoose=iAt.w; gl_Position=uViewProj*vec4(vAt,1.);
}`;
const BLOCK_F = `
centroid in vec3 vAt, vLocal, vNor, vRing; centroid in vec2 vHow; flat in vec4 fTurn, fShape, fKind; flat in float fLoose; out vec4 o; ${ALL}${TURN}${WAVE}
uniform vec3 uKey, uMiddle[3]; uniform float uGone;
void main(){
  if(uGone>.001&&texture(uNoise,vLocal.xz*.22+vLocal.y*.13).b*.7+hash1(dot(floor(gl_FragCoord.xy),vec2(.37,1.13)))*.3<uGone*1.1) discard;
  vec3 n=normalize(vNor), flatNor=cross(dFdx(vLocal),dFdy(vLocal)); float big=dot(flatNor,flatNor); if(big>1e-16){ flatNor*=inversesqrt(big); flatNor*=sign(dot(flatNor,n)+1e-5); n=normalize(mix(n,flatNor,vHow.y*.8)); }
  vec3 smoothNor=n; vec4 g=grain(uStone,vLocal,n,.17,.15), f=grain(uStone,vLocal+3.1,n,.61,.24); n=normalize(mix(smoothNor,n,.9));
  float cloud=texture(uNoise,vLocal.xz*.19+vLocal.y*.21).r, open=mix(.18,1.,vHow.x)*(.62+.62*g.b);
  vec3 v=normalize(uEye.xyz-vAt), w=turned(fTurn,n); int k=int(fKind.z+.5); vec4 on=uOn[k];
  vec3 base=vec3(.088,.097,.126)*(.66+.42*g.b+.34*f.b+.42*(cloud-.5)); base=mix(base,vec3(.24,.25,.285),vHow.y*.45+smoothstep(.62,.80,f.b+cloud*.25)*.3);
  float key=max(dot(w,uKey),0.); vec3 c=lit(base,w,v,.62,1.,open);
  c+=(vec3(.92,.95,1.04)*key*key*(1.-.6*on.y)*(.7+.6*g.b)+vec3(.20,.21,.25)*pow(max(dot(w,normalize(uKey+v)),0.),22.))*vHow.x;
  // The light of the inner lip: strongest on the wall towards the opening, then over the face in fine streaks that reach outwards.
  vec3 from=vAt-uMiddle[k]; float a=atan(from.z,from.x), x=clamp((vRing.x+fShape.z)/(2.*fShape.z),0.,1.), t=uTime; float ends=(fShape.y-abs(vRing.z))*fShape.x;
  if(fKind.w>.5){
    float run=wave(a,t,on), y=a/(2.*PI)+x*.012, s1=texture(uNoise,vec2(y*3.+x*.03,x*.10-t*.006+fKind.z*.3)).r, s2=textureLod(uNoise,vec2(y*7.-x*.04,x*.17+t*.011),1.5).g, s3=texture(uNoise,vec2(y*17.,x*.20-t*.017)).b;
    float thin=clamp((s1-.5)*1.5+(s2-.5)*1.2+(s3-.5)*.42+.54,.16,1.4), reach=.12+.34*thin*(.5+run*.7), wall=1.-smoothstep(.0,.05,x);
    float up=smoothstep(-.7,.3,smoothNor.y), spread=exp(-x/reach)*(.68+.66*thin)*up; float lip=exp(-x*x*150.);
    float seam=exp(-max(ends,0.)*19.)*(.18+.9*exp(-x*2.2))*(.55+.9*s3)+fLoose*exp(-max(ends,0.)*7.)*.22;
    float much=run*(wall*(.98+.44*thin+.30*g.b)*(.72+.5*smoothstep(-1.,1.,vRing.y/fShape.w))+(1.-wall)*(spread*1.35+lip*.95)+seam*.95);
    much*=mix(.55,1.,vHow.x)*(.84+.32*g.b); much=much/(1.+much*.34); c=c*(1.-.45*min(much,1.))+mix(vec3(.68,.80,1.03),vec3(1.06,1.10,1.16),smoothstep(.25,1.1,much))*much*1.20;
  } else {
    // The arcs inside catch the light of the ring around them.
    vec3 away=normalize(vec3(from.x,.0,from.z)+1e-4); c+=vec3(.30,.38,.52)*wave(a,t,on)*pow(max(dot(w,away)*.8+.2,0.),2.)*(.5+.6*g.b)*vHow.x;
  }
  o=vec4(fogged(c,vAt),farness(vAt));
}`;
// The disc in the opening, and the swirls of light far outside: both are a flat band around the axis.
const BAND_V = `layout(location=0) in vec3 aAt; uniform vec4 uBand; out vec3 vAt; out vec2 vWhere; ${FRAME} void main(){ float r=mix(uBand.x,uBand.y,aAt.z); vAt=vec3(aAt.x*r,uBand.z,aAt.y*r); vWhere=vec2(r,aAt.z); gl_Position=uViewProj*vec4(vAt,1.); }`;
const BAND_F = `in vec3 vAt; in vec2 vWhere; out vec4 o; uniform vec4 uBand; uniform float uMuch; uniform int uWhich; ${FRAME}${WAVE}
void main(){
  float a=atan(vAt.z,vAt.x), r=vWhere.x, t=uTime, y=a/(2.*PI); vec4 on=uOn[uWhich];
  if(uBand.w>.5){
    float d=max(uBand.y-r,0.)/uBand.y, run=wave(a,t,on); vec2 q=vAt.xz*.115+on.w; vec2 bend=(texture(uNoise,q*.8+t*.004).rg-.5)*.35;
    float line=texture(uNoise,q+bend+vec2(t*.0035,-t*.005)).a, more=texture(uNoise,q*2.1-bend+vec2(-t*.006,t*.004)).a, where=smoothstep(.45,.68,texture(uNoise,q*.55+vec2(-t*.011,t*.008)).g);
    float thread=smoothstep(.50,.86,line)*.10+smoothstep(.56,.9,more)*.13;
    float haze=exp(-d*13.)*.30+exp(-d*4.)*.055; vec3 c=vec3(.70,.82,1.)*(haze*run*(.6+.8*line)+thread*(.25+where)*(on.y*.30+run)*exp(-d*2.4)*smoothstep(1.,.45,d));
    o=vec4(c*clear(vAt)*uMuch,0.); return;
  }
  float s=texture(uNoise,vec2(y*2.+r*.012+t*.0030,r*.050)).r, u=texture(uNoise,vec2(y*3.-r*.02+t*.0046,r*.135+.3)).g, side=smoothstep(0.,.25,vWhere.y)*smoothstep(1.,.45,vWhere.y);
  o=vec4(vec3(.80,.86,1.)*(smoothstep(.50,.84,s)*.11+smoothstep(.54,.82,u)*s*.15)*side*clear(vAt)*uMuch,0.);
}`;
// The fine mesh: jittered triangles in the opening, and thin broken circles nearer to the axis. kind 0: line of the mesh, 1: circle, 2: filled triangle.
const NET_V = `layout(location=0) in vec4 aAt; layout(location=1) in vec2 aMid; out float vMuch; uniform vec4 uNet; uniform float uTurn, uMuch; uniform int uWhich; ${FRAME}${WAVE}
void main(){
  float c=cos(uTurn), s=sin(uTurn), t=uTime, n=textureLod(uNoise,aAt.xy*.31+vec2(t*.010,-t*.007),0.).r-.5; vec2 q=aAt.xy*(1.+(aAt.z>.5?n*.035:0.)); q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
  vec3 at=vec3(q.x*uNet.x,uNet.y+n*(aAt.z>.5?.1:.55),q.y*uNet.x); vec4 on=uOn[uWhich]; float r=length(aAt.xy), run=wave(atan(q.y,q.x),t,on);
  vec2 m=aMid*.42; float patches=smoothstep(.50,.72,textureLod(uNoise,m+vec2(t*.016,-t*.012),0.).g), blink=smoothstep(.45,1.,sin(t*(.7+aAt.w*.9)+aAt.w*61.));
  float edge=smoothstep(.34,.52,r)*(.45+.55*smoothstep(.45,.70,r));
  if(aAt.z>1.5) vMuch=edge*patches*(.012+.085*blink)*(on.y*.4+run);
  else if(aAt.z>.5) vMuch=smoothstep(.40,.62,textureLod(uNoise,vec2(atan(q.y,q.x)/(2.*PI)*2.+aAt.w,t*.012+aAt.w*3.),0.).r)*(.25+.35*aAt.w)*uNet.z*on.y;
  else vMuch=edge*(.030+.11*patches+.13*patches*blink)*(on.y*.5+run*.8);
  vMuch*=clear(at)*uMuch; gl_Position=uViewProj*vec4(at,1.);
}`;
const NET_F = `in float vMuch; out vec4 o; void main(){ o=vec4(vec3(.80,.90,1.05)*vMuch,0.); }`;
// Loose light: soft glints that circle far outside, chains of faint marks, and single grains.
const GLINT_V = `layout(location=0) in vec2 aAt; layout(location=1) in vec4 iAt; layout(location=2) in vec4 iHow; out vec2 vAt; flat out vec4 fHow; out float vMuch; uniform float uMuch; ${FRAME}${WAVE}
void main(){
  float t=uTime, a=iAt.y+t*iHow.w*.02, kind=iHow.x; vec3 at=vec3(cos(a)*iAt.x,iAt.z+sin(t*.17+iHow.y*40.)*.5,sin(a)*iAt.x);
  vec3 right=vec3(uView[0][0],uView[1][0],uView[2][0]), up=vec3(uView[0][1],uView[1][1],uView[2][1]); float k=iHow.z, c=cos(k), s=sin(k); vec2 size=kind<.5?vec2(iAt.w,iAt.w*.5):kind<1.5?vec2(iAt.w*.16,iAt.w):vec2(iAt.w);
  vec2 q=aAt*size; if(kind>1.5) q=aAt*max(iAt.w,distance(at,uEye.xyz)*.00042); q=vec2(q.x*c-q.y*s,q.x*s+q.y*c); float d=distance(at,uEye.xyz);
  float beat=.55+.45*sin(t*(.35+iHow.y*.5)+iHow.y*77.); vAt=aAt; fHow=iHow; vMuch=uMuch*clear(at)*smoothstep(3.,8.,d)*(kind<.5?.20+.42*beat*beat:kind<1.5?.045+.035*beat:.25+.5*beat); gl_Position=uViewProj*vec4(at+right*q.x+up*q.y,1.);
}`;
const GLINT_F = `in vec2 vAt; flat in vec4 fHow; in float vMuch; out vec4 o; ${FRAME}
void main(){
  float m=0.; vec2 q=vAt;
  if(fHow.x<.5){ float n=texture(uNoise,q*vec2(.22,.10)+fHow.y*7.+uTime*.006).r; float body=exp(-dot(q*vec2(1.7,3.2),q*vec2(1.7,3.2))*1.6), core=exp(-abs(q.y+(n-.5)*.7)*(8.+abs(q.x)*9.))*exp(-q.x*q.x*5.); m=(body*n*.6+core*.75)*smoothstep(1.,.55,length(q)); }
  else if(fHow.x<1.5){ float row=q.y*7.+fHow.y*9., cell=floor(row), f=fract(row)-.5, l=fract(sin(cell*17.3+fHow.y*91.)*4375.5); m=smoothstep(.5,.05,abs(f))*smoothstep(1.,.25,abs(q.x)/(.35+.65*l))*step(.3,l)*(1.-q.y*q.y); }
  else m=smoothstep(1.,.1,length(q));
  o=vec4(vec3(.88,.94,1.05)*m*vMuch,0.);
}`;

/** The mesh in a disc of radius 1: lines and triangles between jittered points. */
function net(small) {
  const roll = dice(97), step = small ? 0.090 : 0.066, rows = Math.ceil(1.1 / (step * 0.866)), line = [], lineMid = [], fill = [], fillMid = [], point = new Map(), good = (p) => { const r = Math.hypot(p[0], p[1]); return r < 0.745 && r > 0.33; };
  for (let j = -rows; j <= rows; j++) for (let i = -rows; i <= rows; i++) point.set(`${i},${j}`, [(i + (j & 1) * 0.5 + (roll() - 0.5) * 0.62) * step, (j * 0.866 + (roll() - 0.5) * 0.62) * step]);
  const at = (i, j) => point.get(`${i},${j}`), edge = (a, b) => { if (!a || !b || !good(a) || !good(b) || roll() < 0.06) return; const k = roll(); for (const q of [a, b]) { line.push(q[0], q[1], 0, k); lineMid.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } };
  const face = (a, b, c) => { if (![a, b, c].every((q) => q && good(q))) return; const k = roll(); for (const q of [a, b, c]) { fill.push(q[0], q[1], 2, k); fillMid.push((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3); } };
  for (let j = -rows; j <= rows; j++) for (let i = -rows; i <= rows; i++) { const o = j & 1, a = at(i, j), b = at(i + 1, j), c = at(i + o, j + 1), d = at(i + o - 1, j + 1); edge(a, b); edge(a, c); edge(a, d); face(a, b, c); face(a, c, d); }
  for (const r of [0.20, 0.285, 0.375, 0.47]) { const k = roll(), n = 180; for (let i = 0; i < n; i++) for (const e of [i, i + 1]) { const w = e / n * TAU; line.push(Math.cos(w) * r, Math.sin(w) * r, 1, k); lineMid.push(0, 0); } }
  return [[line, lineMid], [fill, fillMid]].map(([a, b]) => [[0, 4, new Float32Array(a)], [1, 2, new Float32Array(b)]]);
}

export default function rings({ gl, small, places }) {
  const roll = dice(2034), pieces = [];
  STATIONS.forEach((s, k) => {
    const { y, r: R } = places.rings[k], sum = s.parts.reduce((a, b) => a + b), n = s.parts.length, order = s.parts.map((_, i) => [roll(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const one = (more) => pieces.push({ k, y, seed: pieces.length * 0.618 % 7 + roll(), axis: unit([roll() - .5, (roll() - .5) * .7, roll() - .5]), swing: (roll() < .5 ? -1 : 1) * (.45 + roll() * .75), chance: [roll(), roll(), roll()], ...more });
    let a = s.seed; s.parts.forEach((l, i) => { const wide = l / sum * TAU; one({ outer: 1, i, n, late: order.indexOf(i) / n, angle: a + wide / 2, half: wide / 2 + 0.0006, r: R * 0.862, w: R * 0.138, h: R * 0.100, bevel: R * 0.17 }); a += wide; });
    s.arcs.forEach(([r, w, h, deep, tilt, rest, speed, list], set) => { const all = list.reduce((x, z) => x + z); let b = s.seed * 2 + set; for (let i = 0; i < list.length; i += 2) { const wide = list[i] / all * TAU; one({ outer: 0, set, i: i / 2, n: list.length / 2, late: roll(), angle: b + wide / 2, half: wide / 2, r: R * r, w: R * w, h: R * h, bevel: R * w * 1.45, deep, tilt, rest, speed }); b += wide + list[i + 1] / all * TAU; } });
  });
  const count = pieces.length, at = new Float32Array(count * 4), turns = new Float32Array(count * 4), shape = new Float32Array(count * 4), kind = new Float32Array(count * 4);
  pieces.forEach((q, i) => { shape.set([q.r, q.half, q.w, q.h], i * 4); kind.set([q.bevel, q.seed, q.k, q.outer], i * 4); });
  const [sec, end, nor, how, index] = block(small ? 16 : 36), each = { each: 1 }, often = { each: 1, often: true };
  const body = mesh(gl, [sec, end, nor, how, [4, 4, at, often], [5, 4, turns, often], [6, 4, shape, each], [7, 4, kind, each]], index);
  const around = small ? 64 : 128, strip = []; for (let i = 0; i <= around; i++) for (const e of [0, 1]) strip.push(Math.cos(i / around * TAU), Math.sin(i / around * TAU), e); const band = mesh(gl, [[0, 3, new Float32Array(strip)]]);
  const [lines, faces] = net(small).map((x) => mesh(gl, x)), spots = [], hows = [], much = small ? 110 : 260;
  for (let i = 0; i < 30 + much; i++) { const which = i < 8 ? 0 : i < 30 ? 1 : 2, y = -84 - roll() * 34; spots.push(which === 2 ? 3.2 + roll() * 6 : 7.2 + roll() * 5, roll() * TAU, y, which === 0 ? 1.3 + roll() * 1.3 : which === 1 ? 1.6 + roll() * 2 : 0.010 + roll() * roll() * 0.022); hows.push(which, roll(), (roll() - 0.5) * (which ? 0.9 : 0.5), (roll() < 0.8 ? 1 : -1) * (0.4 + roll() * 1.3)); }
  const glints = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(spots), each], [2, 4, new Float32Array(hows), each]]);
  const solid = program(gl, BLOCK_V, BLOCK_F, 'rings'), flat = program(gl, BAND_V, BAND_F, 'ring bands'), web = program(gl, NET_V, NET_F, 'ring mesh'), loose = program(gl, GLINT_V, GLINT_F, 'ring glints'), on = new Float32Array(12), middles = new Float32Array(9);
  places.rings.forEach((r, k) => middles.set([0, r.y, 0], k * 3));
  const moved = ([i, j, k, w], [x, y, z]) => { const a = 2 * (j * z - k * y), b = 2 * (k * x - i * z), c = 2 * (i * y - j * x); return [x + w * a + j * c - k * b, y + w * b + k * a - i * c, z + w * c + i * b - j * a]; };
  const ahead = (k, frame) => frame.eye[1] > places.rings[k].y - 1.5;

  function pose(q, p, t, high) {
    const s = STATIONS[q.k], span = s.to - s.from, x = clamp((p - s.from - span * 0.56 * q.late) / (span * 0.44)), far = 1 - x * x * x * (x * (x * 6 - 15) + 10), [a, b, c] = q.chance;
    // Before its time a block floats and slowly tumbles. After it, now and then one of them loosens by a hair, one after another around the ring.
    const float = Math.sin(t * (0.35 + a * 0.25) + b * 20), low = 1 - (q.k ? smooth(s.from - 0.012, s.from + span * 0.62, p) : smooth(s.from - 0.05, s.from + span * 0.5, p));
    if (q.outer) {
      const step = Math.max(0, Math.cos(t * 0.55 - q.i / q.n * TAU)) ** 26 * (1 - far), breath = Math.sin(t * 0.5 + q.i * 1.7) * 0.014 * (1 - far);
      const ring = turn([0, 1, 0], q.angle + Math.sin(t * 0.12 + q.k * 2) * 0.075 - (p - s.to) * 1.6 + far * (b - 0.5) * 0.55), tilt = turn(q.axis, far * (q.swing + float * 0.22) + step * 0.022);
      return [ring, tilt, [q.r + far * (0.5 + c * 1.3 + low * (q.k ? 3.6 : 0.4)) + breath + step * 0.05 + smooth(0.664, 0.70, p) * 2.6 * (1 + a * 0.4), far * ((a - 0.6) * 2.4 + float * 0.25) + low * (q.k ? -1.5 - b * 3 : 7 + b * 2.5) + step * 0.13, 0], step];
    }
    const near = smooth(s.from + span * 0.35, s.to + 0.052, p), way = q.k * 2.1 + q.set * 1.3 + t * 0.045 * Math.sign(q.speed), lean = q.tilt * (1 - near) + q.rest * near + Math.sin(t * 0.33 + q.set * 2 + q.k) * 0.07;
    const set = turn([Math.cos(way), 0, Math.sin(way)], lean), own = 1 - smooth(s.from + span * (0.5 + q.late * 0.5), s.to + 0.03 + q.late * 0.02, p), wide = 1 - smooth(3, 15.5, high), ring = qmul(set, turn([0, 1, 0], q.angle + t * q.speed + (p - s.to) * 40 * q.speed));
    return [ring, turn(q.axis, own * q.swing * 1.1 + float * 0.05), [q.r + own * (c - 0.3) * 0.5 + low * (q.k ? 5.2 : 0.3) + wide * (4.2 + a * 1.5), own * (a - 0.5) * 1.3 + float * 0.05 + low * (q.k ? -2.5 : 6), 0], 0];
  }

  // The bright edge light comes level from the far side of the picture, so faces stay dark and the sides that turn away from the camera shine.
  const flatUp = ({ up, back, right }) => { const v = back[1] > 0.02 ? [up[0], 0, up[2]] : [0, 1, 0]; return unit(add(add(scale(unit(v), 0.9), scale(right, 0.42)), [0, 0.06 + 0.7 * (1 - Math.max(0, back[1])), 0])); };

  // While it is still open a whole ring leans towards the camera, so its deep outer sides are seen. It lies down level before the light starts.
  const leans = (p) => STATIONS.map((s, k) => turn([[0.97, 0, -0.25], [0.6, 0, -0.8], [-0.5, 0, 0.87]][k], [1.25, 0.42, 0.36][k] * (1 - smooth(s.from + 0.012, s.to - 0.001, p))));

  return {
    visible: ({ p }) => p > 0.395 && p < 0.705,
    step({ p, time, eye }) {
      const lean = leans(p);
      pieces.forEach((q, i) => { const [own, tilt, off, loosened] = pose(q, p, time, eye[1] - q.y + (q.deep ?? 0)), ring = qmul(lean[q.k], own), v = add(moved(ring, off), moved(lean[q.k], [0, -(q.deep ?? 0), 0])), w = qmul(ring, tilt); at.set([v[0], v[1] + q.y, v[2], loosened], i * 4); turns.set(w, i * 4); });
      for (const [i, data] of [[4, at], [5, turns]]) { gl.bindBuffer(gl.ARRAY_BUFFER, body.buffers[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); }
      // The light starts at one joint and runs around both ways. Close to the lens it becomes weaker, so that the picture never turns white.
      STATIONS.forEach((s, k) => { const high = eye[1] - places.rings[k].y; on.set([smooth(s.to - 0.012, s.to + 0.014, p), smooth(s.to - 0.012, s.to + 0.006, p) * (0.62 + 0.38 * smooth(5, 13, high)), s.seed * 1.7, k * 2.2], k * 4); });
    },
    draw(frame) {
      const u = solid.use(); gl.uniform4fv(u.uOn, on); gl.uniform3fv(u.uMiddle, middles); gl.uniform1f(u.uGone, smooth(0.672, 0.700, frame.p)); gl.uniform3fv(u.uKey, flatUp(frame));
      body.copies(count);
    },
    glow(frame) {
      const { p, time } = frame, last = 1 - smooth(0.665, 0.697, p), first = smooth(0.40, 0.455, p); let u = flat.use(); gl.uniform4fv(u.uOn, on); gl.uniform1f(u.uMuch, last * first);
      const seen = [2, 1, 0].filter((k) => ahead(k, frame));
      for (const k of seen) { const { y, r } = places.rings[k]; gl.uniform1i(u.uWhich, k); gl.uniform4f(u.uBand, r * 1.02, r * 3.1, y - 0.8, 0); band.draw(gl.TRIANGLE_STRIP); if (on[k * 4 + 1] > 0.002) { gl.uniform4f(u.uBand, r * 0.22, r * 0.728, y - 0.05, 1); band.draw(gl.TRIANGLE_STRIP); } }
      u = web.use(); gl.uniform4fv(u.uOn, on); gl.uniform1f(u.uMuch, last);
      for (const k of seen) if (on[k * 4 + 1] > 0.002) { const { y, r } = places.rings[k]; gl.uniform1i(u.uWhich, k); gl.uniform4f(u.uNet, r, y - 0.12, [0.25, 0.4, 1][k], 0); gl.uniform1f(u.uTurn, time * (k % 2 ? 0.012 : -0.012)); lines.draw(gl.LINES); faces.draw(); }
      u = loose.use(); gl.uniform1f(u.uMuch, last * first); glints.copies(30 + much, gl.TRIANGLE_STRIP);
    },
    free() { [body, band, lines, faces, glints, solid, flat, web, loose].forEach((x) => x.free()); },
  };
}
