import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { EMPTY, judgeMedia } from '../tools/lib/media.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs, root } from '../tools/stage.mjs';

const given = inputs(), made = inputs({ media: path.join(root, 'test/media') }), releases = await collect({ snapshot: given.snapshot, approved: given.approved }), TAG = given.claims.source.tag;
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
  assert.match(full['index.html'], /script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self'; base-uri/); assert.doesNotMatch(full['tour/index.html'], /media-src/); assert.doesNotMatch(full['index.html'], /connect-src/);
  assert.doesNotMatch(full['tour/index.html'], /script-src|connect-src|<script|<input|<button type="button" class="button button-quiet waiting/);
  assert.equal(judge(full, made.media), ''); assert.match(judge(full, EMPTY), /not on the list/); assert.match(full['privacy/website/index.html'], /has a film\. It comes from this website too/);
});
test('silent at first, never by itself, always with captions and text', () => {
  const home = full['index.html'], swap = (a, b) => { assert.ok(home.includes(a), a); return judge({ ...full, 'index.html': home.replace(a, b) }, made.media); };
  assert.match(home, /Test pattern|test pattern/); assert.match(home, /<summary>Read what happens in the film<\/summary>/);
  assert.match(swap(' muted ', ' '), /silent start/); assert.match(swap('<video controls', '<video autoplay controls'), /plays by itself/); assert.match(swap('</main>', '<audio src="/DENBOX-AI-Website/assets/media/film.mp4"></audio></main>'), /or a sound/);
  assert.match(swap('kind="captions"', 'kind="metadata"'), /captions/); assert.match(swap('assets/media/film.mp4', 'assets/media/other.mp4'), /missing/); assert.match(swap('src="/DENBOX-AI-Website/assets/media/film.mp4"', 'src="https://example.org/film.mp4"'), /loads https/);
  assert.match(swap("media-src 'self'", "media-src *"), /security policy/);
});
test('an entry is complete or refused', () => {
  const wrong = (change, files = {}) => { const m = structuredClone(made.media); change(m); return judgeMedia(m, { ...made.mediaContent, ...files }, TAG).join('\n'); };
  assert.equal(wrong(() => {}), '');
  for (const k of ['poster', 'captions', 'transcript', 'title']) assert.match(wrong((m) => { delete m.film[k]; }), new RegExp(`film: ${k} is missing`));
  assert.match(wrong((m) => { m.film.version = 'v0.15.0'; }), /shows v0\.15\.0/); assert.match(wrong((m) => { m.screenshots.answer.version = 'v0.15.0'; }), /shows v0\.15\.0/); assert.match(wrong((m) => { m.screenshots.other = m.screenshots.answer; }), /no such place/);
  assert.match(wrong((m) => { m.film.video = ['none.mp4']; }), /none\.mp4: the file is missing/); assert.match(wrong((m) => { m.film.video = ['../film.mp4']; }), /name or kind/); assert.match(wrong(() => {}, { 'film.mp4': Buffer.from('<html>not a film</html>') }), /is not a \.mp4/);
  assert.match(wrong(() => {}, { 'poster.webp': Buffer.concat([made.mediaContent['poster.webp'], Buffer.alloc(300_000)]) }), /at most 300/); assert.match(wrong(() => {}, { 'poster.webp': Buffer.concat([made.mediaContent['poster.webp'], Buffer.from('/Users/somebody/x')]) }), /origin/);
  assert.throws(() => build({ ...made.media, film: { ...made.media.film, poster: 'gone.webp' } }, made.mediaContent), /gone\.webp: the file is missing/);
});
test('a transcript cannot bring anything but text', () => {
  const page = build(made.media, { ...made.mediaContent, 'film.md': Buffer.from('<script>alert(1)</script> [x](https://example.org) <img src=x onerror=1>') })['index.html'];
  assert.doesNotMatch(page, /<script>alert|<img src=x|example\.org/);
});
