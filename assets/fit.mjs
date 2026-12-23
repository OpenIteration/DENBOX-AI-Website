// How much memory does a model need, and does it fit? Used by the tests now and by the calculator page later.
// Only arithmetic: reads nothing, sends nothing, keeps nothing. Where each number comes from: docs/FIT.md.
// 1 GB is 1,073,741,824 bytes here, as in the app and in "a Mac with 16 GB".
export const GB = 2 ** 30;

/** The rule of the released app, version 0.16.0: estimate() and compatibility() in its models.py. */
export const APP = Object.freeze({ version: '0.16.0', context: 8192, weights: 1.08, work: 1, share: 0.8, bytesPerNumber: 2 });
/** Working space at least, in GB: what two measured models used beyond their weights and a short conversation. */
export const LEAST_WORK = 0.1;

const known = (v) => Number.isInteger(v) && v > 0 && v < 1e7;          // the app believes the same numbers of a config
const size = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** One decimal, rounded as Python does it: exact halves go to the even digit. Otherwise a model at the limit could get another answer than in the app. */
export function oneDecimal(x) {
  const n = Math.floor(x * 10);
  return Number.isInteger(x * 4) && !Number.isInteger(x * 2) ? (n % 2 ? n + 1 : n) / 10 : Number(x.toFixed(1));
}

/** Space for one token of the conversation in one layer, in bytes, or null. A key and a value for every head. */
function perToken(a) {
  const head = known(a.headSize) ? a.headSize : known(a.hiddenSize) && known(a.heads) ? Math.floor(a.hiddenSize / a.heads) : 0;
  return head && known(a.kvHeads) ? 2 * a.kvHeads * head * APP.bytesPerNumber : null;
}

/** Exactly the figure the app shows as "Memory while answering". What a config leaves out counts as nothing there. */
export function appNeed(model, context = APP.context) {
  const a = model.architecture ?? {}, each = perToken(a);
  const weights = size(model.downloadBytes) ? model.downloadBytes / GB : 0;
  return oneDecimal(weights * APP.weights + (each && known(a.layers) ? each * a.layers * context / GB : 0) + APP.work);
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
  return { low: each * (a.layers * context - spared) / GB, high: each * a.layers * context / GB };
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
 * Returns every part as a range in GB. high is null if nobody can say. missing names what the publisher did not state.
 * app: whether the released app offers the model. It knows nothing of the ceiling. null: the app cannot say either. verdict:
 *   fits: even the careful upper end, which is the app's own figure, stays within the limit
 *   tight: only the lower end does. The app does not offer such a model
 *   over: not even the lower end does
 *   unknown: the upper end or the limit is not known
 */
export function estimate({ model, memory, ceiling, context = APP.context }) {
  const a = model.architecture ?? {}, tokens = known(a.contextLimit) ? Math.min(context, a.contextLimit) : context;
  const parts = [
    { id: 'weights', low: size(model.weightBytes) ? model.weightBytes / GB : 0, high: size(model.downloadBytes) ? model.downloadBytes * APP.weights / GB : null },
    { id: 'conversation', ...conversation(a, tokens) },
    { id: 'work', low: LEAST_WORK, high: APP.work },
  ];
  const low = parts.reduce((n, p) => n + p.low, 0), high = parts.some((p) => p.high === null) ? null : oneDecimal(parts.reduce((n, p) => n + p.high, 0));
  const room = capacity(memory, ceiling), { limit } = room;
  return {
    parts, low, high, ...room, missing: gaps(model, a), app: room.sure && size(model.downloadBytes) ? appAllows(model, memory) : null, context: tokens, shortened: tokens < context,
    verdict: limit === null ? 'unknown' : low > limit ? 'over' : high === null || !room.sure ? 'unknown' : high > limit ? 'tight' : 'fits',
    notCounted: model.capabilities && model.capabilities.pictures !== 'no' ? ['pictures'] : [],
  };
}
