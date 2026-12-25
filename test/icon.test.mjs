// The icon of the app: in the tab of the browser, on the home screen of an iPhone, beside the download. Without the mascot none of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs } from '../tools/stage.mjs';
import { github, release, review, NOW } from './github.mjs';

const made = async (mascot, list) => { const given = inputs({ mascot }), approved = list.map((t) => review(t)); return { given, approved, files: buildSite({ ...given, releases: await collect({ snapshot: null, approved, live: true, now: NOW, fetch: github(list.map((t) => release(t))) }) }) }; };
const pages = (files) => Object.entries(files).filter(([f]) => f.endsWith('.html')), icons = (html) => [...html.matchAll(/<link rel="(icon|apple-touch-icon)" href="[^"]*\/([^"/]+)"([^>]*)>/g)].map((m) => `${m[1]} ${m[2]}${m[3]}`);
const with_ = await made(true, ['v0.99.0']), without = await made(false, ['v0.99.0']), none = await made(true, []);
test('every page has the icon of the app in its tab, and each file has the size it says', () => {
  for (const [f, html] of pages(with_.files)) { assert.deepEqual(icons(html), ['icon mascot-icon-32.png type="image/png"', 'apple-touch-icon mascot-icon-180.png'], f); assert.match(html, /<a class="brand"[^>]*><img src="[^"]*\/icon\.svg" alt=""/, f); }
  for (const size of [32, 180]) { const b = Buffer.from(with_.files[`assets/mascot-icon-${size}.png`]); assert.equal(b.readUInt32BE(16), size); assert.equal(b.readUInt32BE(20), size); assert.ok(b.length < 20_000, `${b.length}`); }
  // iOS cuts the corners itself and puts black behind what can be seen through: so this one has no transparency.
  const b = Buffer.from(with_.files['assets/mascot-icon-180.png']); assert.ok([2, 3].includes(b[25]) && !b.includes('tRNS'), 'no see-through corners');
  assert.ok(Buffer.from(with_.files['assets/mascot-icon-144.webp']).length < 12_000);
});
test('the inspection notices an icon of another size', () => {
  const judge = (files) => judgeSite({ files, site: with_.given.site, claims: with_.given.claims, approved: with_.approved, windows: with_.given.windows, media: with_.given.media }).join('\n'), own = with_.files;
  assert.doesNotMatch(judge(own), /icon/); assert.match(judge({ ...own, 'assets/mascot-icon-32.png': own['assets/mascot-icon-180.png'] }), /mascot-icon-32\.png: another size/); const { 'assets/mascot-icon-180.png': gone, ...rest } = own; assert.match(judge(rest), /mascot-icon-180\.png: missing/);
});
test('the icon stands beside a download, and only there', () => {
  assert.equal(with_.files['downloads/index.html'].match(/class="app-icon"/g).length, 1); assert.match(with_.files['downloads/index.html'], /<img class="app-icon"[^>]* alt="The icon of the app: [^"]+">/);
  assert.ok(!Object.values(none.files).join().includes('class="app-icon"'), 'no download, no icon'); for (const [f, html] of pages(with_.files)) if (f !== 'downloads/index.html') assert.ok(!html.includes('class="app-icon"'), f);
});
test('without the mascot: a neutral drawing, and nothing of his icon', () => {
  for (const [f, html] of pages(without.files)) assert.deepEqual(icons(html), ['icon icon.svg type="image/svg+xml"'], f); assert.ok(!Object.keys(without.files).some((f) => /mascot-/.test(f))); assert.ok(!Object.values(without.files).join().includes('app-icon"'));
});
