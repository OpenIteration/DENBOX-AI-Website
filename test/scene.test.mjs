// The 3D example: a copy of the app's engine with checksums, loaded by a press of the visitor, and always called an example.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { LINES, budget, shown } from '../assets/supper.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { judgeEngine } from '../tools/lib/engine.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { inputs, root } from '../tools/stage.mjs';

const given = inputs(), files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }), at = path.join(root, 'assets/scene'), names = readdirSync(at).sort(), list = JSON.parse(readFileSync(path.join(root, 'data/scene.json'), 'utf8')).files;

test('the copy of the engine is the one in the list', () => {
  assert.deepEqual(Object.keys(list).map((n) => path.basename(n)).sort(), names);
  for (const [n, { sha256, bytes }] of Object.entries(list)) { const b = readFileSync(path.join(at, path.basename(n))); assert.equal(createHash('sha256').update(b).digest('hex'), sha256, n); assert.equal(b.length, bytes, n); }
});
test('three pages have the example, each with its label, a picture and no script but the small one', () => {
  for (const f of ['index.html', 'tour/index.html', 'scene/index.html']) {
    const html = files[f]; assert.equal(html.match(/<section class="lamp"/g)?.length, 1, f); assert.match(html, /A sample, not the app\.<\/strong> The 3D workspace is in the preview for Mac\./); assert.match(html, /<img src="[^"]*lamp-light-800\.webp"[^>]*alt="A desk lamp/); assert.match(html, /<noscript>/);
    assert.match(html, /id="lamp-start" hidden/); assert.doesNotMatch(html, /assets\/scene\/|lampstage\.mjs/); assert.deepEqual([...html.matchAll(/rel="modulepreload" href="[^"]*\/([^"/]+)"/g)].map((m) => m[1]), ['motion.mjs'], f);
  }
});
test('the small script takes the 3D part only inside the press', () => {
  const small = files['assets/lamp.mjs'].toString(); assert.match(small, /import\('\.\/lampstage\.mjs'\)/); assert.doesNotMatch(small, /from '\.\/(?:lampstage|scene)/);
});
test('the sums on the paper', () => {
  for (const [n, want] of [[16, ['$288', '$202', '$86', '9']], [24, ['$432', '$258', '$174', '9']]]) assert.deepEqual(LINES.map(([key]) => shown(key, budget(n))), want, `${n} guests`);
});
test('an engine file that sends or fetches something is refused', () => {
  const good = Object.fromEntries(names.map((n) => [n, readFileSync(path.join(at, n), 'utf8')])); assert.deepEqual(judgeEngine(good), []);
  for (const code of ['fetch("x")', 'localStorage.a = 1', 'import("./x.mjs")', 'const a = "https://example.org";']) assert.notDeepEqual(judgeEngine({ ...good, 'math.mjs': `${good['math.mjs']}\n${code}` }), [], code);
});
