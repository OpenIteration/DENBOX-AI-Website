// Flakes at several depths, driven by the wind, and long soft sheets of blown snow over the ground.
import { dice, mesh, program } from './gl.mjs';
import { ALL, FRAME } from './glsl.mjs';

const FLAKES = `${FRAME} layout(location=0) in vec4 aSeed; out float vSoft; uniform float uHigh;
void main(){
  // Each flake lives in a box that travels with the camera and repeats without an end.
  vec3 box=vec3(46.,24.,40.), wind=vec3(-1.55,-.52,.36)*(0.65+aSeed.w*.8); float t=uTime;
  vec3 p=aSeed.xyz*box+wind*t+vec3(sin(t*.8+aSeed.w*40.),cos(t*.6+aSeed.x*31.)*.6,sin(t*.5+aSeed.y*23.))*.45; vec3 middle=uEye.xyz-uView[2].xyz*0.; vec3 ahead=-vec3(uView[0].z,uView[1].z,uView[2].z);
  middle+=ahead*19.; p=middle+mod(p-middle+box*.5,box)-box*.5; vec4 q=uViewProj*vec4(p,1.); float d=max(q.w,.2);
  float size=(.020+.030*aSeed.w*aSeed.w)*uHigh/d; vSoft=smoothstep(.5,2.6,d)*(1.-smoothstep(26.,38.,d))*min(1.,size*size/2.6)*(1.-uFog.z)*(1.-smoothstep(.15,.6,uFog.w)); size=clamp(size,1.6,uHigh*.022); if(d<4.) vSoft*=.45; gl_PointSize=size; gl_Position=q; if(vSoft<.004) gl_Position=vec4(2.,2.,2.,1.); }`;
const FLAKE = `in float vSoft; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float a=exp(-dot(q,q)*3.2)*vSoft*.85; o=vec4(vec3(.86,.89,.98)*a,a*.6); }`;
const SHEET = `${FRAME} layout(location=0) in vec2 aAt; layout(location=1) in vec4 aPlace; layout(location=2) in vec4 aSize; out vec2 vAt; out vec4 vHow;
void main(){ vec3 right=vec3(uView[0].x,uView[1].x,uView[2].x); vec3 c=aPlace.xyz; float t=fract(uTime*aSize.w+aPlace.w); c.x+=(.5-t)*aSize.z; vec3 p=c+right*aAt.x*aSize.x+vec3(0.,1.,0.)*aAt.y*aSize.y; vAt=aAt; vHow=vec4(sin(t*3.14159),aPlace.w,distance(p,uEye.xyz),aSize.x/aSize.y); gl_Position=uViewProj*vec4(p,1.); }`;
const SHEETS = `${ALL} in vec2 vAt; in vec4 vHow; out vec4 o;
void main(){ vec2 q=vec2(vAt.x*vHow.w*.10+vHow.y*7.3,vAt.y*.17+vHow.y*3.1); float a=texture(uNoise,q+vec2(uTime*.018,uTime*.003)).r, b=texture(uNoise,q*2.7+vec2(uTime*.035,-uTime*.004)).g;
  float k=smoothstep(.40,.86,a*.62+b*.48)*smoothstep(1.,.25,abs(vAt.y))*smoothstep(1.,.45,abs(vAt.x))*vHow.x*.55*(1.-uFog.z); vec3 c=mix(airHere(),vec3(.62,.64,.71),.42); o=vec4(c*k,k); }`;
export default function snow({ gl, small }) {
  const next = dice(7), n = small ? 700 : 2200, seeds = Float32Array.from({ length: n * 4 }, next), points = mesh(gl, [[0, 4, seeds]]), flake = program(gl, FLAKES, FLAKE, 'flakes'), veil = program(gl, SHEET, SHEETS, 'veils');
  // Middle, phase; half width, half height, way of travel, speed.
  const list = [[-6, -0.5, 7, 0], [8, -1.2, 4, 0.4], [-14, -3, -10, 0.7], [16, -3, -14, 0.2], [2, -4, -22, 0.55], [-28, -4, -38, 0.9], [30, -3, -44, 0.3], [0, -2, -60, 0.65], [-40, 0, -84, 0.1], [44, 0, -86, 0.5]], how = [[9, 1.5, 9, 0.034], [8, 1.3, 9, 0.041], [15, 2.4, 14, 0.026], [14, 2.6, 14, 0.030], [22, 3.4, 18, 0.020], [30, 5, 24, 0.016], [30, 5, 24, 0.018], [48, 6, 30, 0.013], [56, 9, 40, 0.010], [56, 9, 40, 0.012]];
  const sheets = mesh(gl, [[0, 2, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])], [1, 4, new Float32Array(list.flat()), { each: 1 }], [2, 4, new Float32Array(how.flat()), { each: 1 }]]);
  return { visible: (f) => f.moments.below < 0.6, glow(f) { veil.use(); sheets.copies(list.length, gl.TRIANGLE_STRIP); const at = flake.use(); gl.uniform1f(at.uHigh, f.h / Math.tan(f.fov / 2) * 0.5); points.draw(gl.POINTS); }, free() { points.free(); sheets.free(); flake.free(); veil.free(); } };
}
