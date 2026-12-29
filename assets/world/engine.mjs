// Puts the world together: one canvas, one camera, one list of parts. It draws a picture for a place on the way and a moment in time. It listens to nothing and has no clock of its own.
import { FULL, add, clamp, cross, flat, invert, lens, look, mix, mul, program, scale, smooth, texture, unit, view } from './gl.mjs';
import { AIR, FRAME } from './glsl.mjs';
import { PLACES, camera, fit, moments } from './path.mjs';
import { lastSteps } from './post.mjs';
import { surfaces } from './surface.mjs';

// The air of the mountains, of the gray below, and of the round room: top left, bottom, light corner. Linear.
const AIRS = [[[.205, .209, .262], [.290, .295, .358], [.690, .695, .765]], [[.268, .270, .322], [.335, .338, .395], [.600, .605, .672]], [[.215, .217, .266], [.300, .303, .358], [.800, .806, .870]]];
const BACK = `in vec2 vAt; out vec4 o; ${FRAME}${AIR} void main(){ o=vec4(air(vAt),900.); }`;
export const FAR = 420;

/** parts: functions that take the context and give back { draw, glow, shadow, visible, free }. Those that count for long are generators and may be held at every yield. Null if WebGL2 or its color buffers are missing. */
export function createWorld(canvas, options = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!options.keep });
  if (!gl) return null;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null; gl.getExtension('OES_texture_float_linear');
  const small = options.small ?? false, context = { gl, small, quality: options.quality ?? (small ? 0 : 1), places: PLACES };
  const [noise, snow, stone] = surfaces(gl, small), numbers = new Float32Array(16 * 4 + 9 * 4), block = gl.createBuffer(), back = program(gl, FULL, BACK, 'back'), none = gl.createVertexArray(), post = lastSteps(gl), parts = [];
  Object.assign(context, { noise, snow, stone });
  gl.bindBuffer(gl.UNIFORM_BUFFER, block); gl.bufferData(gl.UNIFORM_BUFFER, numbers.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, block);
  // The picture as the light sees it. The dome and the robot take turns in it.
  const side = small ? 1024 : 2048, shade = gl.createTexture(), dark = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, shade); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, side, side);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, dark); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  let w = 0, h = 0, open = null, color = null, deep = null, whole = null, picture = null, gone = false;
  function size(width, height) {
    if (width === w && height === h) return; w = width; h = height; canvas.width = w; canvas.height = h; if (open) { gl.deleteFramebuffer(open); gl.deleteRenderbuffer(color); gl.deleteRenderbuffer(deep); gl.deleteFramebuffer(whole); picture.free(); }
    const samples = Math.min(small ? 2 : 4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] ?? 0); open = gl.createFramebuffer(); color = gl.createRenderbuffer(); deep = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, color); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, deep); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, open); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
    picture = texture(gl, w, h, { kind: 'half' }); whole = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, whole); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture.id, 0); post.size(w, h, small);
  }
  /** Everything about the camera and the light at a place p. Also used by the page, to put words beside a point of the world. */
  function aim(p, input = {}) {
    const c = camera(p), m = moments(p), aspect = w / h, lean = input.lean ?? [0, 0], much = p > 0.48 && p < 0.72 ? 0.35 : 1, yaw = c.yaw + lean[0] * 0.045 * much, down = c.down + lean[1] * 0.03 * much, far = fit(c.far, aspect, p);
    const back = [Math.sin(yaw) * Math.cos(down), Math.sin(down), Math.cos(yaw) * Math.cos(down)], right = [Math.cos(yaw), 0, -Math.sin(yaw)], up = cross(back, right), eye = add(add(c.to, scale(back, far)), add(scale(right, lean[0] * 0.10), scale(up, lean[1] * 0.06)));
    const see = view(eye, right, up, back), proj = lens(c.fov, aspect, p > 0.23 ? 0.12 : 0.6, FAR);
    // On a wide screen the doors stand at the feet of the robot, so he moves up a little. On a narrow one the words stand at the bottom, and everything moves up.
    proj[9] -= 0.15 * smooth(1.0, 1.3, aspect) * smooth(0.84, 0.95, p); if (small) proj[8] += 0.17 * smooth(1.5, 1.8, aspect) * smooth(0.84, 0.95, p); // a phone on its side: the words are beside him
    proj[9] -= 0.17 * smooth(0.95, 0.6, aspect) * smooth(0.80, 0.70, p) * mix(0.35, 1, smooth(0.23, 0.25, p)); const all = mul(proj, see); return { ...c, far, eye, right, up, back, see, proj, all, moments: m };
  }
  const paint = (list, a, b, s) => list[0].map((_, i) => mix(mix(list[0][i], list[1][i], a), list[2][i], b) * (s?.[i] ?? 1));
  /** input: { p, time, step, lean: [across, up], pointer: [x, y, strength, speed], still, veils, ...what the page tells single parts } */
  function draw(input) {
    if (gone || !w) return null; const at = aim(input.p, input), m = at.moments, frame = { ...input, ...at, w, h, aspect: w / h, small }, below = m.below, room = m.room, sun = unit(below < 0.5 ? [0.70, 0.50, 0.24] : [mix(0.45, 0.62, room), mix(0.75, 0.70, room), mix(0.55, 0.42, room)]);
    // Below, the light stays high on the right of the camera, while the camera goes around.
    frame.sun = below < 0.5 ? sun : unit(add(add(scale(at.right, 0.62), scale([0, 1, 0], mix(0.72, 0.78, room))), scale(unit([at.back[0] || 1e-4, 0, at.back[2] || 1e-4]), 0.42)));
    const casters = parts.filter((x) => x.shadow && (!x.visible || x.visible(frame))); let sunSees = null;
    if (casters.length) { const { middle, reach } = casters[0].cast(frame), eye = add(middle, scale(frame.sun, reach * 3)); sunSees = mul(flat(reach, reach, reach * 0.5, reach * 6), look(eye, middle)); }
    frame.shadowView = sunSees;
    const airs = [0, 1, 2].map((i) => paint([AIRS[0][i], AIRS[1][i], AIRS[2][i]], smooth(0.2, 0.8, below), room)), thick = below < 0.5 ? [0.0040, 36] : [mix(0.0165, 0.012, room), mix(17, 14, room)];
    numbers.set(at.all, 0); numbers.set(at.see, 16); numbers.set(invert(at.all), 32); numbers.set(sunSees ?? at.all, 48);
    numbers.set([...at.eye, input.time, ...frame.sun, below < 0.5 ? 1.02 : mix(0.92, 1.12, room), w, h, input.p, input.ratio ?? 1, ...thick, m.mist, below, ...airs[0], 0, ...airs[1], 0, ...airs[2], 0, ...(input.pointer ?? [0, 0, 0, 0]), m.release, m.crystals, m.rings, m.stage], 64);
    gl.bindBuffer(gl.UNIFORM_BUFFER, block); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, numbers); noise.bind(0); snow.bind(1); stone.bind(2); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
    const shown = parts.filter((x) => !x.visible || x.visible(frame)); for (const x of shown) x.step?.(frame);
    if (casters.length) { gl.bindFramebuffer(gl.FRAMEBUFFER, dark); gl.viewport(0, 0, side, side); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); casters[0].shadow(frame); gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, shade);
    gl.bindFramebuffer(gl.FRAMEBUFFER, open); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(false); back.use(); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    if (m.mist < 0.995) {
      for (const x of shown) x.draw?.(frame);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); for (const x of shown) x.glow?.(frame); gl.disable(gl.BLEND); gl.depthMask(true);
    }
    if (m.mist > 0.002) post.mist();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, open); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, whole); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); post.finish(picture, frame, null); gl.bindVertexArray(null); return frame;
  }
  return {
    gl, context, size, aim, draw, parts, /** Adds a part. It is drawn from the next picture on. */ add(make) { let part = make(context); if (part?.next) { const steps = part; do part = steps.next(); while (!part.done); part = part.value; } parts.push(part); return part; },
    /** The same in small steps, with a rest in between, so that the page can answer a finger at any time. */
    async grow(make, rest) { let part = make(context); if (part?.next) { const steps = part; let since = performance.now(); while (!(part = steps.next()).done) if (performance.now() - since > 6) { await rest(); if (gone) return null; since = performance.now(); } part = part.value; } parts.push(part); return part; },
    free() { if (gone) return; gone = true; for (const x of parts) x.free?.(); post.free(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
