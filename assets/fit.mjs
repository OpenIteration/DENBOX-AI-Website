// How much memory does a model need, and does it fit? Used by the calculator page, the list of models and the tests.
// Only arithmetic: reads nothing, sends nothing, keeps nothing. Where each number comes from: docs/FIT.md.
// 1 GB is 1,073,741,824 bytes here, as in the app and in "a Mac with 16 GB".
export const GB = 2 ** 30;

/**
 * The rule of the version that this website describes (data/claims.json names it): fit(), estimate() and bare() in its models.py. All in GB, except work for a GGUF file: that and
 * ggufWeights belong to the engine llama.cpp. ggufContext: what the app reserves at once for a GGUF model if nobody chose less.
 */
export const APP = Object.freeze({ context: 8192, weights: 1.08, work: 1.75, leastWork: 0.2, ggufWeights: 1.15, ggufWork: 1.5, ggufContext: 32768, unknown: 25, share: 0.8 });
/** The app makes a picture at most this many points wide and high before a model looks at it. */
const PICTURE = 1024;
/** Kinds of text models for which the engine really keeps only a window of the conversation (WINDOWED in models.py). */
const WINDOWED = ['cohere2', 'exaone4', 'gemma3_text', 'gemma3n_text', 'gemma4_text', 'gpt_oss', 'llama', 'ministral3', 'olmo3'];
/** What should stay for macOS and other apps beside a model, in GB: as much as the smallest Mac has altogether. Our choice, nobody measured it. */
export const LEAST_REST = 8;

/** The most the app gives to a model before an answer, in GB. The rest always stays with macOS. The same as in admit() of its resources.py. */
export const most = (memory) => Math.max(memory * APP.share, memory - Math.max(4, memory * 0.1));

const known = (v) => Number.isInteger(v) && v > 0 && v < 1e7;          // the app believes the same numbers of a config
const size = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** One decimal, rounded as Python does it: exact halves go to the even digit. Otherwise a model at the limit could get another answer than in the app. */
export function oneDecimal(x) {
  const n = Math.floor(x * 10);
  return Number.isInteger(x * 4) && !Number.isInteger(x * 2) ? (n % 2 ? n + 1 : n) / 10 : Number(x.toFixed(1));
}

const headSize = (a) => known(a.headSize) ? a.headSize : known(a.hiddenSize) && known(a.heads) ? Math.floor(a.hiddenSize / a.heads) : 0;
/** Whether the app adds the space for a picture. */
const sees = (model) => ['tested', 'declared'].includes(model.capabilities?.pictures);

/** What an entry does not say and the estimate would need. */
function gaps(model, a) {
  return [!size(model.downloadBytes) ? 'weights' : '', !known(a.layers) ? 'layers' : '', !known(a.kvHeads) ? 'kvHeads' : '', !headSize(a) ? 'headSize' : '', a.compressedCache ? 'compressedCache' : ''].filter(Boolean);
}

/**
 * Space for a conversation of this many tokens: a key and a value for every layer, head and token. What the publisher leaves open makes the
 * range wider: from one shared key-value head to one for each head, from 2 to 4 bytes for a number, and layers with a window that keep less.
 */
function conversation(model, tokens) {
  const a = model.architecture ?? {}, gguf = model.format === 'GGUF', head = headSize(a), many = known(a.kvHeads) ? a.kvHeads : known(a.heads) ? a.heads : 0;
  if (!known(a.layers) || a.layers > 1000 || !head || !many || a.compressedCache || (gguf && !known(a.kvHeads))) return { low: 0, high: null };
  const [small, large] = gguf || ['bfloat16', 'float16'].includes(a.numbers) ? [2, 2] : a.numbers === 'float32' ? [4, 4] : [2, 4], all = a.layers * tokens, short = known(a.window) ? Math.min(a.window, tokens) : tokens;
  const counted = Number.isInteger(a.windowLayers) && a.windowLayers <= a.layers, least = gguf ? all : counted ? (a.layers - a.windowLayers) * tokens + a.windowLayers * short : a.layers * short;
  return { low: 2 * (known(a.kvHeads) ? a.kvHeads : 1) * head * small * least / GB, high: 2 * many * head * large * (counted && WINDOWED.includes(a.type) ? least : all) / GB };
}

/** Space for looking at one picture, with the room it takes in the conversation. */
function picture(model, tokens) {
  if (!sees(model)) return { low: 0, high: 0 };
  const v = model.architecture?.vision ?? {};
  if (![v.patch, v.hiddenSize, v.heads, v.merge].every(known) || v.patch > PICTURE) return { low: 0, high: null };
  const parts = Math.floor(PICTURE / v.patch) ** 2, talk = conversation(model, tokens).high, more = conversation(model, tokens + Math.floor(parts / v.merge ** 2)).high;
  return { low: parts * v.hiddenSize * 2 / GB, high: (parts * v.hiddenSize * 16 + v.heads * parts * parts * 4) / GB + (talk === null ? 0 : more - talk) };
}

const longest = (model, context) => known(model.architecture?.contextLimit) ? Math.min(context, model.architecture.contextLimit) : context;
/** The parts of the estimate, each as a range in GB. high is null if nobody can say. */
function split(model, context) {
  const tokens = longest(model, context), files = size(model.downloadBytes) ? model.downloadBytes / GB : null, gguf = model.format === 'GGUF', eye = picture(model, tokens);
  return [
    { id: 'weights', low: files ?? 0, high: files && files * (gguf ? APP.ggufWeights : APP.weights) },
    { id: 'conversation', ...conversation(model, tokens) },
    { id: 'work', low: APP.leastWork + eye.low, high: eye.high === null ? null : space(model) + eye.high },
  ];
}
const total = (parts) => parts.reduce((n, p) => n + (p.high ?? 0), 0);
const space = (model) => model.format === 'GGUF' ? APP.ggufWork : APP.work;

/** Exactly the figure the app plans with. If it cannot work out a part, it plans with 25 GB, or with more if the known parts alone are more. */
export function appNeed(model, context = APP.context) {
  const parts = split(model, context), need = total(parts) + (parts[2].high === null ? space(model) : 0);   // only the picture is not known then
  return oneDecimal(parts.every((p) => p.high !== null) ? need : Math.max(APP.unknown, need));
}

/** Whether the app lets you download the model on a Mac with this much memory, as far as memory is concerned. For a GGUF file it leaves the conversation out. */
export const appAllows = (model, memory) => !((model.format === 'GGUF' ? oneDecimal(split(model, 0).filter((p) => p.id !== 'conversation').reduce((n, p) => n + p.high, 0)) : appNeed(model)) > memory * APP.share);

/**
 * Reads what a person typed. An empty field is unknown, "0" is the number zero, anything unclear is invalid. The three never become each other.
 * unit: GB, or MB as in "iogpu.wired_limit_mb" (1024 of them are 1 GB).
 */
export function amount(typed, unit = 'GB') {
  const s = String(typed ?? '').trim();
  if (!s) return { state: 'unknown', value: null };
  if (!/^\d{1,9}(?:[.,]\d{1,3})?$/.test(s) || !['GB', 'MB'].includes(unit)) return { state: 'invalid', value: null };
  return { state: 'known', value: Number(s.replace(',', '.')) / (unit === 'MB' ? 1024 : 1) };
}

const given = (v, name) => {
  if (v === undefined || v === null || v === 'unknown') return null;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new RangeError(`${name} must be a number of GB, 0 or more, or null if it is not known`);
  return v;
};

/**
 * How much a model may use. A Mac has one memory that processor and graphics share, so a limit for the graphics part is a part of it:
 * the smaller number counts, and the two are never added. sure: false if the real limit may be lower because the memory is not known.
 */
export function capacity(memory, ceiling) {
  const all = given(memory, 'memory'), gpu = given(ceiling, 'ceiling'), notes = [];
  if (gpu === 0) notes.push('ceiling-zero');
  if (all !== null && gpu !== null && gpu > all) notes.push('ceiling-above-memory');
  const share = all === null ? null : all * APP.share, lower = gpu !== null && (share === null || gpu < share);
  if (gpu !== null && share !== null && !lower) notes.push('ceiling-without-effect');
  const limit = lower ? gpu : share;
  return { limit, basis: limit === null ? 'unknown' : lower ? 'ceiling' : 'memory', sure: all !== null, headroom: all === null ? null : all - limit, notes };
}

/**
 * model: an entry of data/models.json. memory: of the Mac, in GB. context: length of the conversation in tokens.
 * ceiling: a limit for GPU memory in GB that a person typed. Without it or without the memory: null, not 0.
 * rest: what stays for macOS and other apps, in GB, or null. crowded: it is less than LEAST_REST. The app offers such a model, but an answer needs that much free memory.
 * Returns every part as a range in GB. high is null if nobody can say. missing names what the publisher did not state.
 * app: whether the released app offers the model. Without PerfLimiter it knows nothing of the ceiling. null: the app cannot say either. verdict:
 *   fits: even the careful upper end, which is the app's own figure, stays within the limit, and enough stays for everything else
 *   tight: only the lower end does, or little stays for everything else
 *   over: not even the lower end does
 *   unknown: the upper end or the limit is not known
 */
export function estimate({ model, memory, ceiling, context = APP.context }) {
  const a = model.architecture ?? {}, tokens = longest(model, context), parts = split(model, context);
  const low = parts.reduce((n, p) => n + p.low, 0), high = parts.some((p) => p.high === null) ? null : oneDecimal(total(parts));
  const room = capacity(memory, ceiling), { limit } = room, rest = high === null || room.headroom === null ? null : memory - high, crowded = rest !== null && rest < LEAST_REST;
  const verdict = limit === null ? 'unknown' : low > limit ? 'over' : high === null || !room.sure ? 'unknown' : high > limit || crowded ? 'tight' : 'fits';
  return {
    parts, low, high, ...room, missing: gaps(model, a), app: room.sure && size(model.downloadBytes) ? appAllows(model, memory) : null, context: tokens, shortened: tokens < context,
    rest, crowded, verdict, pictures: sees(model),
  };
}

/** Lengths of a conversation to choose from, in tokens. The app itself plans with 8192. */
export const LENGTHS = Object.freeze([2048, 4096, 8192, 16384, 32768, 65536, 131072]);
/**
 * Compression, and the bits one number of a model then really takes. MLX keeps two extra numbers of 16 bits for every 64, which makes half a bit more.
 * Four models of the catalog that are compressed evenly confirm it: their weights have 4.5 bits for each number.
 */
export const BITS = Object.freeze({ 3: 3.5, 4: 4.5, 6: 6.5, 8: 8.5, 16: 16 });

/**
 * The same model with another compression. The size is calculated: nobody checked that such a version exists. If parts of a model are
 * compressed differently, as in models that read pictures, the size cannot be worked out this way and is unknown.
 */
export function compressed(model, bits) {
  const q = model.quantization;
  if (bits === q.bits) return model;
  const even = model.format === 'MLX' && q.mixed === false && model.capabilities.pictures === 'no' && BITS[q.bits] && BITS[bits] && size(model.weightBytes) && size(model.downloadBytes);
  const weightBytes = even ? Math.round(model.weightBytes / BITS[q.bits] * BITS[bits]) : 'unknown';
  return { ...model, weightBytes, downloadBytes: even ? weightBytes + model.downloadBytes - model.weightBytes : 'unknown', quantization: { label: `${bits}-bit`, bits, mixed: false }, calculated: true };
}

/** A model from typed numbers; null or 0 is "not known". files: its size in GB of 1,000,000,000 bytes, as model pages write it. It counts before billions of parameters. */
export function ownModel(typed) {
  const { files, billions, bits, layers, kvHeads, headSize, format = 'MLX' } = typed;
  const bytes = size(files) ? Math.round(files * 1e9) : size(billions) && BITS[bits] ? Math.round(billions * 1e9 * BITS[bits] / 8) : 'unknown';
  const number = (v) => known(v) ? v : 'unknown';
  return {
    name: 'Your model', format, weightBytes: bytes, downloadBytes: bytes, quantization: { label: size(files) ? 'unknown' : `${bits}-bit`, bits: size(files) ? 'unknown' : bits, mixed: size(files) ? 'unknown' : false },
    architecture: { layers: number(layers), kvHeads: number(kvHeads), headSize: number(headSize) }, capabilities: { pictures: 'unknown' }, denbox: { state: 'unknown' }, own: true, with: (b) => ownModel({ ...typed, bits: b }),
  };
}

/**
 * One change that makes a model fit which does not, or null. With a ceiling, fit within it. Only what the released app offers then too, so the conversation is never
 * shortened below the length the app plans with: that would change our number, but not its decision.
 *   context: a shorter conversation    bits: a stronger compression    model: a smaller model from others, one the app suggests itself (all of them are MLX)
 */
export function change({ model, memory, ceiling, context = APP.context, others = [] }) {
  const works = (m, tokens) => { const e = estimate({ model: m, memory, ceiling, context: tokens }); return e.verdict === 'fits' && e.app === true; };
  if (model.denbox?.state === 'not-supported' || !size(memory) || !['tight', 'over'].includes(estimate({ model, memory, ceiling, context }).verdict)) return null;
  const shorter = LENGTHS.filter((n) => n < context && n >= APP.context).reverse().find((n) => works(model, n));
  if (shorter) return { kind: 'context', context: shorter };
  const bits = Object.keys(BITS).map(Number).sort((a, b) => b - a).find((b) => b < model.quantization.bits && works(model.own ? model.with(b) : compressed(model, b), context));
  if (bits) return { kind: 'bits', bits };
  const smaller = others.filter((m) => m.format === 'MLX' && ['tested', 'recommended'].includes(m.denbox.state) && works(m, context)).sort((a, b) => b.downloadBytes - a.downloadBytes)[0];
  return smaller ? { kind: 'model', model: smaller } : null;
}
