import { finOf, look, pose, read } from './glb.mjs';
import { join, simple, whenAway } from './motion.mjs';
// The mascot in 3D, in place of his drawing at a chapter of the tour. Only an extra: the drawing is there first and comes back whenever something is missing.
// The model is loaded when a button is pressed. Nothing moves on its own, and nothing is drawn while nothing changes.
const slots = [...document.querySelectorAll('.pose[data-model]')], UNFOLD = 1400;
const VERTEX = 'attribute vec3 point, normal; uniform mat4 part, eye; varying vec3 side; void main() { side = mat3(part) * normal; gl_Position = eye * part * vec4(point, 1.0); }';
const COLOR = 'precision mediump float; uniform vec3 color, glow; uniform float clear; varying vec3 side; void main() { vec3 n = normalize(side); float light = 0.5 + 0.42 * max(dot(n, normalize(vec3(-0.4, 0.7, 0.8))), 0.0) + 0.14 * n.y; gl_FragColor = vec4(pow(min(color * light + glow, 1.0), vec3(1.0 / 2.2)) * clear, clear); }';
let stage = null, model = null, shown = null, run = 0, moving = false;

function setUp() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.addEventListener('webglcontextlost', () => { if (stage?.canvas === canvas) stage = null; if (shown) back('The 3D view stopped. Show it again'); });
  return { canvas, gl, parts: null };
}
function prepare({ gl }) {
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, COLOR]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
  gl.bindAttribLocation(program, 0, 'point'); gl.bindAttribLocation(program, 1, 'normal'); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('3D view');
  gl.useProgram(program); gl.enable(gl.DEPTH_TEST);
  const at = Object.fromEntries(['part', 'eye', 'color', 'glow', 'clear'].map((n) => [n, gl.getUniformLocation(program, n)]));
  const parts = model.nodes.flatMap((n, i) => (n.mesh < 0 ? [] : model.meshes[n.mesh].map((p) => {
    const group = gl.createVertexArray(); gl.bindVertexArray(group);
    [p.points, p.normals].forEach((data, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.index, gl.STATIC_DRAW);
    return { group, node: i, fin: finOf(model, i), count: p.index.length, kind: { 1: gl.UNSIGNED_BYTE, 2: gl.UNSIGNED_SHORT, 4: gl.UNSIGNED_INT }[p.index.BYTES_PER_ELEMENT], color: p.color, glow: p.glow };
  })));
  return { at, parts };
}
function draw(part) {
  const { canvas, gl } = stage, { at, parts } = stage.parts ??= prepare(stage), size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)) || 224, world = pose(model, part);
  if (canvas.width !== size) canvas.width = canvas.height = size;
  gl.viewport(0, 0, size, size); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(at.eye, false, look(model, world));
  for (const p of parts) {
    gl.bindVertexArray(p.group); gl.uniformMatrix4fv(at.part, false, world[p.node]); gl.uniform3fv(at.color, p.color); gl.uniform3fv(at.glow, p.glow);
    // The fin of this chapter in full color, the others pale, as in the drawing.
    gl.uniform1f(at.clear, p.fin < 0 || p.fin === Number(shown.dataset.fin) ? 1 : 0.22); gl.drawElements(gl.TRIANGLES, p.count, p.kind, 0);
  }
}
const parts = (slot) => ({ button: slot.querySelector('button'), slide: slot.querySelector('label'), range: slot.querySelector('input'), picture: slot.querySelector('svg') });
/** The drawing again. The chapter, the focus and the address stay as they are. */
function back(words = 'Show in 3D') {
  const { button, slide, picture } = parts(shown), here = slide.contains(document.activeElement);
  run++; moving = false; stage?.canvas.remove(); shown.querySelector('canvas')?.remove(); picture.removeAttribute('class'); slide.hidden = true; button.textContent = words; shown = null;
  if (here) button.focus();
}
function unfold() {
  const mine = ++run, { range } = parts(shown); let start; moving = true;
  const step = (now) => {
    if (mine !== run || !shown) return;
    start ??= now; const t = Math.min(1, (now - start) / UNFOLD); range.value = Math.round(t * 100); draw(t); if (t < 1) requestAnimationFrame(step); else moving = false;
  };
  requestAnimationFrame(step);
}
async function show(slot) {
  const { button, slide, range, picture } = parts(slot);
  if (shown === slot) { back(); return; }
  if (slot.dataset.busy) return;
  // On a slow line the model takes seconds. The button says so and keeps its width.
  slot.dataset.busy = 'yes'; const before = button.textContent; button.style.minWidth = `${button.getBoundingClientRect().width}px`; if (!model) button.textContent = 'Loading…';
  try {
    if (!model) { const answer = await fetch(slot.dataset.model, { credentials: 'omit', redirect: 'error' }); if (!answer.ok) throw new Error('3D model'); model = read(await answer.arrayBuffer()); }
    // While the model was loading, somebody may have left the tab or asked for the simple view.
    if (simple() || document.hidden) { button.textContent = before; return; }
    if (shown) back();
    stage ??= setUp(); if (!stage) throw new Error('3D view');
    shown = slot; range.value = 0; draw(0);
    // Only now, with a finished picture, does it take the place of the drawing.
    picture.setAttribute('class', 'away'); picture.after(stage.canvas); slide.hidden = false; button.textContent = 'Back to the drawing'; unfold();
  } catch { if (shown) back(); button.textContent = 'That didn’t load. Try again'; } finally { delete slot.dataset.busy; button.style.minWidth = ''; }
}
function offer() {
  if (simple() && shown) back();
  stage ??= simple() ? null : setUp();
  for (const s of slots) parts(s).button.classList.toggle('waiting', simple() || !stage);
}
for (const s of slots) {
  const { button, range } = parts(s);
  button.addEventListener('click', () => show(s));
  range.addEventListener('input', () => { if (shown === s) { run++; moving = false; draw(range.value / 100); } });
}
// Paused, he stays as he is, and the slider goes on from there. Out of sight he is simply unfolded.
join({ pause() { if (moving) { moving = false; run++; } }, change: offer });
for (const s of slots) whenAway(s, () => { if (moving && shown === s) { moving = false; run++; parts(s).range.value = 100; draw(1); } });
offer();
