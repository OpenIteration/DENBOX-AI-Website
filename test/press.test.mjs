// Two scripts that answer to a press or a finger, run here with a page made of the few things they ask for. No browser and no drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inputs } from '../tools/stage.mjs';

const { site } = inputs(), skip = !site.mascot.shown && 'without the mascot';
/** The script without its import lines, with what it imported and what a browser would give it handed in. */
function run(name, given) {
  const code = readFileSync(new URL(`../assets/${name}`, import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace("import('./living.mjs')", 'living()');
  new Function(...Object.keys(given), code)(...Object.values(given));
}
/** An element: it keeps what was set on it and who listens. Anything else asked of it does nothing. */
function element(more = {}) {
  const on = {};
  return { hidden: false, textContent: '', dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener: (type, does) => { (on[type] ??= []).push(does); }, send: (type, event) => { for (const does of on[type] ?? []) does(event); }, getBoundingClientRect: () => ({}), setAttribute() {}, append() {}, ...more };
}
const tick = () => new Promise((ok) => setImmediate(ok));

test('pressed again while the living mascot unfolds, he goes on himself', { skip }, async () => {
  let part, seen, running = true, asked = 0;
  // As in mind.mjs: false when he is folding already.
  const him = { running: () => running, unfold: () => ++asked === 1, start() {}, stop() {}, pause() {}, hello() {}, frame() {}, pictures: () => 100, set() {} };
  const picture = element(), canvas = element({ hidden: true, dataset: { model: 'm' }, getContext: () => ({ getExtension: () => null }) });
  const hold = element({ closest: () => ({ querySelector: () => picture }) });
  run('alive.mjs', {
    document: { querySelector: (s) => (s === 'canvas.alive' ? canvas : element()), getElementById: (id) => (id === 'alive' ? hold : element()), createElement: () => canvas, addEventListener() {}, readyState: 'complete' },
    window: { requestIdleCallback: (does) => does() }, navigator: {}, addEventListener() {}, setTimeout: () => 0, clearTimeout() {},
    IntersectionObserver: class { constructor(does) { seen = does; } observe() {} },
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }), living: async () => ({ live: () => him }),
    join: (p) => { part = p; }, pauseAll() {}, resumeAll() {}, simple: () => false,
  });
  assert.equal(part.unfold(), false, 'before he is there, the pictures do it');
  seen([{ isIntersecting: true, intersectionRatio: 1 }]); for (let i = 0; i < 5; i++) await tick();
  assert.equal(part.unfold(), false, 'seen is not enough: he waits until somebody wakes him');
  hold.send('click'); for (let i = 0; i < 5; i++) await tick();
  assert.equal(part.unfold(), true); assert.equal(part.unfold(), true, 'the second press is his too'); assert.equal(asked, 2);
  running = false; assert.equal(part.unfold(), false, 'standing still, the pictures do it');
});
test('on the 3D view two fingers zoom the page and do not turn him', { skip }, async () => {
  assert.match(readFileSync(new URL('../assets/site.css', import.meta.url), 'utf8'), /\.look \{[^}]*touch-action: pan-y pinch-zoom;/);
  const turns = element({ value: 0 }), look = element({ clientWidth: 0, clientHeight: 0, setPointerCapture() {} }), button = element({ style: {} });
  const view = element({ querySelectorAll: () => [element(), turns], querySelector: () => look });
  const slot = element({ nextElementSibling: view, querySelector: () => button, dataset: { model: 'm', fin: '0' } });
  const gl = new Proxy({ getProgramParameter: (_, what) => what === 'linked', LINK_STATUS: 'linked', ACTIVE_UNIFORMS: 'count' }, { get: (o, k) => (k in o ? o[k] : () => ({})) });
  run('figure.mjs', {
    document: { querySelectorAll: () => [slot], createElement: () => element({ getContext: () => gl }) },
    matchMedia: () => ({ addEventListener() {} }), ResizeObserver: class { observe() {} }, IntersectionObserver: class { observe() {} unobserve() {} },
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }), read: () => ({ nodes: [], meshes: [] }), extent: () => ({}),
    join() {}, simple: () => false, whenAway() {},
  });
  button.send('click'); for (let i = 0; i < 5; i++) await tick();
  const finger = (type, id, x) => look.send(type, { pointerId: id, isPrimary: id === 1, button: 0, clientX: x }), from = turns.value;
  finger('pointerdown', 1, 100); finger('pointermove', 1, 150); assert.equal(turns.value, from + 30, 'one finger turns him');
  finger('pointerdown', 2, 200); finger('pointermove', 1, 90); finger('pointermove', 2, 260); assert.equal(turns.value, from + 30, 'with a second one he stays');
  finger('pointerup', 2, 260); finger('pointerup', 1, 90);
  finger('pointerdown', 1, 100); finger('pointermove', 1, 80); assert.equal(turns.value, from + 18, 'and turns again with one');
});
