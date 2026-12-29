import { asked, chosen, join, simple, stillOnly } from './motion.mjs';
// The home page as one way through a 3D world. The scroll bar says where on the way we are, a clock of its own moves what lives there, and the pointer only leans the view a little.
// The words are ordinary HTML that is always in the page. Without this file, or for people who want no motion, they stand below each other with still pictures.
const world = document.getElementById('world'), stage = document.getElementById('world-stage'), body = document.body, root = document.documentElement;
const find = (s, from = world) => from.querySelector(s), brand = find('.brand', body), menu = find('.top nav', body), release = find('.world-release'), tools = find('.world-tools'), down = find('.world-down'), noise = document.getElementById('world-sound'), still = document.getElementById('world-still');
// Where on the way the words of a part can be read: from, to, and the best place for a link that leads there.
const PARTS = [['mountains', -1, 0.125, 0], ['chat', 0.272, 0.342, 0.302], ['documents', 0.372, 0.422, 0.392], ['rings', 0.495, 0.635, 0.555], ['robot', 0.852, 2, 0.95]].map(([id, from, to, at]) => { const el = document.getElementById(`part-${id}`); return { id, from, to, at, el, words: find('.part-words', el), shown: false }; });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)), KEEP = 'denbox-sound';
let on = null, tries = 0, said = null; // what runs now, or null while the still pictures are shown

/** How far the scroll bar can go, and where the way begins. Measured again when the window or the page changes its size. */
let measured = null; const way = () => measured ??= { top: world.offsetTop, long: Math.max(1, world.offsetHeight - stage.offsetHeight), high: stage.offsetHeight };
new ResizeObserver(() => { measured = null; }).observe(body);
const place = () => { const { top, long } = way(); return clamp((scrollY - top) / long); };
/** The part that an address such as #local-chat belongs to. */
const partOf = (hash) => { let el = null; try { el = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1))); } catch { /* not an address of ours */ } return el ? PARTS.find((x) => x.el.contains(el)) : null; };
function go(part, at = part.at) { const { top, long } = way(); scrollTo({ top: Math.round(top + at * long), behavior: 'instant' }); }

function begin() {
  const small = matchMedia('(pointer: coarse)').matches || innerWidth < 760 || (navigator.hardwareConcurrency ?? 8) <= 4;
  const run = on = { small, canvas: document.createElement('canvas'), kit: null, gl: null, robot: null, p: 0, speed: 0, time: 2.2, last: null, frame: 0, budget: small ? 1.5e6 : 3.4e6, ratio: 1, slow: [], calm: 0, before: 0, fixed: false, lean: [0, 0], mouse: { x: 0, y: 0, much: 0, speed: 0, at: -9, inside: false }, veils: new Map(), pose: 1, hello: null, wake: null, unfold: null, pulse: null, sound: null, away: false, end: new AbortController(), lines: null };
  const listen = (target, name, call, more = {}) => target.addEventListener(name, call, { signal: run.end.signal, ...more });
  body.classList.add('moving'); measured = null; run.canvas.className = 'world-view'; run.canvas.setAttribute('aria-hidden', 'true'); stage.prepend(run.canvas); still.textContent = 'Still pictures only'; still.hidden = false;
  const part = partOf(new URL(document.URL).hash); if (part) go(part);
  // When the page has loaded, a browser goes by itself to the address, or to where somebody was before. The view is there at once, without a flight.
  if (document.readyState !== 'complete') listen(window, 'load', () => setTimeout(() => { if (on !== run) return; if (part) go(part); run.p = place(); }), { once: true });
  run.p = place(); lines(run); doors(run, listen); words(run, true); bar();
  listen(window, 'scroll', bar, { passive: true });
  listen(window, 'hashchange', () => { const to = partOf(new URL(document.URL).hash); if (to) go(to); });
  listen(document, 'click', (e) => { const a = e.target.closest?.('a[href^="#"]'), to = a && partOf(a.hash); if (to) requestAnimationFrame(() => go(to)); });
  listen(window, 'pointermove', (e) => { if (e.pointerType === 'touch') return; const m = run.mouse, x = e.clientX / innerWidth * 2 - 1, y = 1 - e.clientY / innerHeight * 2; m.speed = Math.min(1, m.speed + Math.hypot(x - m.x, y - m.y) * 1.5); m.x = x; m.y = y; m.at = run.time; m.inside = true; }, { passive: true });
  listen(root, 'pointerleave', () => { run.mouse.inside = false; });
  listen(window, 'resize', () => { measured = null; fit(run); }); listen(document, 'visibilitychange', () => { run.last = null; run.sound?.hold(document.hidden); });
  run.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (on !== run) return; stop(); if (++tries < 4) setTimeout(() => { if (!on && !simple()) begin(); }, 900); });
  new IntersectionObserver((seen) => { const away = !seen.at(-1).isIntersecting; if (on !== run) return; run.away = away; run.last = null; run.sound?.hold(away || document.hidden); if (!away) next(run); }).observe(stage);
  // The sound is on unless somebody has turned it off. Most browsers let it begin only with the first press or key, so it tries at once and then with each of them until it is heard.
  noise.hidden = typeof AudioContext !== 'function'; let was = said; try { was ??= localStorage.getItem(KEEP); } catch { /* nothing is kept here */ }
  label(was !== 'off'); if (was !== 'off' && !noise.hidden) { run.wish = true; for (const kind of ['pointerup', 'touchend', 'click', 'keyup']) listen(window, kind, (e) => { if (!tools.contains(e.target)) wished(run); }, { passive: true }); }
  listen(noise, 'click', () => loud(run, noise.getAttribute('aria-pressed') !== 'true', true));
  import('./world/start.mjs').then((kit) => { run.kit = kit; return kit.begin(run.canvas, { small, model: world.dataset.model, first: (w) => { if (on !== run) return; run.gl = w; fit(run); next(run); } }); }).then((made) => {
    if (on !== run) { made?.world.free(); return; } if (!made) throw new Error('no 3D here'); run.robot = made.robot; run.slow = []; run.calm = 40; ready(run);
  }).catch(() => { if (on === run) { stop(); tries = 9; } });
}
/** The first picture is there: it takes the place of the still one, and the words find their letters. */
function ready(run) { run.canvas.classList.add('here'); body.classList.add('settled'); for (const x of PARTS) if (x.shown) speak(run, x); wished(run); }

function stop() {
  const run = on; if (!run) return; on = null; cancelAnimationFrame(run.frame); run.end.abort(); run.sound?.end(); run.gl?.free(); run.canvas.remove(); run.lines.svg.remove(); for (const t of run.lines.tags) t.remove();
  body.classList.remove('moving', 'past', 'settled'); measured = null; for (const x of PARTS) x.el.classList.remove('shown'); for (const b of world.querySelectorAll('.doors button, .his button')) b.hidden = true; for (const li of world.querySelectorAll('.doors li')) delete li.dataset.at; noise.hidden = true; label(false);
  still.textContent = 'Allow movement'; still.hidden = asked() || !chosen();
}
function change() { if (simple()) stop(); else if (!on && tries < 9) begin(); if (!on) { still.textContent = 'Allow movement'; still.hidden = asked() || !chosen(); } }

/** Below the world the menu becomes the usual bar. */
function bar() { const { top, long, high } = way(); body.classList.toggle('past', scrollY > top + long + high - 90); }

function fit(run) {
  if (!run.gl) return; const w = stage.clientWidth, h = stage.clientHeight; run.ratio = Math.min(devicePixelRatio || 1, run.small ? 1.75 : 2, Math.sqrt(run.budget / (w * h)));
  run.gl.size(Math.max(2, Math.round(w * run.ratio)), Math.max(2, Math.round(h * run.ratio))); run.boxes = null; run.calm = 25;
}
/** Fewer dots if the pictures come too slowly. If that doesn't help, the browser itself holds them back, and the dots return. */
function pace(run, dt) {
  if (run.calm > 0) { run.calm--; return; } if (run.fixed && run.slow.length > 90) run.slow = []; run.slow.push(dt); if (run.slow.length < 48) return;
  const mean = [...run.slow].sort((a, b) => a - b)[24]; run.slow = [];
  if (run.before && mean > run.before * 0.88) { run.budget /= 0.62; run.fixed = true; run.before = 0; fit(run); return; }
  if (run.fixed || mean < 0.0195) { run.before = 0; if (mean > 0.07) { tries = 9; stop(); } return; }
  if (run.budget > 3.2e5) { run.before = mean; run.budget *= 0.62; fit(run); } else if (mean > 0.05) { tries = 9; stop(); }
}

function next(run) { cancelAnimationFrame(run.frame); if (on === run && !run.away && run.gl) run.frame = requestAnimationFrame((now) => step(run, now)); }
function step(run, now) {
  next(run); const real = run.last === null ? 0 : (now - run.last) / 1000, dt = Math.min(0.05, real); run.last = now; run.time += dt; if (real > 0 && real < 0.5) pace(run, real); if (on !== run) return;
  // The way is followed softly, and never faster than the eye can.
  const to = place(), was = run.p; let p = toward(run.p, to, 5.2, dt); const most = 0.42 * dt; p = clamp(p, run.p - most, run.p + most); if (Math.abs(to - p) < 1e-5) p = to; run.p = p; run.speed = toward(run.speed, dt ? Math.abs(p - was) / dt : 0, 6, dt);
  const m = run.mouse, held = m.inside && run.time - m.at < 1.6 ? 1 : 0; m.much = toward(m.much, held, held ? 7 : 2.2, dt); m.speed = toward(m.speed, 0, 3.5, dt); run.lean[0] = toward(run.lean[0], m.inside ? m.x : 0, 2.6, dt); run.lean[1] = toward(run.lean[1], m.inside ? m.y : 0, 2.6, dt);
  words(run); alive(run); const input = { p, time: run.time, step: dt, ratio: run.ratio, lean: run.lean, pointer: [m.x, m.y, m.much, m.speed], veils: veils(run, dt), pose: STAND[run.pose], hello: run.hello, wake: run.wake, unfold: run.unfold, pulse: run.pulse, lift: run.robot?.lift, spot: run.robot?.spot };
  const drawn = run.gl.draw(input); if (drawn) pull(run, drawn); run.sound?.follow(p, run.speed, run.time);
}

/** Shows the words of the part we are in. */
function words(run, first = false) {
  for (const x of PARTS) { const now = run.p >= x.from && run.p <= x.to; if (now === x.shown && !first) continue; x.shown = now; x.el.classList.toggle('shown', now); run.boxes = null; if (now && x.id === 'robot') run.hello = run.time; if (now && !first && run.kit) speak(run, x); }
  const early = run.p < 0.125; if (early !== run.early) { run.early = early; down.classList.toggle('shown', early); release.classList.toggle('shown', early); run.boxes = null; if (early && !first && run.kit) for (const e of release.querySelectorAll('p')) run.kit.scramble(e.querySelector('a') ?? e); }
}
const speak = (run, x) => x.words.querySelectorAll('h1, h2, p:not(:has(a)), p > a:only-child').forEach((e, i) => run.kit.scramble(e, { delay: i * 110 }));

/** Letters are white. Where they stand, the sides of the picture lie in a soft shade, so that they can be read on snow and on light. On a narrow screen it is the top and the bottom. */
function veils(run, dt) {
  if (!run.boxes) {
    run.boxes = new Map(); const w = stage.clientWidth, h = stage.clientHeight, narrow = w < 768, s = stage.getBoundingClientRect(), soft = narrow ? 210 : Math.min(560, w * 0.3);
    const around = (key, list, more = {}) => { const all = list.map((e) => e.getBoundingClientRect()).filter((r) => r.width); if (!all.length) return; let l = Math.min(...all.map((r) => r.left)) - s.left, r = Math.max(...all.map((x) => x.right)) - s.left, t = Math.min(...all.map((x) => x.top)) - s.top, b = Math.max(...all.map((x) => x.bottom)) - s.top; if (key === 'left') l = -soft; if (key === 'right') r = w + soft; if (key === 'left' || key === 'right') { t = -9000; b = h + 9000; } if (key === 'top') { t = -soft; l = 0; r = w; } if (key === 'bottom') { b = h + soft; l = 0; r = w; } run.boxes.set(key, { x: (l + r) / 2, y: (t + b) / 2, w: (r - l) / 2, h: (b - t) / 2, soft, most: narrow ? 0.142 : 0.168, ...more }); };
    const x = PARTS.find((y) => y.shown), his = x?.id === 'robot', early = run.early ? [release] : [], own = x ? [x.words] : [];
    if (narrow) { around('top', [brand, ...early, ...his ? own : []], his ? { soft: 300 } : {}); around('bottom', [tools, ...his ? [] : own], x?.id === 'rings' ? { soft: 320 } : {}); } else { const left = x?.id === 'chat'; around('left', [brand, tools, ...early, ...left ? own : []]); around('right', [menu, ...left ? [] : own], x?.id === 'documents' ? { soft: soft * 1.5 } : {}); }
    if (h < 528 && !narrow) around('row', [tools, menu, ...his ? [x.el.querySelector('.doors ul')] : []], { soft: 90 }); // the row at the bottom of a phone on its side
    else if (his) around('doors', [...x.el.querySelectorAll('.doors li, .his')], { soft: narrow ? 130 : 120, most: narrow ? 0.145 : 0.105 }); if (run.early && !narrow) around('down', [down], { soft: 80 });
  }
  const list = []; for (const key of new Set([...run.veils.keys(), ...run.boxes.keys()])) { const now = run.boxes.get(key); let v = run.veils.get(key); if (!v) run.veils.set(key, v = { ...now, much: 0 }); if (now) for (const k in now) v[k] = v.much < 0.02 ? now[k] : toward(v[k], now[k], 5, dt); v.much = toward(v.much, now ? 1 : 0, 6, dt); if (!now && v.much < 0.01) run.veils.delete(key); else list.push(v); }
  return list;
}

/** Fine lines from the words to places on the crystals. They are drawn again with every picture, because the crystals turn. */
function lines(run) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), draw = [0, 1, 2].map(() => { const l = document.createElementNS(NS, 'path'); svg.append(l); return l; }); svg.classList.add('world-lines'); svg.setAttribute('aria-hidden', 'true'); stage.append(svg);
  const tags = [0, 1].map(() => { const t = document.createElement('span'); t.className = 'world-tag'; t.setAttribute('aria-hidden', 'true'); stage.append(t); return t; }); run.lines = { svg, draw, tags, much: 0, of: -1 };
}
/** How he stands for each of the three doors: calm for the one in the middle. */
const STAND = [1, 0, 2];
const TAGS = [['your words', 'the answer'], ['the file', 'the page']];
function pull(run, drawn) {
  const l = run.lines, x = PARTS.find((y) => y.shown && (y.id === 'chat' || y.id === 'documents')), of = x ? Number(x.id === 'documents') : l.of; l.much = clamp(l.much + (x && of === l.of ? 0.03 : -0.07)); if (x && l.much === 0 && l.of !== of) { l.of = of; l.tags.forEach((t, i) => { t.textContent = TAGS[of][i]; run.kit.scramble(t, { delay: 300 + i * 160 }); }); }
  l.svg.classList.toggle('shown', l.much > 0); if (l.much === 0) l.tags.forEach((t) => t.classList.remove('shown')); if (l.much === 0 || l.of < 0) return;
  const w = stage.clientWidth, h = stage.clientHeight, narrow = w < 760, words = PARTS[1 + l.of].words, head = words.firstElementChild, a = head.getBoundingClientRect(), b = stage.getBoundingClientRect(), right = !narrow && l.of === 1, e = l.much * l.much * (3 - 2 * l.much);
  const at = run.kit.points(run.time, run.p, [run.mouse.x, run.mouse.y, run.mouse.much]).filter((q) => q.crystal === l.of).map((q) => { const [u, v] = run.kit.seen(drawn.all, q.at); return [(u + 1) / 2 * w, (1 - v) / 2 * h]; });
  // The first line goes on from the rule under the heading.
  const y = narrow ? a.top - b.top - 12 : a.bottom - b.top + 8, from = right ? words.getBoundingClientRect().right - b.left : a.left - b.left, turnAt = narrow ? from + 90 : right ? words.getBoundingClientRect().left - b.left - 26 : words.getBoundingClientRect().right - b.left + 26, [px, py] = narrow ? at.reduce((m, q) => (Math.abs(q[1] - y + 90) < Math.abs(m[1] - y + 90) ? q : m)) : right ? at.reduce((m, q) => (q[0] > m[0] ? q : m)) : at.reduce((m, q) => (q[0] < m[0] ? q : m));
  const path = [[from, y], [turnAt, y], [px, py]], lens = [Math.abs(turnAt - from), Math.hypot(px - turnAt, py - y)], much = e * (lens[0] + lens[1]), one = Math.min(1, much / lens[0]), two = clamp((much - lens[0]) / lens[1]), f = (n) => n.toFixed(1);
  l.draw[0].setAttribute('d', `M${f(from)} ${f(y)}L${f(from + (turnAt - from) * one)} ${f(y)}${two > 0 ? `L${f(turnAt + (px - turnAt) * two)} ${f(y + (py - y) * two)}` : ''}`);
  const name = brand.getBoundingClientRect().bottom - b.top + 26;
  at.filter((q) => q[0] !== px || q[1] !== py).slice(0, 2).forEach(([qx, qy], i) => { const side = i ? -1 : 1, long = narrow ? 34 : 64, ex = qx + side * (narrow ? 12 : 26), ey = qy + (i ? 34 : -34), t = l.tags[i]; l.draw[i + 1].setAttribute('d', `M${f(qx)} ${f(qy)}L${f(qx + (ex - qx) * e)} ${f(qy + (ey - qy) * e)}${e > 0.7 ? `L${f(ex + side * long * (e - 0.7) / 0.3)} ${f(ey)}` : ''}`); t.style.transform = `translate(${f(clamp(side > 0 ? ex + 4 : ex - t.offsetWidth - 4, 12, w - t.offsetWidth - 12))}px, ${f(ey - 24)}px)`; const near = narrow && (ey < name || ey > y - 14); t.classList.toggle('shown', l.much > 0.6 && !near); l.draw[i + 1].style.opacity = near ? 0 : 1; }); // on a phone never on the logo or the words
}

/** Wakes him, or lets him rest: then he folds up and is a box of stone again. */
function call(run, up) {
  const wake = document.getElementById('wake'), name = wake.textContent.replace(/^Wake |^Let | rest$/g, ''); run.wake = [run.time, up ? 1 : 0]; wake.textContent = up ? `Let ${name} rest` : `Wake ${name}`; run.pulse = [run.time, up ? 0.8 : 0.4]; run.sound?.ice(0.8, 1.2);
}
/** He wakes by himself a moment after a visitor has come to him. Far away from him he is a box again, so that it can be seen once more. A choice with the button counts until then. */
function alive(run) {
  if (run.robot && !run.wake && PARTS.at(-1).shown && run.p > 0.9 && run.time - run.hello > 1.1) call(run, true); else if (run.wake && run.p < 0.7) { call(run, false); run.wake = null; run.unfold = null; }
}
/** Three doors at the end of the way: arrows, swipes and arrow keys turn them, the one in the middle opens. They are ordinary links. */
function doors(run, listen) {
  const last = PARTS.at(-1); if (!last.el) return; const all = [...last.el.querySelectorAll('.doors li')], links = all.map((li) => find('a', li)), wake = document.getElementById('wake'), spread = document.getElementById('spread'), show = () => all.forEach((li, i) => { li.dataset.at = String((i - run.pose + 4) % 3 - 1); });
  function choose(i) { i = (i + 3) % 3; if (i === run.pose) return; run.pose = i; run.pulse = [run.time, 1]; show(); run.kit?.scramble(links[i]); run.sound?.ice(0.3 + i * 0.25, 1.4); }
  for (const b of last.el.querySelectorAll('button')) b.hidden = false; show(); let down = -1, touch = null;
  listen(find('.turn-back', last.el), 'click', () => choose(run.pose - 1)); listen(find('.turn-on', last.el), 'click', () => choose(run.pose + 1));
  links.forEach((a, i) => { listen(a, 'pointerdown', () => { down = run.pose; }); listen(a, 'focus', () => { if (a.matches(':focus-visible')) choose(i); }); listen(a, 'click', (e) => { const was = down; down = -1; if (was >= 0 && was !== i && !e.metaKey && !e.ctrlKey) { e.preventDefault(); choose(i); } }); });
  listen(document, 'keydown', (e) => { down = -1; if (!last.shown || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.closest?.('input, select, textarea, [popover]')) return; e.preventDefault(); const inside = links.includes(document.activeElement); choose(run.pose + (e.key === 'ArrowLeft' ? -1 : 1)); if (inside) links[run.pose].focus({ preventScroll: true }); });
  listen(stage, 'touchstart', (e) => { touch = last.shown && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  listen(stage, 'touchend', (e) => { if (!touch) return; const x = e.changedTouches[0].clientX - touch[0], y = e.changedTouches[0].clientY - touch[1]; touch = null; if (Math.abs(x) > 44 && Math.abs(x) > 1.5 * Math.abs(y)) choose(run.pose + (x < 0 ? 1 : -1)); }, { passive: true });
  if (/^Let /.test(wake.textContent)) call(run, false); run.wake = null; listen(wake, 'click', () => call(run, !run.wake?.[1]));
  listen(spread, 'click', () => { if (!run.wake?.[1]) { call(run, true); return; } run.unfold = [run.time, 1]; run.pulse = [run.time + 0.6, 0.7]; run.sound?.ice(0.5, 1.2); });
}

function label(on) { noise.setAttribute('aria-pressed', String(on)); noise.lastElementChild.textContent = on ? 'Sound: On' : 'Sound: Off'; }
/** The sound nobody asked for by its button. It waits while the world is out of sight. */
function wished(run) { if (run.wish && !run.away && !document.hidden) loud(run, true); }
async function loud(run, want, keep = false) {
  if (keep) { run.wish = want; said = want ? 'on' : 'off'; label(want); try { localStorage.setItem(KEEP, want ? 'on' : 'off'); } catch { /* then it lasts until the page is left */ } }
  if (!run.kit) return;
  run.sound ??= want ? run.kit.createSound() : null; const heard = run.sound ? await run.sound.turn(want).catch(() => false) : false, now = want && heard; if (on !== run || (!keep && !run.wish)) return; if (now) run.wish = false; if (now || keep) label(now);
}

// Without his 3D model the page has no switches, and it stays with its still pictures.
if (world && noise) {
  still.addEventListener('click', () => { const to = PARTS.find((x) => x.shown) ?? PARTS[0], was = !!on; stillOnly(was); if (was) to.el.scrollIntoView({ block: 'start' }); still.focus({ preventScroll: true }); });
  join({ change }); if (typeof WebGL2RenderingContext !== 'function') tries = 9; change();
}
