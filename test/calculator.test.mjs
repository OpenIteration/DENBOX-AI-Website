import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appAllows, appNeed, BITS, change, compressed, estimate, GB, ownModel } from '../assets/fit.mjs';
import { calculator, ceilingExample, SAMPLE, usualCases } from '../tools/lib/calculator.mjs';
import { collect } from '../tools/lib/releases.mjs';
import { buildSite } from '../tools/lib/site.mjs';
import { judgeSite } from '../tools/check.mjs';
import { inputs } from '../tools/stage.mjs';

const given = inputs(), { models } = given.models, model = (id) => models.find((m) => m.id === id);
const files = buildSite({ ...given, releases: await collect({ snapshot: given.snapshot, approved: given.approved }) }), page = files['fit/index.html'];
const judge = (f) => judgeSite({ files: f, site: given.site, claims: given.claims, approved: given.approved, windows: given.windows, media: given.media }).join('\n');

test('every model of the catalog can be chosen, with all its numbers', () => {
  const read = [...calculator(given.models, (t) => t).matchAll(/data-model="([^"]*)"/g)].map((m) => JSON.parse(m[1].replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&')));
  assert.equal(read.length, models.length);
  read.forEach((r, i) => { for (const memory of [8, 48]) assert.deepEqual(estimate({ model: r, memory }), estimate({ model: models[i], memory }), models[i].id); });
});
test('another compression: the size follows the bits, and mixed models stay unknown', () => {
  // Qwen3 8B has 8,190,735,360 numbers. Its published 4-bit file proves the 4.5 bits for each.
  assert.ok(Math.abs(model('qwen3-8b-4bit').weightBytes / (8_190_735_360 * BITS[4] / 8) - 1) < 0.001);
  const m = model('qwen3-8b-4bit'); assert.equal(compressed(m, 4), m);
  const need = Object.keys(BITS).map(Number).map((b) => appNeed(compressed(m, b))); assert.deepEqual(need, [...need].sort((a, b) => a - b)); assert.equal(new Set(need).size, 5);
  assert.ok(Math.abs(compressed(m, 16).weightBytes - 8_190_735_360 * 2) / GB < 0.02);
  for (const id of ['qwen3-vl-4b-4bit', 'gpt-oss-20b-mxfp4', 'qwen3-8b-gguf-q4']) { const c = compressed(model(id), 3); assert.equal(c.weightBytes, 'unknown', id); assert.equal(estimate({ model: c, memory: 48 }).verdict, 'unknown', id); }
});
test('typed numbers: the size of the files counts first, nothing typed is not zero', () => {
  const shape = { layers: 36, kvHeads: 8, headSize: 128, bits: 4 };
  assert.equal(ownModel({ ...shape, files: 5, billions: 8 }).weightBytes, 5e9); assert.equal(ownModel({ ...shape, billions: 8 }).weightBytes, 4.5e9);
  assert.equal(ownModel({ ...shape, billions: 8, bits: 8 }).weightBytes, 8.5e9);
  for (const nothing of [null, undefined, 0]) { const e = estimate({ model: ownModel({ ...shape, files: nothing, billions: nothing }), memory: 16 }); assert.equal(e.verdict, 'unknown'); assert.deepEqual(e.missing, ['weights']); assert.equal(e.high, null); }
  const bare = estimate({ model: ownModel({ billions: 8, bits: 4 }), memory: 16 }); assert.equal(bare.verdict, 'unknown'); assert.deepEqual(bare.missing, ['layers', 'kvHeads', 'headSize']);
  assert.equal(estimate({ model: ownModel({ ...shape, billions: 8 }), memory: 24 }).verdict, 'fits');
  assert.equal(ownModel({ ...shape, format: 'GGUF' }).denbox.state, 'unknown', 'the app runs GGUF too'); assert.ok(appNeed(ownModel({ ...shape, billions: 8, format: 'GGUF' })) > appNeed(ownModel({ ...shape, billions: 8, bits: 3, format: 'GGUF' })));
});
test('usual cases without a script', () => {
  const t = usualCases(given.models, 'v7.8.9'), row = (name) => t.slice(t.indexOf(`<tr><th scope="row">${name}<`)).split('</tr>')[0];
  assert.match(row('Qwen3 1.7B'), /2\.0 to 3\.6 GB<br><span class="unseen">Smallest Mac: <\/span><strong>16.GB\+<\/strong>/); assert.match(row('Qwen3 30B A3B'), />32.GB\+.*>32.GB\+/); assert.doesNotMatch(t, />8.GB\+/); assert.match(row('Gemma 3 4B'), /3\.4 GB or more<br>Not known which Mac/);
  assert.match(t, /can’t run it: DeepSeek-V2 Lite \(MLX\)\./); assert.doesNotMatch(t, /NaN|undefined|null/);
  assert.match(page, /id="calculator" aria-label="Calculator" hidden>/); assert.match(page, /<noscript>/);
});
test('the calculator may take one file of ours, and nothing else', () => {
  const change = (name, a, b) => { assert.ok(files[name].includes(a), a); return judge({ ...files, [name]: files[name].replace(a, b) }); };
  assert.equal(judge(files), '');
  const js = 'assets/calculator.mjs';
  assert.match(change(js, "from './fit.mjs'", "from './other.mjs'"), /may send, store or load|no page names/); assert.match(change(js, "from './fit.mjs'", "from 'https://example.org/fit.mjs'"), /may send, store or load/);
  assert.match(judge({ ...files, [js]: `${files[js]}\nimport { x } from './fit.mjs';` }), /may send, store or load/); assert.match(judge({ ...files, 'assets/fit.mjs': `${files['assets/fit.mjs']}\nfetch('/x')` }), /fit\.mjs: may send/);
  assert.match(change('fit/index.html', '<noscript>', '<script>1</script><noscript>'), /script, form/);
});
test('one change makes a tight or failing model fit, and the app agrees', () => {
  const ask = (m, memory, context) => change({ model: m, memory, context, others: models });
  assert.deepEqual(ask(model('qwen3-8b-4bit'), 18, 32768), { kind: 'context', context: 16384 }); assert.deepEqual(ask(model('qwen3-8b-4bit'), 15), { kind: 'bits', bits: 3 });
  assert.equal(ask(model('gpt-oss-20b-mxfp4'), 16).model.id, 'qwen3-8b-4bit'); assert.deepEqual(ask(model('qwen3-8b-4bit'), 2), null);
  let helped = 0;
  for (const m of models) for (const memory of [4, 8, 12, 16, 22, 24, 32, 48, 64]) for (const context of [2048, 8192, 32768, 131072]) {
    const at = `${m.id}, ${memory} GB, ${context}`, before = estimate({ model: m, memory, context }), c = ask(m, memory, context);
    if (m.denbox.state === 'not-supported' || ['fits', 'unknown'].includes(before.verdict)) { assert.equal(c, null, at); continue; }
    if (!c) continue;
    const then = c.kind === 'context' ? m : c.kind === 'bits' ? compressed(m, c.bits) : c.model, tokens = c.context ?? context;
    assert.equal(estimate({ model: then, memory, context: tokens }).verdict, 'fits', at); assert.ok(appAllows(then, memory), at); assert.ok(tokens >= Math.min(8192, context), at);
    if (c.kind === 'model') { assert.ok(['tested', 'recommended'].includes(then.denbox.state), at); assert.ok(then.downloadBytes < m.downloadBytes, at); } helped++;
  }
  assert.ok(helped > 60, `${helped}`);
});
test('own numbers get a suggestion too, a typed file size only a shorter conversation or another model', () => {
  const shape = { billions: 8, layers: 36, kvHeads: 8, headSize: 128, bits: 8 }, ask = (typed, memory, context) => change({ model: ownModel(typed), memory, context, others: models });
  assert.deepEqual(ask(shape, 19), { kind: 'bits', bits: 6 }); assert.deepEqual(ask({ ...shape, bits: 4 }, 20, 32768), { kind: 'context', context: 16384 });
  assert.equal(ask({ ...shape, files: 8.5 }, 19).kind, 'model'); assert.deepEqual(ask({ ...shape, format: 'GGUF' }, 19), { kind: 'bits', bits: 6 }); assert.equal(ask({ ...shape, format: 'GGUF' }, 4), null);
});
test('the example about GPU memory: sample numbers, right results, and what the released app says', () => {
  const m = model(SAMPLE.model), at = (context, ceiling) => estimate({ model: m, memory: SAMPLE.memory, ceiling, context }).verdict;
  assert.deepEqual(SAMPLE.lengths.map((n) => SAMPLE.ceilings.map((c) => at(n, c))), [['fits', 'fits'], ['tight', 'fits']]);
  assert.ok(SAMPLE.lengths.every((n) => estimate({ model: m, memory: SAMPLE.memory, context: n }).app), 'the app offers it in every case');
  const html = ceilingExample({ models }), page = readFileSync(new URL('../content/gpu.md', import.meta.url), 'utf8');
  assert.match(html, /<strong>Sample numbers\.<\/strong>/); assert.match(html, /8,192 tokens<\/th><td>17\.0 to 19\.8 GB<\/td><td>Fits<\/td><td>Fits/); assert.match(html, /32,768 tokens<\/th><td>19\.2 to 22\.0 GB<\/td><td>Tight<\/td><td>Fits/);
  for (const s of ['No website can read or change the memory settings of your Mac', 'DENBOX AI can read this limit if you connect it', 'Without the connection it plans with 80%', '::claims perflimiter', 'Before an answer it looks at how much memory is free, not at your limit', 'You don’t need PerfLimiter']) assert.ok(page.includes(s), s);
});
test('the optional limit for GPU memory: its field is there, empty, and a suggestion stays within it', () => {
  assert.match(page, /<label>GPU memory limit, GB \(optional\)<input name="ceiling" inputmode="decimal"[^>]*aria-describedby="hint-ceiling">/); assert.doesNotMatch(/<input name="ceiling"[^>]*>/.exec(page)[0], /value=/);
  const ask = (ceiling, context) => change({ model: model('qwen3-30b-a3b-4bit'), memory: 48, ceiling, context, others: models });
  // Without a limit, and with an empty field, a long conversation fits. With 20 GB it has to be shorter.
  assert.equal(ask(undefined, 32768), null); assert.equal(ask(null, 32768), null); assert.deepEqual(ask(20, 32768), { kind: 'context', context: 8192 });
  // A typed 0 is zero: nothing can fit, so nothing is offered.
  assert.equal(ask(0, 8192), null); assert.equal(estimate({ model: model('qwen3-1.7b-4bit'), memory: 48, ceiling: 0 }).verdict, 'over');
  let limited = 0;
  for (const m of models) for (const ceiling of [0, 4, 8, 16, 20, 24, 36]) for (const context of [8192, 32768]) {
    const c = change({ model: m, memory: 48, ceiling, context, others: models }), at = `${m.id}, limit ${ceiling} GB, ${context}`;
    if (!c) continue;
    const then = c.kind === 'context' ? m : c.kind === 'bits' ? compressed(m, c.bits) : c.model, e = estimate({ model: then, memory: 48, ceiling, context: c.context ?? context });
    assert.equal(e.verdict, 'fits', at); assert.ok(e.high <= ceiling, at); limited++;
  }
  assert.ok(limited > 20, `${limited}`);
});
