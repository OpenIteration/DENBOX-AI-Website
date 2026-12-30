// The round room at the bottom of the world: a platform of frosted stone in tiers, light in the seams between them, a broken ring of light overhead,
// a fine net around the figure, and words far away in the mist. The words and the grid of dots also hang in the gray around the crystals.
import { TAU, clamp, dice, mesh, mix, program, smooth, texture } from './gl.mjs';
import { ALL, AIR, FRAME } from './glsl.mjs';

// Each tier: where it begins and ends, how high its top lies above the floor at rest, how far it moves, how fast, and where in its movement it starts.
const TIERS = [
  [0.00, 1.90, 0.36, 0.045, 0.61, 0.0],
  [1.90, 2.78, 0.00, 0.050, 0.47, 1.9],
  [2.78, 3.66, 0.05, 0.065, 0.55, 4.1],
  [3.66, 4.55, 0.02, 0.070, 0.41, 0.7],
  [4.55, 5.50, 0.15, 0.060, 0.52, 3.0],
  [5.50, 13.0, 0.46, 0.055, 0.36, 5.2],
];
// The light in each seam: strength, then for its two bright places where they start and how fast they travel (turns the other way if negative), and last what is always there.
const SEAMS = [[0.95, 4.2, 0.17, 1.4, -0.13, 0.16], [0.24, 2.0, -0.17, 5.0, 0.23, 0.04], [0.42, 4.2, 0.15, 1.1, -0.19, 0.04], [0.40, 0.9, -0.12, 3.0, 0.20, 0.05], [1.05, 1.0, 0.09, 3.4, -0.14, 0.28]];
const HALO = 5.30, NET = 2.06, NET_TOP = 4.7, PULSE = 1.4;
const WORDS = ['LOCAL CHAT', 'ON YOUR MAC', 'DOCUMENTS', 'MODELS', 'APPLE SILICON', 'YOU DECIDE', 'OPEN SOURCE', 'PRIVATE', '0.19.1'];

const SEAM = `uniform vec4 uTier[6]; uniform vec4 uSeam[5]; uniform vec4 uPulse;
float wave(float r){ float d=(r-uPulse.x)/.55; return uPulse.y*exp(-d*d); }
/** How bright the seam i is in the direction a. */
float seam(int i, float a){
  vec4 s=uSeam[i]; float n=textureLod(uNoise,vec2(a/(2.*PI)*3.,float(i)*.37+uTime*.006),1.).r;
  return (s.z*(s.w+1.05*exp(2.0*(cos(a-s.x)-1.))+.75*exp(7.*(cos(a-s.y)-1.)))*(.45+1.1*n)+wave(uTier[i].y)*.8)*uPulse.z;
}`;
const STONE_V = `layout(location=0) in vec4 aShape; layout(location=1) in vec4 aSide; out vec3 vAt, vN; out vec2 vHow; flat out int vTier; ${FRAME}
uniform vec4 uTier[6];
void main(){
  int t=int(aSide.z); float a=aShape.x, r=aShape.y; vec2 way=vec2(cos(a),sin(a));
  // The edges are not turned on a lathe: they are a little worn. Both sides of a seam are worn alike, so the gap stays even.
  float key=r-uTier[t].x<uTier[t].y-r?uTier[t].x:uTier[t].y, worn=textureLod(uNoise,way*(.31+.13*key)+.5,0.).r-.5, chip=textureLod(uNoise,way*(1.7+key)*.5,0.).b-.5;
  r+=aShape.w*(worn*.040+chip*.022)*step(.5,r); vAt=vec3(way.x*r,uTier[t].z+aShape.z,way.y*r); vN=vec3(way.x*aSide.x,aSide.y,way.y*aSide.x); vHow=vec2(aSide.w,aShape.z); vTier=t;
  gl_Position=uViewProj*vec4(vAt,1.);
}`;
const STONE_F = `in vec3 vAt, vN; in vec2 vHow; flat in int vTier; out vec4 o; ${ALL}${SEAM}
uniform vec4 uContact; uniform vec4 uMore; // 1 if the figure is in the shadow picture, light from overhead, brighter middle rim, how far the platform can be seen
const vec3 COLD=vec3(.80,.885,1.06);
void main(){
  float r=length(vAt.xz), a=atan(vAt.z,vAt.x), top=1.-vHow.x; int t=vTier; vec3 n=normalize(vN), flatN=n, v=normalize(uEye.xyz-vAt); vec4 me=uTier[t];
  // Every tier is cut from another piece of the stone.
  float q=float(t)*1.31+.4, cq=cos(q), sq=sin(q); mat3 turn=mat3(cq,0.,-sq,0.,1.,0.,sq,0.,cq); vec3 at=turn*vec3(vAt.x,vAt.y-me.z,vAt.z)+float(t)*vec3(2.7,0.,5.3), m=turn*n;
  float far=distance(vAt,uEye.xyz), near=1.-smoothstep(10.,30.,far)*.5;
  float flatter=1.-.65*smoothstep(1.2,2.,vHow.x); vec4 big=grain(uStone,at,m,.115,.50*near*flatter), mid=grain(uSnow,(at+3.7)*vec3(1.,1.,.42),m,.21,.52*near*flatter), fine=grain(uSnow,at*vec3(.6,1.,1.),m,.83,.34*near*flatter); n=normalize(m*turn);
  float stain=texture(uNoise,at.xz*.06).r*.6+texture(uNoise,at.zx*.19+.3).g*.4;
  float rare=smoothstep(.54,.74,texture(uNoise,at.xz*.041+.6).b);
  float tone=.176+(big.b-.5)*.15+(mid.b-.5)*.09+(fine.b-.5)*.05+(stain-.5)*.15; tone*=1.-.32*big.a*rare; vec3 color=max(tone,.035)*vec3(.915,.968,1.14);
  vec2 sun=normalize(uSun.xz+1e-4); float high=uSun.y/max(length(uSun.xz),.05), side=dot(vAt.xz,sun), across=vAt.x*sun.y-vAt.z*sun.x, shade=1., open=1.; vec3 spill=vec3(0.);
  if(t>0){ // The step on the inner side.
    vec4 b=uTier[t-1]; float d=r-me.x, up=b.z-vAt.y, s=seam(t-1,a); if(up>0.){ open*=1.-.62*exp(-d/(.10+up*.7))*min(1.,up*5.); float w=me.x*me.x-across*across; if(w>0.&&side<0.) shade*=1.-(1.-smoothstep(up*.65,up*1.15+.02,(-side-sqrt(w))*high))*smoothstep(0.,.3,w); }
    spill+=s*(exp(-d*4.2)*clamp(up*3.4,0.,.62)+exp(-d*24.)*.42);
  }
  if(t<5){ // And on the outer side.
    vec4 b=uTier[t+1]; float d=me.y-r, up=b.z-vAt.y, s=seam(t,a); if(up>0.){ open*=1.-.55*exp(-d/(.10+up*.7))*min(1.,up*5.); shade*=smoothstep(up*.65,up*1.15+.02,(sqrt(max(me.y*me.y-across*across,0.))-side)*high); }
    spill+=s*(exp(-d*3.4)*clamp(up*3.4,0.,.62)+exp(-d*24.)*.42);
  }
  // A thin line is cut into the disc in the middle.
  if(t==0){ float d=(r-1.06-(stain-.5)*.012)/.013, k=exp(-d*d)*top; color*=1.-.55*k; n=normalize(n+vec3(vAt.x,0.,vAt.z)/max(r,.1)*d*k*.7); spill+=k*.10*uMore.z*COLD; }
  if(uMore.x>.5&&r<5.5) shade*=mix(1.,shadeAt(vAt,flatN),.92);
  vec2 c=(vAt.xz-uContact.xy)/uContact.z; float contact=uContact.w*exp(-dot(c,c)*1.25)*top; open*=1.-contact; shade*=1.-contact*.75;
  float lean=smoothstep(-8.,7.,side); // The light comes from one side, so the other side of the platform lies darker.
  float edge=vHow.x*(1.-smoothstep(1.,1.2,vHow.x)), wall=smoothstep(1.2,2.,vHow.x); color=mix(color,vec3(.30,.315,.35)*(.62+.8*mid.b),max(edge*.85,wall*.7));
  vec3 l=lit(color,n,v,mix(.74,.46,edge),shade*mix(.52,1.16,lean),open*mix(.62,1.02,lean));
  l+=color*uMore.y*vec3(1.,1.02,1.08)*exp(-r*r*.05)*max(n.y,0.)*open*.8;
  float grit=.55+.9*mid.b; l+=(color*2.6+.05)*spill*COLD*grit*1.35*(1.-contact*.6);
  l+=color*wave(r)*1.5*COLD;
  if(vHow.x>.01){
    // Light stands in the gap and climbs the wall: white at its foot, pale blue at the edge.
    float s=vHow.y<-.0001||edge>0.?(flatN.x*vAt.x+flatN.z*vAt.z<0.?(t>0?seam(t-1,a):0.):(t<5?seam(t,a):0.)):0.; if(t==0) s*=1.+uMore.z*.6;
    float other=flatN.x*vAt.x+flatN.z*vAt.z<0.?(t>0?uTier[t-1].z:me.z):(t<5?uTier[t+1].z:me.z), deep=clamp((me.z-vAt.y)/max(me.z-other,.06),0.,1.);
    s=s/(1.+.42*s); l+=COLD*s*(wall*mix(.50,1.30,deep*deep)*(.86+.28*mid.b)+edge*(.34+.40*fine.b));
  }
  // The platform has no border. It sinks into the mist, and from far above it is only guessed.
  float gone=max(smoothstep(6.2+uMore.w*1.6,11.4+uMore.w*1.3,r+(stain-.5)*2.4),t==5?(1.-smoothstep(.0,.15,dot(flatN,v)))*smoothstep(5.8,7.,r)*.9:0.), away=smoothstep(19.,44.,far)*.80; vec3 f=fogged(l,vAt); o=vec4(mix(f,airHere(),1.-(1.-gone)*(1.-away)),farness(vAt));
}`;
const FLAT_V = `out vec3 vAt; out vec2 vQ; ${FRAME} uniform vec4 uPlane; // height, half size, tilt towards the eye
void main(){ vQ=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*uPlane.y; vec2 to=normalize(uEye.xz+1e-4); vAt=vec3(vQ.x,uPlane.x-dot(vQ,to)*uPlane.z,vQ.y); gl_Position=uViewProj*vec4(vAt,1.); }`;
const HALO_F = `in vec3 vAt; in vec2 vQ; out vec4 o; ${FRAME} uniform float uMuch;
float arc(vec2 q,float mid,float half_,float r,float wide){ float a=atan(q.y,q.x)-mid; a=abs(a-2.*PI*floor(a/(2.*PI)+.5)); float l=length(q); return max(abs(l-r)-wide,(a-half_)*l); }
void main(){
  float t=1.62+uTime*.075, d=arc(vQ,t,1.36,1.50,.150); d=min(d,arc(vQ,t+3.12,1.33,1.40,.125)); float thin=arc(vQ,-t*1.7+1.,.62,1.72,.022);
  float body=1.-smoothstep(-.055,.045,d), line=(1.-smoothstep(-.02,.035,thin))*.5, haze=exp(-max(d,0.)*5.)*.22+exp(-max(d,0.)*1.2)*.07; haze*=1.-smoothstep(2.6,4.,length(vQ));
  float live=.94+.06*sin(uTime*.9+atan(vQ.y,vQ.x)*2.); vec3 c=vec3(.96,.985,1.04)*(body*2.3*live+line*.9)+vec3(.80,.87,1.)*haze; o=vec4(c,body*.96)*uMuch;
}`;
const MIST_F = `in vec3 vAt; in vec2 vQ; out vec4 o; ${FRAME}${AIR} uniform vec4 uMuch; // ceiling, ground
void main(){
  float r=length(vQ), t=uTime; vec2 to=normalize(uSun.xz+1e-4), q=vQ*.052; vec2 bend=(texture(uNoise,q*.7+t*.0016).rg-.5)*.16;
  float n=texture(uNoise,q+bend+vec2(t*.0042,-t*.0023)).r*.6+texture(uNoise,q*2.3-bend+vec2(-t*.0060,t*.0031)).g*.4, side=smoothstep(-9.,10.,dot(vQ,to));
  // The light of the ring lies on the mist under the ceiling. Low over the ground another bank lets the edge of the platform go.
  float roof=(exp(-r*r*.055)*.42+exp(-r*.20)*.20*side)*smoothstep(.34,.72,n)*(1.-smoothstep(11.,17.,r));
  float ground=smoothstep(8.8,11.5,r)*(1.-smoothstep(12.,17.,r))*smoothstep(.36,.70,n)*mix(.25,1.,side);
  o=vec4(vec3(.86,.92,1.03)*roof*uMuch.x+(airHere()*1.10+vec3(.10,.105,.12)*side)*ground*uMuch.y*.62,ground*uMuch.y*.62);
}`;
const NET_V = `layout(location=0) in vec2 aAt; out vec3 vAt; out vec2 vQ; ${FRAME} uniform float uFloor;
void main(){ vQ=aAt; vAt=vec3(cos(aAt.x)*${NET},uFloor+aAt.y,sin(aAt.x)*${NET}); gl_Position=uViewProj*vec4(vAt,1.); }`;
const NET_F = `in vec3 vAt; in vec2 vQ; out vec4 o; ${FRAME} uniform float uMuch;
void main(){
  float s=2.*PI*${NET}/96., y=vQ.y/(s*.866), x=vQ.x/(2.*PI)*96.; vec3 g=vec3(y,x+y*.5,x-y*.5), w=max(fwidth(g),1e-4), d=abs(fract(g-.5)-.5)/w; vec3 l=(1.-smoothstep(vec3(.2),vec3(1.25),d))*(1.-smoothstep(.22,.55,w));
  float line=max(l.x,max(l.y,l.z)), knot=l.x*l.y*l.z; vec3 n=vec3(cos(vQ.x),0.,sin(vQ.x)), v=normalize(uEye.xyz-vAt); float thick=min(1./max(abs(dot(n,v)),.16),5.);
  // Only patches of the net show at a time, and mostly where the eye looks along it.
  float a=vQ.x/(2.*PI), patch_=smoothstep(.40,.72,textureLod(uNoise,vec2(a+uTime*.004,vQ.y*.09-uTime*.010),2.).r*.6+textureLod(uNoise,vec2(a*2.-uTime*.006,vQ.y*.17),1.).g*.4);
  float run=fract(uTime/6.5)*(${NET_TOP}+1.8)-.6, b=vQ.y-run, scan=b>0.?exp(-b*b*90.):exp(b*1.6)*.6, ends=smoothstep(.15,.7,vQ.y)*(1.-smoothstep(${NET_TOP}-1.6,${NET_TOP},vQ.y)); scan+=exp(-b*b*300.)*.25;
  float k=(.006+patch_*.050)*(.35+thick*.36)+scan*.055, film=(.0035+.006*patch_+scan*.012)*thick;
  o=vec4(vec3(.88,.95,1.05)*((line*.62+knot*1.5)*k+film)*ends*uMuch,0.);
}`;
const DOT_V = `out float vMuch; ${FRAME} uniform vec4 uGrid; uniform ivec3 uMany;
void main(){
  ivec3 i=ivec3(gl_VertexID%uMany.x,(gl_VertexID/uMany.x)%uMany.y,gl_VertexID/(uMany.x*uMany.y)); vec3 g=vec3(i-uMany/2); g.y+=floor(uGrid.x/uGrid.y); vec3 at=g*uGrid.y; float id=hash_(g);
  at+=vec3(sin(uTime*.13+id*40.),sin(uTime*.17+id*70.),cos(uTime*.11+id*90.))*.05*uGrid.y*step(.8,id); gl_Position=uViewProj*vec4(at,1.); float d=distance(at,uEye.xyz);
  float r=length(at.xz); vMuch=uGrid.z*smoothstep(3.,8.,d)*(1.-smoothstep(16.,26.,d))*smoothstep(2.2,3.6,r)*(1.-smoothstep(9.,12.,r))*(.35+.65*id*id)*(.75+.25*sin(uTime*(.5+id)+id*50.)); if(id>.965) vMuch*=2.4;
  gl_PointSize=uScreen.w*(id>.965?3.2:1.9)*clamp(14./max(d,1.),.7,1.6); if(vMuch<.004) gl_Position=vec4(2.,2.,2.,1.);
}`.replace('void main', 'float hash_(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }\nvoid main');
const DOT_F = 'in float vMuch; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; o=vec4(vec3(.92,.96,1.05)*vMuch*(1.-smoothstep(.35,1.,d)),0.); }';
const WORD_V = `layout(location=0) in vec4 aPlace; layout(location=1) in vec4 aWord; out vec2 vUv; flat out vec4 vWord; out float vMuch; ${FRAME} uniform vec2 uFade;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); float a=aPlace.x+sin(uTime*.05+aWord.w*6.)*.035+(aWord.w-.5)*uTime*.0022, wide=(aWord.y+2.)/14.*512./56.*aPlace.w;
  vec3 out_=vec3(cos(a),0.,sin(a)), side=vec3(-out_.z,0.,out_.x), mid=out_*aPlace.y+vec3(0.,aPlace.z+sin(uTime*.11+aWord.w*20.)*.10,0.);
  vec3 at=mid+side*(c.x-.5)*wide+vec3(0.,(.5-c.y)*aPlace.w,0.); vec3 to=normalize(uEye.xyz-mid); float face=smoothstep(.12,.45,-dot(to,out_));
  vUv=c; vWord=aWord; vMuch=face*mix(uFade.x,uFade.y,step(aPlace.z,-100.))*(.55+.45*sin(uTime*.16+aWord.w*31.)); gl_Position=vMuch>.003?uViewProj*vec4(at,1.):vec4(2.,2.,2.,1.);
}`;
const WORD_F = `in vec2 vUv; flat in vec4 vWord; in float vMuch; out vec4 o; ${FRAME}${AIR} uniform sampler2D uWords;
void main(){
  float n=vWord.y+2., soft=vWord.z; vec2 uv=vec2(vUv.x*n/14.,(vWord.x+vUv.y)*56./512.), e=vec2(exp2(soft)/512.); float s=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=textureLod(uWords,uv+vec2(x,y)*e*.85,soft).r*(x==0?2.:1.)*(y==0?2.:1.);
  // Now and then one letter fails for a moment.
  float letter=floor(vUv.x*n), beat=floor(uTime*7.), slow=floor(uTime*.45), odd=step(.975,hash1(letter*3.7+vWord.w*91.+slow*1.9)), off=odd*step(.45,hash1(beat+letter));
  vec2 b=smoothstep(vec2(0.),vec2(.07,.16),vUv)*smoothstep(vec2(0.),vec2(.07,.16),1.-vUv); o=vec4(vec3(.90,.94,1.03)*s/16.*b.x*b.y*vMuch*(1.-off*.75),0.);
}`;

/** One mesh for all tiers: angle, radius, height below the top, how much the edge is worn; then the normal (out, up), the tier, and 0 on top, 1 on the edge, 2 on the wall. */
function platform(gl, around) {
  const shape = [], side = [], index = [], gap = 0.010, deep = 1.5;
  TIERS.forEach(([from, to], t) => {
    const b = t === 0 || t === 5 ? 0.030 : 0.017, rows = [], a = from + gap, z = to - gap, s = Math.SQRT1_2, outer = t === 5;
    if (t) rows.push([[a, -deep, 1, -1, 0, 2], [a, -b, 1, -1, 0, 2]], [[a, -b, 1, -s * 1.3, s * 0.7, 1], [a + b * 0.35, -b * 0.35, 1, -s, s, 1], [a + b, 0, 1, -0.25, 0.97, 1], [a + b * 1.7, 0, 0.5, 0, 1, 0]]);
    // The last tier bends down behind its edge, like the back of a hill. So seen from the side it ends in a soft line.
    const fall = (r) => (outer ? -0.052 * Math.max(0, r - 6.5) ** 2 : 0), slope = (r) => (outer ? 0.104 * Math.max(0, r - 6.5) : 0), first = t ? a + b * 1.7 : 0, last = outer ? z : z - b * 1.7, steps = outer ? 22 : t ? 3 : 6, top = [];
    for (let i = 0; i <= steps; i++) { const r = mix(first, last, i / steps), k = slope(r), l = Math.hypot(k, 1); top.push([r, fall(r), (i === 0 && t) || (i === steps && !outer) ? 0.5 : 0, k / l, 1 / l, 0]); } rows.push(top);
    if (!outer) rows.push([[z - b * 1.7, 0, 0.5, 0, 1, 0], [z - b, 0, 1, 0.25, 0.97, 1], [z - b * 0.35, -b * 0.35, 1, s, s, 1], [z, -b, 1, s * 1.3, s * 0.7, 1]], [[z, -b, 1, 1, 0, 2], [z + gap * 4, -deep, 1, 1, 0, 2]]); // The foot reaches under the next tier, so nobody looks through the gap.
    for (const row of rows) {
      const start = shape.length / 4; for (const [r, y, worn, nr, ny, kind] of row) for (let i = 0; i <= around; i++) { shape.push(i / around * TAU, r, y, worn); side.push(nr, ny, t, kind); }
      for (let j = 0; j + 1 < row.length; j++) for (let i = 0; i < around; i++) { const p = start + j * (around + 1) + i, q = p + around + 1; index.push(p, q, p + 1, p + 1, q, q + 1); }
    }
  });
  return mesh(gl, [[0, 4, new Float32Array(shape)], [1, 4, new Float32Array(side)]], new Uint32Array(index));
}
/** The words, each in its own row, letter by letter in cells of the same width. */
function letters(gl, paper) {
  const c = paper ? paper(512, 512) : new OffscreenCanvas(512, 512), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 36px ui-monospace, Menlo, Consolas, monospace';
  WORDS.forEach((w, row) => [...w].forEach((x, i) => g.fillText(x, (i + 1.5) * 512 / 14, row * 56 + 29)));
  const t = texture(gl, 512, 512, { mip: true, data: new Uint8Array(g.getImageData(0, 0, 512, 512).data.buffer) }); t.mips(); return t;
}

/** How high the round disc stands over the floor. It breathes a little. */
export const disc = (time) => { const [, , high, move, speed, start] = TIERS[0]; return high + move * Math.sin(time * speed + start) + 0.4 * move * Math.sin(time * speed * 1.7 + start * 2.3); };
/** How much his waking lights the disc: it swells in a second and stays a little brighter. */
const woken = ({ wake, time }) => { if (!wake?.[1]) return 0; const t = time - wake[0]; return smooth(0, 0.7, t) * (1 - 0.55 * smooth(1.6, 4.5, t)); };
export default function room({ gl, small, places, paper }) {
  const stone = program(gl, STONE_V, STONE_F, 'room stone'), halo = program(gl, FLAT_V, HALO_F, 'room halo'), mist = program(gl, FLAT_V, MIST_F, 'room mist'), net = program(gl, NET_V, NET_F, 'room net'), dots = program(gl, DOT_V, DOT_F, 'room dots'), words = program(gl, WORD_V, WORD_F, 'room words');
  const floor = places.floor, tiers = platform(gl, small ? 128 : 256), none = gl.createVertexArray(), sheet = letters(gl, paper), chance = dice(41);
  const ring = [], across = small ? 48 : 96; for (let i = 0; i < across; i++) { const a = i / across * TAU, b = (i + 1) / across * TAU; ring.push(a, 0, b, 0, a, NET_TOP, a, NET_TOP, b, 0, b, NET_TOP); } const tube = mesh(gl, [[0, 2, new Float32Array(ring)]]);
  // Angle, distance from the axis, height, size; then the word, its length, how soft it is, and a number of its own.
  const spots = [], how = [], hang = (a, r, y, size, soft) => { const w = spots.length / 4 * 4 % WORDS.length; spots.push(a, r, y, size); how.push(w, WORDS[w].length, soft, chance()); };
  const inRoom = small ? 18 : 30, inGray = small ? 12 : 22;
  for (let i = 0; i < inRoom; i++) hang((i + chance() * 0.6) / inRoom * TAU * 3, 5.6 + chance() * 5.5, floor + 1.5 + ((i * 0.618) % 1) * 4.6, 0.42 + chance() * 0.42, 2.2 + chance() * 1.7);
  for (let i = 0; i < inGray; i++) hang(-Math.PI / 2 + ((i * 0.618) % 1 - 0.5) * 2.5, 5.5 + chance() * 6, -51 - (i + chance()) / inGray * 31, 0.5 + chance() * 0.5, 1.8 + chance() * 1.7);
  const signs = mesh(gl, [[0, 4, new Float32Array(spots), { each: 1 }], [1, 4, new Float32Array(how), { each: 1 }]]), many = small ? [13, 9, 11] : [17, 13, 15];
  const tierNow = new Float32Array(24), seamNow = new Float32Array(20), pulseNow = new Float32Array(4);
  const gray = (p) => smooth(0.238, 0.27, p) * (1 - smooth(0.42, 0.455, p)), quad = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  function now(f) {
    const age = f.pulse ? f.time - f.pulse[0] : -1, on = age >= 0 && age < PULSE, front = on ? age * 8.5 : -9, much = on ? (f.pulse[1] ?? 1) * (1 - smooth(0.7, PULSE, age)) * smooth(0, 0.08, age) : 0;
    TIERS.forEach(([from, to, high, move, speed, start], i) => { const d = ((i === 5 ? 6 : (from + to) / 2) - front) / 1.1; tierNow.set([from, to, floor + high + move * Math.sin(f.time * speed + start) + 0.4 * move * Math.sin(f.time * speed * 1.7 + start * 2.3) + 0.085 * much * Math.exp(-d * d), 0], i * 4); });
    SEAMS.forEach(([strong, a, va, b, vb, base], i) => seamNow.set([a + va * f.time, b + vb * f.time, strong * (0.88 + 0.12 * Math.sin(f.time * 0.7 + i * 2)) * (i ? 1 : 1 + 0.5 * woken(f)), base], i * 4));
    pulseNow.set([front, much, smooth(0.60, 0.72, f.p) * 0.6 + 0.4, 0]);
  }
  return {
    visible: ({ p }) => p > 0.595 || (p > 0.238 && p < 0.455),
    step: now,
    draw(f) {
      if (f.p < 0.595) return; const at = stone.use(), [sx, sz] = f.spot ?? [0, 0], lift = clamp(f.lift ?? 0.2, 0, 0.6) / 0.6, stage = smooth(0.70, 0.80, f.p), away = 0.35 + lift * 0.5;
      gl.uniform4fv(at.uTier, tierNow); gl.uniform4fv(at.uSeam, seamNow); gl.uniform4fv(at.uPulse, pulseNow);
      gl.uniform4f(at.uContact, sx - f.sun[0] * away, sz - f.sun[2] * away, mix(0.80, 1.25, lift), mix(0.80, 0.42, lift) * stage); gl.uniform4f(at.uMore, f.shadowView ? 1 : 0, smooth(0.80, 0.87, f.p) * 0.55, woken(f), smooth(0.715, 0.75, f.p)); tiers.draw();
    },
    glow(f) {
      const { p } = f, g = gray(p), r = smooth(0.75, 0.84, p), over = smooth(0.818, 0.862, p); let at;
      if (p > 0.66) { at = mist.use(); gl.uniform4f(at.uPlane, floor + 0.25, 17, 0, 0); gl.uniform4f(at.uMuch, 0, smooth(0.66, 0.80, p), 0, 0); quad(); if (over > 0) { gl.uniform4f(at.uPlane, floor + HALO + 0.25, 17, 0, 0); gl.uniform4f(at.uMuch, over, 0, 0, 0); quad(); } }
      if (g > 0 || r > 0) {
        at = words.use(); sheet.bind(4); gl.uniform1i(at.uWords, 4); gl.uniform2f(at.uFade, g * 0.16, r * 0.24); signs.copies(spots.length / 4, gl.TRIANGLE_STRIP, 4);
        at = dots.use(); gl.uniform4f(at.uGrid, r > 0 ? floor + 4 : f.to[1], 1.35, g * 0.55 + r * 0.60, 0); gl.uniform3i(at.uMany, ...many); gl.bindVertexArray(none); gl.drawArrays(gl.POINTS, 0, many[0] * many[1] * many[2]);
      }
      if (over > 0) { at = halo.use(); gl.uniform4f(at.uPlane, floor + HALO + (1 - over) * 1.3, 4, -0.10, 0); gl.uniform1f(at.uMuch, over); quad(); }
      if (r > 0) { at = net.use(); gl.uniform1f(at.uFloor, floor + 0.2); gl.uniform1f(at.uMuch, r); tube.draw(); }
    },
    free() { [stone, halo, mist, net, dots, words].forEach((x) => x.free()); [tiers, tube, signs].forEach((x) => x.free()); sheet.free(); gl.deleteVertexArray(none); },
  };
}
