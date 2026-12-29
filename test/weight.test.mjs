// What keeps the pages light and still. The figures themselves come from test/weight.mjs, in a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite, lean } from '../tools/lib/site.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }), of = (id) => files[`${given.site.pages.find((p) => p.id === id).path}index.html`];

test('a page whose script shows a part of it waits for that script, so that nothing moves', () => {
  for (const p of given.site.pages.filter((x) => x.script)) {
    const shows = p.id === 'home' || new RegExp(`<(?:section|div)[^>]*(?:id="calculator"|id="model-filter"|id="help-search"|id="moonrise")[^>]* hidden>`).test(of(p.id)), tag = new RegExp(`<script[^>]*/${p.script.replace('.', '\\.')}"[^>]*>`).exec(of(p.id))[0];
    assert.equal(/ blocking="render"/.test(tag), shows, `${p.id}: ${tag}`);
  }
  assert.match(of('fit'), /<link rel="modulepreload" href="[^"]*\/fit\.mjs">/); assert.match(of('help'), /<link rel="modulepreload" href="[^"]*\/search\.mjs">/);
  const moved = { ...files, 'fit/index.html': files['fit/index.html'].replace(' blocking="render"', '') };
  assert.match(judgeSite({ files: moved, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }).join(), /fit\/index\.html: its script is missing/);
});
test('the living mascot: at most 700 kB in all, and the page names none of it', { skip: !given.media.alive && 'he is not alive here' }, () => {
  // The model counts as it is: the host may not compress it. Scripts travel compressed.
  const scripts = ['alive.mjs', 'living.mjs', ...given.media.alive.scripts], sent = files[`assets/media/${given.media.alive.file}`].length + scripts.reduce((n, f) => n + gzipSync(files[`assets/${f}`]).length, 0), { sounds } = given.media.alive; assert.ok(sent <= 700_000, `${sent}`);
  // Also with his sounds, which come only after a press.
  if (sounds) assert.ok(sent + files[`assets/media/${sounds}`].length + gzipSync(files['assets/sounds.mjs']).length <= 700_000);
  for (const f of [...scripts.slice(1), 'sounds.mjs']) assert.ok(!of('robot').includes(f), f);
});
test('the world on the home page: at most 620 kB in all, and none of it is named for the first view', { skip: !given.media.alive && 'he is not alive here' }, () => {
  const parts = Object.keys(files).filter((f) => f.startsWith('assets/world/')), model = files[`assets/media/${given.media.alive.file}`].length, sent = model + ['assets/model.mjs', ...parts].reduce((n, f) => n + gzipSync(files[f]).length, 0); assert.ok(parts.length > 10 && sent <= 620_000, `${sent}`);
  assert.doesNotMatch(of('home').replace(/ data-model="[^"]*"/, ''), /assets\/world\/|model\.mjs|\.glb/);
  // What the first view needs: the page, its styles, the small script and one still picture.
  const first = ['index.html', 'assets/tokens.css', 'assets/site.css', 'assets/world.css', 'assets/world.mjs', 'assets/motion.mjs'].reduce((n, f) => n + gzipSync(files[f]).length, 0); assert.ok(first <= 50_000, `${first}`);
  // The privacy page gives the size of it all as it is before the server compresses it.
  const whole = model + ['assets/world.mjs', 'assets/model.mjs', ...parts].reduce((n, f) => n + Buffer.byteLength(files[f]), 0), said = Number(/robot, come from this website, about (\d+) kB/.exec(of('web'))[1]) * 1000; assert.ok(said >= whole && said < whole * 1.15, `${said} ${whole}`);
});
test('motion, figure and film wait until somebody asks for them', () => {
  for (const [f, html] of Object.entries(files)) if (f.endsWith('.html')) { const rest = html.replace(/<(video|audio)\b[^>]*preload="none"[^]*?<\/\1>/g, ''); assert.doesNotMatch(rest, /(?:src|href)="[^"]*(?:mascot-unfold|\.glb|\.mp4|\.webm|\.m4a)/, f); assert.doesNotMatch(html, /<(?:video|audio)[^>]*(?:autoplay|preload="(?!none))/, f); }
  for (const id of ['home', 'robot']) assert.equal((of(id).match(/<img(?![^>]*loading="lazy")[^>]*mascot-(?!icon)/g) ?? []).length, 0, 'no picture of him loads at once'); assert.equal((of('home').match(/<img(?![^>]*loading="lazy")(?![^>]*icon)[^>]*>/g) ?? []).length, 1, 'only the first picture loads at once');
});
test('comments for people who work on the website do not travel', () => {
  assert.equal(lean('a.css', '/* why */\na { b: c; } /* and */\n\n  d { e: f; }\n'), 'a { b: c; }\nd { e: f; }\n'); assert.equal(lean('a.mjs', "// x\n/**\n * y\n */\nconst a = 'https://b'; // stays\n  // z\nb();\n"), "const a = 'https://b'; // stays\nb();\n"); assert.equal(lean('a.svg', '/* x */'), '/* x */');
  for (const f of Object.keys(files).filter((x) => x.endsWith('.css'))) assert.doesNotMatch(files[f], /\/\*/, f);
  for (const f of Object.keys(files).filter((x) => /\.m?js$/.test(x))) assert.doesNotMatch(files[f], /^\s*(?:\/\/|\/\*)/m, f);
});
