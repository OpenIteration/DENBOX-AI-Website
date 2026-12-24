import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { EMPTY, judgeMedia, readList } from '../tools/lib/media.mjs';
import { camera, extent, finOf, floor, pose, read, times, turned } from '../assets/glb.mjs';
import { makeFigure } from './media/make-figure.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs, root } from '../tools/stage.mjs';

const given = inputs(), made = inputs({ media: path.join(root, 'test/media') }), mascot = given.site.mascot.shown, releases = await collect({ snapshot: given.snapshot, approved: given.approved }), TAG = given.claims.source.tag;
// The whole list of the tests. Without the mascot the build leaves his sound and his figure out, but an entry is judged the same way.
const at = path.join(root, 'test/media'), whole = JSON.parse(readFileSync(path.join(at, 'media.json'))), wholeContent = Object.fromEntries(readList(whole).map((n) => [n, readFileSync(path.join(at, n))]));
const build = (media, mediaContent) => Object.fromEntries(Object.entries(buildSite({ ...given, media, mediaContent, releases })).map(([n, v]) => [n, typeof v === 'string' ? v : v.toString('latin1')]));
const judge = (files, media) => judgeSite({ files, site: given.site, claims: given.claims, approved: given.approved, media }).join('\n');
const empty = build(EMPTY, {}), full = build(made.media, made.mediaContent);

test('empty places leave nothing: no element, no words, no script, no permission', () => {
  for (const [f, text] of Object.entries(empty).filter(([n]) => n.endsWith('.html'))) assert.doesNotMatch(text, /<(?:video|audio|canvas|track)|class="(?:film|shot|play)|media-src|connect-src|film\.mjs|Turn sound on|assets\/media/, f);
  assert.equal(judge(empty, EMPTY), ''); assert.ok(!Object.keys(empty).some((n) => n.startsWith('assets/media/') || n === 'assets/film.mjs'));
});
test('today’s list holds nothing made up', () => { assert.ok(!given.media.madeUp); assert.ok(made.media.madeUp); });
test('filled places change only their own pages, and only what they need', () => {
  const changed = Object.keys(empty).filter((n) => empty[n] !== full[n]).sort(); assert.deepEqual(changed, ['index.html', 'privacy/website/index.html', 'tour/index.html']);
  assert.match(full['index.html'], /script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self'; base-uri/); if (mascot) assert.match(full['tour/index.html'], /script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri/); assert.doesNotMatch(full['tour/index.html'], /media-src/); assert.doesNotMatch(full['index.html'], /connect-src/);
  const still = build({ ...made.media, figure: null }, made.mediaContent); assert.doesNotMatch(still['tour/index.html'], /script-src|connect-src|<script|<input|<button type="button" class="button button-quiet waiting/);
  assert.equal(judge(full, made.media), ''); assert.match(judge(full, EMPTY), /not on the list/); assert.match(full['privacy/website/index.html'], mascot ? /They come from this website too/ : /has a film\. It comes from this website too/);
});
test('silent at first, never by itself, always with captions and text', { skip: !given.site.mascot.shown && 'without the mascot' }, () => {
  const home = full['index.html'], swap = (a, b) => { assert.ok(home.includes(a), a); return judge({ ...full, 'index.html': home.replace(a, b) }, made.media); };
  assert.match(home, /<button[^>]*id="unfold-sound" hidden>Turn sound on<\/button><audio preload="none" src/); assert.match(home, /Test pattern|test pattern/); assert.match(home, /<summary>Read what happens in the film<\/summary>/);
  assert.match(swap('<video controls muted', '<video controls'), /silent start/); assert.match(swap('<video controls', '<video autoplay controls'), /plays by itself/); assert.match(swap('<audio preload="none"', '<audio preload="auto"'), /loads by itself/);
  assert.match(swap('kind="captions"', 'kind="metadata"'), /captions/); assert.match(swap('assets/media/film.mp4', 'assets/media/other.mp4'), /missing/); assert.match(swap('src="/DENBOX-AI-Website/assets/media/film.mp4"', 'src="https://example.org/film.mp4"'), /loads https/);
  assert.match(swap("media-src 'self'", "media-src *"), /security policy/);
});
test('an entry is complete or refused', () => {
  const wrong = (change, files = {}) => { const m = structuredClone(whole); change(m); return judgeMedia(m, { ...wholeContent, ...files }, TAG).join('\n'); };
  assert.equal(wrong(() => {}), '');
  for (const k of ['poster', 'captions', 'transcript', 'title']) assert.match(wrong((m) => { delete m.film[k]; }), new RegExp(`film: ${k} is missing`));
  assert.match(wrong((m) => { m.film.version = 'v0.15.0'; }), /shows v0\.15\.0/); assert.match(wrong((m) => { m.screenshots.answer.version = 'v0.15.0'; }), /shows v0\.15\.0/); assert.match(wrong((m) => { m.screenshots.other = m.screenshots.answer; }), /no such place/);
  assert.match(wrong((m) => { m.film.video = ['none.mp4']; }), /none\.mp4: the file is missing/); assert.match(wrong((m) => { m.film.video = ['../film.mp4']; }), /name or kind/); assert.match(wrong(() => {}, { 'film.mp4': Buffer.from('<html>not a film</html>') }), /is not a \.mp4/);
  assert.match(wrong(() => {}, { 'unfold.m4a': Buffer.concat([wholeContent['unfold.m4a'], Buffer.alloc(120_000)]) }), /at most 120/); assert.match(wrong(() => {}, { 'poster.webp': Buffer.concat([made.mediaContent['poster.webp'], Buffer.from('/Users/somebody/x')]) }), /origin/);
  assert.throws(() => build({ ...made.media, sound: { file: 'gone.m4a', describes: 'x' } }, made.mediaContent), /gone\.m4a: the file is missing/);
});
test('the loop: only behind its button, silent, for both looks of the page', { skip: !given.site.mascot.shown && 'without the mascot' }, () => {
  const home = full['index.html'], [tag] = /<video class="loop"[^>]*>/.exec(home) ?? [''], swap = (a, b) => { assert.ok(home.includes(a), a); return judge({ ...full, 'index.html': home.replace(a, b) }, made.media); };
  assert.match(tag, / muted playsinline preload="none" /); assert.match(tag, / aria-hidden="true" hidden>$/); assert.doesNotMatch(tag, /autoplay|loop[ >]|controls|poster/); assert.match(home, /<button type="button" class="button button-quiet" id="hover" hidden>Watch Denbo hover<\/button>/);
  assert.deepEqual([...home.matchAll(/<source src="[^"]*\/(loop-[^"]+)" type="([^"]+)" data-look="(\w+) (\w+)">/g)].map((m) => m.slice(1).join()), ['large', 'small'].flatMap((s) => ['light', 'dark'].flatMap((k) => ['webm', 'mp4'].map((x) => `loop-${k}-${s}.${x},video/${x},${s},${k}`))));
  for (const [a, b] of [[tag, tag.replace(' hidden>', '>')], [tag, tag.replace(' muted', '')], [tag, tag.replace('preload="none"', 'preload="auto"')], [tag, tag.replace(' aria-hidden="true"', '')], [tag, tag.replace(' muted', ' controls muted')]]) assert.match(swap(a, b), /the loop must wait/, b);
  assert.match(swap(tag, tag.replace(' muted', ' autoplay muted')), /plays by itself/); assert.match(swap(tag, tag.replace(' muted', ' loop muted')), /plays by itself/); assert.match(swap(tag, `${tag}</video>${tag}`), /more than one/);
  assert.match(full['privacy/website/index.html'], /a film, a moving picture of Denbo, and a sound\. They come from this website too/);
  const without = build({ ...made.media, loop: null }, made.mediaContent); assert.doesNotMatch(without['index.html'], /class="loop"|id="hover"|loop\.mjs/); assert.ok(!Object.keys(without).some((n) => /loop/.test(n)));
});
test('the loop: an entry is complete, silent and has the shape of the still picture, or it is refused', () => {
  const wrong = (change, files = {}) => { const m = structuredClone(whole); change(m.loop); return judgeMedia(m, { ...wholeContent, ...files }, TAG).join('\n'); }, loud = Buffer.concat([wholeContent['loop-light-large.mp4'], Buffer.from('\0\0\0\x2dhdlr\0\0\0\0\0\0\0\0soun', 'latin1')]);
  const one = 'loop-light-large.mp4'; assert.equal(wrong(() => {}), ''); assert.match(wrong((l) => { delete l.small; }), /loop: small/); assert.match(wrong((l) => { delete l.large.dark; }), /loop: large dark/); assert.match(wrong((l) => { l.small.light = ['loop-light-small.webm']; }), /loop: small light needs an MP4/); assert.match(wrong((l) => { l.large.light = ['poster.webp', one]; }), /loop: large light/); assert.match(wrong((l) => { delete l.seconds; }), /length/);
  assert.match(wrong((l) => { l.large.height = 180; }), /shape of the still picture/); assert.match(wrong((l) => { l.large.width = 640; l.large.height = 480; }), /is 320 by 240/); assert.match(wrong(() => {}, { [one]: loud }), /has a sound track/); assert.match(wrong(() => {}, { 'loop-dark-small.webm': Buffer.concat([wholeContent['loop-dark-small.webm'], Buffer.from('A_OPUS')]) }), /has a sound track/);
  assert.match(wrong(() => {}, { [one]: wholeContent['film.mp4'] }), /loop-light-large\.mp4: (?:is 640|has a sound)/); assert.match(wrong(() => {}, { 'loop-dark-small.mp4': Buffer.concat([wholeContent['loop-dark-small.mp4'], Buffer.alloc(3_000_000)]) }), /at most 3000/); assert.match(wrong((l) => { l.small.dark = ['gone.mp4']; }), /gone\.mp4: the file is missing/);
});
test('a transcript cannot bring anything but text', () => {
  const page = build(made.media, { ...made.mediaContent, 'film.md': Buffer.from('<script>alert(1)</script> [x](https://example.org) <img src=x onerror=1>') })['index.html'];
  assert.doesNotMatch(page, /<script>alert|<img src=x|example\.org/);
});

const bytes = (b) => new Uint8Array(b).buffer, glb = (change) => read(bytes(makeFigure({ change })));
/** What the camera sees, as a flat picture, like the drawing. Only for this test: the website has a camera of its own. The one in the file only turns and moves, so its inverse is simple. */
function look(model, world) {
  const m = world[model.eye], { xmag, ymag, znear, zfar } = model.camera, back = new Float32Array(16);
  for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) back[c * 4 + r] = m[r * 4 + c]; back[12 + r] = -(m[r * 4] * m[12] + m[r * 4 + 1] * m[13] + m[r * 4 + 2] * m[14]); }
  back[15] = 1;
  return times(new Float32Array([1 / xmag, 0, 0, 0, 0, 1 / ymag, 0, 0, 0, 0, 2 / (znear - zfar), 0, 0, 0, (zfar + znear) / (znear - zfar), 1]), back);
}
test('the 3D stage: he is never cut off, never below the floor, and stands on it when folded', () => {
  for (const [name, file] of [['made up', wholeContent['figure.glb']], ...given.media.figure ? [['real', given.mediaContent[given.media.figure.file]]] : []]) {
    const m = read(bytes(file)), room = extent(m), tall = room.top - room.low; let most = 0, near = Infinity, lowest = Infinity;
    for (let f = 0; f <= 10; f++) {
      const world = pose(m, f / 10), { lift, gap } = floor(m, room, world, f / 10), points = m.nodes.flatMap((n, i) => (n.mesh < 0 ? [] : m.meshes[n.mesh].flatMap(({ points: p }) => { const w = world[i], all = []; for (let k = 0; k < p.length; k += 3) all.push([0, 1, 2].map((r) => w[r] * p[k] + w[4 + r] * p[k + 1] + w[8 + r] * p[k + 2] + w[12 + r] + (r === 1 ? lift : 0))); return all; })));
      const low = points.reduce((v, p) => Math.min(v, p[1]), Infinity) - room.low; assert.ok(low > -tall / 1000 && gap >= -1e-6, `${name}: goes through the floor at ${f / 10}`); if (!f) assert.ok(low < tall / 100, `${name}: folded he stands on the floor`); if (f === 10) lowest = low;
      for (const aspect of [0.7, 0.83, 1.03, 1.6, 2.4]) { const { eye } = camera(room, aspect); for (let a = 0; a < 24; a++) { const e = times(eye, turned(a * Math.PI / 12, 0)); for (const [x, y, z] of points) { const w = e[3] * x + e[7] * y + e[11] * z + e[15], q = Math.max(Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12]), Math.abs(e[1] * x + e[5] * y + e[9] * z + e[13])) / w; if (q > most) most = q; if (w < near) near = w; } } }
    }
    assert.ok(most < 0.99 && most > 0.85 && near > 0, `${name}: he reaches ${most.toFixed(3)} of the way to the edge`); assert.ok(lowest > tall / 100, `${name}: unfolded he hovers`);
  }
});
test('the 3D model: folded, unfolding and unfolded, at the places of the drawing', () => {
  const m = read(bytes(wholeContent['figure.glb'])), where = (part, name) => { const w = pose(m, part), i = m.nodes.findIndex((n) => n.name === name), p = times(look(m, w), w[i]); return [48 + p[12] * 48, 48 - p[13] * 48]; };
  assert.ok(Buffer.from(makeFigure()).equals(wholeContent['figure.glb']), 'the file is the one the generator writes');
  // The camera has the box of the drawing, 96 by 96. The joints of the fins stand where the drawing has them.
  for (const [name, x, y] of [['mascot-fin-a', 35.3, 37.8], ['mascot-fin-b', 49.7, 37.9], ['mascot-fin-c', 61.5, 38]]) { const p = where(1, name); assert.ok(Math.abs(p[0] - x) < 0.01 && Math.abs(p[1] - y) < 0.01, `${name} ${p}`); assert.ok(Math.abs(where(0, name)[1] - y - 10) < 0.01, 'folded, the body is 10 lower'); }
  const tip = (part, i) => times(pose(m, part)[i], new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 4, 0, 1]))[13], a = m.nodes.findIndex((n) => n.name === 'mascot-fin-a');
  assert.ok(tip(1, a) > 3 && tip(0, a) < -2 && tip(0.3, a) > tip(0, a) && tip(0.3, a) < tip(1, a), 'up when unfolded, down when folded, between in between');
  assert.deepEqual(pose(m, -5), pose(m, 0)); assert.deepEqual(pose(m, 9), pose(m, 1)); assert.deepEqual(m.nodes.map((_, i) => finOf(m, i)), [-1, 0, 1, 2, -1, -1]);
});
test('the 3D model: what cannot be shown safely is refused, before anything is published', () => {
  const refused = { 'needs extensions': (g) => { g.extensionsRequired = ['KHR_draco_mesh_compression']; }, 'pictures or skins': (g) => { g.images = [{ uri: 'https://example.org/x.png' }]; }, 'data outside': (g) => { g.buffers[0].uri = 'https://example.org/x.bin'; }, 'ends too early': (g) => { g.accessors[0].count = 1e6; }, 'parts in a circle|parts$': (g) => { g.nodes[1].children = [0]; }, 'no flat camera': (g) => { g.cameras[0].type = 'perspective'; }, 'straight from the front': (g) => { g.nodes[5].rotation = [0, 0.38, 0, 0.92]; g.nodes.forEach((n) => { if (n.camera !== undefined) n.rotation = [0, 0.38, 0, 0.92]; }); }, 'no movement': (g) => { g.animations = []; }, 'kind of movement': (g) => { g.animations[0].samplers[0].interpolation = 'CUBICSPLINE'; }, 'too many parts': (g) => { for (let i = 0; i < 300; i++) g.nodes.push({}); }, 'only triangles': (g) => { g.meshes[0].primitives[0].mode = 1; }, corners: (g) => { g.accessors[g.meshes[0].primitives[0].indices].count = 35; }, 'fixed matrix': (g) => { g.nodes[0].matrix = []; } };
  for (const [words, change] of Object.entries(refused)) assert.throws(() => glb(change), new RegExp(words), words);
  assert.throws(() => read(bytes(Buffer.from('not a model, only a few words'))), /not a GLB/); assert.throws(() => read(new ArrayBuffer(2_000_000)), /size/);
  const judged = (b) => judgeMedia(whole, { ...wholeContent, 'figure.glb': b }, TAG).join();
  assert.equal(judged(makeFigure()), ''); assert.match(judged(makeFigure({ change: (g) => { g.nodes[2].name = 'wing'; } })), /no part with "fin-b"/); assert.match(judged(makeFigure({ change: (g) => { g.animations = []; } })), /no movement/);
});
test('the 3D figure asks for its model once, by a button, and for nothing else', { skip: !given.site.mascot.shown && 'without the mascot' }, () => {
  const code = full['assets/figure.mjs'], more = (x) => judge({ ...full, 'assets/figure.mjs': `${code}\n${x}` }, made.media);
  assert.match(more("fetch('/other')"), /may send/); assert.match(more("fetch(slot.dataset.model, { credentials: 'omit', redirect: 'error' })"), /may send/); assert.match(more('new Image()'), /only the motion/); assert.match(more('document.cookie'), /may send/);
  assert.equal((full['tour/index.html'].match(/class="button button-quiet waiting">Show in 3D/g) ?? []).length, 3); assert.doesNotMatch(full['tour/index.html'], /<canvas/); // It never takes over scrolling. One line moves the page: it makes up for a stage that closes above the button.
  assert.doesNotMatch(code.replace("scrollBy({ top: button.getBoundingClientRect().top - top, behavior: 'instant' })", '').replace('focus({ preventScroll: true })', ''), /setInterval|scroll|wheel|preventDefault/i);
});
