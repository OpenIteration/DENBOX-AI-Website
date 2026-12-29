// Small tools for WebGL2: matrices, programs, buffers, targets. Nothing here knows about the scenes.
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;
/** Always the same row of chance numbers for the same start. */
export function dice(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Vectors are plain lists.
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Matrices are column by column, as WebGL wants them.
export function mul(a, b, o = new Float32Array(16)) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
export const turn = (axis, angle) => { const [x, y, z] = unit(axis), s = Math.sin(angle / 2); return [x * s, y * s, z * s, Math.cos(angle / 2)]; };
export const qmul = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
/** A place, a turn and a size as one matrix. */
export function place([x, y, z], [i, j, k, w] = [0, 0, 0, 1], s = 1, o = new Float32Array(16), at = 0) {
  o[at] = (1 - 2 * (j * j + k * k)) * s; o[at + 1] = 2 * (i * j + k * w) * s; o[at + 2] = 2 * (i * k - j * w) * s; o[at + 3] = 0;
  o[at + 4] = 2 * (i * j - k * w) * s; o[at + 5] = (1 - 2 * (i * i + k * k)) * s; o[at + 6] = 2 * (j * k + i * w) * s; o[at + 7] = 0;
  o[at + 8] = 2 * (i * k + j * w) * s; o[at + 9] = 2 * (j * k - i * w) * s; o[at + 10] = (1 - 2 * (i * i + j * j)) * s; o[at + 11] = 0; o[at + 12] = x; o[at + 13] = y; o[at + 14] = z; o[at + 15] = 1; return o;
}
export function lens(fov, aspect, near, far, o = new Float32Array(16)) { const f = 1 / Math.tan(fov / 2); o.fill(0); o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far); return o; }
export function flat(w, h, near, far) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]); }
/** The view from a place, with its three own directions: right, up and back. */
export function view(eye, right, up, back, o = new Float32Array(16)) { for (let i = 0; i < 3; i++) { o[i * 4] = right[i]; o[i * 4 + 1] = up[i]; o[i * 4 + 2] = back[i]; o[i * 4 + 3] = 0; } o[12] = -dot(right, eye); o[13] = -dot(up, eye); o[14] = -dot(back, eye); o[15] = 1; return o; }
export function look(eye, to, up = [0, 1, 0]) { const back = unit(sub(eye, to)), right = unit(cross(up, back)); return view(eye, right, cross(back, right), back); }
export function invert(m, o = new Float32Array(16)) {
  const [a, b, c, d, e, f, g, h, i, j, k, l, p, q, r, s] = m, A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, G = i * q - j * p, H = i * r - k * p, I = i * s - l * p, J = j * r - k * q, K = j * s - l * q, L = k * s - l * r, t = 1 / (A * L - B * K + C * J + D * I - E * H + F * G);
  o.set([(f * L - g * K + h * J) * t, (c * K - b * L - d * J) * t, (q * F - r * E + s * D) * t, (k * E - j * F - l * D) * t, (g * I - e * L - h * H) * t, (a * L - c * I + d * H) * t, (r * C - p * F - s * B) * t, (i * F - k * C + l * B) * t, (e * K - f * I + h * G) * t, (b * I - a * K - d * G) * t, (p * E - q * C + s * A) * t, (j * C - i * E - l * A) * t, (f * H - e * J - g * G) * t, (a * J - b * H + c * G) * t, (q * B - p * D - r * A) * t, (i * D - j * B + k * A) * t]); return o;
}
/** From a place in the world to the picture: -1 to 1 across and up, and how far away it is. */
export const seen = (m, [x, y, z]) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w]; };

export function program(gl, vertex, fragment, name = '') {
  const make = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n${text}`); gl.compileShader(s); return s; };
  const p = gl.createProgram(), a = make(gl.VERTEX_SHADER, vertex), b = make(gl.FRAGMENT_SHADER, fragment); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  let ready = null;
  // Asking for the result waits for the driver. So it is asked for at the first use, when the driver had time to work.
  const finish = () => {
    if (ready) return ready;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(a) || ''}${gl.getShaderInfoLog(b) || ''}${gl.getProgramInfoLog(p) || ''}`);
    const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, u.name); if (l) at[u.name.replace('[0]', '')] = l; }
    const block = gl.getUniformBlockIndex(p, 'Frame'); if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0);
    gl.useProgram(p); COMMON_TEXTURES.forEach((n, i) => { if (at[n]) gl.uniform1i(at[n], i); }); return (ready = at);
  };
  return { id: p, use() { const at = finish(); gl.useProgram(p); return at; }, free() { gl.deleteProgram(p); } };
}
/** These textures lie at the same places for every program: 0 to 3. Own ones start at 4. */
export const COMMON_TEXTURES = ['uNoise', 'uSnow', 'uStone', 'uShade'];

/** parts: [[place in the shader, numbers per corner, Float32Array or Uint8Array..., { each: 1 for one per copy, whole: true for 0 to 1 bytes, raw: true for whole numbers }]] */
export function mesh(gl, parts, index) {
  const id = gl.createVertexArray(), all = []; gl.bindVertexArray(id);
  for (const [at, wide, data, how = {}] of parts) {
    const b = gl.createBuffer(); all.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, how.often ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(at);
    const kind = data instanceof Float32Array ? gl.FLOAT : data instanceof Uint8Array ? gl.UNSIGNED_BYTE : data instanceof Int8Array ? gl.BYTE : data instanceof Int16Array ? gl.SHORT : gl.UNSIGNED_SHORT;
    if (how.raw) gl.vertexAttribIPointer(at, wide, kind, 0, 0); else gl.vertexAttribPointer(at, wide, kind, how.whole ?? false, 0, 0); if (how.each) gl.vertexAttribDivisor(at, how.each);
  }
  let count = parts[0][2].length / parts[0][1], kind = 0;
  if (index) { const b = gl.createBuffer(); all.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); count = index.length; kind = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; }
  gl.bindVertexArray(null);
  return { id, count, buffers: all,
    draw(mode = gl.TRIANGLES, n = count, first = 0) { gl.bindVertexArray(id); if (kind) gl.drawElements(mode, n, kind, first * (kind === gl.UNSIGNED_INT ? 4 : 2)); else gl.drawArrays(mode, first, n); },
    copies(times, mode = gl.TRIANGLES, n = count) { gl.bindVertexArray(id); if (kind) gl.drawElementsInstanced(mode, n, kind, 0, times); else gl.drawArraysInstanced(mode, 0, n, times); },
    free() { gl.deleteVertexArray(id); all.forEach((b) => gl.deleteBuffer(b)); } };
}
/** how: { kind: 'half' | 'byte' | 'float', mip, wrap, near, data } */
export function texture(gl, w, h, how = {}) {
  const id = gl.createTexture(), [inside, format, type] = { half: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], byte: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], float: [gl.RGBA32F, gl.RGBA, gl.FLOAT] }[how.kind ?? 'byte'];
  gl.bindTexture(gl.TEXTURE_2D, id); gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, how.data ?? null);
  const near = how.near || how.kind === 'float'; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : how.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR);
  const wrap = how.wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return { id, w, h, bind(slot) { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, id); }, fill(data) { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, id); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, format, type, data); }, mips() { gl.bindTexture(gl.TEXTURE_2D, id); gl.generateMipmap(gl.TEXTURE_2D); }, free() { gl.deleteTexture(id); } };
}
/** A picture that can be drawn into. */
export function target(gl, w, h, how = {}) {
  const color = texture(gl, w, h, how), id = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, id); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color.id, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { id, color, w, h, ok, use() { gl.bindFramebuffer(gl.FRAMEBUFFER, id); gl.viewport(0, 0, w, h); }, free() { gl.deleteFramebuffer(id); color.free(); } };
}
export const FULL = 'out vec2 vAt; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vAt=p; gl_Position=vec4(p*2.-1.,1.,1.); }';
