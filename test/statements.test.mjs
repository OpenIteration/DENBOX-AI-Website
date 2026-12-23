// Statements that an independent check found wrong once. Each is taken from the data, or tied to the published version.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite, modelSizes } from '../tools/lib/site.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), releases = await collect({ snapshot: given.snapshot, approved: given.approved }), build = (more = {}) => buildSite({ ...given, releases, ...more });
const files = build(), pages = Object.entries(files).filter(([n]) => n.endsWith('.html')), words = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const SIZED = ['downloads/index.html', 'compatibility/index.html', 'start/index.html'];

test('how much a model takes comes from the list of models, on every page that says it', () => {
  const runs = given.models.models.filter((m) => m.denbox.state !== 'not-supported'), said = modelSizes(given.models.models), [, least, most] = /^(\d+) to (\d+) GB$/.exec(said).map(Number);
  for (const m of runs) assert.ok(m.downloadBytes / 1e9 <= most + 0.5 && m.downloadBytes / 1e9 >= least - 0.5, `${m.id} is outside ${said}`);
  for (const p of SIZED) { assert.ok(words(files[p]).includes(said), `${p}: ${said}`); assert.doesNotMatch(files[p], /1 to 25 GB/, p); }
  const models = structuredClone(given.models); models.models.find((m) => m.id === 'llama-3.3-70b-4bit').downloadBytes = 61e9;
  const later = build({ models }); for (const p of SIZED) assert.match(words(later[p]), /1 to 61 GB/, p);
  assert.throws(() => modelSizes([]), /no model with a known size/);
});
test('lists of changes are linked as they are in the published version, never as they are in unfinished work', () => {
  const tag = given.claims.source.tag, app = `https://github.com/${given.claims.source.repository}`;
  assert.ok(files['versions/index.html'].includes(`href="${app}/blob/${tag}/docs/CHANGELOG.md"`));
  for (const [f, html] of pages) for (const [, at, file] of html.matchAll(/\/DENBOX-AI\/blob\/([^/"]+)\/([^"#]+)/g)) if (/change/i.test(file)) assert.equal(at, tag, `${f}: ${file}`);
  for (const c of given.development.changes) for (const [f, html] of pages) assert.ok(!html.includes(c.commit), `${f} leads to ${c.commit}`);
});
test('Windows: only that there is no version, no word about plans', () => {
  for (const [f, html] of pages) assert.doesNotMatch(words(html), /Windows[^.]{0,60}(?:in development|planned|soon|\byet\b)|(?:in development|planned)[^.]{0,30}Windows/i, f);
  for (const p of ['index.html', 'downloads/index.html', 'compatibility/index.html', 'versions/index.html']) assert.match(words(files[p]), /There is no (?:Windows )?version to download/, p);
});
