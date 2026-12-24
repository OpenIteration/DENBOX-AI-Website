import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { amount, APP, appAllows, appNeed, capacity, estimate, GB, LEAST_REST, most, oneDecimal } from '../assets/fit.mjs';
import { inputs } from '../tools/stage.mjs';

const { models: { models } } = inputs();
const model = (id) => models.find((m) => m.id === id);
const plain = (gigabytes, architecture = { layers: 36, heads: 32, kvHeads: 8, headSize: 128, hiddenSize: 4096, window: 0, windowLayers: 0, compressedCache: false, numbers: 'bfloat16' }) => ({ weightBytes: gigabytes * GB, downloadBytes: gigabytes * GB, architecture });

// Written down from a run of estimate() in models.py of the version for 0.17.0 (tools/fit.mjs repeats it). GB for 8192 and for 32768 tokens.
const RECORDED = {
  'qwen3-1.7b-4bit': [3.6, 6.2], 'qwen3-vl-4b-4bit': [7.2, 10.6], 'qwen3-8b-4bit': [7.5, 10.9],            // small, the second one with a picture
  'llama-3.3-70b-4bit': [44.2, 51.7],                                                                     // large
  'qwen3-30b-a3b-4bit': [19.8, 22], 'gpt-oss-20b-mxfp4': [14.3, 15.4],                                     // mixture of experts
  'qwen3-0.6b-gguf-q8': [3.1, 5.7], 'qwen3-8b-gguf-q4': [8, 11.4],                                          // the engine for GGUF is counted differently
};
test('the figures of the app for small, large and mixture-of-experts models', () => {
  for (const [id, figures] of Object.entries(RECORDED)) [8192, 32768].forEach((context, i) => {
    assert.equal(appNeed(model(id), context), figures[i], id);
    const e = estimate({ model: model(id), memory: 64, context });
    assert.equal(e.high, figures[i], `${id}: the upper end is the figure of the app`); assert.ok(e.low > 0 && e.low < e.high, id);
  });
  // What the app says: 3.8 and 6.2 GB for a short question without a picture, 6.2 and 9.4 GB for the longest conversation. Qwen3 8B is calculated only.
  const says = (id) => [1500 + 8192, 32768].map((n) => appNeed({ ...model(id), capabilities: { pictures: 'no' } }, n));
  assert.deepEqual(['qwen3-1.7b-4bit', 'qwen3-vl-4b-4bit', 'qwen3-8b-4bit'].map(says), [[3.8, 6.2], [6.2, 9.4], [7.7, 10.9]]);
});
test('the memory of the whole process, as measured, lies within the range', () => {
  // Qwen3-VL-4B on one Mac (M4 Max, 48 GB), 23 December 2026: tokens read and written, GB of 2 ** 30 bytes. Not the 3.3 GB that only the model library counts.
  for (const [tokens, used] of [[137, 3.75], [3212, 4.05], [6092, 4.99], [13093, 5.96], [31450, 8.02], [31450, 8.45]]) {
    const e = estimate({ model: model('qwen3-vl-4b-4bit'), memory: 48, context: tokens });
    assert.ok(e.low <= used && e.high >= used, `${tokens} tokens: ${e.low} to ${e.high}, measured ${used}`); assert.ok(used - e.low < 1.2, `${tokens} tokens: the lower end is close to what was measured`);
  }
});
test('no page gives the memory that only the model library counts as the memory of a model', () => {
  const { claims } = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url), 'utf8')), { experiments } = JSON.parse(readFileSync(new URL('../data/experiments.json', import.meta.url), 'utf8'));
  assert.doesNotMatch(claims['speed-models'].text + claims['speed-models'].limit, /GB of memory|memory at most|(?:3\.3|1\.2) GB/); assert.match(experiments.models.also, /only what the model library counts for itself/);
});
test('what fits is offered by the app, and leaves room for the rest of the Mac', () => {
  for (const m of models) for (const memory of [8, 16, 18, 24, 32, 36, 48, 64, 96, 128]) {
    const e = estimate({ model: m, memory });
    if (e.high === null) continue;
    assert.equal(e.verdict === 'fits', appAllows(m, memory) && memory - e.high >= LEAST_REST, `${m.id}, ${memory} GB`); assert.equal(e.crowded, memory - e.high < LEAST_REST);
    if (memory === 8) assert.notEqual(e.verdict, 'fits', 'nothing is promised for the smallest Mac');
  }
  assert.deepEqual([64, 48, 32].map((memory) => estimate({ model: model('llama-3.3-70b-4bit'), memory }).verdict), ['fits', 'over', 'over']);
  assert.deepEqual([32, 24, 20].map((memory) => estimate({ model: model('qwen3-30b-a3b-4bit'), memory }).verdict), ['fits', 'tight', 'over']);
  assert.deepEqual([8, 16, 20, 24, 48, 128].map(most), [6.4, 12.8, 16, 20, 43.2, 115.2], 'the share an answer may take, as in admit() of resources.py');
});
test('parts, headroom and conversation', () => {
  const e = estimate({ model: plain(10), memory: 16 });
  assert.deepEqual(e.parts.map((p) => p.id), ['weights', 'conversation', 'work']);
  assert.deepEqual(e.parts.map((p) => p.high), [10.8, 1.125, 1.75]); assert.equal(e.high, 13.7);
  assert.equal(e.limit + e.headroom, 16); assert.equal(e.limit, 16 * APP.share);
  const long = estimate({ model: plain(10), memory: 16, context: 16384 });
  assert.equal(long.parts[1].high, 2 * e.parts[1].high); assert.deepEqual(long.parts[0], e.parts[0]);
  // The engine keeps only a window in half of the layers of gpt-oss, so both ends count it. Nobody says how large a number is, so the upper end is double.
  const window = estimate({ model: model('gpt-oss-20b-mxfp4'), memory: 48, context: 8192 }).parts[1], full = 2 * 8 * 64 * 2 * 24 * 8192 / GB;
  assert.equal(window.low, full * (12 * 8192 + 12 * 128) / (24 * 8192)); assert.equal(window.high, 2 * window.low);
  // For a kind of model where the engine makes no use of it, only the lower end does.
  const other = estimate({ model: plain(10, { layers: 24, kvHeads: 8, headSize: 64, window: 128, windowLayers: 12, type: 'other', numbers: 'bfloat16' }), memory: 48 }).parts[1]; assert.equal(other.high, full); assert.equal(other.low, window.low);
  const small = estimate({ model: model('gpt-oss-20b-mxfp4'), memory: 48, context: 100 }).parts[1]; assert.equal(small.low, small.high / 2);
  assert.equal(estimate({ model: model('qwen3-vl-4b-4bit'), memory: 48 }).parts[2].high.toFixed(2), '2.95', 'one picture');
  assert.equal(estimate({ model: { ...model('qwen3-vl-4b-4bit'), architecture: { ...model('qwen3-vl-4b-4bit').architecture, vision: { patch: 16, hiddenSize: 1024, heads: 16, merge: 'unknown' } } }, memory: 48 }).high, null, 'without the numbers of the picture part nobody can say');
});
test('experts that rest still need memory', () => {
  const m = model('qwen3-30b-a3b-4bit'), without = { ...m, architecture: { ...m.architecture, experts: 0, expertsUsed: 0 } };
  assert.deepEqual(estimate({ model: m, memory: 32 }), estimate({ model: without, memory: 32 }));
  assert.ok(estimate({ model: m, memory: 32 }).low > m.weightBytes / GB);
});
test('a conversation ends at the limit of the model', () => {
  const e = estimate({ model: model('qwen3-8b-4bit'), memory: 48, context: 100_000 });
  assert.equal(e.context, 40960); assert.equal(e.shortened, true); assert.equal(estimate({ model: model('qwen3-8b-4bit'), memory: 48 }).shortened, false);
});
test('a conversation nobody can calculate stays unknown', () => {
  for (const id of ['gemma-3-4b-it-4bit', 'deepseek-v2-lite-4bit']) { const e = estimate({ model: model(id), memory: 48 }); assert.equal(e.high, null, id); assert.equal(e.verdict, 'unknown', id); }
  assert.equal(estimate({ model: model('gemma-3-4b-it-4bit'), memory: 4 }).verdict, 'over');
  // The app plans with 25 GB then, so it needs a Mac with 32 GB or more.
  assert.equal(appNeed(model('gemma-3-4b-it-4bit')), 25); assert.deepEqual([24, 32].map((memory) => estimate({ model: model('gemma-3-4b-it-4bit'), memory }).app), [false, true]);
  assert.equal(estimate({ model: model('qwen3-vl-4b-4bit'), memory: 48 }).pictures, true); assert.equal(estimate({ model: model('qwen3-8b-4bit'), memory: 48 }).pictures, false);
});
test('rounds halves like Python', () => {
  assert.deepEqual([0.25, 0.75, 1.25, 1.75, 2.25, 0.05, 12.8, 12.849].map(oneDecimal), [0.2, 0.8, 1.2, 1.8, 2.2, 0.1, 12.8, 12.8]);
});
test('only arithmetic: a browser can load it, and it cannot reach anything', () => {
  const code = readFileSync(new URL('../assets/fit.mjs', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\/|\/\/.*$/gm, '');
  assert.doesNotMatch(code, /(?<!\.)\b(?:import|require|fetch|XMLHttpRequest|WebSocket|navigator|window|document|localStorage|process|globalThis|eval|Date)\b/);
});

test('a typed limit: empty, zero and unclear are three different things', () => {
  for (const s of ['', '  ', null, undefined]) assert.deepEqual(amount(s), { state: 'unknown', value: null });
  assert.deepEqual(amount('0'), { state: 'known', value: 0 });
  assert.deepEqual(['36', ' 36.5 ', '36,5'].map((s) => amount(s).value), [36, 36.5, 36.5]); assert.equal(amount('36864', 'MB').value, 36);
  for (const s of ['-5', 'lots', '1e3', 'NaN', 'Infinity', '36 GB', '0x10', '1.234.567', '<b>']) assert.deepEqual(amount(s), { state: 'invalid', value: null }, s);
});
test('an unknown capacity is not a capacity of zero', () => {
  const m = model('qwen3-1.7b-4bit'), ask = (memory, ceiling) => estimate({ model: m, memory, ceiling });
  for (const nothing of [null, undefined, 'unknown']) {
    assert.deepEqual(ask(16, nothing), ask(16)); assert.equal(ask(16, nothing).verdict, 'fits');
    const e = ask(nothing); assert.equal(e.verdict, 'unknown'); assert.equal(e.limit, null); assert.equal(e.headroom, null); assert.equal(e.app, null); assert.equal(e.basis, 'unknown');
  }
  const zero = ask(16, 0); assert.equal(zero.verdict, 'over'); assert.equal(zero.limit, 0); assert.equal(zero.basis, 'ceiling'); assert.deepEqual(zero.notes, ['ceiling-zero']);
  assert.equal(ask(0).verdict, 'over'); assert.equal(ask(0).limit, 0);
  assert.equal(ask(null, 16).verdict, 'unknown', 'the memory may be smaller than the limit'); assert.equal(ask(null, 1).verdict, 'over'); assert.equal(ask(null, 0).verdict, 'over');
  for (const wrong of [-1, NaN, Infinity, '36']) { assert.throws(() => ask(16, wrong), RangeError); assert.throws(() => ask(wrong), RangeError); }
});
test('graphics memory is a part of the memory, never an addition', () => {
  assert.equal(capacity(48, 36).limit, 36); assert.equal(capacity(48, 36).headroom, 12); assert.equal(capacity(48).limit, 48 * APP.share);
  for (const memory of [8, 16, 24, 48, 128]) for (const ceiling of [0, 1, 4, memory / 2, memory * 0.8, memory, memory * 2]) {
    const c = capacity(memory, ceiling), at = `${memory}, ${ceiling}`;
    assert.ok(c.limit <= capacity(memory).limit && c.limit <= ceiling, at); assert.equal(c.limit + c.headroom, memory, at);
    assert.equal(c.notes.includes('ceiling-above-memory'), ceiling > memory, at); assert.equal(c.notes.includes('ceiling-without-effect'), ceiling >= memory * 0.8, at);
  }
  // Llama 70B needs 44.2 GB. 48 GB of memory and 48 GB "for graphics" are not 96.
  assert.equal(estimate({ model: model('llama-3.3-70b-4bit'), memory: 48, ceiling: 48 }).verdict, 'over');
  // The need is the sum of its parts, once, whatever the limit is.
  for (const m of models) { const a = estimate({ model: m, memory: 48 }), b = estimate({ model: m, memory: 48, ceiling: 20 }); assert.deepEqual([a.parts, a.low, a.high, a.app], [b.parts, b.low, b.high, b.app]); assert.equal(a.low, a.parts.reduce((n, p) => n + p.low, 0)); }
  const lower = estimate({ model: model('qwen3-30b-a3b-4bit'), memory: 48, ceiling: 18 }); assert.equal(lower.verdict, 'tight'); assert.equal(lower.app, true);
});
test('missing details are named and never count as nothing', () => {
  const m = model('qwen3-8b-4bit'), without = (change) => estimate({ model: { ...m, ...change, architecture: { ...m.architecture, ...change.architecture } }, memory: 48 });
  assert.deepEqual(without({}).missing, []);
  for (const gap of ['unknown', null, undefined, 0]) {
    const e = without({ weightBytes: gap, downloadBytes: gap }); assert.deepEqual(e.missing, ['weights']); assert.equal(e.high, null); assert.equal(e.verdict, 'unknown'); assert.equal(e.app, null);
    const l = without({ architecture: { layers: gap } }); assert.deepEqual(l.missing, ['layers']); assert.equal(l.verdict, 'unknown'); assert.equal(l.app, true);
  }
  assert.deepEqual(without({ architecture: { headSize: 'unknown' } }).missing, [], 'can be worked out, as in the app');
  assert.deepEqual(without({ architecture: { headSize: 'unknown', heads: 'unknown' } }).missing, ['headSize']);
  const heads = without({ architecture: { kvHeads: 'unknown' } }), [, talk] = heads.parts;
  assert.deepEqual(heads.missing, ['kvHeads']); assert.equal(talk.high, 32 * talk.low); assert.equal(heads.verdict, 'fits');
  assert.deepEqual(estimate({ model: model('gemma-3-4b-it-4bit'), memory: 48 }).missing, ['kvHeads', 'headSize']);
  assert.deepEqual(estimate({ model: {}, memory: 48 }).missing, ['weights', 'layers', 'kvHeads', 'headSize']);
});
