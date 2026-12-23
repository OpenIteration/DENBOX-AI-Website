// What keeps the pages light and still. The figures themselves come from test/weight.mjs, in a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite, lean } from '../tools/lib/site.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }), of = (id) => files[`${given.site.pages.find((p) => p.id === id).path}index.html`];

test('a page whose script shows a part of it waits for that script, so that nothing moves', () => {
  for (const p of given.site.pages.filter((x) => x.script)) {
    const shows = new RegExp(`<(?:section|div)[^>]*(?:id="calculator"|id="model-filter"|id="help-search")[^>]* hidden>`).test(of(p.id)), tag = new RegExp(`<script[^>]*/${p.script.replace('.', '\\.')}"[^>]*>`).exec(of(p.id))[0];
    assert.equal(/ blocking="render"/.test(tag), shows, `${p.id}: ${tag}`);
  }
  assert.match(of('fit'), /<link rel="modulepreload" href="[^"]*\/fit\.mjs">/); assert.match(of('help'), /<link rel="modulepreload" href="[^"]*\/search\.mjs">/);
  const moved = { ...files, 'fit/index.html': files['fit/index.html'].replace(' blocking="render"', '') };
  assert.match(judgeSite({ files: moved, site: given.site, claims: given.claims, approved: given.approved, media: given.media }).join(), /fit\/index\.html: its script is missing/);
});
test('motion, figure and film wait until somebody asks for them', () => {
  for (const [f, html] of Object.entries(files)) if (f.endsWith('.html')) { const rest = html.replace(/<(video|audio)\b[^>]*preload="none"[^]*?<\/\1>/g, ''); assert.doesNotMatch(rest, /(?:src|href)="[^"]*(?:mascot-unfold|\.glb|\.mp4|\.webm|\.m4a)/, f); assert.doesNotMatch(html, /<(?:video|audio)[^>]*(?:autoplay|preload="(?!none))/, f); }
  assert.equal((of('home').match(/<img(?![^>]*loading="lazy")[^>]*mascot-/g) ?? []).length, given.site.mascot.shown ? 1 : 0, 'only the first picture loads at once');
});
test('comments for people who work on the website do not travel', () => {
  assert.equal(lean('a.css', '/* why */\na { b: c; } /* and */\n\n  d { e: f; }\n'), 'a { b: c; }\nd { e: f; }\n'); assert.equal(lean('a.mjs', "// x\n/**\n * y\n */\nconst a = 'https://b'; // stays\n  // z\nb();\n"), "const a = 'https://b'; // stays\nb();\n"); assert.equal(lean('a.svg', '/* x */'), '/* x */');
  for (const f of Object.keys(files).filter((x) => x.endsWith('.css'))) assert.doesNotMatch(files[f], /\/\*/, f);
  for (const f of Object.keys(files).filter((x) => /\.m?js$/.test(x))) assert.doesNotMatch(files[f], /^\s*(?:\/\/|\/\*)/m, f);
});
