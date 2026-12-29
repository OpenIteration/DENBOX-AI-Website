// The textures of the world. They are not files: the graphics card works them out once at the start. All of them repeat without a seam.
import { FULL, program, target } from './gl.mjs';

const NOISE = `
in vec2 vAt; out vec4 o; uniform float uKind;
vec2 h2(vec2 p,float s){ p=fract(p*vec2(.1031,.1030)+s*.0131); p+=dot(p,p.yx+33.33); return fract((p.xx+p.yx)*p.xy)*2.-1.; }
float h1(vec2 p,float s){ return h2(p,s).x*.5+.5; }
float gn(vec2 p,float per,float s){ vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); 
  #define G(a) dot(h2(mod(i+a,per)+.37,s),f-a)
  return mix(mix(G(vec2(0,0)),G(vec2(1,0)),u.x),mix(G(vec2(0,1)),G(vec2(1,1)),u.x),u.y); }
float fbm(vec2 p,float per,int n,float s){ float a=.5,t=0.; for(int i=0;i<n;i++){ t+=a*gn(p*per,per,s+float(i)*7.); per*=2.; a*=.5; } return t; }
float ridged(vec2 p,float per,int n,float s){ float a=.5,t=0.,w=1.; for(int i=0;i<n;i++){ float r=1.-abs(gn(p*per,per,s+float(i)*5.))*2.; r*=r*w; w=clamp(r*1.6,0.,1.); t+=a*r; per*=2.; a*=.5; } return t; }
/** Cells: the distance to the nearest border and a number of the cell. */
vec3 cells(vec2 p,float per,float s){ vec2 q=p*per,i=floor(q),f=q-i; float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per); vec2 r=g+h2(c+.17,s)*.42+.5-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=h1(c+.71,s+3.); } else if(d<b) b=d; } return vec3(sqrt(b)-sqrt(a),id,sqrt(a)); }
float snow(vec2 p){ vec2 w=vec2(fbm(p,4.,3,11.),fbm(p,4.,3,29.))*.10; float h=ridged(p+w,4.,6,3.)*.34+fbm(p+w,8.,6,17.)*.42; vec3 c=cells(p+w*.8,11.,5.); vec3 d=cells(p-w*.6,31.,8.); h+=smoothstep(.42,.05,c.z)*step(.66,c.y)*.20+smoothstep(.4,.05,d.z)*step(.55,d.y)*.09; h+=fbm(p,64.,3,41.)*.13; return h; }
float stone(vec2 p){ vec2 w=vec2(fbm(p,5.,4,13.),fbm(p,5.,4,31.))*.13; float h=fbm(p+w,4.,7,7.)*.5; float c=cells(p+w,5.,2.).x; h-=smoothstep(.045,.0,c)*.16*smoothstep(-.12,.2,fbm(p,3.,3,61.)); vec3 q=cells(p+w*.3,26.,9.); h-=smoothstep(.34,.06,q.z)*step(.72,q.y)*.13; h-=smoothstep(.10,.34,fbm(p+w,9.,4,23.))*.12; h+=fbm(p,72.,3,43.)*.12; return h; }
void main(){
  if(uKind<.5){ o=vec4(fbm(vAt,4.,6,1.),fbm(vAt,4.,6,2.),fbm(vAt,8.,5,3.),ridged(vAt,4.,5,4.)-.5)*vec4(1.35,1.35,1.35,1.)+.5; return; }
  float e=1./1024.; 
  #define H(a) (uKind<1.5?snow(a):stone(a))
  float h=H(vAt),x=H(vAt+vec2(e,0.)),y=H(vAt+vec2(0.,e)); vec2 s=vec2(x-h,y-h)*(uKind<1.5?26.:30.);
  float c=uKind<1.5?cells(vAt,17.,5.).y:smoothstep(.05,.0,cells(vAt+vec2(fbm(vAt,5.,4,13.),fbm(vAt,5.,4,31.))*.13,5.,2.).x);
  o=vec4(clamp(s,-1.,1.)*.5+.5,h+.5,c);
}`;
export function surfaces(gl, small) {
  const p = program(gl, FULL, NOISE, 'surface'), none = gl.createVertexArray(), sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  return [[256, 0], [small ? 512 : 1024, 1], [small ? 512 : 1024, 2]].map(([size, kind]) => {
    const t = target(gl, size, size, { mip: true, wrap: true }), at = p.use(); t.use(); gl.uniform1f(at.uKind, kind); gl.bindVertexArray(none); gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, 0, 3); t.color.mips();
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, small ? 2 : 8); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return t.color;
  });
}
