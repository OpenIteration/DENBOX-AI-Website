// The described version asks for as much free memory as the chosen model needs. No Mac with less than 48 GB was tried, so no page may promise one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { change, estimate } from '../assets/fit.mjs';
import { usualCases } from '../tools/lib/calculator.mjs';
import { memory } from '../tools/lib/cards.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), { models } = given.models, model = (id) => models.find((m) => m.id === id);
const files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) });
const words = (html) => html.replace(/<details class="sources"[^]*?<\/details>/, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const PAGES = ['', 'compatibility/', 'fit/', 'models/', 'start/', 'help/', 'downloads/'].map((p) => `${p}index.html`);

test('every page about memory says that 8 GB may not be enough, and names what an answer needs', () => {
  for (const p of PAGES) { const t = words(files[p]); assert.match(t, /With 8 GB|with 8 GB/, p); assert.match(t, /about [468] GB/, p); assert.doesNotMatch(t, /Mac with 8.GB or more|at least 8 GB of memory|8 GB for the smallest/, p); }
  const card = words(files['downloads/index.html']), at = card.indexOf('4 GB of free memory'); assert.ok(at > 0 && at < card.indexOf('Download the preview for Mac'), 'before the download button');
});
test('the 25 GB of version 0.16.0 are gone, except for models whose need is not known', () => {
  for (const [f, html] of Object.entries(files).filter(([n]) => n.endsWith('.html'))) for (const s of words(html).split(/(?<=[.!?]) /).filter((s) => /\b25 GB\b/.test(s))) assert.match(s, /can’t work out|then plans with|0\.16\.0 asked/, `${f}: ${s}`);
  assert.doesNotMatch(Object.values(files).join(), /Insufficient memory or free/);
});
test('little room beside a model that the app offers is tight, and a suggestion never leads there', () => {
  const at = (id, memory) => estimate({ model: model(id), memory }), small = at('qwen3-1.7b-4bit', 8);
  assert.equal(small.app, true); assert.equal(small.verdict, 'tight'); assert.equal(small.crowded, true); assert.equal(at('qwen3-1.7b-4bit', 16).verdict, 'fits'); assert.equal(at('qwen3-1.7b-4bit', null).verdict, 'unknown'); assert.equal(at('qwen3-1.7b-4bit', null).crowded, false);
  for (const m of models) assert.equal(change({ model: m, memory: 8, others: models }), null, m.id);
  assert.equal(change({ model: model('llama-3.3-70b-4bit'), memory: 36, others: models }).model.id, 'qwen3-8b-4bit');
});
test('table and cards name only Macs with room', () => {
  const t = usualCases(given.models, 'v7.8.9'); assert.doesNotMatch(t, /Mac with 8.GB/); assert.match(t, /Mac with 16.GB or more/); assert.match(t, /Mac with 64.GB or more/);
  assert.match(memory(model('gpt-oss-20b-mxfp4')), /That needs a Mac with 24 GB or more/);
});
