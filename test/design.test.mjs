import test from 'node:test';
import assert from 'node:assert/strict';
import { contrast, measure, palette, PAIRS, mascot, STATES } from '../tools/lib/design.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs } from '../tools/stage.mjs';
import { github, release, review, NOW } from './github.mjs';

const given = inputs(), css = given.assets['tokens.css'];
const files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) });

test('contrast is measured as WCAG defines it', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21); assert.equal(contrast('#777777', '#777777'), 1);
  assert.equal(contrast('#1e2126', '#fbf8f1').toFixed(2), '15.22');      // the figure in the shared specification
});
test('every pair of colours is readable, light and dark', () => {
  const { light, dark } = palette(css);
  assert.deepEqual(Object.keys(light), Object.keys(dark), 'both themes name the same colours');
  assert.deepEqual(measure(css).filter((p) => p.ratio < p.least).map((p) => `${p.theme}: ${p.ink} on ${p.ground} ${p.ratio.toFixed(2)}`), []);
  assert.equal(measure(css).length, 2 * PAIRS.length);
});
test('colours stand in one place only', () => {
  assert.doesNotMatch(given.assets['site.css'].replace(/(?:mask|background)-image:[^;]*;/g, ''), /#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
});
test('every slider has our own handle and track: those of the browser are too pale on the light page', () => {
  const styles = files['assets/site.css'], sliders = Object.values(files).filter((f) => typeof f === 'string').flatMap((f) => [...f.matchAll(/<input[^>]*type="range"/g)]);
  assert.ok(sliders.length, 'the calculator has a slider');
  assert.match(files['fit/index.html'], /class="fields"[^]*?type="range"/);
  for (const part of ['', '::-webkit-slider-runnable-track', '::-webkit-slider-thumb', '::-moz-range-track', '::-moz-range-thumb']) assert.ok(styles.includes(`:is(.knobs input, .fields [type="range"], .lamp [type="range"])${part} {`), part || 'the slider');
  assert.doesNotMatch(styles, /\[type="range"\][^{]*\{[^}]*accent-color/);
});
test('at most one yellow action on a page', async () => {
  for (const [name, html] of Object.entries(files).filter(([n]) => n.endsWith('.html') && n !== 'style/index.html')) assert.ok((html.match(/class="button"/g) ?? []).length <= 1, name);
});
test('the mascot in every state: one drawing, no ids, hidden from screen readers', { skip: !given.site.mascot.shown && 'without the mascot' }, () => {
  const all = Object.keys(STATES).map((s) => mascot(s, given.drawings));
  assert.equal(new Set(all).size, 8);
  for (const svg of all) { assert.match(svg, /^<svg [^>]*aria-hidden="true"/); assert.doesNotMatch(svg, / id=|<title|style=|undefined|NaN/); }
  assert.match(mascot('problem', given.drawings), /rotate\(18 35\.3 37\.8\)/); assert.doesNotMatch(mascot('asleep', given.drawings), /#16CDEE/);
});
test('the style page is reachable by its address only', () => {
  assert.match(files['style/index.html'], /<meta name="robots" content="noindex">/); assert.doesNotMatch(files['sitemap.xml'], /style/);
  const judge = (f) => judgeSite({ files: f, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }).join('\n');
  assert.equal(judge(files), '');
  assert.match(judge({ ...files, 'help/index.html': files['help/index.html'].replace('</main>', '<a href="/DENBOX-AI-Website/style/">x</a></main>') }), /links to the hidden page/);
});
test('pictures: right kind, small, nothing about their origin, none missing', { skip: !given.site.mascot.shown && 'without the mascot' }, () => {
  const judge = (f) => judgeSite({ files: f, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }).join('\n');
  const name = 'assets/mascot-awake-light-800.webp', { [name]: picture, ...rest } = files;
  assert.match(judge(rest), /picture is missing/); assert.match(judge({ ...files, [name]: 'x' }), /not a WebP/);
  assert.match(judge({ ...files, [name]: Buffer.concat([picture, Buffer.from('<x:xmpmeta')]) }), /notes about its origin/);
  assert.match(judge({ ...files, [name]: Buffer.concat([picture, Buffer.alloc(80_000)]) }), /too large/);
});

test('the guide of the tour: one caption for every way to a chapter, each with its own sign', async () => {
  const { inputs } = await import('../tools/stage.mjs'), { buildSite } = await import('../tools/lib/site.mjs'), { collect } = await import('../tools/lib/releases.mjs');
  const given = inputs(), html = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) })['tour/index.html'];
  const list = [...html.matchAll(/<li><svg class="fan"[^]*?<a href="#([^"]+)">([^<]+)<\/a><p>([^<]+)<\/p>/g)], poses = [...html.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>\s*<div class="pose"[^>]*>([^]*?)<\/svg>(?:<div>)?<p><span class="fine">(\d) of 3<\/span> ([^<]+)<\/p>/g)];
  assert.equal(list.length, 3); assert.deepEqual(poses.map((p) => [p[1], p[2], p[5]]), list.map((l) => [l[1], l[2], l[3]])); assert.deepEqual(poses.map((p) => p[4]), ['1', '2', '3']);
  assert.equal(new Set(poses.map((p) => p[3])).size, 3, 'three different poses');
  // He unfolds as the reader goes on. A closed cube has no fins to show. Where they show, the other two chapters' fins are pale.
  if (given.site.mascot.shown) {
    const [folded, half, whole] = poses.map((p) => p[3]), outlines = (svg) => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(outlines(folded), outlines(given.drawings.folded), 'chapter 1 is the closed cube'); assert.doesNotMatch(folded, /opacity=|transform=/);
    for (const svg of [half, whole]) assert.equal(svg.split('opacity=".22"').length, 3, 'two pale fins');
    assert.equal(half.match(/scale\(0\.8\)/g)?.length, 3, 'chapter 2: all three fins are partly out'); assert.doesNotMatch(whole, /scale\(0\.8\)/);
    const all = outlines(given.drawings.awake); assert.deepEqual(outlines(whole), all, 'chapter 3 is the whole drawing');
    const less = outlines(half); assert.ok(less.length < all.length && less.every((d) => all.includes(d)), 'chapter 2: the same drawing, arms still folded away');
    for (const [n, svg] of [half, whole].entries()) { const pale = [...svg.matchAll(/<g( opacity="\.22")?[^>]*><path d="[^"]+" fill="#6B717B"/g)].map((m) => Boolean(m[1])).slice(0, 3).reverse(); assert.deepEqual(pale, [0, 1, 2].map((i) => i !== n + 1), `chapter ${n + 2}: its own fin in full colour`); }
  }
  // The way through the chapters needs no script. Those on the page belong to the 3D figure and the 3D example.
  assert.deepEqual([...html.matchAll(/<script[^>]*src="[^"]*\/([^"]+)"/g)].map((m) => m[1]), [...given.site.mascot.shown ? ['figure.mjs'] : [], 'lamp.mjs']);
});
