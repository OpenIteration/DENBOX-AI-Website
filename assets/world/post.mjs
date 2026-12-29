// The last steps of every picture: the glow of bright places, the mist in front of the lens, the short break at the crest of a change, and the grain of the film.
import { FULL, program, target } from './gl.mjs';
import { AIR, FRAME } from './glsl.mjs';

const MIST = `in vec2 vAt; out vec4 o; ${FRAME}${AIR}
void main(){
  float m=uFog.z; if(m<.002) discard; vec2 q=vec2(vAt.x*uScreen.x/uScreen.y,vAt.y); float t=uTime*.012;
  vec2 bend=vec2(texture(uNoise,q*.31+vec2(t*.6,-t*.2)).r,texture(uNoise,q*.31+vec2(-t*.3,t*.5)+.4).g)-.5;
  float big=texture(uNoise,q*.16+bend*.12+vec2(t*.9,m*.10)).r, mid=texture(uNoise,q*.42+bend*.20+vec2(t*1.6,m*.22)).g, fine=texture(uNoise,q*1.3+bend*.3+vec2(t*2.4,m*.4)).b;
  float body=big*.55+mid*.32+fine*.16;
  // The bank comes up from below on the left, and it tears first at the top right.
  float edge=vAt.y*.85+vAt.x*.22-.10, cover=smoothstep(edge-.02,edge+.52,m*1.75-.42+(body-.5)*1.15);
  vec3 c=air(vAt)*(1.02+(body-.5)*.62*(1.-smoothstep(.75,1.,m)*.55));
  o=vec4(c,cover);
}`;
const DOWN = `in vec2 vAt; out vec4 o; uniform sampler2D uFrom; uniform float uFirst;
vec3 t(vec2 a){ return min(texture(uFrom,a).rgb,vec3(14.)); }
void main(){ vec2 e=1./vec2(textureSize(uFrom,0));
  vec3 a=t(vAt+e*vec2(-1,-1)),b=t(vAt+e*vec2(1,-1)),c=t(vAt+e*vec2(-1,1)),d=t(vAt+e*vec2(1,1)),m=t(vAt);
  vec3 r=(a+b+c+d)*.125+(t(vAt+e*vec2(-2,0))+t(vAt+e*vec2(2,0))+t(vAt+e*vec2(0,-2))+t(vAt+e*vec2(0,2)))*.0625+m*.25;
  if(uFirst>.5){ float l=max(r.r,max(r.g,r.b)),k=clamp(l-.78,0.,.44); k=k*k/1.78; r*=max(k,l-1.)/max(l,1e-4); }
  o=vec4(r,1.); }`;
const UP = `in vec2 vAt; out vec4 o; uniform sampler2D uFrom; uniform float uSize;
void main(){ vec2 e=uSize/vec2(textureSize(uFrom,0)); vec3 r=texture(uFrom,vAt).rgb*4.;
  r+=(texture(uFrom,vAt+vec2(e.x,0.)).rgb+texture(uFrom,vAt-vec2(e.x,0.)).rgb+texture(uFrom,vAt+vec2(0.,e.y)).rgb+texture(uFrom,vAt-vec2(0.,e.y)).rgb)*2.;
  r+=texture(uFrom,vAt+e).rgb+texture(uFrom,vAt-e).rgb+texture(uFrom,vAt+vec2(e.x,-e.y)).rgb+texture(uFrom,vAt+vec2(-e.x,e.y)).rgb; o=vec4(r/16.,1.); }`;
const LAST = `in vec2 vAt; out vec4 o; ${FRAME}${AIR} uniform sampler2D uPicture, uGlow; uniform vec4 uSplit; uniform vec4 uVeil[6]; uniform vec4 uVeilHow[6];
vec3 pic(vec2 a){ return texture(uPicture,a).rgb; }
void main(){
  vec2 at=vAt; float s=uSplit.x; vec3 c;
  if(s>.003){
    // A few flat patches slip sideways. They change ten times a second, and only while the picture breaks.
    float beat=floor(uTime*9.), row=floor(at.y*26.+hash1(beat)*9.), cell=floor(at.x*7.+hash1(row+beat*3.)*5.); float on=step(1.-.20*s,hash1(row*3.1+cell*7.7+beat*1.3));
    float slip=(hash1(row+cell*2.3+beat)-.5)*.08*on*s; vec2 bend=(texture(uNoise,vec2(at.x*.5,at.y*1.7)+uTime*.02).rg-.5)*vec2(.055,.012)*s; at+=vec2(slip,0.)+bend;
    vec2 away=(at-.5)*vec2(1.,.35)*.010*s+vec2(slip*.07,0.); c=vec3(pic(at+away).r,pic(at).g,pic(at-away).b);
  } else c=pic(at);
  c+=texture(uGlow,at).rgb*uSplit.y;
  // The letters stand on slightly darker air.
  vec2 px=vec2(vAt.x*uScreen.x,(1.-vAt.y)*uScreen.y)/uScreen.w; for(int i=0;i<6;i++){ vec4 b=uVeil[i]; if(uVeilHow[i].x<.004) continue; vec2 q=abs(px-b.xy)/(b.zw+uVeilHow[i].y); float r=pow(q.x*q.x*q.x+q.y*q.y*q.y+1e-6,.3333), k=(1.-smoothstep(.26,1.,r))*uVeilHow[i].x, l=dot(c,vec3(.3,.5,.2)); c*=pow(min(.66,uVeilHow[i].z*1.06/(l+.06))*vec3(.98,.99,1.05),vec3(k)); }
  vec2 m=vAt-.5; c*=1.-dot(m,m)*.34;
  c=mix(c,1.-exp(-(c-.62)/.42)*.38-.0,step(.62,c)); 
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime*7.)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*uSplit.z; o=vec4(c,1.);
}`;

export function lastSteps(gl) {
  const mist = program(gl, FULL, MIST, 'mist'), down = program(gl, FULL, DOWN, 'down'), up = program(gl, FULL, UP, 'up'), last = program(gl, FULL, LAST, 'last'), none = gl.createVertexArray(); let glow = [];
  const full = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  return {
    size(w, h, small) { glow.forEach((t) => t.free()); glow = []; for (let i = 1; i <= (small ? 5 : 6); i++) glow.push(target(gl, Math.max(2, w >> i), Math.max(2, h >> i), { kind: 'half' })); },
    /** Drawn into the open picture, over everything. */
    mist() { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); mist.use(); full(); gl.disable(gl.BLEND); },
    finish(picture, frame, screen) {
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); let at = down.use(); gl.uniform1i(at.uFrom, 4);
      glow.forEach((t, i) => { (i ? glow[i - 1].color : picture).bind(4); t.use(); gl.uniform1f(at.uFirst, i ? 0 : 1); full(); });
      at = up.use(); gl.uniform1i(at.uFrom, 4); gl.uniform1f(at.uSize, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = glow.length - 1; i; i--) { glow[i].color.bind(4); glow[i - 1].use(); full(); } gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, screen); gl.viewport(0, 0, picture.w, picture.h); at = last.use(); picture.bind(4); glow[0].color.bind(5); gl.uniform1i(at.uPicture, 4); gl.uniform1i(at.uGlow, 5); gl.uniform4f(at.uSplit, frame.moments.split, 0.34 / Math.sqrt(glow.length), frame.still ? 0 : 0.022, 0);
      const v = new Float32Array(24), h = new Float32Array(24); (frame.veils ?? []).slice(0, 6).forEach((b, i) => { v.set([b.x, b.y, b.w, b.h], i * 4); h.set([b.much, b.soft, b.most, 0], i * 4); }); gl.uniform4fv(at.uVeil, v); gl.uniform4fv(at.uVeilHow, h); full();
    },
    free() { glow.forEach((t) => t.free()); [mist, down, up, last].forEach((p) => p.free()); },
  };
}
