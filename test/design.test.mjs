import test from 'node:test';
import assert from 'node:assert/strict';
import { contrast, measure, palette, PAIRS } from '../tools/lib/design.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), css = given.assets['tokens.css'];
const files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) });

test('contrast is measured as WCAG defines it', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21); assert.equal(contrast('#777777', '#777777'), 1);
  assert.equal(contrast('#1e2126', '#fbf8f1').toFixed(2), '15.22');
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
test('at most one yellow action on a page', () => {
  for (const [name, html] of Object.entries(files).filter(([n]) => n.endsWith('.html') && n !== 'style/index.html')) assert.ok((html.match(/class="button"/g) ?? []).length <= 1, name);
});
test('the style page is reachable by its address only', () => {
  assert.match(files['style/index.html'], /<meta name="robots" content="noindex">/); assert.doesNotMatch(files['sitemap.xml'], /style/);
  const judge = (f) => judgeSite({ files: f, site: given.site, claims: given.claims, approved: given.approved }).join('\n');
  assert.equal(judge(files), '');
  assert.match(judge({ ...files, 'help/index.html': files['help/index.html'].replace('</main>', '<a href="/DENBOX-AI-Website/style/">x</a></main>') }), /links to the hidden page/);
});
test('pictures: right kind, small, nothing about their origin, none missing', () => {
  const judge = (f) => judgeSite({ files: f, site: given.site, claims: given.claims, approved: given.approved }).join('\n');
  const name = 'assets/share.png', { [name]: picture, ...rest } = files;
  assert.match(judge(rest), /picture for links is missing/); assert.match(judge({ ...files, [name]: 'x' }), /not a PNG/);
  assert.match(judge({ ...files, [name]: Buffer.concat([picture, Buffer.from('iTXt')]) }), /notes about its origin/);
  assert.match(judge({ ...files, [name]: Buffer.concat([picture, Buffer.alloc(150_000)]) }), /too large/);
});

test('the guide of the tour: one caption for every way to a chapter, each with its own sign', async () => {
  const { inputs } = await import('../tools/stage.mjs'), { buildSite } = await import('../tools/lib/site.mjs'), { collect } = await import('../tools/lib/releases.mjs');
  const given = inputs(), html = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) })['tour/index.html'];
  const list = [...html.matchAll(/<li><svg class="sign"[^]*?<a href="#([^"]+)">([^<]+)<\/a><p>([^<]+)<\/p>/g)], chapters = [...html.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>\s*<div class="chapter">([^]*?)<\/svg><p><span class="fine">(\d) of 3<\/span> ([^<]+)<\/p>/g)];
  assert.equal(list.length, 3); assert.deepEqual(chapters.map((p) => [p[1], p[2], p[5]]), list.map((l) => [l[1], l[2], l[3]])); assert.deepEqual(chapters.map((p) => p[4]), ['1', '2', '3']);
  assert.equal(new Set(chapters.map((p) => p[3])).size, 3, 'three different signs');
  assert.doesNotMatch(html, /<script(?![^>]*menu)/);
});
