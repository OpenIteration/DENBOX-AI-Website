import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP, appAllows, appNeed, estimate, GB, oneDecimal } from '../assets/fit.mjs';
import { inputs } from '../tools/stage.mjs';

const { models: { models } } = inputs();
const model = (id) => models.find((m) => m.id === id);
const plain = (gigabytes, architecture = { layers: 36, heads: 32, kvHeads: 8, headSize: 128, hiddenSize: 4096, window: 0, windowLayers: 0, compressedCache: false }) => ({ weightBytes: gigabytes * GB, downloadBytes: gigabytes * GB, architecture });

// Written down from a run of estimate() in models.py at v0.16.0 (tools/fit.mjs repeats it). GB for 8192 and for 32768 tokens.
const RECORDED = {
  'qwen3-1.7b-4bit': [2.9, 5.5], 'qwen3-vl-4b-4bit': [5.3, 8.6], 'qwen3-8b-4bit': [6.8, 10.2],             // small
  'llama-3.3-70b-4bit': [43.4, 50.9],                                                                     // large
  'qwen3-30b-a3b-4bit': [19, 21.3], 'gpt-oss-20b-mxfp4': [13.5, 14.7],                                     // mixture of experts
};
test('the figures of the app for small, large and mixture-of-experts models', () => {
  for (const [id, figures] of Object.entries(RECORDED)) [8192, 32768].forEach((context, i) => {
    assert.equal(appNeed(model(id), context), figures[i], id);
    const e = estimate({ model: model(id), memory: 64, context });
    assert.equal(e.high, figures[i], `${id}: the upper end is the figure of the app`); assert.ok(e.low > 0 && e.low < e.high, id);
  });
  // The two results the app documents itself.
  assert.equal(appNeed(model('qwen3-vl-4b-4bit')), 5.3); assert.equal(appNeed(model('qwen3-1.7b-4bit')), 2.9);
});
test('the two measurements of the app lie within the range', () => {
  for (const [id, peak] of [['qwen3-1.7b-4bit', 1.2], ['qwen3-vl-4b-4bit', 3.3]]) {
    const e = estimate({ model: model(id), memory: 48, context: 256 });      // answers of about 220 tokens. The app counts 1e9 bytes there
    assert.ok(e.low <= (peak + 0.05) * 1e9 / GB && e.high >= peak * 1e9 / GB, `${id}: ${e.low} to ${e.high}`);
  }
});
test('the verdict is the decision of the app', () => {
  for (const m of models) for (const memory of [8, 16, 18, 24, 32, 36, 48, 64, 96, 128]) {
    const e = estimate({ model: m, memory });
    if (e.high !== null) assert.equal(e.verdict === 'fits', appAllows(m, memory), `${m.id}, ${memory} GB`);
  }
  assert.deepEqual([64, 48, 32].map((memory) => estimate({ model: model('llama-3.3-70b-4bit'), memory }).verdict), ['fits', 'over', 'over']);
  assert.deepEqual([24, 22, 20].map((memory) => estimate({ model: model('qwen3-30b-a3b-4bit'), memory }).verdict), ['fits', 'tight', 'over']);
});
test('parts, headroom and conversation', () => {
  const e = estimate({ model: plain(10), memory: 16 });
  assert.deepEqual(e.parts.map((p) => p.id), ['weights', 'conversation', 'work']);
  assert.deepEqual(e.parts.map((p) => p.high), [10.8, 1.125, 1]); assert.equal(e.high, 12.9);
  assert.equal(e.limit + e.headroom, 16); assert.equal(e.limit, 16 * APP.share);
  const long = estimate({ model: plain(10), memory: 16, context: 16384 });
  assert.equal(long.parts[1].high, 2 * e.parts[1].high); assert.deepEqual(long.parts[0], e.parts[0]);
  const window = estimate({ model: model('gpt-oss-20b-mxfp4'), memory: 48, context: 8192 }).parts[1];
  assert.equal(window.low, window.high * (12 * 8192 + 12 * 128) / (24 * 8192));
  const small = estimate({ model: model('gpt-oss-20b-mxfp4'), memory: 48, context: 100 }).parts[1]; assert.equal(small.low, small.high);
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
  assert.deepEqual(estimate({ model: model('qwen3-vl-4b-4bit'), memory: 48 }).notCounted, ['pictures']); assert.deepEqual(estimate({ model: model('qwen3-8b-4bit'), memory: 48 }).notCounted, []);
});
test('rounds halves like Python', () => {
  assert.deepEqual([0.25, 0.75, 1.25, 1.75, 2.25, 0.05, 12.8, 12.849].map(oneDecimal), [0.2, 0.8, 1.2, 1.8, 2.2, 0.1, 12.8, 12.8]);
});
test('only arithmetic: a browser can load it, and it cannot reach anything', () => {
  const code = readFileSync(new URL('../assets/fit.mjs', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\/|\/\/.*$/gm, '');
  assert.doesNotMatch(code, /(?<!\.)\b(?:import|require|fetch|XMLHttpRequest|WebSocket|navigator|window|document|localStorage|process|globalThis|eval|Date)\b/);
});
