// The robot: first a box under a crust of stone grains, then a living figure. The grains lie on the surfaces of his real model and hang on its joints. When he wakes he shakes them off.
// The same grains are the bright cloud that is seen from far above through the rings. acts.mjs works out his movement from the time alone, so any moment can be drawn again, also the one a little earlier that some grains still lag behind in.
import { about, moment, mul, place, qmul, readModel, through } from '../model.mjs';
import { figure, stage } from './acts.mjs';
import { LIMBS, solids } from './body.mjs';
import { clamp, dice, mesh, mix, program, smooth, TAU, texture } from './gl.mjs';
import { AIR, DEPTH, FRAME, LIGHT } from './glsl.mjs';
import { disc } from './room.mjs';

let model = null;
/** Loads the model before the part is made. */
export async function ready(address) {
  if (model) return; const answer = await fetch(address, { credentials: 'omit', redirect: 'error' }); if (!answer.ok) throw new Error('3D figure: not there'); const made = readModel(await answer.arrayBuffer()), from = made.joints.length;
  // His body is not in the file. It gets joints of its own behind those of the box.
  LIMBS.forEach((name) => { made.by[name] = made.joints.length; made.joints.push({ name, parent: -2, move: [0, 0, 0], turn: [0, 0, 0, 1] }); }); made.solids.push(...solids(from, FINE)); model = made;
}
const FINE = 4, ZOOM = 1.13, FRONT = 182, DELAYS = [0, 0.1, 0.28, 0.6], KINDS = ['Enamel', 'Graphite', 'Ivory', 'Titanium', 'Cavity', 'Iris', 'IrisCore', 'Dots'];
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
/** How long ago the crust broke here, in seconds. It begins at the eye and runs down to the feet. */
float broke(vec3 at,float age){ return age-2.5-distance(at,uEyeAt.xyz)*.62; }
/** x: how bare the shell is here, y: the light that runs out from the eye when it opens, z: the seconds since the crust broke. uWake: his age, how long he sleeps, the age at which he fell asleep. */
vec3 waking(vec3 at){
  if(uWake.x<0.){ if(uWake.y<=0.) return vec3(0.); float grown=smoothstep(0.,.5,uWake.y-(at.y-uMiddle.w)*.42); return vec3(smoothstep(0.,.5,broke(at,uWake.z))*(1.-grown),0.,-1.); }
  float t=broke(at,uWake.x), s=uWake.x-.55-distance(at,uEyeAt.xyz)*.42; return vec3(smoothstep(0.,.5,t),smoothstep(-.10,.04,s)*(1.-smoothstep(.04,.42,s))*.6,t); }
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
  // Weathered stone: hollows and lumps.
  float lump=textureLod(uNoise,aAt.xy*.115+aAt.zx*.083+float(j)*.37,0.).r, pit=smoothstep(.30,.52,lump), rock=1.-smoothstep(.3,.5,waking(at).x); at+=n*((d.y-.5)*.016+(lump-.5)*.085*uHow.x);
  // Loose ones leave the shaded side, drift in a small eddy and come home.
  float turn=fract(t/(6.+7.*d.y)+d.z*9.), loose=smoothstep(.975-.13*away,1.,d.w)*smoothstep(0.,.3,turn)*(1.-smoothstep(.45,1.,turn));
  vec3 eddy=vec3(sin(at.y*2.7+t*.8+d.z*6.),sin(at.z*2.3+t*.6+d.x*6.)*.7+.35,cos(at.x*2.9-t*.7+d.y*6.));
  at+=(n*.09+eddy*.15)*loose;
  vec3 wake=waking(at); float bare=wake.x*uHow.x, few=step(.70,d.y), stay=step(.9935,d.w)*(1.-smoothstep(11.,16.,uWake.x)), fly=max(0.,wake.z), falls=1.-exp(-1.7*fly);
  // Some of them fly off, slow down in the air and fall on the platform. The others are gone at once.
  if(wake.z>0.){ vec3 off=normalize(n*.7+eddy*.55+vec3(d.x-.5,.15+d.w*.5,d.z-.5)*1.3); at+=(off*(.25+1.15*d.x*d.x)*falls+eddy*.10*falls-vec3(0.,(.25+1.15*d.z)*fly*fly*.62,0.))*(1.-stay); at.y=max(at.y,uMiddle.w+.012); }
  at+=n*(wake.y*.05+(wake.z<0.?bare*.22:0.));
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
  float size=uHow.z*(.80+.46*d.z)*mix(1.,wake.z<0.?0.:max(mix(0.,.95*(1.-smoothstep(1.3,2.6,fly)),few),stay*.8),smoothstep(.1,.8,bare)); if(aTag.y==4u) size*=.8;
  float px=size*uHow.w/c.w; gl_PointSize=size<uHow.z*.12?0.:max(px,1.35*uScreen.w); gl_Position=c;
  if(size<uHow.z*.12) gl_Position=vec4(2.,2.,2.,1.);
  if(uDark>.5){ gl_Position=uShadowProj*vec4(at,1.); gl_PointSize=5.; return; }
  float bright=1.-high; int kind=int(aTag.y);
  vec3 base=kind==0?vec3(.60,.60,.615):kind==1?vec3(.34,.342,.36):kind==2?vec3(.66,.66,.67):kind==3?vec3(.50,.50,.52):kind==4?vec3(.018,.021,.028):kind==5?vec3(.07,.47,.80):vec3(.6,.95,1.);
  float gold=float(aTag.z)/255.*.34; base=mix(base,vec3(.62,.37,.075),gold); if(kind<4) base=mix(base*mix(.36,1.08,mix(1.,pit,high)),vec3(.47,.43,.37)*(.45+.8*d.z),step(.0001,fly)*high);
  base*=.92+.15*d.w+step(.994,d.y)*1.2; vBase=base; 
  // Far away the cloud is one bright core. From near it falls apart into single grains, some of them dark.
  float near=smoothstep(34.,15.,c.w), core=mix(1.5+1.2*(1.-far),.26+1.25*d.w*d.w*(1.-.3*side)+.5*(1.-far)*(1.-side),near);
  vHow=vec4(mix(shadow(at,n),1.,bright),(open*.55+.10)*mix(.42,1.,smoothstep(-1.25,.75,at.y-uMiddle.y)),bright,mix(wake.y*g+loose*.12,core,bright));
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
  vec3 n=normalize(vNormal), v=normalize(uEye.xyz-vAt); if(dot(n,v)<0.) n=-n; float bare=waking(vAt).x*uHow.x; n=normalize(mix(soft(n,vAt),n,bare)); vec3 c;
  if(vKind==7) c=vec3(.62,.80,.95)*(.30+.85*uEyeAt.w); else if(vKind>4){ float up=smoothstep(-1.,.9,vOwn.y); c=(vKind==5?mix(vec3(.04,.36,.72),vec3(.12,.62,.92),up):vec3(.75,1.,1.))*(.25+1.35*uEyeAt.w); }
  else {
    float shade=shadeAt(vAt,n), open=vOpen; vec3 r=reflect(-v,n);
    vec3 dark=vKind==4?vec3(.006,.007,.010):vKind==1?vec3(.06,.064,.082):vec3(.165,.172,.21), real=vKind==0?vec3(1.,.56,.030):vKind==1?vec3(.03,.034,.042):vKind==2?vec3(.88,.84,.74):vKind==3?vec3(.55,.52,.47):vec3(.006,.007,.010);
    c=lit(mix(dark,real,bare),n,v,mix(.8,.34,bare),shade,open)*mix(fall(vAt),1.,bare);
    float lamp=smoothstep(.55,.95,dot(r,uSun.xyz)), sky=smoothstep(-.2,.9,r.y), f=.05+.5*pow(1.-max(dot(n,v),0.),5.);
    c+=(vec3(.30,.32,.38)*sky+vec3(1.,.97,.9)*lamp)*(vKind==3?real*.6:vec3(f))*open*bare;
    // A few worn spots, and a little stone dust that stays in them.
    if(vKind==0){ float worn=texture(uNoise,vOwn.xy*.21+vOwn.zx*.13).r*.65+texture(uNoise,vOwn.yz*.9+vOwn.x*.4).g*.35; c=mix(c,vec3(.34,.33,.32)*(.25+.75*shade),smoothstep(.685,.72,worn)*.55*bare); }
    // The window stays glass.
    if(vKind==4){ float s=vOwn.x*.62-vOwn.y+1.05; vec2 g=vec2(vOwn.x,vOwn.y)*1.55; vec3 e=abs(fract(vec3(g.y,g.x*.866+g.y*.5,g.x*.866-g.y*.5))-.5), w3=fwidth(vec3(g.y,g.x*.866+g.y*.5,g.x*.866-g.y*.5))*1.1+.006; vec3 net=1.-smoothstep(vec3(0.),w3,.5-e); c+=vec3(.05,.10,.15)*max(net.x,max(net.y,net.z))*(.35+uEyeAt.w)*open;
      // The light of the eye on the glass, with a few small sparks.
      vec3 to=vAt-uEyeAt.xyz; float near=exp(-dot(to,to)/(.022+uWake.w*uWake.w*1.1)); vec2 cell=floor(vOwn.xy*11.); float luck=hash1(cell.x*7.13+cell.y*31.7+floor(uTime*1.3+hash1(cell.x+cell.y*9.)*5.)*3.7); c+=vec3(.01,.16,.27)*near*uEyeAt.w*1.1+vec3(.10,.75,1.1)*step(.955,luck)*near*uEyeAt.w*.9;
      c+=vec3(.30,.33,.40)*(.02+.30*pow(1.-max(dot(n,v),0.),4.)+.035*smoothstep(0.,.05,s)*(1.-smoothstep(.62,.7,s)))*open; }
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

// ---- What the box itself does: the fins, the lids, the brow and the eye.
const wave = (t, long, from = 0) => Math.sin((t / long + from) * TAU), hump = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
const chance = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const ring = (t, speed, calm) => (t < 0 ? 0 : Math.sin(t * speed) * Math.exp(-t * calm));
/** The old arms and the lamp of the box stay folded in its sides. */
const FOLDED = /^(?:arm|splay|shoulder|elbow|wrist|finger|tip|bob)/;
// Clouds of dust that he shakes off. Each is a soft disc that swells, rises a little and thins out.
const PUFF = `${FRAME}${BODY} uniform vec4 uPlace; out vec2 vQ; out vec3 vAt; flat out vec4 vHow; float h(float n){ return fract(sin(n*78.233)*43758.5453); }
void main(){ float i=float(gl_InstanceID), a=h(i+1.), b=h(i+2.7), c=h(i+5.1), d=h(i+9.3); int k=gl_InstanceID%8; float at=k<1?2.55:k<2?2.85:k<3?3.15:k<4?3.5:k<5?3.95:k<6?6.05:k<7?6.45:7.0, t=uWake.x-at-c*.35, span=1.9+1.7*d; vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=q;
  if(t<0.||t>span){ gl_Position=vec4(2.,2.,2.,1.); return; } bool low=k>4; float turn=a*6.2832, out_=1.-exp(-1.9*t);
  vec3 dir=vec3(cos(turn),0.,sin(turn)), from=low?vec3(uPlace.x,uMiddle.w+.10+.12*b,uPlace.z)+dir*.35:uPlace.xyz+vec3((dir.x<0.?-1.:1.)*(.45+.35*abs(dir.x)),(b-.35)*1.3,-.35+dir.z*.40);
  vAt=from+dir*out_*(low?1.05+.5*d:.62+.65*d)+vec3(0.,(low?.05:.16)*t+.05*t*t*(low?.3:1.),0.); float size=(low?.22:.20)+(.36+.30*b)*sqrt(t); vHow=vec4(a*9.,smoothstep(0.,.16,t)*(1.-smoothstep(.30*span,span,t))*(low?.55:.72)*(low?1.:mix(1.,.38,smoothstep(.0,.8,dir.z))),t,b);
  float s=turn+t*(a-.5)*.7; q=mat2(cos(s),sin(s),-sin(s),cos(s))*q; vAt+=(ACROSS*q.x+UP*q.y)*size; gl_Position=uViewProj*vec4(vAt,1.); }`;
const SMOKE = `${FRAME}${AIR}${BODY} in vec2 vQ; in vec3 vAt; flat in vec4 vHow; out vec4 o;
float thick(vec2 q){ vec2 s=vec2(vHow.x,-vHow.x*1.7); float n=texture(uNoise,q*.20+s+vHow.z*.012).r*.50+texture(uNoise,q*.47-s-vHow.z*.02).g*.32+texture(uNoise,q*1.15+s.yx).r*.18; return smoothstep(.05,.62,1.02-length(q)*1.02+(n-.5)*2.3); }
void main(){ float a=thick(vQ), edge=smoothstep(1.,.72,length(vQ)); a*=edge*smoothstep(-.02,.22,vAt.y-uMiddle.w); if(a*vHow.y<.004) discard;
  // The side towards the light is lighter: the cloud is thinner there.
  vec2 l=normalize(vec2(dot(uSun.xyz,ACROSS),dot(uSun.xyz,UP))); float lit_=clamp(.56+(a-thick(vQ+l*.20))*1.0+.20*dot(vQ,l),0.,1.);
  vec3 c=mix(vec3(.17,.158,.142),vec3(.66,.625,.57),lit_); a*=vHow.y; o=vec4(mix(c,airHere(),.10)*a,a); }`;

export default function* robot({ gl, small, places }) {
  if (!model) return null;
  const { joints, clips, by } = model, first = joints.map((j) => [j.move, j.turn]), box = by[LIMBS[0]], unfolding = clips.unfold.tracks.filter((r) => !FOLDED.test(joints[r.joint].name));
  for (const r of clips.unfold.tracks) if (FOLDED.test(joints[r.joint].name)) first[r.joint][r.path === 'move' ? 0 : 1] = moment(r, 0, clips.unfold.frames);
  const grainsOf = yield* scatter(small ? 32000 : 90000), bodyOf = whole(), grains = mesh(gl, [[0, 3, grainsOf.at], [1, 4, grainsOf.normal, { whole: true }], [2, 4, grainsOf.tag, { raw: true }], [3, 4, grainsOf.luck, { whole: true }]]), body = mesh(gl, [[0, 3, bodyOf.at], [1, 4, bodyOf.normal, { whole: true }], [2, 4, bodyOf.tag, { raw: true }]], bodyOf.index), none = gl.createVertexArray();
  const pGrain = program(gl, GRAINS, GRAIN, 'grains'), pBody = program(gl, SOLID, SHELL, 'body'), pHalo = program(gl, HALO, SHINE, 'halo'), pDust = program(gl, PUFF, SMOKE, 'dust');
  const wide = joints.length * 3, numbers = new Float32Array(wide * 4 * DELAYS.length), hung = texture(gl, wide, DELAYS.length, { kind: 'float', data: numbers }), world = joints.map(() => new Float32Array(16)), scratch = new Float32Array(16);
  const touch = [0, 0, 0], trail = [0, 0, 0], look = [0, 0], low = [0, 0]; let state = null, called = '', spread = null, chosen = null, eye = [0, 0, 0, 0], size = 0.3, floor = 0, middle = [0, 0, 0], gather = 0, now = stage(null, 0);

  /** The parts of the box at a time t. root: where the box is. s: from acts.mjs. */
  function parts(t, root, s, aside) {
    const open = clamp(s.out), moves = first.map((r) => r[0]), turns = first.map((r) => r[1]), turn = (name, axis, a) => { if (a) turns[by[name]] = qmul(turns[by[name]], about(axis, a)); };
    if (open < 1) for (const r of unfolding) { const q = moment(r, open * (clips.unfold.frames - 1), clips.unfold.frames); if (r.path === 'move') moves[r.joint] = q; else turns[r.joint] = q; }
    // The fins spring out one after another, and later they breathe.
    const out = s.age > 0 && s.age < 20 ? s.age - 1.9 : 99, f = t / 6.3, w = (f - Math.floor(f)) * 6.3, fin = (i) => ring(w - 0.4 - i * 0.24, 5.2, 1.25) + ring(out - i * 0.14, 9, 1.3) * 1.6, sway = wave(t, 3.7) * 1.6;
    turn('finA', 2, -(sway - 9 * fin(0)) * open); turn('finB', 2, 3 * fin(1) * open); turn('finC', 2, (sway + 13 * fin(2)) * open);
    const lids = 1.3 + 1.3 * wave(t, 7.7) + 5 * Math.max(0, ring(out, 6, 1.0)); turn('lidL', 2, lids * open); turn('lidR', 2, -(lids + 0.8 * wave(t, 5.9)) * open);
    turn('brow_link', 0, -4 * wave(t, 8.3) * open); turn('brow_level', 0, 4 * wave(t, 8.3) * open); turn('brow', 2, -2.5 * wave(t, 9.1) * open);
    // The eye: first a thin line, then it opens. It blinks at uneven times and jumps aside for a moment.
    const n = Math.floor(t / 3.1), b = t - n * 3.1 - 0.3 - 1.9 * chance(n), blink = Math.max(hump(b, 0, 0.07, 0.10, 0.24), chance(n + 0.5) > 0.7 ? hump(b, 0.3, 0.37, 0.40, 0.54) : 0), g = Math.floor(t / 4.3), dart = hump(t - g * 4.3, 1.2, 1.28, 2.1, 2.18) * (chance(g + 0.2) - 0.5) * 1.5, { iris, gaze } = by, wide = Math.max(0.001, smooth(0, 0.3, s.eye)), high = Math.max(0.001, 0.07 * wide + 0.93 * smooth(0.45, 1, s.eye));
    if (s.eye > 0) moves[gaze] = [first[gaze][0][0] + clamp(0.55 + aside / 40 + look[0] * 0.5 + dart, -0.9, 1.5), first[gaze][0][1] + clamp(0.05 + look[1] * 0.25 + 0.2 * dart, -0.28, 0.3), first[gaze][0][2]];
    const seeing = [1.12 * wide * (1 + 0.14 * blink), 1.08 * high * (1 - 0.93 * blink), 1];
    for (let i = 0; i < box; i++) mul(joints[i].parent < 0 ? root : world[joints[i].parent], place(moves[i], turns[i], i === iris ? seeing : undefined, scratch), world[i]); return s.eye * (1 - 0.6 * blink);
  }
  const BACK = place([0, -2.5, 0], [0, 0, 0, 1]);
  /** All of him at a time t. */
  function pose(t, turned) {
    const s = stage(state, t), u = chosen ? t - chosen[1] : 99, much = hump(u, 0, 0.4, 1.7, 2.3), body = figure(s, low, FINE, { look, point: [chosen?.[0] === 2 ? much : 0, chosen?.[0] === 1 ? much : 0] }), y = disc(t) + places.floor, root = place([places.robot[0], y, places.robot[2]], about(1, FRONT + turned), [ZOOM, ZOOM, ZOOM]);
    const light = parts(t, mul(mul(root, body.box), BACK), s, -s.pose.look[0] - s.pose.yaw * 0.4); body.limbs.forEach((m, i) => mul(root, m, world[box + i])); return { s, light, y, size: body.size * ZOOM, middle: through(root, body.middle), hip: through(root, body.hip) };
  }
  // The lowest point of the box, folded and open, seen from its middle.
  for (const k of [0, 1]) { parts(0, BACK, { out: k, eye: 0, age: -1 }, 0); let y = 9; for (const s of model.solids) if (s.joint < box && !FOLDED.test(joints[s.joint].name)) for (let i = 0; i < s.points.length; i += 9) y = Math.min(y, through(world[s.joint], [s.points[i] * s.size, s.points[i + 1] * s.size, s.points[i + 2] * s.size])[1]); low[k] = y; }

  const me = {
    lift: 0, spot: [0, 0], visible: (frame) => frame.p > 0.425,
    step(frame) {
      const { time: t, still } = frame, dt = clamp(frame.step ?? 0, 0, 0.1), go = (speed) => (still ? 1 : 1 - Math.exp(-dt * speed)); gather = frame.moments.gather;
      // A press begins something new from the moment he was in.
      const word = frame.wake ? frame.wake.join() : ''; if (word !== called) { called = word; const [at, up] = frame.wake ?? []; state = !frame.wake ? null : up ? { kind: 'wake', t: at } : state ? { kind: 'rest', t: at, was: stage(state, at) } : null; }
      const again = frame.unfold?.[0] ?? null; if (again !== spread) { spread = again; if (again !== null && state && state.kind !== 'rest') state = { kind: 'again', t: again, was: stage(state, again) }; }
      const want = Math.round(frame.pose ?? 0); if (want !== chosen?.[0]) chosen = [want, chosen ? t : -99];
      const [x, y, s = 0] = frame.pointer ?? [0, 0, 0], on = still ? 0 : s; if (on > 0.01) { const X = x * frame.aspect; if (touch[2] < 0.02) { touch[0] = trail[0] = X; touch[1] = trail[1] = y; } for (const [a, v] of [[touch, 14], [trail, 3.2]]) { a[0] += (X - a[0]) * go(v); a[1] += (y - a[1]) * go(v); } }
      touch[2] += (on - touch[2]) * go(on > touch[2] ? 9 : 2.2); trail[2] += (on - trail[2]) * go(on > trail[2] ? 5 : 1.6); look[0] += (x * on - look[0]) * go(3); look[1] += (y * on - look[1]) * go(3);
      let is = null; for (let row = DELAYS.length; row--;) { is = pose(t - DELAYS[row], frame.turn ?? 0); world.forEach((m, j) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) numbers[(row * wide + j * 3 + r) * 4 + c] = m[c * 4 + r]; }); } hung.fill(numbers);
      now = is.s; size = is.size; floor = is.y; const up = clamp(now.up); middle = [0, 1, 2].map((i) => mix(is.middle[i], is.hip[i], up * 0.7)); eye = [...through(world[by.gaze], [0, 0, 0]), is.light * smooth(0.7, 1, gather)]; me.lift = 0.05 + 0.12 * up + now.pose.hop; me.spot = [is.hip[0] - places.robot[0], is.hip[2] - places.robot[2]];
    },
    shadow(frame) { if (gather < 0.03) return; if (gather < 0.999) { set(pGrain, frame, 1); grains.draw(gl.POINTS); } else { set(pBody, frame, 1); body.draw(); } },
    cast: () => ({ middle: places.robot, reach: 4.5 }),
    draw(frame) { if (gather > 0.55) { set(pBody, frame, 0); body.draw(); } if (now.age < 17 || gather < 1) { set(pGrain, frame, 0); grains.draw(gl.POINTS); } },
    glow(frame) {
      if (gather > 0.98 && now.age > 2.4 && now.age < 11.5) { gl.uniform4f(set(pDust, frame, 0).uPlace, ...middle, 0); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, small ? 40 : 72); }
      const at = pHalo.use(); gl.bindVertexArray(none); const cloud = 1 - gather, z = world[by.gaze], front = Math.max(0, (z[8] * frame.back[0] + z[9] * frame.back[1] + z[10] * frame.back[2]) / (Math.hypot(z[8], z[9], z[10]) || 1)); gl.disable(gl.DEPTH_TEST);
      if (cloud > 0.01) { gl.uniform4f(at.uPlace, ...places.robot, 3.4); gl.uniform4f(at.uLight, 0.62, 0.70, 0.82, 0.5 * cloud); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (eye[3] * front > 0.01) { gl.uniform4f(at.uPlace, eye[0], eye[1], eye[2], 3.4 * size); gl.uniform4f(at.uLight, 0.03, 0.22, 0.38, eye[3] * front * 0.17); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.enable(gl.DEPTH_TEST);
    },
    free() { grains.free(); body.free(); hung.free(); gl.deleteVertexArray(none); [pGrain, pBody, pHalo, pDust].forEach((p) => p.free()); },
  };
  function set(p, frame, dark) {
    const at = p.use(); hung.bind(4); gl.uniform4f(at.uMiddle, ...middle, floor); gl.uniform1i(at.uJoints, 4); gl.uniform1f(at.uDark, dark); gl.uniform4f(at.uWake, now.age, now.sleep ?? 0, now.before ?? -1, size); gl.uniform4f(at.uEyeAt, ...eye);
    gl.uniform4f(at.uHow, gather, now.eye, small ? 0.036 : 0.0245, frame.h / 2 / Math.tan(frame.fov / 2)); if (at.uCenter) { gl.uniform4f(at.uCenter, ...places.robot, 1.9); gl.uniform4f(at.uTouch, ...touch, 0); gl.uniform4f(at.uTrail, ...trail, 0); }
    return at;
  }
  return me;
}
