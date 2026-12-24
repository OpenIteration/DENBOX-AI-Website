import { camera, extent, finOf, floor, pose, read, times, turned } from './glb.mjs';
import { join, simple, whenAway } from './motion.mjs';
// The mascot in 3D on a stage of his own below his chapter of the tour. Only an extra: the drawing is there before, during and after.
// The model is loaded when a button is pressed. He unfolds once, then nothing moves unless somebody moves it, and nothing is drawn while nothing changes.
const slots = [...document.querySelectorAll('.pose[data-model]')], dark = matchMedia('(prefers-color-scheme: dark)');
const UNFOLD = 1400, FIRST = -30, DOTS = 1_600_000, PALE = 0.3, NIGHT = 0.08; // milliseconds, degrees, most dots of a picture, what is left of the color of the other fins, and that on the dark stage
const FIGURE = [`#version 300 es
  in vec3 point, normal; uniform mat4 part, eye; out vec3 side, spot;
  void main() { vec4 p = part * vec4(point, 1.0); side = mat3(part) * normal; spot = p.xyz; gl_Position = eye * p; }`, `#version 300 es
  precision highp float; in vec3 side, spot; uniform vec3 color, glow, from, key, ground; uniform float clear, low, tall, night; out vec4 dot_;
  void main() {
    vec3 n = normalize(side), v = normalize(from - spot); if (dot(n, v) < 0.0) n = -n;
    // The key light from the upper left, a weak light from the sky and the floor, less of it close to the floor, and a small gleam.
    float sky = 0.5 + 0.5 * n.y, near = smoothstep(0.0, 0.4, (spot.y - low) / tall);
    vec3 light = mix(vec3(0.13, 0.12, 0.12), vec3(0.34, 0.36, 0.40), sky) * mix(0.55, 1.0, near) + max(dot(n, key), 0.0) * vec3(0.98, 0.94, 0.86);
    float gleam = pow(max(dot(n, normalize(key + v)), 0.0), 48.0) * 0.22 + pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.10;
    vec3 c = pow(min(color * light + gleam + glow, 1.0), vec3(1.0 / 2.2)); 
    // The other fins fade into the ground. On the dark stage yellow would turn into brown there, so they fade into a cool gray that keeps their light and shade.
    vec3 cool = ground + (0.18 + 0.66 * dot(c, vec3(0.30, 0.59, 0.11))) * vec3(0.52, 0.62, 0.74); dot_ = vec4(mix(mix(ground, cool, night), c, clear), 1.0);
  }`];
const FLOOR = [`#version 300 es
  uniform mat4 eye; uniform float low, wide; out vec2 spot;
  void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; spot = q * wide; gl_Position = eye * vec4(spot.x, low, spot.y, 1.0); }`, `#version 300 es
  precision highp float; in vec2 spot; uniform vec2 half_, away; uniform float turn, gap, wide, pool, deep; out vec4 dot_;
  void main() {
    // The shadow has the outline of his body. The higher he hovers, the softer and weaker it is, and the further it lies from the light.
    vec2 p = spot - away * gap, q = abs(mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p) - half_ * 0.9; float size = half_.x, soft = size * 0.16 + gap * 1.1;
    float far = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0), shade = (1.0 - smoothstep(-soft, soft * 1.6, far)) * deep / (1.0 + gap / size), edge = 1.0 - smoothstep(0.35, 1.0, length(spot) / wide);
    shade *= edge; float lit = pool * edge * (1.0 - shade); dot_ = vec4(vec3(lit), lit + shade * (1.0 - lit));
  }`];
let stage = null, model = null, room = null, shown = null, run = 0, moving = false, waiting = false, fold = 0, angle = FIRST;

function setUp() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.addEventListener('webglcontextlost', () => { if (stage?.canvas === canvas) stage = null; canvas.remove(); if (shown) back('The 3D view stopped. Show it again'); });
  return { canvas, gl, parts: null };
}
function build(gl, codes) {
  const program = gl.createProgram();
  codes.forEach((code, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); });
  gl.bindAttribLocation(program, 0, 'point'); gl.bindAttribLocation(program, 1, 'normal'); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('3D view');
  return { program, at: Object.fromEntries(Array.from({ length: gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) }, (_, i) => gl.getActiveUniform(program, i).name).map((n) => [n, gl.getUniformLocation(program, n)])) };
}
function prepare({ gl }) {
  const parts = model.nodes.flatMap((n, i) => (n.mesh < 0 ? [] : model.meshes[n.mesh].map((p) => {
    const group = gl.createVertexArray(); gl.bindVertexArray(group);
    [p.points, p.normals].forEach((data, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.index, gl.STATIC_DRAW);
    return { group, node: i, fin: finOf(model, i), count: p.index.length, kind: { 1: gl.UNSIGNED_BYTE, 2: gl.UNSIGNED_SHORT, 4: gl.UNSIGNED_INT }[p.index.BYTES_PER_ELEMENT], color: p.color, glow: p.glow };
  })));
  return { figure: build(gl, FIGURE), floor: build(gl, FLOOR), empty: gl.createVertexArray(), parts };
}
const parts = (slot) => { const view = slot.nextElementSibling, [folds, turns] = view.querySelectorAll('input'); return { button: slot.querySelector('button'), view, look: view.querySelector('.look'), folds, turns }; };
function draw() {
  if (!stage || !shown) return;
  const { canvas, gl } = stage, tools = stage.parts ??= prepare(stage), { look } = parts(shown), wide = look.clientWidth, high = look.clientHeight;
  if (!wide || !high) return;
  // Sharp on every screen, but never more dots than a phone draws smoothly.
  const sharp = Math.min(devicePixelRatio, 3, Math.sqrt(DOTS / (wide * high))), w = Math.round(wide * sharp), h = Math.round(high * sharp);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const world = pose(model, fold), { gap, lift } = floor(model, room, world, fold), turn = angle * Math.PI / 180, { eye, from } = camera(room, w / h), whole = turned(turn, lift), key = [-0.493, 0.673, 0.552], ground = getComputedStyle(look).backgroundColor.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255);
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  let at = tools.floor.at; gl.useProgram(tools.floor.program); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(tools.empty);
  gl.uniformMatrix4fv(at.eye, false, eye); gl.uniform1f(at.low, room.low); gl.uniform1f(at.wide, room.wide * 1.25); gl.uniform2f(at.half_, ...room.body); gl.uniform2f(at.away, -key[0] / key[1], -key[2] / key[1]); gl.uniform1f(at.turn, turn); gl.uniform1f(at.gap, gap); gl.uniform1f(at.pool, dark.matches ? 0.13 : 0.4); gl.uniform1f(at.deep, dark.matches ? 0.85 : 0.5);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  at = tools.figure.at; gl.useProgram(tools.figure.program); gl.enable(gl.DEPTH_TEST);
  gl.uniformMatrix4fv(at.eye, false, eye); gl.uniform3fv(at.from, from); gl.uniform3fv(at.key, key); gl.uniform3fv(at.ground, ground); gl.uniform1f(at.low, room.low); gl.uniform1f(at.tall, room.top - room.low); gl.uniform1f(at.night, dark.matches ? 1 : 0);
  for (const p of tools.parts) {
    gl.bindVertexArray(p.group); gl.uniformMatrix4fv(at.part, false, times(whole, world[p.node])); gl.uniform3fv(at.color, p.color); gl.uniform3fv(at.glow, p.glow);
    // The fin of this chapter in full color, the others pale, as in the drawing.
    gl.uniform1f(at.clear, p.fin < 0 || p.fin === Number(shown.dataset.fin) ? 1 : dark.matches ? NIGHT : PALE); gl.drawElements(gl.TRIANGLES, p.count, p.kind, 0);
  }
}
function setFold(v) { fold = v; parts(shown).folds.value = Math.round(v * 100); }
/** Any angle, all the way round. The slider shows it from -180 to 180, and both ends are his back. */
function setAngle(v) { angle = Math.abs(v) <= 180 ? v : ((v + 180) % 360 + 360) % 360 - 180; const { turns } = parts(shown); turns.value = angle; turns.setAttribute('aria-valuetext', `${Math.round(angle)} degrees`); }

/** Folds the stage away. The chapter, the drawing, the focus and the address stay as they are. */
function back(words = 'Show in 3D', calmly = true) {
  const { button, view } = parts(shown), here = view.contains(document.activeElement), gone = () => { if (view.classList.contains('up')) return; view.hidden = true; if (stage && view.contains(stage.canvas)) stage.canvas.remove(); };
  run++; moving = waiting = false; shown = null; view.classList.remove('up'); button.textContent = words;
  if (here) button.focus({ preventScroll: true });
  if (calmly) Promise.allSettled(view.getAnimations().map((a) => a.finished)).then(gone); else gone();
}
function unfold() {
  const mine = ++run; let start; moving = true;
  const step = (now) => {
    if (mine !== run || !shown) return;
    start ??= now; const t = Math.min(1, (now - start) / UNFOLD); setFold(t); draw(); if (t < 1) requestAnimationFrame(step); else moving = false;
  };
  requestAnimationFrame(step);
}
async function show(slot) {
  const { button, view, look } = parts(slot);
  if (shown === slot) { back(); return; }
  if (slot.dataset.busy) return;
  // On a slow line the model takes seconds. The button says so and keeps its width.
  slot.dataset.busy = 'yes'; const before = button.textContent; button.style.minWidth = `${button.getBoundingClientRect().width}px`; if (!model) button.textContent = 'Loading…';
  try {
    if (!model) { const answer = await fetch(slot.dataset.model, { credentials: 'omit', redirect: 'error' }); if (!answer.ok) throw new Error('3D model'); const m = read(await answer.arrayBuffer()); room = extent(m); model = m; }
    // While the model was loading, somebody may have left the tab or asked for the simple view.
    if (simple() || document.hidden) { button.textContent = before; return; }
    // A stage that closes above the button must not pull it away from the pointer.
    if (shown) { const top = button.getBoundingClientRect().top; back(undefined, false); scrollBy({ top: button.getBoundingClientRect().top - top, behavior: 'instant' }); }
    stage ??= setUp(); if (!stage) throw new Error('3D view');
    // The picture is finished before the space for it opens. He unfolds when at least half of the stage is in sight.
    shown = slot; view.hidden = false; look.append(stage.canvas); setFold(0); setAngle(FIRST); draw(); waiting = true;
    view.getBoundingClientRect(); view.classList.add('up'); button.textContent = 'Back to the drawing'; seen.unobserve(look); seen.observe(look);
  } catch { if (shown) back(); button.textContent = 'That didn’t load. Try again'; } finally { delete slot.dataset.busy; button.style.minWidth = ''; }
}
const seen = new IntersectionObserver((all) => { if (waiting && shown && all.some((e) => e.target === parts(shown).look && e.intersectionRatio >= 0.5)) { waiting = false; unfold(); } }, { threshold: 0.5 }), resized = new ResizeObserver(() => draw());
function offer() {
  if (simple() && shown) back();
  stage ??= simple() ? null : setUp();
  for (const s of slots) parts(s).button.classList.toggle('waiting', simple() || !stage);
}
for (const s of slots) {
  const { button, look, folds, turns } = parts(s); let hold = null;
  button.addEventListener('click', () => show(s)); resized.observe(look);
  folds.addEventListener('input', () => { if (shown === s) { run++; moving = waiting = false; fold = folds.value / 100; draw(); } });
  turns.addEventListener('input', () => { if (shown === s) { setAngle(Number(turns.value)); draw(); } });
  // One finger or the mouse turns him from side to side. Up and down and two fingers stay with the page: the style sheet leaves them to the browser, which then ends the drag here. A second finger ends it at once.
  look.addEventListener('pointerdown', (e) => { if (!e.isPrimary) { hold = null; look.classList.remove('held'); } else if (shown === s && e.button === 0) { hold = { x: e.clientX, from: angle }; look.setPointerCapture(e.pointerId); look.classList.add('held'); } });
  look.addEventListener('pointermove', (e) => { if (hold && e.isPrimary && shown === s) { setAngle(hold.from + (e.clientX - hold.x) * 0.6); draw(); } });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) look.addEventListener(end, () => { hold = null; look.classList.remove('held'); });
  // Out of sight he is simply unfolded.
  whenAway(look, () => { if (moving && shown === s) { moving = false; run++; setFold(1); draw(); } });
}
// Paused, he stays as he is, and the slider goes on from there.
join({ pause() { if (moving || waiting) { moving = waiting = false; run++; } }, change: offer });
dark.addEventListener('change', draw);
offer();
