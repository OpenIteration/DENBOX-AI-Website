import { simple } from './motion.mjs';
import { FEWEST, LINES, MOST, START, budget, shown } from './supper.mjs';
import { apply as moved, clamp, translate } from './scene/math.mjs';
import { point } from './scene/curve.mjs';
import { apply, curvePieces, lamp, meshBuilder, worldMatrix } from './scene/model.mjs';
import { environment, texture } from './scene/looks.mjs';
import { drawArtifact } from './scene/paper.mjs';
import { createRenderer, lens } from './scene/gl.mjs';
import { createPost } from './scene/post.mjs';
import { createTracer } from './scene/trace.mjs';
import { createFlat, orbitCamera } from './scene/view.mjs';
// The stage of the 3D example: the lamp of the engine, drawn by the engine, and the few controls beside it.
// It draws after a change and while something moves, and rests otherwise. Nothing is stored and nothing is sent.
const RAD = Math.PI / 180, FAR = .08; // how many metres the slider bends the arm
const SAMPLES = 400, at = (id) => document.getElementById(`lamp-${id}`);
// Behind the lamp nothing is drawn: the wall is a soft gradient of the page (--wall in tokens.css), so a low view has no hard horizon and both kinds of light have the same wall.
const looks = {
  light: { sky: 'window', intensity: 1.05, sun: 1.75, lamp: .7, exposure: 1.08, wood: [.8, .715, .605], rough: .5 },
  dark: { sky: 'evening', intensity: .7, sun: .1, lamp: 1.7, exposure: 1.1, wood: [.5, .4, .325], rough: .42 },
};
const GRAPHITE = { color: [.4, .4, .415], metal: 1, rough: .26 };

/** The two sheets on the desk, as documents for the engine's paper. */
function sheets(guests) {
  const plan = budget(guests), line = (block, role, text, field) => ({ block, role, runs: field ? [{ text }, { text: field, field: block }] : [{ text }] });
  const style = { face: 'serif', accent: '#8a4b2a', align: 'center' };
  return {
    invitation: { kind: 'invitation', title: 'Supper on the roof', style, blocks: [{ block: 't', role: 'title', runs: [{ text: 'Supper for ' }, { text: String(guests), field: 'count' }] }, line('w', 'when', 'Friday at seven, on the roof'), line('g', 'line', 'One long table, ', `${guests} ${guests === 1 ? 'chair' : 'chairs'}`), line('p', 'price', '$18 each')] },
    budget: { kind: 'budget', title: 'Supper on the roof', style, fields: { count: { role: 'count' }, price: { role: 'price' }, revenue: { role: 'revenue' }, head: { role: 'per_head' }, fixed: { role: 'fixed' }, total: { role: 'total' }, surplus: { role: 'surplus' }, least: { role: 'min_tickets' } },
      blocks: [['count', 'Guests', String(guests)], ['price', 'Ticket', '$18'], ['revenue', 'Tickets', shown('tickets', plan)], ['head', 'Food for each guest', '$7'], ['fixed', 'Rent for the roof', '$90'], ['total', 'Costs', shown('costs', plan)], ['surplus', 'Left over', shown('left', plan)], ['least', 'Tickets that cover the costs', shown('least', plan)]].map(([id, name, value]) => line(id, id, `${name}: `, value)) },
  };
}

const blank = () => document.createElement('canvas');
/** Which way the arm is bent, in words. */
const bent = (v) => (v ? `${Math.abs(v * FAR).toFixed(1)} cm ${v < 0 ? 'in' : 'out'}` : 'original shape');

/** A round table top with a soft edge. The picture of the wood lies on it from above, its grain along x, and a strip of the same wood goes around the edge. */
function tabletop(R, thick, soft, segs = 160) {
  const rings = [[0, 0, 0, 1]], pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; rings.push([R - soft + Math.sin(a) * soft, (Math.cos(a) - 1) * soft, Math.sin(a), Math.cos(a)]); }
  rings.push([R, -soft, 1, 0, true]);
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; rings.push([R - soft + Math.cos(a) * soft, soft - thick - Math.sin(a) * soft, Math.cos(a), -Math.sin(a), true]); }
  rings.push([0, -thick, 0, -1]);
  for (const [r, y, out, up, strip] of rings) for (let j = 0; j <= segs; j++) { const a = j % segs / segs * 2 * Math.PI, x = Math.sin(a), z = Math.cos(a); pos.push(x * r, y, z * r); nor.push(x * out, up, z * out); if (strip) uv.push(j / segs * 2, y / 1.1 + .2); else uv.push(x * r / 1.5 + .31, z * r / .4 + .5); }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; if (i) idx.push(a, b, a + 1); if (i < rings.length - 2) idx.push(a + 1, b, b + 1); }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), idx: Uint32Array.from(idx), groups: [{ start: 0, count: idx.length, mat: 0 }] };
}
// The view of the papers, and how long a move of the view takes, in milliseconds (--move in tokens.css).
const PAPERS = { eye: [.17, .44, .45], target: [.13, 0, -.015], up: [0, 1, 0], fov: 31 }, MOVE = 300;
const TABLE = [.02, 0, .01], VIEW = { eye: [.298, .38, .785], target: [.045, .132, 0], fov: 31 };

/** The scene of the engine from our own place, without its desk: the round table takes its place, and two tops at one height would flicker through each other. */
export function placed(scene) {
  const desk = Object.values(scene.objects).filter((o) => o.kind === 'mesh' && !o.parent);
  if (!desk.length) throw new Error('The lamp scene has no desk of its own to leave out.');
  return apply(scene, [...desk.map((o) => ({ op: 'set', id: o.id, path: 'visible', value: false })), { op: 'set', id: Object.values(scene.objects).find((o) => o.kind === 'curve').parent, path: 'transform.r', value: [0, 0, 0] }, ...Object.entries(VIEW).map(([path, value]) => ({ op: 'set', id: 'camera', path, value }))]).scene;
}

/** The cord of the lamp is longer than the table is wide. Past the edge it bends down and hangs. */
const draped = new WeakMap(), EDGE = .55, BEND = .02;
export function drape(item) {
  if (item.name !== 'Foot') return item;
  let mesh = draped.get(item.mesh);
  if (!mesh) {
    const m = item.matrix, pos = item.mesh.pos.slice(), nor = item.mesh.nor.slice();
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y, z] = moved(m, pos.subarray(i, i + 3)), dx = x - TABLE[0], dz = z - TABLE[2], away = Math.hypot(dx, dz), past = away - EDGE; if (past <= 0) continue;
      const a = Math.min(past / BEND, Math.PI / 2), sin = Math.sin(a), cos = Math.cos(a), out = [dx / away, dz / away], r = EDGE + (BEND + y) * sin, n = nor.subarray(i, i + 3), side = n[0] * out[0] + n[2] * out[1], more = side * cos + n[1] * sin - side;
      const to = [TABLE[0] + out[0] * r, (BEND + y) * cos - BEND - Math.max(0, past - BEND * Math.PI / 2), TABLE[2] + out[1] * r]; for (let k = 0; k < 3; k++) pos[i + k] += to[k] - [x, y, z][k];
      nor.set([n[0] + out[0] * more, n[1] * cos - side * sin, n[2] + out[1] * more], i);
    }
    draped.set(item.mesh, mesh = { ...item.mesh, pos, nor });
  }
  return { ...item, mesh };
}

/** start(section, {say, ended}) builds the stage in its place and gives back {pause, change, focus, stop}. */
export async function start(root, { say, ended }) {
  const stage = at('stage'), panel = at('panel'), box = at('box'), first = placed(lamp()), arm = Object.values(first.objects).find((o) => o.kind === 'curve' && !first.objects[o.parent]?.parent), builder = meshBuilder(), top = tabletop(.56, .021, .008), arms = first.objects[arm.id].mat;
  const roleOf = (artifact) => first.objects[first.links.find((l) => l.artifact === artifact)?.object]?.mat, paperIn = { invitation: roleOf('invitation'), budget: roleOf('budget') };
  const dark = matchMedia('(prefers-color-scheme: dark)'), listen = new AbortController(), on = (e, kind, go, more) => e.addEventListener(kind, go, { signal: listen.signal, ...more });

  // ---- What can be undone: the bend of the arm and the number of guests
  let now = { bend: 0, guests: START }, past = [], future = [], before = null; // before: the guests until the last change of them
  let scene = first, time = first.anim.length, built = null, light = 'fast', traced = null, playing = false, seen = true, live = true, frame = 0, stale = true, dirty = true, movedAt = 0, lastAt = 0, slow = 0, quality = 1, W = 1, H = 1, told = '', begun = 0, own = false, move = 0, reading = false;
  const textures = {}, skies = {}, cam = orbitCamera(first.camera);

  // ---- The canvas. WebGL where it exists, a plain drawing where not, and otherwise the still picture with the numbers.
  const make = () => { const c = blank(); c.tabIndex = 0; c.setAttribute('role', 'application'); c.setAttribute('aria-roledescription', '3D picture'); c.setAttribute('aria-label', 'Desk lamp over an invitation and its budget. Arrow keys turn the view, plus and minus zoom, comma and period roll, 0 resets it.'); return c; };
  let canvas = make(), gl = null;
  try { gl = createRenderer(canvas, { post: createPost, lost: () => { playing = false; say('The graphics chip was taken away for a moment. The scene is kept.'); }, restored: () => { stale = true; ask(); say('The picture is back.'); } }); } catch (e) { console.warn(e); }
  if (!gl) { canvas = make(); gl = createFlat(canvas); }
  const flat = !gl || !!gl.flat, tracer = flat ? null : createTracer(gl), canTrace = !!tracer?.supported();
  const over = blank(), pen = over.getContext('2d'), grip = document.createElement('div'), seam = document.createElement('div'), rays = document.createElement('div'); rays.className = 'lamp-rays'; rays.hidden = true;
  grip.className = 'lamp-grip'; seam.className = 'lamp-seam'; seam.hidden = over.hidden = true; for (const name of ['Quick light', 'Ray-traced light']) { const s = document.createElement('span'); s.className = 'lamp-side'; s.textContent = name; seam.append(s); } for (const e of [over, grip, seam, rays]) e.setAttribute('aria-hidden', 'true'); over.className = 'here';
  if (gl) { stage.append(canvas, over, rays, seam, grip); box.classList.remove('lamp-bare'); } else box.classList.add('lamp-bare');
  for (const input of at('light').querySelectorAll('input[type="radio"]')) input.disabled = input.value !== 'fast' && !canTrace;
  if (gl) {
    // The coloured edge of the glass is a small picture inside the scene.
    await Promise.all(Object.entries(first.assets).filter(([, a]) => a.type === 'image/png').map(async ([key, a]) => { textures[key] = await createImageBitmap(new Blob([Uint8Array.from(atob(a.bytes), (c) => c.charCodeAt(0))], { type: a.type })); }));
  }

  /** The scene for these values. Only the shapes that changed are built again. */
  const withBend = (bend) => apply(first, [{ op: 'set', id: arm.id, path: 'source.bend', value: bend * FAR / 100 }]).scene;
  function paper() {
    if (flat) return; const docs = sheets(now.guests);
    for (const kind of ['invitation', 'budget']) textures[`paper-${kind}`] = drawArtifact(docs[kind], { w: 1024, canvas: blank() });
    stale = true;
  }
  /** The figures of the budget. What the last change moved keeps its old value beside it, what stayed the same is left alone. */
  function numbers() {
    const plan = budget(now.guests), old = before === null ? null : budget(before);
    for (const [key] of LINES) {
      const cell = at(`sum-${key}`), was = old && shown(key, old); cell.textContent = shown(key, plan); cell.className = was && was !== shown(key, plan) ? 'lamp-new' : '';
      if (cell.className) { const s = document.createElement('span'); s.className = 'lamp-was'; s.textContent = `was ${was}`; cell.prepend(s, ' '); }
    }
  }
  function show(what) {
    if (what !== 'guests') scene = withBend(now.bend); if (what !== 'bend') { paper(); numbers(); panel.querySelector('[name="guests"]').value = now.guests; }
    at('bend').value = now.bend; fill(at('bend'), 0); at('bend-now').textContent = bent(now.bend); at('undo').disabled = !past.length; at('redo').disabled = !future.length;
    at('fewer').disabled = now.guests <= FEWEST; at('more').disabled = now.guests >= MOST; stale = true; ask();
  }
  const told_ = { bend: (v) => (v.bend ? `The arm is bent ${bent(v.bend)}.` : 'The arm has its original shape.'), guests: (v) => { const plan = budget(v.guests); return `${v.guests} ${v.guests === 1 ? 'guest' : 'guests'}: ${shown('left', plan)} left over. The invitation and the budget are written again.`; } };
  function change(key, value) { if (now[key] === value) { show(key); return; } past.push(now); if (past.length > 200) past.shift(); future = []; if (key === 'guests') before = now.guests; now = { ...now, [key]: value }; show(key); say(told_[key](now)); }
  /** The dark part of a slider: from its rest to its handle, whose middle runs from 12 dots to the width less 12. */
  function fill(input, rest) { const part = (v) => (v - input.min) / (input.max - input.min), ends = [part(rest), part(+input.value)].sort((a, b) => a - b); ['--from', '--to'].forEach((name, i) => input.style.setProperty(name, `calc(${ends[i]} * (100% - 24px) + ${ends[i] <= 0 ? 0 : 12}px)`)); }
  function step(from, to, word) {
    const next = from.pop(); if (!next) return; const key = next.guests !== now.guests ? 'guests' : 'bend'; to.push(now); if (key === 'guests') before = now.guests; now = next; show(key); say(`${word}. ${told_[key](now)}`);
    // A button that has nothing left to do must not take the focus with it.
    const button = at(word === 'Undone' ? 'undo' : 'redo'); if (button.disabled) at(word === 'Undone' ? 'redo' : 'undo').focus();
  }

  // ---- Drawing
  const view = () => { const c = cam.get(); return { ...c, fov: c.fov * RAD }; };
  const look = () => looks[dark.matches ? 'dark' : 'light'];
  function load() {
    const { sky, intensity, sun, lamp: lit, exposure, wood, rough } = look(); built = builder.build(scene, time); const materials = { ...built.materials };
    for (const kind of ['invitation', 'budget']) { const id = paperIn[kind]; if (id && textures[`paper-${kind}`]) materials[id] = { ...materials[id], map: `paper-${kind}`, color: [1, 1, 1] }; }
    materials[arms] = { ...materials[arms], ...GRAPHITE }; materials.table = { color: wood, metal: 0, rough, map: 'wood' }; textures.wood ||= texture('wood', 1024, 7);
    const items = [...built.items.map(drape), { id: 'table', name: 'Table', mesh: top, matrix: translate(TABLE), mat: 'table', mats: ['table'] }], lights = built.lights.map((l) => ({ ...l, intensity: l.intensity * (l.type === 'sun' ? sun : lit) }));
    gl.setScene(items, materials, textures, { lights, cube: skies[sky] ||= environment(sky, 128), intensity, exposure }); stale = false;
  }
  const options = (more) => ({ background: null, aa: quality < .7 ? 'off' : 'msaa', target: '16f', post: { bloom: { strength: .07, threshold: 1, knee: .5, spread: .62 }, grain: 0, tone: 'filmic' }, ...more });
  const moving = () => playing || performance.now() - movedAt < 220;
  function ask() { dirty = true; if (!frame && live && seen && gl && !document.hidden) frame = requestAnimationFrame(draw); }
  function touch() { movedAt = performance.now(); ask(); }
  function draw(t) {
    frame = 0; if (!live || !gl) return; const gap = lastAt ? t - lastAt : 0; lastAt = t; let more = false;
    if (playing) { time = Math.min(first.anim.length, time + Math.min(.05, gap / 1000)); stale = true; clock(); if (time >= first.anim.length) { playing = false; hinge(); say('The shade is spread out.'); } }
    // A picture that comes too slowly while something moves gets fewer dots, and gets them back when it rests.
    if (moving() && gap > 0 && gap < 400) { slow = slow * .8 + gap * .2; if (slow > 40 && quality > .5) { quality -= .1; slow = 20; } } else if (!moving()) quality = 1;
    const tracing = light !== 'fast' && canTrace && !gl.isLost(), rest = !moving(), was = dirty; dirty = false;
    gl.resize(W, H, Math.min(flat ? 1 : 2, devicePixelRatio || 1) * (rest ? 1 : quality)); if (stale) { load(); dirty = false; }
    if (was || !tracing || !rest) { gl.render(view(), options()); if (tracing && light === 'both') half(); }
    if (!tracing || !rest) rays.hidden = true;
    if (tracing && rest) {
      if (was) begun = performance.now();
      traced = tracer.frame(view(), options({ samples: SAMPLES, bounces: 6, ms: W < 600 ? 9 : 14, tolerance: .005 })); more = traced.state === 'tracing';
      if (traced.state === 'unsupported') { say(`Ray tracing stopped. ${traced.reason}`); choose('fast'); return; }
      samples(traced);
    }
    place(); canvas.classList.add('here'); stage.classList.add('live'); if (playing || more || dirty || (tracing && !rest) || (!rest && quality < 1)) { if (!frame && seen && !document.hidden) frame = requestAnimationFrame(draw); } else lastAt = 0;
  }
  /** The fast picture over the traced one, cut at the seam. */
  function half() { if (over.width !== canvas.width) over.width = canvas.width; if (over.height !== canvas.height) over.height = canvas.height; pen.clearRect(0, 0, over.width, over.height); pen.drawImage(canvas, 0, 0); }
  function samples(r) {
    const busy = r.state === 'tracing', late = busy && performance.now() - begun > 6000 && r.samples < 40; rays.hidden = !busy; rays.style.transform = `scaleX(${r.progress ?? 0})`;
    const text = busy ? `${r.samples} of ${SAMPLES} rays for each dot.${late ? ' That takes a while on this device. Quick light stays quick.' : ' It gets clearer while the picture stands still.'}` : `Done after ${r.samples} rays for each dot, traced on your graphics chip.`;
    if (text !== told) at('samples').textContent = told = text;
  }

  // ---- The handle on the arm
  const bounds = { min: [-1, -.1, -1], max: [1, 1, 1] };
  const spot = (p) => { const q = moved(lens(view(), W / H, bounds).vp, p); return [(q[0] + 1) / 2 * W, (1 - q[1]) / 2 * H]; };
  const middle = (bend) => { const s = withBend(bend); return moved(worldMatrix(s, arm.id), point(curvePieces(s.objects[arm.id].source), .5)); };
  function place() { if (flat && !W) return; const [x, y] = spot(middle(+at('bend').value)); grip.hidden = !(x > 0 && x < W && y > 0 && y < H); grip.style.left = `${x}px`; grip.style.top = `${y}px`; }
  function preview(bend) { scene = withBend(bend); at('bend').value = bend; fill(at('bend'), 0); at('bend-now').textContent = bent(bend); stale = true; touch(); }
  function drag(e, go, done) {
    if (e.button > 0) return; e.preventDefault(); e.stopPropagation(); const target = e.currentTarget, off = new AbortController(), end = () => { off.abort(); target.classList.remove('held'); done?.(); };
    target.setPointerCapture(e.pointerId); target.classList.add('held'); const from = [e.clientX, e.clientY]; target.addEventListener('pointermove', (m) => go(m.clientX - from[0], m.clientY - from[1], m), { signal: off.signal }); for (const k of ['pointerup', 'pointercancel']) target.addEventListener(k, end, { signal: off.signal });
  }
  on(grip, 'pointerdown', (e) => { const from = +at('bend').value, a = spot(middle(from)), b = spot(middle(from + (from > 50 ? -10 : 10))), k = from > 50 ? -10 : 10, d = [(b[0] - a[0]) / k, (b[1] - a[1]) / k], l = Math.max(.01, d[0] ** 2 + d[1] ** 2); drag(e, (x, y) => preview(Math.round(clamp(from + (x * d[0] + y * d[1]) / l, -100, 100))), () => change('bend', +at('bend').value)); });
  on(at('bend'), 'input', () => preview(+at('bend').value)); on(at('bend'), 'change', () => change('bend', +at('bend').value));

  // ---- Looking around
  const turn = (dx, dy) => { own = true; move++; cam.orbit(dx, dy); for (let i = 0; i < 8 && cam.get().eye[1] < .02; i++) cam.orbit(0, .04); touch(); };
  const zoom = (k) => { if (cam.away() * k > .22 && cam.away() * k < 2.4) cam.zoom(k); own = true; move++; touch(); };
  const home = () => { near(false); own = false; glide(fitted()); say('The view is as at the start.'); };
  /** The view of the start. A narrow picture steps back, so that the whole lamp stays in it. */
  const fitted = (from = first.camera, room = 1.08) => { const c = orbitCamera(from), wide = W / H; if (wide < room) c.zoom(clamp(room / wide, 1, 1.7)); return c.get(); };
  const fit = () => cam.set(fitted());
  /** Goes to a view in one short move. With less motion it is there at once. */
  function glide(to) {
    const from = cam.get(), begin = performance.now(), run = ++move; if (simple()) { cam.set(to); touch(); return; }
    const go = (t) => { if (run !== move || !live) return; const k = clamp((t - begin) / MOVE, 0, 1), e = 1 - (1 - k) ** 3, mix = (a, b) => a.map((v, i) => v + (b[i] - v) * e); cam.set({ eye: mix(from.eye, to.eye), target: mix(from.target, to.target), up: mix(from.up, to.up), fov: from.fov + (to.fov - from.fov) * e }); touch(); if (k < 1) requestAnimationFrame(go); };
    requestAnimationFrame(go);
  }
  /** Close to the two papers and back. */
  function near(on) { reading = on; at('look').textContent = on ? 'Back to the lamp' : 'Look at the paper'; }
  on(at('look'), 'click', () => { if (reading) { home(); return; } near(true); own = true; glide(fitted(PAPERS, 1.3)); say('Close to the two papers.'); });
  let last = null;
  on(canvas, 'pointerdown', (e) => { if (e.button > 0) return; last = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); stage.classList.add('held'); });
  on(canvas, 'pointermove', (e) => { if (!last) return; turn(-(e.clientX - last[0]) / W * 4, (e.clientY - last[1]) / H * 2.4); last = [e.clientX, e.clientY]; });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) on(canvas, k, () => { last = null; stage.classList.remove('held'); });
  on(canvas, 'wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoom(Math.exp(e.deltaY * .01)); }, { passive: false });
  const keys = { ArrowLeft: () => turn(-.12, 0), ArrowRight: () => turn(.12, 0), ArrowUp: () => turn(0, .08), ArrowDown: () => turn(0, -.08), '+': () => zoom(.88), '=': () => zoom(.88), '-': () => zoom(1.14), ',': () => { own = true; cam.roll(.06); touch(); }, '.': () => { own = true; cam.roll(-.06); touch(); }, 0: home };
  on(canvas, 'keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || !keys[e.key]) return; e.preventDefault(); keys[e.key](); });
  for (const [name, go] of [['left', () => turn(-.35, 0)], ['right', () => turn(.35, 0)], ['near', () => zoom(.84)], ['far', () => zoom(1.19)], ['reset', home]]) on(at(name), 'click', go);

  // ---- The hinge
  const clock = () => { at('time').value = time; fill(at('time'), 0); { const deg = Math.round(time / first.anim.length * 90); at('time-now').textContent = deg <= 0 ? 'folded' : deg >= 90 ? 'spread out' : `${deg}°`; } };
  const hinge = () => { at('play').textContent = playing ? 'Pause' : !simple() ? 'Play the hinge' : time >= first.anim.length ? 'Fold the shade' : 'Open the shade'; };
  on(at('time'), 'input', () => { playing = false; time = +at('time').value; clock(); hinge(); stale = true; touch(); });
  on(at('play'), 'click', () => {
    if (simple()) { time = time >= first.anim.length ? 0 : first.anim.length; stale = true; clock(); touch(); say(time ? 'The shade is spread out.' : 'The shade is folded.'); } else { playing = !playing; if (playing && time >= first.anim.length) time = 0; lastAt = 0; stale = true; ask(); }
    hinge();
  });

  // ---- The light
  function choose(kind) {
    light = kind; for (const input of at('light').querySelectorAll('input[type="radio"]')) input.checked = input.value === kind;
    seam.hidden = over.hidden = at('split-part').hidden = kind !== 'both'; if (kind === 'fast') at('samples').textContent = told = flat ? 'This browser offers no WebGL here, so the lamp is drawn in a simple way and without ray tracing.' : `Fast: redrawn as you move. The term for it is raster, with a shadow map.${canTrace ? '' : ` Ray tracing doesn’t work on this device. ${tracer.reason()}`}`; divide(+at('split').value); ask();
  }
  function divide(v) { at('split').value = v; fill(at('split'), 5); at('split-now').textContent = `${Math.round(v)} %`; seam.style.left = `${v}%`; over.style.clipPath = `inset(0 ${100 - v}% 0 0)`; }
  on(at('light'), 'change', (e) => { if (e.target.name === 'light') choose(e.target.value); }); on(at('split'), 'input', () => divide(+at('split').value));
  on(seam, 'pointerdown', (e) => { const from = +at('split').value; drag(e, (x) => divide(clamp(from + x / W * 100, 5, 95))); });

  // ---- The guests
  const field = panel.querySelector('[name="guests"]');
  on(field, 'change', () => { const n = Number(field.value); if (!field.value.trim() || !Number.isInteger(n) || n < FEWEST || n > MOST) { field.value = now.guests; say(`Type a whole number from ${FEWEST} to ${MOST}. It is still ${now.guests}.`); } else change('guests', n); });
  on(at('fewer'), 'click', () => change('guests', Math.max(FEWEST, now.guests - 1))); on(at('more'), 'click', () => change('guests', Math.min(MOST, now.guests + 1)));
  on(at('undo'), 'click', () => step(past, future, 'Undone')); on(at('redo'), 'click', () => step(future, past, 'Done again'));

  // ---- The place on the page
  const sized = new ResizeObserver(() => { const r = stage.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; if (!own) fit(); ask(); }), away = new IntersectionObserver((list) => { seen = list.at(-1).isIntersecting; if (seen) ask(); else rest(); });
  sized.observe(stage); away.observe(stage); on(dark, 'change', () => { stale = true; ask(); }); on(document, 'visibilitychange', () => { if (!document.hidden) ask(); });
  /** Stands still until somebody goes on. */
  function rest() { if (playing) { playing = false; hinge(); } }
  function stop() {
    if (!live) return; live = false; if (frame) cancelAnimationFrame(frame); listen.abort(); sized.disconnect(); away.disconnect(); tracer?.dispose?.(); gl?.dispose(); for (const e of [canvas, over, rays, seam, grip]) e.remove(); box.classList.remove('lamp-bare'); stage.classList.remove('live');
    ended();
  }
  on(at('stop'), 'click', stop);
  { const r = stage.getBoundingClientRect(); if (r.width) { W = r.width; H = r.height; fit(); } }
  clock(); hinge(); show(); choose('fast');
  say(!gl ? 'This device can’t draw in 3D. The number of guests works all the same.' : flat ? 'Ready, in a simple drawing.' : 'The 3D view is ready.');
  return { pause: rest, change: () => { hinge(); if (simple()) rest(); }, focus: () => (gl ? canvas : field).focus({ preventScroll: true }), stop };
}
