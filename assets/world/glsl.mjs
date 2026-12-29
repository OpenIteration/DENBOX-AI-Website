// Text that several shaders share: the numbers of the moment, the air, the light, and how a surface gets its grain.
export const FRAME = `
layout(std140) uniform Frame {
  mat4 uViewProj, uView, uInvViewProj, uShadowProj;
  vec4 uEye;      // where the camera is, and the seconds since the start
  vec4 uSun;      // direction towards the light, and its strength
  vec4 uScreen;   // width and height in pixels, place on the way (0 to 1), pixels per CSS pixel
  vec4 uFog;      // density, distance at which it begins, mist in front of the lens, 0 mountains to 1 below
  vec4 uAirA;     // color of the air at the top left
  vec4 uAirB;     // color of the air at the bottom
  vec4 uAirC;     // color of the light corner at the top right
  vec4 uPointer;  // pointer -1 to 1 across and up, its strength, speed
  vec4 uMoment;   // release, crystals, rings, stage
};
uniform sampler2D uNoise, uSnow, uStone, uShade;
#define uTime uEye.w
#define PI 3.14159265
`;
export const AIR = `
float hash1(float n){ return fract(sin(n*127.1)*43758.5453); }
/** The color of the air at a place of the picture (0 to 1, from the bottom left). Fog fades into the same color, so nothing has an edge against it. */
vec3 air(vec2 at){
  float low=smoothstep(.0,.95,at.y), light=smoothstep(.45,1.55,at.x*.95+at.y*.75);
  vec3 c=mix(uAirB.rgb,uAirA.rgb,low); c=mix(c,uAirC.rgb,light*light);
  vec2 q=vec2(at.x*uScreen.x/uScreen.y,at.y);
  float n=texture(uNoise,q*.11+vec2(uTime*.0021,-uTime*.0013)).r*.6+texture(uNoise,q*.23-vec2(uTime*.0032,uTime*.0011)).g*.4;
  return c*(1.+(n-.5)*.34*uFog.w+(n-.5)*.10);
}
vec3 airHere(){ return air(gl_FragCoord.xy/uScreen.xy); }
/** Fog between the camera and a place in the world. */
vec3 fogged(vec3 color, vec3 at){
  float d=max(0.,distance(at,uEye.xyz)-uFog.y); float f=1.-exp(-d*uFog.x-d*d*uFog.x*uFog.x*.6);
  return mix(color,airHere(),f);
}
`;
export const LIGHT = `
/** The light from high on the right, the sky and the ground. color: linear. shade: 0 in the shadow. open: 0 in a corner, 1 in the open. */
vec3 lit(vec3 color, vec3 n, vec3 v, float rough, float shade, float open){
  vec3 l=uSun.xyz, h=normalize(l+v); float d=max(dot(n,l),0.), nh=max(dot(n,h),0.), nv=max(dot(n,v),0.);
  float e=exp2(10.*(1.-rough)+1.), s=pow(nh,e)*(e+8.)*.04*mix(.04,.5,pow(1.-max(dot(h,v),0.),5.));
  vec3 key=vec3(1.05,1.03,1.0)*uSun.w*d*shade, up=mix(vec3(.105,.112,.15),vec3(.40,.415,.475),n.y*.5+.5);
  vec3 rim=vec3(.42,.44,.52)*pow(1.-nv,4.)*(.35+.65*(n.y*.5+.5))*(1.-rough*.6);
  return color*(key+up*open)+(key*s+rim*open*.35);
}
float shadeAt(vec3 at, vec3 n){
  vec4 q=uShadowProj*vec4(at+n*.05,1.); vec3 s=q.xyz/q.w*.5+.5; if(any(lessThan(s.xy,vec2(.004)))||any(greaterThan(s.xy,vec2(.996)))||s.z>1.) return 1.;
  vec2 one=1./vec2(textureSize(uShade,0)); float a=hash1(dot(gl_FragCoord.xy,vec2(.0671,.1583)))*6.283, sum=0.;
  for(int i=0;i<10;i++){ float r=sqrt(float(i)+.5)*.95, t=a+float(i)*2.39996; float z=texture(uShade,s.xy+vec2(cos(t),sin(t))*r*one*1.5).r; sum+=smoothstep(-.0035,.0,z-s.z+.0012); }
  return sum/10.;
}
`;
export const GRAIN = `
/** A surface with grain from three sides. Gives back the bent normal and the height (0 to 1). tex: rg are the slopes, b the height, a the cracks or stones. */
vec4 grain(sampler2D tex, vec3 at, inout vec3 n, float size, float depth){
  vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; vec3 q=at*size;
  vec4 a=texture(tex,q.zy), b=texture(tex,q.xz), c=texture(tex,q.xy); vec2 sa=(a.rg-.5)*2., sb=(b.rg-.5)*2., sc=(c.rg-.5)*2.;
  vec3 bend=vec3(0.,sa.y,sa.x)*w.x+vec3(sb.x,0.,sb.y)*w.y+vec3(sc.x,sc.y,0.)*w.z; n=normalize(n-bend*depth); return a*w.x+b*w.y+c*w.z;
}
`;
/** A program that draws solid things writes how far they are into alpha. Everything see-through leaves alpha alone. */
export const DEPTH = 'float farness(vec3 at){ return distance(at,uEye.xyz); }\n';
export const ALL = FRAME + AIR + LIGHT + GRAIN + DEPTH;
