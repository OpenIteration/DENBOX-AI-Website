// The snow and the mountains: one sheet of points, close together near the camera and far apart at the horizon. Heights, shadows and hollows are worked out once.
import { DOOR } from './dome.mjs';
import { clamp, mesh, mix, program, smooth, unit } from './gl.mjs';
import { ALL, FRAME } from './glsl.mjs';
import { crests, sum } from './noise.mjs';

const bell = (x, z, cx, cz, w, d) => Math.exp(-(((x - cx) / w) ** 2) - ((z - cz) / d) ** 2);
/** The height of the ground at a place. The dome stands at 0, 0 on a crest of height 0. */
export function height(x, z) {
  const wx = x + sum(x * 0.05, z * 0.05, 2) * 5, wz = z + sum(x * 0.05 + 40, z * 0.05, 2) * 5, r = Math.hypot(x, z);
  const far = smooth(-22, -75, z), middle = 1 - far;
  let h = -8 + sum(wx * 0.045, wz * 0.045, 3) * 3.4;
  // The crest under the dome falls off to the left front, to the valley behind, and more gently to the right.
  h += 8.4 * Math.exp(-(((x - 0.5) / 21) ** 2) - ((z - 0.5) / (z > 0 ? 15.5 : 9.5)) ** 2) * (1 + 0.10 * sum(wx * 0.16, wz * 0.16, 3));
  // Rolling ridges to the left and the right of it.
  h += middle * (5.6 * bell(wx, wz, -24, -17, 15, 7) + 4.8 * bell(wx, wz, -42, -38, 18, 9) + 6.2 * bell(wx, wz, 27, -13, 13, 7.5) + 5.8 * bell(wx, wz, 40, -34, 20, 9) + 4.2 * bell(wx, wz, 11, -27, 13, 6)) * (0.72 + 0.7 * crests(wx * 0.055, wz * 0.055, 5));
  // The rocks right in front of the camera, at the lower corners.
  h += 5.4 * bell(x, z, -13.2, 9.5, 5.6, 7.5) * (0.85 + 0.3 * crests(wx * 0.10 + 3, wz * 0.10, 3)) + 2.2 * bell(x, z, 9.0, 8.5, 3.4, 2.4) + 2.0 * bell(x, z, -8.5, 1.5, 3.6, 3.0);
  // The great mountain, its shoulders and the pale one behind it.
  if (far > 0) { const m = crests(wx * 0.0125 + 0.4, wz * 0.0125 + 1.7, 6), body = 27.5 * bell(x, z, -21, -128, 27, 30) + 16 * bell(x, z, -66, -118, 34, 26) + 15 * bell(x, z, 22, -122, 32, 24) + 13 * bell(x, z, 74, -112, 30, 22) + 34 * bell(x, z, 58, -224, 36, 34) + 26 * bell(x, z, 128, -230, 44, 34) + 24 * bell(x, z, -128, -210, 60, 40); h += far * (body * (0.30 + 0.72 * m) + m * 3.4); }
  // Around the dome the snow is blown smooth. Farther out it is rougher, with stones that stick out here and there.
  const rough = mix(1, 0.4, far) * mix(0.34, 1, smooth(5, 26, r)), stones = Math.max(0, sum(x * 0.62 + 9, z * 0.62, 2) - 0.27);
  h += (crests(wx * 0.17, wz * 0.17, 5) - 0.35) * 0.85 * rough + sum(x * 0.8, z * 0.8, 3) * 0.30 * rough + Math.min(0.5, stones * 2.6) * smooth(7, 11, r) * (1 - far);
  const ahead = clamp((x * DOOR.way[0] + z * DOOR.way[2]) / 9), beside = Math.abs(z * DOOR.way[0] - x * DOOR.way[2]), path = smooth(3.4, 0.9, beside) * ahead * smooth(12, 7, r);
  h = mix(h, -0.10 - 0.05 * Math.max(0, r - 5) + 0.05 * sum(x * 1.3, z * 1.3, 2), path);
  return mix(h, 0.03 * sum(x * 1.3, z * 1.3, 2), smooth(6.4, 3.4, r));
}
const VERTEX = `${FRAME}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aN; layout(location=2) in vec2 aLit; out vec3 vAt; out vec3 vN; out vec2 vLit;
void main(){ vAt=aAt; vN=aN; vLit=aLit; gl_Position=uViewProj*vec4(aAt,1.); }`;
const FRAGMENT = `${ALL} in vec3 vAt; in vec3 vN; in vec2 vLit; out vec4 o; uniform vec4 uDoor, uDoorWay;
void main(){
  vec3 n=normalize(vN), up=n, v=normalize(uEye.xyz-vAt); float d=farness(vAt), near=1.-smoothstep(16.,60.,d);
  vec4 a=grain(uSnow,vAt*vec3(1.,1.,.62)+vec3(vAt.z*.35,0.,0.),n,.115,mix(.8,1.5,near)); vec4 b=grain(uSnow,vAt.zyx+7.,n,.47,1.0*near); float fine=1.-smoothstep(10.,30.,d); if(fine>0.) grain(uSnow,vAt+3.,n,1.55,.75*fine);
  float steep=1.-up.y, high=a.b*.6+b.b*.4, crust=smoothstep(.30,.74,high-steep*.30);
  vec3 color=mix(vec3(.040,.042,.056),vec3(.235,.240,.280),crust*(1.-smoothstep(.30,.62,steep)*.55)); color*=.62+.76*a.b;
  // Hollows stay dark: those of the whole ground, those of the grain, and the line where the blocks stand.
  float hollow=vLit.y*vLit.y*mix(1.,smoothstep(.22,.62,high),.55*near), r=length(vAt.xz); float foot=smoothstep(2.85,4.3,r); vec2 q=vAt.xz-uDoor.xz; float along=dot(q,uDoorWay.xz), side=abs(dot(q,vec2(-uDoorWay.z,uDoorWay.x)));
  foot=min(foot,max(smoothstep(1.15,1.9,side),smoothstep(-.1,.5,along)));  hollow*=mix(.42,1.,foot);
  float s=smoothstep(.05,.95,vLit.x); s=min(s,r<16.?shadeAt(vAt,up):1.);
  vec3 c=lit(color,n,v,.86,s,hollow*.78)*1.06;
  // Small crystals of snow catch the light one by one as the camera or the light moves.
  float spark=texture(uNoise,vAt.xz*5.3+vAt.y).b*texture(uNoise,vAt.zx*7.1+v.xz*.7).a; c+=vec3(.9,.95,1.1)*smoothstep(.50,.62,spark)*s*fine*.55;
  // The light that falls out of the entrance.
  float reach=max(along+.35,0.), spread=side/(.55+reach*.62), pool=exp(-spread*spread*1.5)*exp(-reach*.36)*smoothstep(-.25,.5,along+.35);
  vec3 l=normalize(uDoor.xyz+vec3(0.,.35,0.)-vAt); c+=(.45+.9*max(dot(n,l),0.))*color*vec3(3.6,3.9,4.6)*pool*uDoorWay.w*(.55+.75*b.b);
  c+=color*vec3(.75,.85,1.1)*uDoor.w*exp(-max(r-3.,0.)*.55);
  // Mist lies in the valleys and parts the ridges from each other.
  float mist=1.-exp(-max(d-30.,0.)*.017*exp(-max(vAt.y+6.8,0.)*.42)*(.55+.9*texture(uNoise,vAt.xz*.006+uTime*.0016).r));
  o=vec4(mix(fogged(c,vAt),airHere()*1.03,mist),d);
}`;
export const SUN = unit([0.70, 0.50, 0.24]);
export default function* mountain({ gl, small }) {
  const rows = small ? 330 : 680, wide = small ? 300 : 560, from = [-3, 43], points = new Float32Array(rows * wide * 3), normals = new Int8Array(rows * wide * 4), light = new Uint8Array(rows * wide * 2);
  // A coarse map first. Shadows and hollows are looked up in it.
  const N = 300, map = new Float32Array(N * N), W = 380, cell = W / N, x0 = -W / 2, z0 = -W + 70; for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) map[j * N + i] = height(x0 + i * cell, z0 + j * cell); yield; }
  const coarse = (x, z) => { const u = clamp((x - x0) / cell, 0, N - 1.01), v = clamp((z - z0) / cell, 0, N - 1.01), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * N + i; return (map[k] * (1 - f) + map[k + 1] * f) * (1 - g) + (map[k + N] * (1 - f) + map[k + N + 1] * f) * g; };
  const angle = (i) => (i / (wide - 1) - 0.5) * 1.78, long = (j) => 9 * (330 / 9) ** ((j / (rows - 1)) ** 0.93);
  for (let j = 0, k = 0; j < rows; j++, yield) for (let i = 0; i < wide; i++, k++) { const a = angle(i), d = long(j); points[k * 3] = from[0] + Math.sin(a) * d; points[k * 3 + 2] = from[1] - Math.cos(a) * d; points[k * 3 + 1] = height(points[k * 3], points[k * 3 + 2]); }
  for (let j = 0, k = 0; j < rows; j++, yield) for (let i = 0; i < wide; i++, k++) {
    const l = (i ? k - 1 : k) * 3, r = (i < wide - 1 ? k + 1 : k) * 3, u = (j ? k - wide : k) * 3, w = (j < rows - 1 ? k + wide : k) * 3, ax = points[r] - points[l], ay = points[r + 1] - points[l + 1], az = points[r + 2] - points[l + 2], bx = points[w] - points[u], by = points[w + 1] - points[u + 1], bz = points[w + 2] - points[u + 2];
    const n = unit([ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]), s = n[1] < 0 ? -127 : 127; normals[k * 4] = n[0] * s; normals[k * 4 + 1] = n[1] * s; normals[k * 4 + 2] = n[2] * s;
    const x = points[k * 3], y = points[k * 3 + 1], z = points[k * 3 + 2]; let sun = 1; for (let q = 1; q < 13; q++) { const t = 0.9 * q ** 1.6, over = coarse(x + SUN[0] * t, z + SUN[2] * t) - (y + SUN[1] * t); sun = Math.min(sun, 1 - smooth(-0.045 * t - 0.12, 0.05 * t + 0.35, over)); }
    let open = 0; for (let q = 0; q < 8; q++) { const t = q * 0.785, e = 2.2 + (q & 1) * 3.4; open += clamp(1 - Math.max(0, coarse(x + Math.cos(t) * e, z + Math.sin(t) * e) - y) / e * 1.7); } light[k * 2] = sun * 255; light[k * 2 + 1] = (0.25 + 0.75 * open / 8) * 255;
  }
  const index = new Uint32Array((rows - 1) * (wide - 1) * 6); for (let j = 0, n = 0; j < rows - 1; j++) for (let i = 0; i < wide - 1; i++) { const a = j * wide + i, b = a + wide; index[n++] = a; index[n++] = a + 1; index[n++] = b; index[n++] = b; index[n++] = a + 1; index[n++] = b + 1; }
  const sheet = mesh(gl, [[0, 3, points], [1, 4, normals, { whole: true }], [2, 2, light, { whole: true }]], index), paint = program(gl, VERTEX, FRAGMENT, 'mountain');
  return {
    visible: (f) => f.moments.below < 0.6,
    draw(f) { const at = paint.use(), glow = 0.9 + 0.1 * Math.sin(f.time * 0.9) * Math.sin(f.time * 0.37 + 1); gl.uniform4f(at.uDoor, DOOR.at[0], DOOR.at[1], DOOR.at[2], 0.9 * f.moments.release); gl.uniform4f(at.uDoorWay, DOOR.way[0], 0, DOOR.way[2], glow); sheet.draw(); },
    free() { sheet.free(); paint.free(); },
  };
}
