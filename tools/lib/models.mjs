// The model catalog data/models.json: what an entry must look like, and how its facts are read from the public model page.
// What nobody could verify is the word "unknown". It is never left out, never null and never 0.
export const UNKNOWN = 'unknown';
export const HUB = 'https://huggingface.co';
export const address = (s) => `${HUB}/${s.repo}/tree/${s.commit}`;

// The files the app downloads for a model (NEEDED in its models.py). Their sum is the size it calculates with.
const NEEDED = /(?:\.safetensors|\.json|\.jinja|tokenizer\.model|tiktoken\.model|\.tiktoken|merges\.txt|vocab\.txt)$/;
// Kinds of models that have no experts at all. For any other kind a config without experts says nothing.
const DENSE = ['qwen3', 'qwen3_vl_text', 'llama', 'gemma3_text'];

const count = (v) => Number.isSafeInteger(v) && v > 0 ? v : UNKNOWN;

/** The part that looks at pictures. 0: there is none. */
const eye = (v) => v === undefined || v === null ? 0 : { patch: count(v.patch_size), hiddenSize: count(v.hidden_size), heads: count(v.num_heads ?? v.num_attention_heads), merge: count(v.spatial_merge_size) };

/** The numbers of a config.json that decide how much memory a conversation needs. Nothing is guessed. */
export function architecture(config) {
  const c = config.text_config ?? config, dense = DENSE.includes(c.model_type);
  const window = c.use_sliding_window === false || c.sliding_window === null ? 0 : count(c.sliding_window);
  const kinds = Array.isArray(c.layer_types) && c.layer_types.length === c.num_hidden_layers ? c.layer_types : null;
  const experts = count(c.num_experts ?? c.num_local_experts ?? c.n_routed_experts);
  return {
    type: typeof c.model_type === 'string' ? c.model_type : UNKNOWN,
    layers: count(c.num_hidden_layers), heads: count(c.num_attention_heads), kvHeads: count(c.num_key_value_heads),
    headSize: count(c.head_dim), hiddenSize: count(c.hidden_size), contextLimit: count(c.max_position_embeddings),
    window, windowLayers: window === 0 ? 0 : kinds ? kinds.filter((k) => k === 'sliding_attention').length : UNKNOWN,
    compressedCache: Boolean(c.kv_lora_rank), vision: eye(config.vision_config),
    experts: experts === UNKNOWN && dense ? 0 : experts, expertsUsed: experts === UNKNOWN && dense ? 0 : count(c.num_experts_per_tok),
    numbers: c.dtype ?? c.torch_dtype ?? config.dtype ?? config.torch_dtype ?? UNKNOWN,
  };
}

/** What the public pages say about an entry. page: the answer of the model API with file sizes. config: config.json, for GGUF that of the original model. */
export function facts(entry, page, config) {
  const files = page.siblings ?? [], size = (list) => list.length && list.every((f) => Number.isSafeInteger(f.size)) ? list.reduce((n, f) => n + f.size, 0) : UNKNOWN;
  const gguf = entry.format === 'GGUF', weights = files.filter((f) => gguf ? f.rfilename === entry.source.file : f.rfilename.endsWith('.safetensors'));
  const q = config.quantization, name = page.cardData?.license;
  return {
    commit: page.sha,
    license: name === 'other' ? page.cardData.license_name ?? UNKNOWN : name ?? UNKNOWN,
    weightBytes: size(weights), downloadBytes: size(gguf ? weights : files.filter((f) => NEEDED.test(f.rfilename))),
    quantization: gguf ? entry.quantization : q ? { label: `${q.bits}-bit`, bits: q.bits, mixed: Object.values(q).some((v) => v?.bits && v.bits !== q.bits) } : { label: UNKNOWN, bits: UNKNOWN, mixed: UNKNOWN },
    // How a GGUF engine stores the conversation is the engine's choice, so the original's config does not answer it.
    architecture: { ...architecture(config), ...(gguf ? { numbers: UNKNOWN } : {}) },
    ownCode: files.some((f) => f.rfilename.endsWith('.py')) || Boolean(config.auto_map),
  };
}

const KEYS = {
  entry: ['id', 'name', 'publisher', 'original', 'license', 'format', 'quantization', 'weightBytes', 'downloadBytes', 'architecture', 'ownCode', 'capabilities', 'source', 'denbox'],
  architecture: ['source', 'type', 'layers', 'heads', 'kvHeads', 'headSize', 'hiddenSize', 'contextLimit', 'window', 'windowLayers', 'compressedCache', 'vision', 'experts', 'expertsUsed', 'numbers'],
  vision: ['patch', 'hiddenSize', 'heads', 'merge'], quantization: ['label', 'bits', 'mixed'], capabilities: ['text', 'pictures', 'tools'],
};
const MAY_BE_ZERO = ['window', 'windowLayers', 'experts', 'expertsUsed'];   // 0 means: it has none
const REPO = /^[A-Za-z0-9][\w.-]*\/[A-Za-z0-9][\w.-]*$/, COMMIT = /^[0-9a-f]{40}$/, DAY = /^20\d\d-\d\d-\d\d$/;

/** Returns every problem found in the catalog. */
const kindOf = (type) => String(type).replace(/_text$/, '');
/** The names of a list of kinds for a sentence: "A, B and C". An empty list is refused by judgeKinds. */
export const kindNames = (list) => { const n = (list ?? []).map((k) => k.name); return !n.length ? '(no list yet)' : n.length < 2 ? n[0] : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`; };
/** The lists of kinds have to be there, and each model of the catalog has to fit them. */
export function judgeKinds({ kinds, models }) {
  const bad = [];
  for (const k of ['works', 'gone']) {
    if (!kinds?.[k]?.length) bad.push(`data/models.json: kinds: the list "${k}" is empty`);
    for (const x of kinds?.[k] ?? []) if (!x.name || !x.types?.length || x.types.some((t) => t !== kindOf(t))) bad.push(`data/models.json: kinds: "${x.name}" needs a name and its types`);
  }
  if (!kinds?.evidence?.length || kinds.evidence.some((e) => !e.file || !e.says)) bad.push('data/models.json: kinds: no source yet');
  const works = new Set((kinds?.works ?? []).flatMap((k) => k.types)), gone = new Set((kinds?.gone ?? []).flatMap((k) => k.types));
  for (const t of works) if (gone.has(t)) bad.push(`data/models.json: kinds: ${t} stands in both lists`);
  if (works.size) for (const m of models) if (m.format === 'MLX' && !m.ownCode && works.has(kindOf(m.architecture.type)) === (m.denbox.state === 'not-supported')) bad.push(`${m.id}: is of the kind ${kindOf(m.architecture.type)}, and its state "${m.denbox.state}" does not fit the list of kinds`);
  return bad;
}
export function judgeModels(catalog, claims) {
  const bad = [], ids = new Set();
  const same = (o, keys, where) => {
    for (const k of keys) if (o?.[k] === undefined || o[k] === null || o[k] === '') bad.push(`${where}: ${k} is missing. Write "unknown" if nobody knows`);
    for (const k of Object.keys(o ?? {})) if (!keys.includes(k)) bad.push(`${where}: ${k} is not a field of the catalog`);
  };
  if (catalog.format !== 1) bad.push('catalog: format must be 1');
  if (!DAY.test(catalog.version ?? '')) bad.push('catalog: version must be a day');
  if (catalog.app !== claims.source.commit) bad.push('catalog: made for another commit of the app than data/claims.json');
  if (!catalog.models?.length) bad.push('catalog: no models');
  for (const m of catalog.models ?? []) {
    const at = m.id ?? '(no id)', need = (ok, what) => { if (!ok) bad.push(`${at}: ${what}`); };
    const number = (v, zero) => v === UNKNOWN || (Number.isSafeInteger(v) && (v > 0 || (zero && v === 0)));
    same(m, KEYS.entry, at); same(m.architecture, KEYS.architecture, `${at}, architecture`); same(m.quantization, KEYS.quantization, `${at}, quantization`); same(m.capabilities, KEYS.capabilities, `${at}, capabilities`);
    need(/^[a-z0-9][a-z0-9.-]*$/.test(m.id ?? '') && !ids.has(m.id), 'id is not usable or used twice'); ids.add(m.id);
    need(['MLX', 'GGUF'].includes(m.format), `format ${m.format}`);

    const s = m.source ?? {};
    need(REPO.test(s.repo ?? '') && COMMIT.test(s.commit ?? '') && s.url === address(s), 'source is not a page of an exact version');
    need(DAY.test(s.checked ?? '') && s.checked <= catalog.version, 'source without a day, or read after this version of the catalog');
    need(s.repo?.split('/')[0] === m.publisher, 'publisher is not the owner of the source');
    need(REPO.test(m.original ?? ''), 'original model');
    need((m.format === 'GGUF') === /\.gguf$/.test(s.file ?? ''), 'a GGUF entry names its file, others do not');
    if (s.file) need(s.file.includes(m.quantization?.label), 'the quantization is not the one in the file name');
    const a = m.architecture ?? {}, from = a.source ?? {};
    need(REPO.test(from.repo ?? '') && COMMIT.test(from.commit ?? '') && from.url === address(from), 'architecture without a source');
    need(from.repo === (m.format === 'GGUF' ? m.original : s.repo), 'architecture read from another model');

    for (const k of ['weightBytes', 'downloadBytes']) need(number(m[k]), `${k} must be a number above 0 or "unknown"`);
    if (typeof m.weightBytes === 'number' && typeof m.downloadBytes === 'number') need(m.downloadBytes >= m.weightBytes, 'the download is smaller than the weights');
    for (const k of KEYS.architecture.filter((k) => !['source', 'type', 'compressedCache', 'vision', 'numbers'].includes(k))) need(number(a[k], MAY_BE_ZERO.includes(k)), `${k} must be a number${MAY_BE_ZERO.includes(k) ? '' : ' above 0'} or "unknown"`);
    if (a.vision) { same(a.vision, KEYS.vision, `${at}, vision`); for (const [k, v] of Object.entries(a.vision)) need(number(v), `vision, ${k} must be a number above 0 or "unknown"`); }
    need(Boolean(a.vision) === ['tested', 'declared'].includes(m.capabilities?.pictures) || m.format === 'GGUF', 'vision and pictures do not agree');
    need(typeof a.compressedCache === 'boolean', 'compressedCache'); need(typeof m.ownCode === 'boolean', 'ownCode');
    if (typeof a.windowLayers === 'number' && typeof a.layers === 'number') need(a.windowLayers <= a.layers, 'more windowed layers than layers');
    if (typeof a.expertsUsed === 'number' && typeof a.experts === 'number') need(a.expertsUsed <= a.experts, 'uses more experts than it has');
    need(number(m.quantization?.bits), 'bits must be a number above 0 or "unknown"'); need([true, false, UNKNOWN].includes(m.quantization?.mixed), 'mixed');

    // "Tested" and "recommended" are statements about the app, so they need a sentence in the app's own files.
    const d = m.denbox ?? {}, proof = (d.evidence ?? []).filter((e) => e.file && e.says);
    need(['tested', 'recommended', 'not-supported', UNKNOWN].includes(d.state), `state ${d.state}`); need(d.text, 'no sentence about DENBOX AI');
    if (d.state !== UNKNOWN) need(proof.length, `"${d.state}" without a sentence from the app's files`);
    need((d.state === 'tested') === Boolean(d.test), 'a test record belongs to "tested" and to nothing else');
    // "first": the app may download this model by itself, so its card may lead to the steps that begin with a message.
    need(d.first === undefined || (d.first === true && d.state === 'tested' && m.format === 'MLX'), 'first is true, for a tested MLX model, or left out');
    if (d.test) {
      for (const k of ['app', 'mac', 'day', 'commit']) need(d.test[k], `test without ${k}`);
      need(d.test.commit === UNKNOWN || d.test.commit === s.commit, 'tested with other files than the ones listed');
    }
    if (m.ownCode) need(d.state === 'not-supported', 'this version of the app cannot run it');
    for (const [k, v] of Object.entries(m.capabilities ?? {})) {
      need(['tested', 'declared', 'no', UNKNOWN].includes(v), `${k}: ${v}`);
      if (v === 'tested') need(d.state === 'tested', `${k} is called tested, the model is not`);
    }
  }
  return bad;
}
