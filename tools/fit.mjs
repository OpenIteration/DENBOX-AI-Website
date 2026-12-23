// Compares assets/fit.mjs with the app itself: runs estimate() and compatibility() of the tagged models.py with the same models.
//   node tools/fit.mjs <folder with a clone of OpenIteration/DENBOX-AI>          (needs python3, no network)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { appAllows, appNeed, GB } from '../assets/fit.mjs';
import { UNKNOWN } from './lib/models.mjs';
import { inputs } from './stage.mjs';

const FIELDS = { num_hidden_layers: 'layers', num_attention_heads: 'heads', num_key_value_heads: 'kvHeads', head_dim: 'headSize', hidden_size: 'hiddenSize', torch_dtype: 'numbers' };
/** A config.json with the numbers of an entry. Unknown ones are left out, as in the original. */
const config = ({ architecture: a, capabilities }) => ({ model_type: 'x', ...(capabilities && capabilities.pictures !== 'no' ? { vision_config: {} } : {}), ...(a.compressedCache ? { kv_lora_rank: 512 } : {}), ...Object.fromEntries(Object.entries(FIELDS).filter(([, k]) => a[k] !== UNKNOWN && a[k] !== undefined).map(([name, k]) => [name, a[k]])) });

const PYTHON = `
import json, sys
given = json.load(sys.stdin); app = {'__name__': 'models', '__file__': given['folder'] + '/models.py'}
exec(compile(given['source'], 'models.py', 'exec'), app)
def one(c):
    f = [dict(name='model.safetensors', size=c['size'])]; info = dict(files=f, download=f, size=c['size'])
    def allowed(gb):
        app['memory_gb'] = lambda: gb
        return not any('Needs about' in r for r in app['compatibility'](info, dict(lm={'x'}, vlm=set()), c['config'])[1])
    return dict(need=[app['estimate'](info, c['config'], n) for n in given['contexts']], allowed=[allowed(m) for m in given['memories']])
print(json.dumps([one(c) for c in given['cases']]))`;

const CONTEXTS = [2048, 8192, 32768, 131072], MEMORIES = [8, 16, 18, 24, 32, 36, 48, 64, 96, 128];

export function cases(models) {
  const made = (id, gigabytes, architecture) => ({ id, downloadBytes: Math.round(gigabytes * GB), architecture });
  const qwen = { layers: 36, heads: 32, kvHeads: 8, headSize: 128, hiddenSize: 4096, numbers: 'bfloat16' };
  const odd = [made('nothing known about the conversation', 10, {}), made('head size worked out', 10, { ...qwen, headSize: UNKNOWN }), made('impossible number of layers', 10, { ...qwen, layers: 1e9 }), made('no heads', 10, { ...qwen, kvHeads: UNKNOWN }), made('more layers than the app believes', 10, { ...qwen, layers: 1001 }), made('numbers of 32 bits', 10, { ...qwen, numbers: 'float32' }), made('no word about the numbers', 10, { ...qwen, numbers: UNKNOWN })];
  const steps = Array.from({ length: 400 }, (_, i) => made(`${i / 8} GB`, 0.1 + i / 8, qwen));
  return [...models, ...odd, ...steps];
}

/** Returns every difference between our figures and those of the app. folder has the files that models.py reads from its own folder. */
export function compare(source, models, folder) {
  const list = cases(models);
  const answers = JSON.parse(execFileSync('python3', ['-I', '-c', PYTHON], { encoding: 'utf8', maxBuffer: 1 << 26, input: JSON.stringify({ source, folder, contexts: CONTEXTS, memories: MEMORIES, cases: list.map((m) => ({ size: m.downloadBytes, config: config(m) })) }) }));
  const bad = [];
  list.forEach((m, i) => {
    CONTEXTS.forEach((c, k) => { if (appNeed(m, c) !== answers[i].need[k]) bad.push(`${m.id}, ${c} tokens: ${appNeed(m, c)} GB, the app says ${answers[i].need[k]} GB`); });
    MEMORIES.forEach((g, k) => { if (appAllows(m, g) !== answers[i].allowed[k]) bad.push(`${m.id}, Mac with ${g} GB: ${appAllows(m, g)}, the app says ${answers[i].allowed[k]}`); });
  });
  return { bad, compared: list.length * (CONTEXTS.length + MEMORIES.length) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (!process.argv[2]) { console.error('Usage: node tools/fit.mjs <clone of OpenIteration/DENBOX-AI>'); process.exit(2); }
  const { claims, models } = inputs();
  const read = (f) => execFileSync('git', ['-C', process.argv[2], 'show', `${claims.source.commit}:${f}`], { encoding: 'utf8' }), folder = mkdtempSync(path.join(tmpdir(), 'fit-'));
  // Since 0.16.3 compatibility() asks doctor.py whether a model needs something that the app leaves out.
  writeFileSync(path.join(folder, 'doctor.py'), read('doctor.py'));
  let result; try { result = compare(read('models.py'), models.models, folder); } finally { rmSync(folder, { recursive: true }); }
  const { bad, compared } = result;
  console.log(bad.length ? bad.slice(0, 40).join('\n') : `OK: ${compared} figures are the same as in the app at ${claims.source.tag}`);
  process.exitCode = bad.length ? 1 : 0;
}
