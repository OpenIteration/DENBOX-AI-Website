import test from 'node:test';
import assert from 'node:assert/strict';
import { architecture, facts, judgeKinds, judgeModels, kindNames } from '../tools/lib/models.mjs';
import { differences, look } from '../tools/models.mjs';
import { inputs } from '../tools/stage.mjs';

const { models: catalog, claims } = inputs();
const changed = (id, change) => { const c = structuredClone(catalog); change(c.models.find((m) => m.id === id), c); return judgeModels(c, claims).join('\n'); };

test('the real catalog is sound and holds what the pages need', () => {
  assert.deepEqual(judgeModels(catalog, claims), []);
  assert.deepEqual(new Set(catalog.models.map((m) => m.format)), new Set(['MLX', 'GGUF']));
  assert.ok(catalog.models.some((m) => m.architecture.experts > 0));
  assert.deepEqual(catalog.models.filter((m) => m.denbox.state === 'tested').map((m) => m.id), ['qwen3-1.7b-4bit', 'qwen3-vl-4b-4bit', 'qwen3-0.6b-gguf-q8']);
});
test('a gap must be called unknown', () => {
  for (const gap of [null, undefined, '', 0, -1, 1.5, '36', NaN]) assert.match(changed('qwen3-8b-4bit', (m) => { m.architecture.layers = gap; }), /layers must be a number above 0 or "unknown"/, String(gap));
  for (const k of ['license', 'weightBytes', 'capabilities', 'ownCode']) assert.match(changed('qwen3-8b-4bit', (m) => { delete m[k]; }), new RegExp(`${k} is missing`));
  assert.match(changed('qwen3-8b-4bit', (m) => { m.weightBytes = 0; }), /weightBytes must be a number above 0/);
  assert.equal(changed('qwen3-8b-4bit', (m) => { m.weightBytes = 'unknown'; m.license = 'unknown'; m.architecture.layers = 'unknown'; }), '');
  assert.match(changed('qwen3-8b-4bit', (m) => { m.speed = 5; }), /speed is not a field/);
});
test('nothing counts as tested without a record', () => {
  assert.match(changed('qwen3-8b-4bit', (m) => { m.denbox.state = 'tested'; }), /a test record belongs/);
  assert.match(changed('qwen3-8b-4bit', (m) => { m.capabilities.text = 'tested'; }), /text is called tested, the model is not/);
  assert.match(changed('qwen3-8b-4bit', (m) => { m.denbox.evidence = [{ file: 'models.py' }]; }), /without a sentence/);
  assert.match(changed('qwen3-1.7b-4bit', (m) => { m.denbox.test.commit = 'a'.repeat(40); }), /tested with other files/);
  assert.match(changed('qwen3-8b-gguf-q4', (m) => { m.denbox.state = 'recommended'; }), /without a sentence from the app's files/);
  assert.match(changed('qwen3-vl-4b-4bit', (m) => { m.architecture.vision = 0; }), /vision and pictures do not agree/); assert.match(changed('qwen3-vl-4b-4bit', (m) => { m.architecture.vision.merge = 0; }), /vision, merge must be a number/);
  assert.match(changed('deepseek-v2-lite-4bit', (m) => { m.denbox.state = 'unknown'; }), /cannot run it/);
});
test('every entry leads to an exact public page', () => {
  assert.match(changed('qwen3-8b-4bit', (m) => { m.source.url = 'https://example.org/'; }), /exact version/);
  assert.match(changed('qwen3-8b-4bit', (m) => { m.source.commit = 'main'; }), /exact version/);
  assert.match(changed('qwen3-8b-4bit', (m) => { m.publisher = 'Qwen'; }), /not the owner/);
  assert.match(changed('qwen3-8b-gguf-q4', (m) => { m.architecture.source = { ...m.source }; }), /another model/);
  assert.match(changed('qwen3-8b-gguf-q4', (m) => { m.source.file = 'Qwen3-8B-Q8_0.gguf'; }), /quantization is not the one/);
  assert.match(changed('qwen3-8b-4bit', (m, c) => { c.models.push(m); }), /used twice/);
  assert.match(changed('qwen3-8b-4bit', (m, c) => { c.app = 'b'.repeat(40); }), /another commit of the app/);
});
test('reading a config never guesses', () => {
  const empty = architecture({});
  for (const k of ['type', 'layers', 'heads', 'kvHeads', 'headSize', 'window', 'windowLayers', 'experts', 'expertsUsed', 'numbers']) assert.equal(empty[k], 'unknown', k);
  const odd = architecture({ model_type: 'new_kind', num_hidden_layers: '36', num_key_value_heads: 0, sliding_window: null });
  assert.equal(odd.layers, 'unknown'); assert.equal(odd.kvHeads, 'unknown'); assert.equal(odd.experts, 'unknown'); assert.equal(odd.window, 0);
  assert.equal(architecture({ model_type: 'llama' }).experts, 0);
  const mixed = architecture({ model_type: 'gpt_oss', num_hidden_layers: 2, layer_types: ['sliding_attention', 'full_attention'], sliding_window: 128, num_local_experts: 32 });
  assert.equal(mixed.windowLayers, 1); assert.equal(mixed.experts, 32);
  assert.equal(architecture({ text_config: { num_hidden_layers: 4 }, dtype: 'bfloat16' }).numbers, 'bfloat16');
  const f = facts({ format: 'MLX', source: {} }, { sha: 'x', siblings: [{ rfilename: 'model.safetensors' }, { rfilename: 'run.py', size: 5 }] }, {});
  assert.equal(f.weightBytes, 'unknown'); assert.equal(f.license, 'unknown'); assert.equal(f.ownCode, true); assert.equal(f.quantization.bits, 'unknown');
});
test('the comparison with the public page names what changed and asks for no weights', async () => {
  const m = catalog.models.find((x) => x.id === 'qwen3-1.7b-4bit'), asked = [];
  const page = { sha: m.source.commit, cardData: { license: 'mit' }, siblings: [{ rfilename: 'model.safetensors', size: m.weightBytes }, { rfilename: 'tokenizer.json', size: m.downloadBytes - m.weightBytes }] };
  const config = { model_type: 'qwen3', num_hidden_layers: 28, num_attention_heads: 16, num_key_value_heads: 8, head_dim: 128, hidden_size: 2048, max_position_embeddings: 40960, use_sliding_window: false, torch_dtype: 'bfloat16', quantization: { bits: 4, group_size: 64 } };
  const fetch = async (url) => { asked.push(url); return new Response(url.includes('/api/') ? JSON.stringify(page) : url.endsWith('config.json') ? JSON.stringify(config) : `made from ${m.original}`); };
  assert.deepEqual(differences(m, await look(m, { fetch })), ['qwen3-1.7b-4bit: license is "apache-2.0", the page says "mit"']);
  assert.ok(asked.every((u) => u.startsWith('https://huggingface.co/') && u.includes(m.source.commit) && !/safetensors|gguf/.test(u)));
});
test('the lists of kinds have to be filled, and each model has to fit them', () => {
  const evidence = [{ file: 'docs/CHANGELOG.md', says: 'x' }], full = { works: [{ name: 'Qwen 3', types: ['qwen3'] }], gone: [{ name: 'Janus', types: ['multi_modality'] }], evidence };
  const model = (type, state) => ({ id: 'm', format: 'MLX', ownCode: false, architecture: { type }, denbox: { state } });
  const judge = (kinds, ...models) => judgeKinds({ kinds, models }).join('\n');
  assert.equal(judge(full, model('qwen3', 'tested'), model('qwen3_text', 'tested'), model('llama', 'not-supported')), '');
  assert.match(judge({ works: [], gone: [], evidence: [{ file: 'a', says: '' }] }), /"works" is empty[^]*"gone" is empty[^]*no source yet/);
  assert.match(judge(undefined), /"works" is empty/);
  assert.match(judge(full, model('llama', 'unknown')), /llama.*does not fit/);
  assert.match(judge(full, model('qwen3', 'not-supported')), /qwen3.*does not fit/);
  assert.match(judge({ ...full, gone: [{ name: 'Q', types: ['qwen3'] }] }), /both lists/);
  assert.match(judge({ ...full, works: [{ name: 'Q', types: [] }] }), /needs a name and its types/);
  assert.equal(kindNames([{ name: 'A' }, { name: 'B' }, { name: 'C' }]), 'A, B and C'); assert.equal(kindNames([{ name: 'A' }]), 'A');
});
