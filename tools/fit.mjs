// Compares assets/fit.mjs with the app itself: runs fit(), estimate() and compatibility() of the tagged models.py with the same models.
//   node tools/fit.mjs <folder with a clone of OpenIteration/DENBOX-AI>          (needs python3, no network)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { appAllows, appNeed, estimate, GB } from '../assets/fit.mjs';
import { UNKNOWN } from './lib/models.mjs';
import { inputs } from './stage.mjs';

const FIELDS = { type: 'model_type', layers: 'num_hidden_layers', heads: 'num_attention_heads', kvHeads: 'num_key_value_heads', headSize: 'head_dim', hiddenSize: 'hidden_size', contextLimit: 'max_position_embeddings', window: 'sliding_window', numbers: 'torch_dtype' };
const EYE = { patch: 'patch_size', hiddenSize: 'hidden_size', heads: 'num_heads', merge: 'spatial_merge_size' };
const named = (from, fields) => Object.fromEntries(Object.entries(fields).filter(([k]) => from[k] !== UNKNOWN && from[k] !== undefined).map(([k, name]) => [name, from[k]]));
/** A config.json with the numbers of an entry. Unknown ones are left out, as in the original. */
const config = ({ architecture: a }) => ({
  model_type: 'x', ...named(a, FIELDS), ...(a.vision ? { vision_config: named(a.vision, EYE) } : {}), ...(a.compressedCache ? { kv_lora_rank: 512 } : {}),
  ...(a.windowLayers > 0 ? { layer_types: Array.from({ length: a.layers }, (_, i) => i < a.windowLayers ? 'sliding_attention' : 'full_attention') } : {}),
});

const PYTHON = `
import json, os, sys
given = json.load(sys.stdin); os.chdir(given['folder'])
app = {'__name__': 'models', '__file__': given['folder'] + '/models.py'}
exec(compile(given['source'], 'models.py', 'exec'), app)
G = 2**30
def one(c):
    size, conf = c['size'], c['config']
    def allowed(gb):
        app['memory_gb'] = lambda: gb
        if c['gguf']: return not round(app['bare'](size), 1) > gb * 0.8
        f = [dict(name='model.safetensors', size=size)]; info = dict(files=f, download=f, size=size)
        return not any('Needs about' in r or r.startswith('How much memory it needs') for r in app['compatibility'](info, dict(lm={conf['model_type']}, vlm={conf['model_type']}), conf)[1])
    def fit(n):
        n = min(n, conf.get('max_position_embeddings') or n)   # for a GGUF file window() of llamacpp.py does this
        kv = 4 * conf['num_hidden_layers'] * conf['num_key_value_heads'] * conf['head_dim'] if c['gguf'] else 0   # _gguf_record()
        f = app['fit'](size, None, n, held=kv * n) if c['gguf'] else app['fit'](size, conf, n)
        return dict(need=round(app['_upper'](f), 1), low=f['low'] / G, high=None if f['high'] is None else round(f['high'] / G, 1))
    for n in ([] if c['gguf'] else given['contexts']):
        f = [dict(name='model.safetensors', size=size)]
        assert app['estimate'](dict(files=f, download=f, size=size), conf, n) == fit(n)['need']
    return dict(fits=[fit(n) for n in given['contexts']], allowed=[allowed(m) for m in given['memories']])
print(json.dumps([one(c) for c in given['cases']]))`;

const CONTEXTS = [2048, 8192, 32768, 131072], MEMORIES = [8, 16, 18, 24, 32, 36, 48, 64, 96, 128];

export function cases(models) {
  const made = (id, gigabytes, architecture, more = {}) => ({ id, downloadBytes: Math.round(gigabytes * GB), architecture, ...more });
  const qwen = { layers: 36, heads: 32, kvHeads: 8, headSize: 128, hiddenSize: 4096, numbers: 'bfloat16' };
  const odd = [made('nothing known about the conversation', 10, {}), made('head size worked out', 10, { ...qwen, headSize: UNKNOWN }), made('impossible number of layers', 10, { ...qwen, layers: 1e9 }), made('no heads', 10, { ...qwen, kvHeads: UNKNOWN }), made('more layers than the app believes', 10, { ...qwen, layers: 1001 }), made('numbers of 32 bits', 10, { ...qwen, numbers: 'float32' }), made('no word about the numbers', 10, { ...qwen, numbers: UNKNOWN }),
    made('a short memory', 10, { ...qwen, contextLimit: 4096 }), made('a window, and no word for which layers', 10, { ...qwen, window: 1024, windowLayers: UNKNOWN }), made('a window in some layers', 10, { ...qwen, window: 1024, windowLayers: 30 }), made('a window that the engine uses', 10, { ...qwen, type: 'gemma3_text', window: 1024, windowLayers: 30 }),
    ...[{ patch: 16, hiddenSize: 1024, heads: 16, merge: 2 }, { patch: 14, hiddenSize: 1152, heads: 16, merge: UNKNOWN }, { patch: 2048, hiddenSize: 1024, heads: 16, merge: 2 }].flatMap((vision, i) => [{}, { kvHeads: UNKNOWN }, { layers: UNKNOWN }].map((gap, k) => made(`pictures ${i}, ${k}`, 10, { ...qwen, ...gap, vision }, { capabilities: { pictures: 'declared' } }))),
    ...[1, 5, 20].map((n) => made(`GGUF, ${n} GB`, n, { ...qwen, contextLimit: 40960 }, { format: 'GGUF' }))];
  const steps = Array.from({ length: 400 }, (_, i) => made(`${i / 8} GB`, 0.1 + i / 8, qwen));
  return [...models, ...odd, ...steps];
}

/** Returns every difference between our figures and those of the app. folder has the files that models.py reads from its own folder. */
export function compare(source, models, folder) {
  const list = cases(models);
  const answers = JSON.parse(execFileSync('python3', ['-I', '-c', PYTHON], { encoding: 'utf8', maxBuffer: 1 << 26, input: JSON.stringify({ source, folder, contexts: CONTEXTS, memories: MEMORIES, cases: list.map((m) => ({ size: m.downloadBytes, gguf: m.format === 'GGUF', config: config(m) })) }) }));
  const bad = [];
  list.forEach((m, i) => {
    CONTEXTS.forEach((c, k) => {
      const app = answers[i].fits[k], e = estimate({ model: m, memory: 48, context: c });
      if (appNeed(m, c) !== app.need) bad.push(`${m.id}, ${c} tokens: ${appNeed(m, c)} GB, the app plans with ${app.need} GB`);
      if (e.high !== app.high || Math.abs(e.low - app.low) > 1e-6) bad.push(`${m.id}, ${c} tokens: ${e.low} to ${e.high} GB, the app shows ${app.low} to ${app.high} GB`);
    });
    MEMORIES.forEach((g, k) => { if (appAllows(m, g) !== answers[i].allowed[k]) bad.push(`${m.id}, Mac with ${g} GB: ${appAllows(m, g)}, the app says ${answers[i].allowed[k]}`); });
  });
  return { bad, compared: list.length * (3 * CONTEXTS.length + MEMORIES.length) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (!process.argv[2]) { console.error('Usage: node tools/fit.mjs <clone of OpenIteration/DENBOX-AI>'); process.exit(2); }
  const { claims, models } = inputs();
  const read = (f) => execFileSync('git', ['-C', process.argv[2], 'show', `${claims.source.commit}:${f}`], { encoding: 'utf8' }), folder = mkdtempSync(path.join(tmpdir(), 'fit-'));
  // models.py runs these files from its own folder.
  for (const f of ['flight.py', 'online.py', 'doctor.py', 'backends.py', 'servers.py', 'tested.py', 'llamacpp.py']) writeFileSync(path.join(folder, f), read(f));
  let result; try { result = compare(read('models.py'), models.models, folder); } finally { rmSync(folder, { recursive: true }); }
  const { bad, compared } = result;
  console.log(bad.length ? bad.slice(0, 40).join('\n') : `OK: ${compared} figures are the same as in the app at ${claims.source.tag}`);
  process.exitCode = bad.length ? 1 : 0;
}
