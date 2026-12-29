// One switch, "mascot" in data/site.json: the same website with his drawings, or without any trace of him. His name stands there too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs, root } from '../tools/stage.mjs';

const drawn = existsSync(path.join(root, 'design/mascot-awake.svg')), make = async (mascot, media) => { const given = inputs({ mascot, media }); return { given, files: buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }) }; };
const judge = ({ given, files }) => judgeSite({ files, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }), text = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const plain = await make(false), full = drawn ? await make(true) : null, fixture = path.join(root, 'test/media');

/** A page without the 3D example, which has its own script and controls. */
const bare = (html) => html.replace(/<section class="lamp"[^]*?<\/section>/, '').replace(/<script[^>]*lamp\.mjs"[^>]*><\/script>/, '');
test('without the mascot: whole, and nothing speaks of him or of something missing', async () => {
  assert.deepEqual(judge(plain), []);
  for (const v of [plain, await make(false, fixture)]) for (const [f, content] of Object.entries(v.files)) {
    assert.doesNotMatch(f, /mascot|unfold/i); const words = Buffer.from(content).toString('latin1').replace('<meta name="robots"', '');
    assert.doesNotMatch(words, /^assets\/scene\/|\.webp$/.test(f) ? /denbo(?!x)|mascot|robot/i : /denbo(?!x)|mascot|robot|\bfins?\b|unfold/i, f);   // in the 3D engine a mesh has fins and paper unfolds, and the bytes of a picture spell short words by chance 
    if (f.endsWith('.html')) assert.doesNotMatch(text(words), /coming soon|placeholder|not available yet|no (?:film|picture|screenshot)s? yet/i, f);
  }
});
test('without the mascot: no empty place, and the page needs nothing of his', () => {
  const home = bare(plain.files['index.html']); assert.equal((home.match(/<section class="part /g) ?? []).length, 4, 'the parts of the world stay as still pictures, the fifth is his');
  assert.equal((home.match(/<picture/g) ?? []).length, 4); assert.doesNotMatch(home, /<script|connect-src|data-model|<button(?! type="button" class="menu-button")|class="(?:doors|his|world-tools)"/); assert.ok(!Object.keys(plain.files).some((f) => /^robot\/|^assets\/world(?:\/|\.mjs)/.test(f)));
  assert.equal((plain.files['tour/index.html'].match(/<div class="pose"><svg/g) ?? []).length, 3);
  assert.doesNotMatch(plain.files['style/index.html'], /<ul class="poses"><\/ul>/);
});
test('film and pictures of the app also fit without him, sound and figure belong to him', async () => {
  const v = await make(false, fixture); assert.deepEqual(judge(v), []); assert.match(v.files['index.html'], /<video/); assert.doesNotMatch(v.files['index.html'], /<audio/); assert.doesNotMatch(v.files['tour/index.html'], /data-model|Show in 3D/); assert.ok(v.files['assets/motion.mjs'] && v.files['assets/film.mjs']);
});
test('both versions have the same pages, words and links apart from his own', { skip: !drawn && 'his drawings are not in this copy' }, () => {
  assert.deepEqual(judge(full), []); const pages = (v) => Object.keys(v.files).filter((f) => f.endsWith('.html')).sort(); assert.deepEqual(pages(plain), pages(full).filter((f) => f !== 'robot/index.html'));
  // His section on the tour, with its entry in the list and its evidence, and the sentence on the home page that leads there.
  const own = (html) => html.replace(/<h2 id="chat-with-a-companion">[^]*?(?=<h2 )/, '').replace(/<li[^>]*><a href="#chat-with-a-companion">[^<]*<\/a><\/li>/g, '')
    .replace(/<h3 id="(?:the-3d-world|the-moving-robot)">[^]*?<\/dl>/g, '').replace(/<section class="part part-last"[^]*?<\/section>/, '').replace(/<li[^>]*><a href="[^"]*\/robot\/"[^>]*>The robot<\/a><\/li>/g, '').replace(/<p class="fine">This is Denbo, the DENBOX robot\.[^]*?<\/p>/, '').replace(/<li>The DENBOX robot can answer in a chat[^]*?<\/li>/, '');
  // The sentences of the news that data/notices.json marks as his.
  const marked = Object.values(full.given.notices.news).flat().flatMap((p) => p.changes).filter((c) => c.mascot).map((c) => c.text);
  for (const f of pages(plain).filter((x) => x !== 'style/index.html')) {
    const [a, b] = [full, plain].map((v) => own(/<body[^]*/.exec(v.files[f])[0]).split(/<[^>]*>/).map((t) => t.trim()).filter(Boolean));
    const only = a.filter((s) => !b.includes(s)); assert.ok(only.every((s) => /Denbo\b/.test(s) || (f === 'index.html' && ['Sound: Off', 'Still pictures only'].includes(s)) || (f === 'tour/index.html' && ['Show in 3D', 'Fold and unfold', 'Turn'].includes(s)) || (f === 'versions/index.html' && marked.includes(s))), `${f}: ${only.join(' | ')}`);
    const links = (v) => [...own(v.files[f]).matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]); assert.deepEqual(links(plain), links(full), f);
  }
});
test('the switch knows two answers', () => { assert.throws(() => inputs({ mascot: 'maybe' }), /MASCOT/); });
