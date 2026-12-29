// "Still pictures only": the button is on the home page where something moves, and the choice lives in the address, nowhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { inputs } from '../tools/stage.mjs';

const build = async (mascot) => { const given = inputs({ mascot }); return buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }); };

test('the button is on the pages where something moves, only with the mascot, and nowhere else', async () => {
  const full = await build(true), plain = await build(false);
  assert.equal(full['robot/index.html'].match(/<button type="button" class="button button-quiet waiting" id="stills">Still pictures only<\/button>/g)?.length, 1);
  for (const [f, html] of Object.entries(full)) if (f.endsWith('.html') && f !== 'robot/index.html') assert.doesNotMatch(html, /id="stills"/, f);
  assert.match(full['index.html'], /<button type="button" id="world-still" hidden>Still pictures only<\/button>/); for (const [f, html] of [...Object.entries(full), ...Object.entries(plain)]) if (f.endsWith('.html') && html !== full['index.html']) assert.doesNotMatch(html, /id="world-(?:still|sound)"/, f);
  for (const [f, html] of Object.entries(plain)) if (f.endsWith('.html')) assert.doesNotMatch(html, /id="stills"/, f);
});

test('pressing it begins the simple view and marks the address, and it can be undone', async (t) => {
  const told = [], still = { matches: false }, document = { URL: 'https://example.org/site/#top', addEventListener() {}, hidden: false };
  const stand = { matchMedia: () => still, navigator: {}, document, history: { state: null, replaceState: (_, __, to) => { document.URL = String(to); } } };
  const before = Object.fromEntries(Object.keys(stand).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, value] of Object.entries(stand)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  t.after(() => { for (const [k, d] of Object.entries(before)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; });
  const load = (n) => import(`../assets/motion.mjs?${n}`), m = await load(1);
  m.join({ pause: () => told.push('pause'), change: () => told.push('change') });
  assert.equal(m.simple(), false); m.stillOnly(true);
  assert.deepEqual([m.simple(), m.chosen(), m.asked(), document.URL, told], [true, true, false, 'https://example.org/site/?still#top', ['pause', 'change']]);
  // Opened again at that address, nothing moves from the start.
  assert.equal((await load(2)).simple(), true);
  told.length = 0; m.stillOnly(false); assert.deepEqual([m.simple(), m.chosen(), document.URL, told], [false, false, 'https://example.org/site/#top', ['change']]);
});

test('the button is never wider than its line, also with large text on a small phone', () => {
  assert.match(readFileSync(new URL('../assets/site.css', import.meta.url), 'utf8'), /\n\.stills \.button \{[^}]*min-width: min\(11rem, 100%\);/);
});
