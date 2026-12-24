// How much memory does a model need, and does it fit? Used by the calculator page, the list of models and the tests.
// Only arithmetic: reads nothing, sends nothing, keeps nothing. Where each number comes from: docs/FIT.md.
// 1 GB is 1,073,741,824 bytes here, as in the app and in "a Mac with 16 GB".
export const GB = 2 ** 30;

/** The rule of the released app, version 0.16.3: estimate(), conversation() and compatibility() in its models.py. picture and unknown are in GB. */
export const APP = Object.freeze({ version: '0.16.3', context: 8192, weights: 1.08, work: 1.75, picture: 1.3, unknown: 25, share: 0.8, bytesPerNumber: 2 });
/** Working space at least, in GB: the least that the whole process used beyond weights and conversation in all measured cases. */
export const LEAST_WORK = 0.6;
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

/** Bytes for one number of the conversation, as the app counts: 2 if the publisher says that the model uses 16 bits, else 4. */
const wide = (a) => ['bfloat16', 'float16'].includes(a.numbers) ? APP.bytesPerNumber : 2 * APP.bytesPerNumber;
/** Space for one token of the conversation in one layer, in bytes, or null. A key and a value for every head. */
function perToken(a, bytes = wide(a)) {
  const head = known(a.headSize) ? a.headSize : known(a.hiddenSize) && known(a.heads) ? Math.floor(a.hiddenSize / a.heads) : 0;
  return head && known(a.kvHeads) ? 2 * a.kvHeads * head * bytes : null;
}

/** Whether the app adds the space for a picture. */
const sees = (model) => ['tested', 'declared'].includes(model.capabilities?.pictures);

/** Exactly the figure the app shows as "Memory while answering". If it cannot work out the size or the conversation, it plans with 25 GB or more. */
export function appNeed(model, context = APP.context) {
  const a = model.architecture ?? {}, each = perToken(a);
  const weights = size(model.downloadBytes) ? model.downloadBytes / GB : 0;
  const talk = each && known(a.layers) && a.layers <= 1000 && !a.compressedCache ? each * a.layers * context / GB : 0, need = weights * APP.weights + talk + APP.work + (sees(model) ? APP.picture : 0);
  return oneDecimal(weights && talk ? need : Math.max(APP.unknown, need));
}

/** Whether the app lets you download the model on a Mac with this much memory, as far as memory is concerned. */
export const appAllows = (model, memory) => !(appNeed(model) > memory * APP.share);

const headKnown = (a) => known(a.headSize) || (known(a.hiddenSize) && known(a.heads));

/** What an entry does not say and the estimate would need. */
function gaps(model, a) {
  return [!size(model.weightBytes) || !size(model.downloadBytes) ? 'weights' : '', !known(a.layers) ? 'layers' : '', !known(a.kvHeads) ? 'kvHeads' : '', !headKnown(a) ? 'headSize' : '', a.compressedCache ? 'compressedCache' : ''].filter(Boolean);
}

function conversation(a, context) {
  // Key-value heads not stated: anything from one shared by all heads up to one for each head.
  if (!known(a.kvHeads) && known(a.heads)) return { low: conversation({ ...a, kvHeads: 1 }, context).low, high: conversation({ ...a, kvHeads: a.heads }, context).high };
  const each = perToken(a);
  if (!each || !known(a.layers) || a.compressedCache) return { low: 0, high: null };
  // Layers with a window keep only the last part of the conversation, if the engine makes use of it. The app counts them in full.
  const spared = known(a.window) && known(a.windowLayers) ? Math.min(a.windowLayers, a.layers) * Math.max(0, context - a.window) : 0;
  // Where the publisher does not say how large a number is, the app counts double. Most models need only half of that.
  return { low: perToken(a, APP.bytesPerNumber) * (a.layers * context - spared) / GB, high: each * a.layers * context / GB };
}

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
 * app: whether the released app offers the model. It knows nothing of the ceiling. null: the app cannot say either. verdict:
 *   fits: even the careful upper end, which is the app's own figure, stays within the limit, and enough stays for everything else
 *   tight: only the lower end does, or little stays for everything else
 *   over: not even the lower end does
 *   unknown: the upper end or the limit is not known
 */
export function estimate({ model, memory, ceiling, context = APP.context }) {
  const a = model.architecture ?? {}, tokens = known(a.contextLimit) ? Math.min(context, a.contextLimit) : context;
  const parts = [
    { id: 'weights', low: size(model.weightBytes) ? model.weightBytes / GB : 0, high: size(model.downloadBytes) ? model.downloadBytes * APP.weights / GB : null },
    { id: 'conversation', ...conversation(a, tokens) },
    { id: 'work', low: LEAST_WORK, high: APP.work + (sees(model) ? APP.picture : 0) },
  ];
  const low = parts.reduce((n, p) => n + p.low, 0), high = parts.some((p) => p.high === null) ? null : oneDecimal(parts.reduce((n, p) => n + p.high, 0));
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
    architecture: { layers: number(layers), kvHeads: number(kvHeads), headSize: number(headSize) }, capabilities: { pictures: 'unknown' }, denbox: { state: format === 'MLX' ? 'unknown' : 'not-supported' }, own: true, with: (b) => ownModel({ ...typed, bits: b }),
  };
}

/**
 * One change that makes a model fit which does not, or null. Only what the released app offers then too, so the conversation is never
 * shortened below the length the app plans with: that would change our number, but not its decision.
 *   context: a shorter conversation    bits: a stronger compression    model: a smaller model from others, one the app suggests itself
 */
export function change({ model, memory, context = APP.context, others = [] }) {
  const works = (m, tokens) => { const e = estimate({ model: m, memory, context: tokens }); return e.verdict === 'fits' && e.app === true; };
  if (model.denbox?.state === 'not-supported' || !size(memory) || !['tight', 'over'].includes(estimate({ model, memory, context }).verdict)) return null;
  const shorter = LENGTHS.filter((n) => n < context && n >= APP.context).reverse().find((n) => works(model, n));
  if (shorter) return { kind: 'context', context: shorter };
  const bits = Object.keys(BITS).map(Number).sort((a, b) => b - a).find((b) => b < model.quantization.bits && works(model.own ? model.with(b) : compressed(model, b), context));
  if (bits) return { kind: 'bits', bits };
  const smaller = others.filter((m) => ['tested', 'recommended'].includes(m.denbox.state) && works(m, context)).sort((a, b) => b.downloadBytes - a.downloadBytes)[0];
  return smaller ? { kind: 'model', model: smaller } : null;
}
